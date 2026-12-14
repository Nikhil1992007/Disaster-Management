from fastapi import APIRouter, HTTPException, Depends, Query, status
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Literal
from backend.auth.security import get_current_user, require_roles
from backend.repositories.shelter_repo import ShelterRepository
from backend.database import db

router = APIRouter(prefix="/shelter", tags=["Shelter Management"])

class AdmitVictimRequest(BaseModel):
    disaster_id: int
    victim_id: int
    shelter_id: int

class DischargeVictimRequest(BaseModel):
    disaster_id: int
    victim_id: int

class UpdateShelterRequest(BaseModel):
    shelter_id: int
    capacity: int = Field(..., gt=0)
    facilities: str
    resources: str
    status: Literal["open", "full", "closed"]

def _verify_shelter_ownership(shelter_id: int, current_user: dict):
    if current_user["UserType"] == "shelter_manager":
        sh = db.execute_one("SELECT ManagerID FROM SHELTER WHERE ShelterID = %s", (shelter_id,))
        if not sh or sh["ManagerID"] != current_user["UserID"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are only authorized to manage your assigned shelter."
            )

@router.get("/my-shelter")
def get_my_shelter(
    shelter_id: Optional[int] = Query(None),
    current_user: dict = Depends(require_roles(["shelter_manager", "admin"]))
):
    if current_user["UserType"] == "shelter_manager":
        shelter = db.execute_one(
            "SELECT * FROM v_shelter_availability WHERE ManagerID = %s",
            (current_user["UserID"],)
        )
        if not shelter:
            raise HTTPException(status_code=404, detail="No shelter assigned to your shelter manager profile.")
    else:
        # Admin can view any shelter, defaults to first shelter
        target_id = shelter_id or 1
        shelter = db.execute_one("SELECT * FROM v_shelter_availability WHERE ShelterID = %s", (target_id,))
        if not shelter:
            raise HTTPException(status_code=404, detail=f"Shelter #{target_id} not found.")

    victims = ShelterRepository.get_shelter_victims(shelter["ShelterID"]) if shelter else []
    return {"shelter": shelter, "victims": victims}

@router.get("/all")
def get_all_shelters(current_user: dict = Depends(get_current_user)):
    return ShelterRepository.list_shelters()

@router.get("/nearby-disasters")
def get_nearby_disasters(
    shelter_id: Optional[int] = Query(None),
    current_user: dict = Depends(require_roles(["shelter_manager", "admin"]))
):
    from backend.repositories.disaster_repo import DisasterRepository
    target_shelter_id = None
    if current_user["UserType"] == "shelter_manager":
        sh = db.execute_one("SELECT ShelterID FROM SHELTER WHERE ManagerID = %s", (current_user["UserID"],))
        if sh:
            target_shelter_id = sh["ShelterID"]
    else:
        target_shelter_id = shelter_id or 1

    if not target_shelter_id:
        target_shelter_id = 1

    return DisasterRepository.get_disasters_near_shelter(target_shelter_id, limit=6)

@router.post("/admit")
def admit_victim(req: AdmitVictimRequest, current_user: dict = Depends(require_roles(["shelter_manager", "admin"]))):
    _verify_shelter_ownership(req.shelter_id, current_user)
    try:
        return ShelterRepository.admit_victim(req.disaster_id, req.victim_id, req.shelter_id, current_user["Name"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/discharge")
def discharge_victim(req: DischargeVictimRequest, current_user: dict = Depends(require_roles(["shelter_manager", "admin"]))):
    if current_user["UserType"] == "shelter_manager":
        victim = db.execute_one(
            "SELECT ShelterID FROM VICTIM WHERE DisasterID = %s AND VictimID = %s",
            (req.disaster_id, req.victim_id)
        )
        if not victim or not victim["ShelterID"]:
            raise HTTPException(status_code=400, detail="Victim is not currently sheltered.")
        _verify_shelter_ownership(victim["ShelterID"], current_user)

    try:
        return ShelterRepository.discharge_victim(req.disaster_id, req.victim_id, current_user["Name"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/update")
def update_shelter(req: UpdateShelterRequest, current_user: dict = Depends(require_roles(["shelter_manager", "admin"]))):
    _verify_shelter_ownership(req.shelter_id, current_user)
    try:
        ShelterRepository.update_shelter(
            shelter_id=req.shelter_id,
            capacity=req.capacity,
            facilities=req.facilities,
            resources=req.resources,
            status=req.status
        )
        return {"success": True, "message": "Shelter configuration updated successfully."}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
