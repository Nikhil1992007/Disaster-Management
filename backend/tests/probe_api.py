import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))
from fastapi.testclient import TestClient
from backend.main import app

def test_full_application_flow():
    client = TestClient(app)

    print("--- 1. Testing Health & Engine ---")
    res = client.get("/api/health")
    assert res.status_code == 200, res.text
    print("Health Status:", res.json())

    print("\n--- 2. Testing Unauthenticated Access Guards (401 Expected) ---")
    unauth_admin = client.get("/api/admin/overview")
    assert unauth_admin.status_code == 401, f"Expected 401, got {unauth_admin.status_code}"
    unauth_sqllab = client.get("/api/sql-lab/queries")
    assert unauth_sqllab.status_code == 401, f"Expected 401, got {unauth_sqllab.status_code}"
    unauth_agents = client.get("/api/agents/sitrep")
    assert unauth_agents.status_code == 401, f"Expected 401, got {unauth_agents.status_code}"
    print("  ✓ Unauthenticated access to /admin, /sql-lab, and /agents rejected with 401.")

    print("\n--- 3. Testing 1-Click Demo Accounts ---")
    res = client.get("/api/auth/demo-accounts")
    assert res.status_code == 200
    demo_accounts = res.json()
    print(f"Loaded {len(demo_accounts)} demo accounts.")

    print("\n--- 4. Testing Authentication for Every Role ---")
    tokens = {}
    for acc in demo_accounts:
        login_res = client.post("/api/auth/login", json={"email": acc["email"], "password": acc["password"]})
        assert login_res.status_code == 200, f"Failed login for {acc['role']}: {login_res.text}"
        data = login_res.json()
        tokens[acc["role"]] = data["token"]
        print(f"Logged in as {acc['role']} ({acc['name']}) -> Token acquired.")

    print("\n--- 5. Testing Role-Based Route Guards (403 Expected on Cross-Role Calls) ---")
    # Citizen trying admin endpoint -> 403
    cit_on_admin = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {tokens['citizen']}"})
    assert cit_on_admin.status_code == 403, f"Expected 403 for citizen on admin, got {cit_on_admin.status_code}"

    # Volunteer trying shelter admit -> 403
    vol_on_shelter = client.post(
        "/api/shelter/admit",
        headers={"Authorization": f"Bearer {tokens['volunteer']}"},
        json={"disaster_id": 1, "victim_id": 1, "shelter_id": 1}
    )
    assert vol_on_shelter.status_code == 403, f"Expected 403 for volunteer on shelter, got {vol_on_shelter.status_code}"

    # Citizen trying to register as admin -> 403
    reg_admin = client.post("/api/auth/register", json={
        "name": "Attacker",
        "email": "attacker@fake.com",
        "phone": "+919999999999",
        "user_type": "admin",
        "password": "password123"
    })
    assert reg_admin.status_code == 403, f"Expected 403 for public admin registration, got {reg_admin.status_code}"
    print("  ✓ Role-based access control (403) verified across multiple role endpoints.")

    print("\n--- 6. Testing AI Triage Agent ---")
    triage_res = client.post(
        "/api/agents/triage",
        headers={"Authorization": f"Bearer {tokens['citizen']}"},
        json={
            "message": "Water reached 2nd floor in Chiplun, 3 elderly adults and 2 children stranded on terrace without drinking water",
            "location": "Chiplun, Maharashtra"
        }
    )
    assert triage_res.status_code == 200, triage_res.text
    triage_data = triage_res.json()
    extracted = triage_data["extracted"]
    disaster_id = triage_data["matched_disaster"]["DisasterID"]
    print("AI Triage Extracted:", extracted["request_type"], "| Priority:", extracted["priority"], "| People:", extracted["people_count"], "| Mode:", triage_data["mode"])

    print("\n--- 7. Testing Citizen SOS Request Submission ---")
    sos_res = client.post(
        "/api/citizen/sos",
        headers={"Authorization": f"Bearer {tokens['citizen']}"},
        json={
            "request_type": extracted["request_type"],
            "priority": extracted["priority"],
            "people_count": extracted["people_count"],
            "disaster_id": disaster_id,
            "location": "Terrace near Shivaji Bridge, Chiplun",
            "description": "3 elderly adults and 2 children stranded by high water level."
        }
    )
    assert sos_res.status_code == 200, sos_res.text
    new_req_id = sos_res.json()["request_id"]
    print(f"Created SOS Request #{new_req_id} via Citizen portal.")

    print("\n--- 8. Testing AI Tactical Dispatch Agent ---")
    dispatch_res = client.post(
        "/api/agents/dispatch",
        headers={"Authorization": f"Bearer {tokens['admin']}"},
        json={"request_id": new_req_id}
    )
    assert dispatch_res.status_code == 200, dispatch_res.text
    rec = dispatch_res.json()
    rec_team_id = rec["recommended_team"]["RescueTeamID"]
    print("Recommended Team:", rec["recommended_team"]["TeamName"], "| Match Rationale:", rec["reasoning"][:80] + "...")

    print("\n--- 9. Testing Stored Procedure Assignment (sp_assign_rescue_team) ---")
    assign_res = client.post(
        "/api/admin/assign-team",
        headers={"Authorization": f"Bearer {tokens['admin']}"},
        json={"request_id": new_req_id, "team_id": rec_team_id}
    )
    assert assign_res.status_code == 200, assign_res.text
    print("Stored Procedure Result:", assign_res.json()["message"])

    print("\n--- 10. Testing Rescue Team Closing Request (sp_close_request) ---")
    # Team leader of team 1 is user 16 (Commandant Rajesh Verma)
    close_res = client.post(
        "/api/rescue/update-request",
        headers={"Authorization": f"Bearer {tokens['rescue_team']}"},
        json={"request_id": new_req_id, "status": "resolved"}
    )
    assert close_res.status_code == 200, close_res.text
    print("sp_close_request Result:", close_res.json()["message"])

    print("\n--- 11. Testing Multilingual Chat Assistant ---")
    chat_mr = client.post(
        "/api/agents/chat",
        headers={"Authorization": f"Bearer {tokens['citizen']}"},
        json={"message": "जवळचे खुले निवारा केंद्र कुठे आहे?"}
    )
    assert chat_mr.status_code == 200
    print("Marathi Assistant Reply:", chat_mr.json()["reply"][:80] + "...")

    print("\n--- 12. Testing SQL Lab (All 28 Queries) ---")
    cat_res = client.get("/api/sql-lab/queries", headers={"Authorization": f"Bearer {tokens['admin']}"})
    assert cat_res.status_code == 200
    catalog = cat_res.json()
    assert len(catalog) == 28
    print(f"Verified all {len(catalog)} SQL queries cataloged.")

    # Run Query 17 (Recursive CTE)
    q17 = client.post("/api/sql-lab/run/17", headers={"Authorization": f"Bearer {tokens['admin']}"})
    assert q17.status_code == 200
    assert q17.json()["row_count"] >= 5
    print("Ran Query #17 (Recursive CTE 5 Stages):", len(q17.json()["rows"]), "rows returned.")

    print("\n=======================================================")
    print("  ALL API ENDPOINTS & RBAC GUARDS VERIFIED SUCCESSFULLY!")
    print("=======================================================")

if __name__ == "__main__":
    test_full_application_flow()
