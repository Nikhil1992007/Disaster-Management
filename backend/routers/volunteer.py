import json
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from backend.auth.security import get_current_user, require_roles
from backend.repositories.donation_repo import DonationRepository
from backend.repositories.disaster_repo import DisasterRepository
from backend.database import db

router = APIRouter(prefix="/volunteer", tags=["Volunteer Operations"])

class VolunteerStatusRequest(BaseModel):
    status: str

class VolunteerSignUpRequest(BaseModel):
    disaster_id: int

DISASTER_SKILL_MAP = {
    "Flood": ["boat navigation", "first aid", "food distribution", "water rescue", "swimming"],
    "Landslide": ["search and rescue", "first aid", "heavy equipment", "logistics"],
    "Earthquake": ["search and rescue", "first aid", "logistics", "debris clearance"],
    "Cyclone": ["evacuation", "first aid", "food distribution", "emergency shelter"],
    "Fire": ["first aid", "firefighting support", "evacuation", "emergency shelter"],
    "Industrial Hazard": ["hazmat", "first aid", "medical triage", "evacuation"]
}

def calculate_skill_match(volunteer_skills_str: str, disaster_type: str) -> int:
    """Calculates the percentage of disaster required skills matched by the volunteer."""
    req_skills = DISASTER_SKILL_MAP.get(disaster_type, ["first aid", "food distribution", "logistics"])
    if not req_skills:
        return 70

    v_tokens = [s.strip().lower() for s in volunteer_skills_str.replace(";", ",").split(",") if s.strip()]
    if not v_tokens:
        return 20

    matched = 0
    for req in req_skills:
        req_words = req.lower().split()
        if any(any(rw in vt for rw in req_words) for vt in v_tokens):
            matched += 1

    percentage = round((matched / len(req_skills)) * 100)
    # Baseline 25% for general willingness to serve
    return max(25, min(100, percentage))

@router.get("/tasks")
def get_volunteer_tasks(current_user: dict = Depends(require_roles(["volunteer", "admin"]))):
    vol = db.execute_one(
        "SELECT Skills, AvailabilityStatus FROM VOLUNTEER WHERE VolunteerID = %s",
        (current_user["UserID"],)
    )
    skills = vol["Skills"] if vol else "First Aid, Logistics"

    # Also fetch existing assignments for this volunteer
    assigned_ids = set()
    my_assigns = db.execute_query(
        "SELECT DisasterID FROM VOLUNTEER_ASSIGNMENT WHERE VolunteerID = %s",
        (current_user["UserID"],)
    )
    for a in my_assigns:
        assigned_ids.add(a["DisasterID"])

    disasters = DisasterRepository.list_disasters(status_filter="active")
    tasks = []
    for d in disasters:
        req_list = DISASTER_SKILL_MAP.get(d["DisasterType"], ["First Aid", "Food Distribution", "Logistics"])
        score = calculate_skill_match(skills, d["DisasterType"])
        tasks.append({
            "task_id": f"VOL-TASK-{d['DisasterID']}",
            "disaster_id": d["DisasterID"],
            "disaster_title": f"{d['DisasterType']} Response — {d['Location']}",
            "state": d["State"],
            "severity": d["Severity"],
            "required_skills": ", ".join([s.title() for s in req_list]),
            "matched_score": score,
            "is_assigned": d["DisasterID"] in assigned_ids,
            "description": f"Field support needed for {d['VictimCount']} affected victims at {d['Location']}."
        })
    return {"skills": skills, "status": vol["AvailabilityStatus"] if vol else "available", "tasks": tasks}

@router.post("/status")
def set_status(req: VolunteerStatusRequest, current_user: dict = Depends(require_roles(["volunteer", "admin"]))):
    DonationRepository.update_volunteer_status(current_user["UserID"], req.status)
    return {"success": True, "message": f"Availability status updated to {req.status}"}

@router.post("/sign-up")
def sign_up_for_disaster(req: VolunteerSignUpRequest, current_user: dict = Depends(require_roles(["volunteer", "admin"]))):
    vol_id = current_user["UserID"]
    disaster = db.execute_one("SELECT DisasterID, DisasterType, Location FROM DISASTER WHERE DisasterID = %s", (req.disaster_id,))
    if not disaster:
        raise HTTPException(status_code=404, detail="Disaster not found.")

    sql = """
    INSERT INTO VOLUNTEER_ASSIGNMENT (VolunteerID, DisasterID, AssignedAt, Status)
    VALUES (%s, %s, NOW(), 'assigned')
    ON DUPLICATE KEY UPDATE Status = 'assigned'
    """
    db.execute_write(sql, (vol_id, req.disaster_id))
    db.execute_write(
        "INSERT INTO AUDIT_LOG (TableName, Action, RecordID, NewValues, ChangedBy) VALUES (%s, %s, %s, %s, %s)",
        ("VOLUNTEER_ASSIGNMENT", "INSERT", f"{vol_id}-{req.disaster_id}", json.dumps({"DisasterID": req.disaster_id, "Status": "assigned"}), f"VOLUNTEER_{vol_id}")
    )
    return {"success": True, "message": f"Successfully signed up for {disaster['DisasterType']} response in {disaster['Location']}."}

@router.get("/my-assignments")
def get_my_assignments(current_user: dict = Depends(require_roles(["volunteer", "admin"]))):
    sql = """
    SELECT va.VolunteerID, va.DisasterID, va.AssignedAt, va.Status AS AssignmentStatus,
           d.DisasterType, d.Location, d.State, d.Severity
    FROM VOLUNTEER_ASSIGNMENT va
    JOIN DISASTER d ON va.DisasterID = d.DisasterID
    WHERE va.VolunteerID = %s
    ORDER BY va.AssignedAt DESC
    """
    return db.execute_query(sql, (current_user["UserID"],))
