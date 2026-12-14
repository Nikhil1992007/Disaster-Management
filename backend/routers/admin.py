from decimal import Decimal
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from backend.auth.security import get_current_user, require_roles, get_optional_user
from backend.repositories.disaster_repo import DisasterRepository
from backend.repositories.request_repo import RequestRepository
from backend.repositories.shelter_repo import ShelterRepository
from backend.repositories.donation_repo import DonationRepository
from backend.database import db

router = APIRouter(prefix="/admin", tags=["Admin Command Center"])

class AssignTeamRequest(BaseModel):
    request_id: int
    team_id: int

class UpdateDisasterStatusRequest(BaseModel):
    status: str

def _to_float(val: Any, default: float) -> float:
    if val is None:
        return default
    if isinstance(val, (Decimal, float, int)):
        return float(val)
    try:
        return float(val)
    except Exception:
        return default

@router.get("/overview")
def get_admin_overview(current_user: Optional[dict] = Depends(get_optional_user)):
    # 1. KPI Counts
    disasters = DisasterRepository.list_disasters()
    active_disasters = [d for d in disasters if d["Status"] == "active"]
    requests = RequestRepository.list_requests()
    pending_requests = [r for r in requests if r["Status"] == "pending"]
    shelters = ShelterRepository.list_shelters()
    teams = ShelterRepository.list_rescue_teams()
    available_teams = [t for t in teams if t["OperationalStatus"] == "available"]

    # 2. Map Entities (Disasters, Shelters, Teams) reading real DB coordinates
    map_points = {
        "disasters": [
            {
                "id": d["DisasterID"],
                "type": d["DisasterType"],
                "severity": d["Severity"],
                "location": d["Location"],
                "state": d["State"],
                "lat": _to_float(d.get("Latitude"), 19.0760),
                "lng": _to_float(d.get("Longitude"), 72.8777),
                "status": d["Status"]
            } for d in active_disasters
        ],
        "shelters": [
            {
                "id": s["ShelterID"],
                "name": s["ShelterName"],
                "location": s["Location"],
                "state": s["State"],
                "capacity": s["Capacity"],
                "occupancy": s["RecordedOccupancy"],
                "available": s["AvailableSlots"],
                "status": s["ShelterStatus"],
                "lat": _to_float(s.get("Latitude"), 19.0760),
                "lng": _to_float(s.get("Longitude"), 72.8777)
            } for s in shelters
        ],
        "teams": [
            {
                "id": t["RescueTeamID"],
                "name": t["TeamName"],
                "specialization": t["Specialization"],
                "status": t["OperationalStatus"],
                "base": t["CurrentBaseLocation"],
                "members": t["MembersCount"],
                "lat": _to_float(t.get("Latitude"), 19.0760),
                "lng": _to_float(t.get("Longitude"), 72.8777)
            } for t in teams
        ]
    }

    return {
        "kpis": {
            "active_disasters": len(active_disasters),
            "pending_requests": len(pending_requests),
            "total_requests": len(requests),
            "available_rescue_teams": len(available_teams),
            "total_rescue_teams": len(teams),
            "open_shelters": len([s for s in shelters if s["ShelterStatus"] == "open"])
        },
        "map_points": map_points,
        "disasters": disasters,
        "pending_critical": RequestRepository.get_pending_critical_view()
    }

@router.post("/assign-team")
def assign_team(req: AssignTeamRequest, current_user: dict = Depends(require_roles(["admin"]))):
    try:
        return RequestRepository.assign_rescue_team(req.request_id, req.team_id, current_user["Name"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/disasters/{disaster_id}/status")
def update_disaster_status(disaster_id: int, req: UpdateDisasterStatusRequest, current_user: dict = Depends(require_roles(["admin"]))):
    DisasterRepository.update_status(disaster_id, req.status)
    return {"success": True, "message": f"Disaster #{disaster_id} marked as {req.status}"}

@router.get("/audit-logs")
def get_audit_logs(limit: int = 50, current_user: dict = Depends(require_roles(["admin"]))):
    sql = "SELECT * FROM AUDIT_LOG ORDER BY ChangedAt DESC LIMIT %s"
    return db.execute_query(sql, (limit,))

@router.get("/analytics-charts")
def get_analytics_charts(current_user: Optional[dict] = Depends(get_optional_user)):
    # 1. Requests by Priority
    pri_sql = """
    SELECT Priority, COUNT(*) AS count
    FROM EMERGENCY_REQUEST
    GROUP BY Priority
    """
    pri_data = db.execute_query(pri_sql)

    # 2. Shelter Occupancy vs Capacity
    shelter_sql = """
    SELECT ShelterName, Capacity, RecordedOccupancy AS Occupancy
    FROM v_shelter_availability
    LIMIT 6
    """
    shelter_data = db.execute_query(shelter_sql)

    # 3. Request Status breakdown
    status_sql = """
    SELECT Status, COUNT(*) AS count
    FROM EMERGENCY_REQUEST
    GROUP BY Status
    """
    status_data = db.execute_query(status_sql)

    # 4. Aid by Donation Type
    dtn_sql = """
    SELECT DonationType, SUM(Quantity) AS TotalUnits
    FROM NGO_DONATION
    GROUP BY DonationType
    """
    dtn_data = db.execute_query(dtn_sql)

    return {
        "requests_by_priority": pri_data,
        "shelter_occupancy": shelter_data,
        "request_status": status_data,
        "donations_by_type": dtn_data
    }
