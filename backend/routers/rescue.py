from fastapi import APIRouter, HTTPException, Depends, Query, status
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Literal
from backend.auth.security import get_current_user, require_roles
from backend.repositories.request_repo import RequestRepository
from backend.repositories.disaster_repo import DisasterRepository
from backend.database import db

router = APIRouter(prefix="/rescue", tags=["Rescue Operations"])

class StatusUpdateRequest(BaseModel):
    status: Literal["available", "offline"]
    team_id: Optional[int] = None

class RequestStatusUpdate(BaseModel):
    request_id: int
    status: Literal["en_route", "resolved"]

class AddVictimRequest(BaseModel):
    disaster_id: int
    name: str
    age: int = Field(..., ge=0)
    gender: Literal["Male", "Female", "Other"]
    condition: Literal["Uninjured", "Minor Injuries", "Critical", "Deceased"] = "Minor Injuries"
    rescue_status: Literal["trapped", "rescued", "sheltered", "deceased"] = "trapped"
    shelter_id: Optional[int] = None
    notes: Optional[str] = ""

class UpdateVictimRequest(BaseModel):
    name: str
    age: int = Field(..., ge=0)
    gender: Literal["Male", "Female", "Other"]
    condition: Literal["Uninjured", "Minor Injuries", "Critical", "Deceased"]
    rescue_status: Literal["trapped", "rescued", "sheltered", "deceased"]
    shelter_id: Optional[int] = None
    notes: Optional[str] = ""

def _resolve_team_id(current_user: dict, team_id_param: Optional[int] = None) -> int:
    """Helper ensuring rescue_team users can only access their own team, while admin must supply team_id."""
    if current_user["UserType"] == "rescue_team":
        team = db.execute_one(
            "SELECT RescueTeamID FROM RESCUE_TEAM WHERE LeaderUserID = %s",
            (current_user["UserID"],)
        )
        if not team:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No rescue team associated with your user account."
            )
        return team["RescueTeamID"]
    elif current_user["UserType"] == "admin":
        if not team_id_param:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Admin must specify an explicit 'team_id' parameter."
            )
        return team_id_param
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

@router.get("/queue")
def get_rescue_queue(
    team_id: Optional[int] = Query(None),
    current_user: dict = Depends(require_roles(["rescue_team", "admin"]))
):
    target_team_id = _resolve_team_id(current_user, team_id)
    return RequestRepository.get_team_queue(target_team_id)

@router.get("/active-disasters")
def get_active_disasters(current_user: dict = Depends(require_roles(["rescue_team", "admin"]))):
    return DisasterRepository.list_disasters(status_filter="active")

@router.get("/team-info")
def get_team_info(
    team_id: Optional[int] = Query(None),
    current_user: dict = Depends(require_roles(["rescue_team", "admin"]))
):
    target_team_id = _resolve_team_id(current_user, team_id)
    team = db.execute_one("SELECT * FROM RESCUE_TEAM WHERE RescueTeamID = %s", (target_team_id,))
    if not team:
        raise HTTPException(status_code=404, detail="Rescue team not found.")
    return team

@router.post("/status")
def update_team_status(
    req: StatusUpdateRequest,
    current_user: dict = Depends(require_roles(["rescue_team", "admin"]))
):
    target_team_id = _resolve_team_id(current_user, req.team_id)
    db.execute_write("UPDATE RESCUE_TEAM SET Status = %s WHERE RescueTeamID = %s", (req.status, target_team_id))
    return {"success": True, "message": f"Team #{target_team_id} operational status set to {req.status}"}

@router.post("/update-request")
def update_request(
    req: RequestStatusUpdate,
    current_user: dict = Depends(require_roles(["rescue_team", "admin"]))
):
    # Verify team ownership if rescue_team
    if current_user["UserType"] == "rescue_team":
        team = db.execute_one("SELECT RescueTeamID FROM RESCUE_TEAM WHERE LeaderUserID = %s", (current_user["UserID"],))
        if not team:
            raise HTTPException(status_code=403, detail="No rescue team associated with your account.")
        req_row = db.execute_one("SELECT RescueTeamID FROM EMERGENCY_REQUEST WHERE RequestID = %s", (req.request_id,))
        if not req_row or req_row["RescueTeamID"] != team["RescueTeamID"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only update emergency requests assigned to your own rescue team."
            )

    if req.status == "resolved":
        return RequestRepository.close_emergency_request(req.request_id, current_user["Name"])
    else:
        RequestRepository.update_status(req.request_id, req.status)
        return {"success": True, "message": f"Request #{req.request_id} status marked as {req.status}"}

@router.get("/victims/{disaster_id}")
def get_disaster_victims(
    disaster_id: int,
    current_user: dict = Depends(require_roles(["rescue_team", "shelter_manager", "admin"]))
):
    return DisasterRepository.get_victims(disaster_id)

@router.post("/victims")
def add_victim(
    req: AddVictimRequest,
    current_user: dict = Depends(require_roles(["rescue_team", "shelter_manager", "admin"]))
):
    try:
        victim_id = DisasterRepository.add_victim(
            disaster_id=req.disaster_id,
            name=req.name,
            age=req.age,
            gender=req.gender,
            condition=req.condition,
            rescue_status=req.rescue_status,
            shelter_id=req.shelter_id,
            notes=req.notes or ""
        )
        return {"success": True, "victim_id": victim_id, "message": f"Victim #{victim_id} registered successfully."}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/victims/{disaster_id}/{victim_id}")
def update_victim(
    disaster_id: int,
    victim_id: int,
    req: UpdateVictimRequest,
    current_user: dict = Depends(require_roles(["rescue_team", "shelter_manager", "admin"]))
):
    try:
        DisasterRepository.update_victim(
            disaster_id=disaster_id,
            victim_id=victim_id,
            name=req.name,
            age=req.age,
            gender=req.gender,
            condition=req.condition,
            rescue_status=req.rescue_status,
            shelter_id=req.shelter_id,
            notes=req.notes or ""
        )
        return {"success": True, "message": f"Victim #{disaster_id}-{victim_id} profile updated."}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
