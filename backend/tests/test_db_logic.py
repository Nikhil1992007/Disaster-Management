import pytest
import concurrent.futures
import time
from backend.database import db
from backend.repositories.request_repo import RequestRepository
from backend.repositories.shelter_repo import ShelterRepository
from backend.repositories.sql_lab_repo import SqlLabRepository
from backend.repositories.auth_repo import AuthRepository
from backend.auth.security import verify_password
from backend.auth.jwt_handler import create_access_token

def test_assign_busy_team_is_rejected():
    """Verify that assignment of a busy team is rejected by sp_assign_rescue_team."""
    # Find or setup an available team and a pending request
    team = db.execute_one("SELECT RescueTeamID FROM RESCUE_TEAM WHERE Status = 'available' LIMIT 1")
    req = db.execute_one("SELECT RequestID FROM EMERGENCY_REQUEST WHERE Status = 'pending' LIMIT 1")
    assert team is not None, "Need at least one available team"
    assert req is not None, "Need at least one pending request"

    team_id = team["RescueTeamID"]
    req_id = req["RequestID"]

    # Assign team
    res = db.sp_assign_rescue_team(req_id, team_id, "TEST_RUNNER")
    assert res["success"] is True

    # Confirm team is busy
    updated_team = db.execute_one("SELECT Status FROM RESCUE_TEAM WHERE RescueTeamID = %s", (team_id,))
    assert updated_team["Status"] == "busy"

    # Attempt to assign the busy team to another pending request -> must fail
    another_req = db.execute_one(
        "SELECT RequestID FROM EMERGENCY_REQUEST WHERE Status = 'pending' AND RequestID != %s LIMIT 1",
        (req_id,)
    )
    if another_req:
        with pytest.raises(Exception) as exc_info:
            db.sp_assign_rescue_team(another_req["RequestID"], team_id, "TEST_RUNNER")
        err_msg = str(exc_info.value).lower()
        assert "available" in err_msg or "busy" in err_msg

    # Clean up: close the request to free the team
    db.sp_close_request(req_id, "TEST_CLEANUP")

def test_two_concurrent_assignments_cannot_both_succeed():
    """Verify two concurrent assignments of the same available team cannot both succeed due to FOR UPDATE row lock."""
    team = db.execute_one("SELECT RescueTeamID FROM RESCUE_TEAM WHERE Status = 'available' LIMIT 1")
    assert team is not None, "Need an available team"
    team_id = team["RescueTeamID"]

    reqs = db.execute_query("SELECT RequestID FROM EMERGENCY_REQUEST WHERE Status = 'pending' LIMIT 2")
    if len(reqs) < 2:
        pytest.skip("Need at least 2 pending requests for concurrent assignment test")

    req1_id = reqs[0]["RequestID"]
    req2_id = reqs[1]["RequestID"]

    results = []
    def assign_worker(r_id):
        try:
            res = db.sp_assign_rescue_team(r_id, team_id, "CONCURRENCY_TEST")
            return ("SUCCESS", r_id, res)
        except Exception as e:
            return ("FAILED", r_id, str(e))

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        f1 = executor.submit(assign_worker, req1_id)
        f2 = executor.submit(assign_worker, req2_id)
        results = [f1.result(), f2.result()]

    successes = [r for r in results if r[0] == "SUCCESS"]
    failures = [r for r in results if r[0] == "FAILED"]

    assert len(successes) == 1, f"Expected exactly 1 assignment to succeed, got {len(successes)}"
    assert len(failures) == 1, f"Expected exactly 1 assignment to fail, got {len(failures)}"

    # Clean up
    winning_req_id = successes[0][1]
    db.sp_close_request(winning_req_id, "CLEANUP")

def test_admitting_to_full_shelter_is_blocked_by_trigger():
    """Verify trigger trg_victim_before_update blocks shelter assignment if shelter is full."""
    # Create test shelter with capacity = 1
    shelter_id = db.execute_write(
        "INSERT INTO SHELTER (ShelterName, Location, State, Capacity, Occupancy, Status, ManagerID) VALUES (%s, %s, %s, %s, %s, %s, %s)",
        ("Trigger Test Shelter", "Aluva", "Kerala", 1, 0, "open", 14)
    )

    # Insert two test victims
    db.execute_write("INSERT INTO VICTIM (DisasterID, VictimID, Name, Age, Gender) VALUES (1, 9901, 'Victim One', 28, 'Female')")
    db.execute_write("INSERT INTO VICTIM (DisasterID, VictimID, Name, Age, Gender) VALUES (1, 9902, 'Victim Two', 35, 'Male')")

    # Admit victim 1 (occupancy becomes 1/1)
    res1 = db.sp_admit_victim_to_shelter(1, 9901, shelter_id, "TEST")
    assert res1["success"] is True

    # Verify shelter occupancy is 1
    sh = db.execute_one("SELECT Occupancy, Capacity FROM SHELTER WHERE ShelterID = %s", (shelter_id,))
    assert sh["Occupancy"] == 1

    # Attempt to admit victim 2 -> Trigger must SIGNAL 45000 and block admission
    with pytest.raises(Exception) as exc_info:
        db.sp_admit_victim_to_shelter(1, 9902, shelter_id, "TEST")
    err_text = str(exc_info.value).lower()
    assert "capacity" in err_text or "limit" in err_text or "blocked" in err_text

    # Clean up test victims & shelter
    db.execute_write("DELETE FROM VICTIM WHERE DisasterID = 1 AND VictimID IN (9901, 9902)")
    db.execute_write("DELETE FROM SHELTER WHERE ShelterID = %s", (shelter_id,))

def test_occupancy_stays_correct_after_admit_discharge_and_delete():
    """Verify SHELTER.Occupancy trigger sync: admit increments, discharge decrements, delete decrements."""
    shelter_id = db.execute_write(
        "INSERT INTO SHELTER (ShelterName, Location, State, Capacity, Occupancy, Status, ManagerID) VALUES (%s, %s, %s, %s, %s, %s, %s)",
        ("Occupancy Sync Shelter", "Guwahati", "Assam", 5, 0, "open", 15)
    )

    # Create two victims
    db.execute_write("INSERT INTO VICTIM (DisasterID, VictimID, Name, Age, Gender) VALUES (1, 9905, 'Vic Sync 1', 22, 'Male')")
    db.execute_write("INSERT INTO VICTIM (DisasterID, VictimID, Name, Age, Gender) VALUES (1, 9906, 'Vic Sync 2', 24, 'Female')")

    # Initial occupancy = 0
    sh = db.execute_one("SELECT Occupancy FROM SHELTER WHERE ShelterID = %s", (shelter_id,))
    assert sh["Occupancy"] == 0

    # Admit vic 1 -> Occupancy must be 1
    db.sp_admit_victim_to_shelter(1, 9905, shelter_id)
    sh = db.execute_one("SELECT Occupancy FROM SHELTER WHERE ShelterID = %s", (shelter_id,))
    assert sh["Occupancy"] == 1

    # Admit vic 2 -> Occupancy must be 2
    db.sp_admit_victim_to_shelter(1, 9906, shelter_id)
    sh = db.execute_one("SELECT Occupancy FROM SHELTER WHERE ShelterID = %s", (shelter_id,))
    assert sh["Occupancy"] == 2

    # Discharge vic 1 -> Occupancy must be 1
    ShelterRepository.discharge_victim(1, 9905, "TEST_DISCHARGE")
    sh = db.execute_one("SELECT Occupancy FROM SHELTER WHERE ShelterID = %s", (shelter_id,))
    assert sh["Occupancy"] == 1

    # Delete vic 2 directly -> trg_victim_after_delete must drop occupancy to 0
    db.execute_write("DELETE FROM VICTIM WHERE DisasterID = 1 AND VictimID = 9906")
    sh = db.execute_one("SELECT Occupancy FROM SHELTER WHERE ShelterID = %s", (shelter_id,))
    assert sh["Occupancy"] == 0

    # Clean up
    db.execute_write("DELETE FROM VICTIM WHERE DisasterID = 1 AND VictimID = 9905")
    db.execute_write("DELETE FROM SHELTER WHERE ShelterID = %s", (shelter_id,))

def test_priority_escalation_trigger_on_large_request():
    """Verify trg_request_before_insert escalates priority to 'critical' if PeopleCount >= 20 and severity is high/critical."""
    req_id = RequestRepository.create_request(
        request_type="Evacuation",
        priority="low", # initially low
        people_count=22, # >= 20
        citizen_id=2,
        disaster_id=1, # Disaster 1 has severity 'high'
        location="Chiplun Ghat Test",
        description="Evacuation test for priority escalation trigger"
    )
    req = db.execute_one("SELECT Priority FROM EMERGENCY_REQUEST WHERE RequestID = %s", (req_id,))
    assert req["Priority"] == "critical"

    # Clean up
    db.execute_write("DELETE FROM EMERGENCY_REQUEST WHERE RequestID = %s", (req_id,))

def test_all_28_queries_run_without_error():
    """Verify all 28 queries in queries.sql execute cleanly on MySQL 8."""
    meta = SqlLabRepository.get_all_queries_meta()
    assert len(meta) == 28, f"Expected 28 queries, got {len(meta)}"

    for item in meta:
        res = SqlLabRepository.run_query_by_id(item["id"])
        assert res["row_count"] >= 0, f"Query #{item['id']} returned invalid row count"
        assert "columns" in res
        assert "duration_ms" in res

def test_query_17_recursive_cte_stages():
    """Verify Query 17 returns 5 stages per critical active disaster without data truncation."""
    res = SqlLabRepository.run_query_by_id(17)
    assert res["row_count"] >= 5, "Recursive CTE should return at least 5 simulation stages"
    # Verify stages 1 through 5 are present
    horizons = {row["HourHorizon"] for row in res["rows"]}
    assert {1, 2, 3, 4, 5}.issubset(horizons)

def test_every_role_can_log_in():
    """Verify every demo user role can log in using password123 and real PBKDF2 hashes."""
    roles = ["admin", "citizen", "volunteer", "ngo", "shelter_manager", "rescue_team"]
    demo_emails = {
        "admin": "admin@disaster.gov.in",
        "citizen": "aarav.patil@gmail.com",
        "volunteer": "devendra.k@volunteers.in",
        "ngo": "contact@goonj.org",
        "shelter_manager": "rajesh.sawant@mcgm.gov.in",
        "rescue_team": "cmdt.verma@ndrf.gov.in"
    }

    for role, email in demo_emails.items():
        user = AuthRepository.get_by_email(email)
        assert user is not None, f"User with email {email} ({role}) not found in seed data"
        assert verify_password("password123", user["Password"]) is True, f"Password verify failed for {role}"
