import os
import time
import uuid
import shutil
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Literal
from backend.auth.security import get_current_user, require_roles
from backend.repositories.request_repo import RequestRepository
from backend.repositories.shelter_repo import ShelterRepository
from backend.repositories.disaster_repo import DisasterRepository

router = APIRouter(prefix="/citizen", tags=["Citizen Operations"])

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

RequestTypeEnum = Literal["Evacuation", "Medical Emergency", "Food & Water", "Search & Rescue", "Shelter Required"]
PriorityEnum = Literal["low", "medium", "high", "critical"]
SeverityEnum = Literal["low", "medium", "high", "critical"]

class SosRequest(BaseModel):
    request_type: RequestTypeEnum
    priority: PriorityEnum = "medium"
    people_count: int = Field(default=1, ge=1)
    disaster_id: int
    location: str
    description: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None

@router.post("/sos")
def submit_sos(req: SosRequest, current_user: dict = Depends(require_roles(["citizen"]))):
    try:
        req_id = RequestRepository.create_request(
            request_type=req.request_type,
            priority=req.priority,
            people_count=req.people_count,
            citizen_id=current_user["UserID"],
            disaster_id=req.disaster_id,
            location=req.location,
            description=req.description,
            lat=req.latitude,
            lng=req.longitude
        )
        return {"success": True, "request_id": req_id, "message": "Emergency SOS successfully dispatched to state control room."}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/my-requests")
def get_my_requests(current_user: dict = Depends(require_roles(["citizen"]))):
    return RequestRepository.get_citizen_timeline(current_user["UserID"])

@router.get("/my-reports")
def get_my_reports(current_user: dict = Depends(require_roles(["citizen"]))):
    """Returns all disaster incidents reported by this citizen with live status."""
    return DisasterRepository.get_citizen_reports(current_user["UserID"])

@router.get("/nearby-shelters")
def get_nearby_shelters(current_user: dict = Depends(get_current_user)):
    return ShelterRepository.list_shelters()

@router.get("/active-disasters")
def get_active_disasters(current_user: dict = Depends(get_current_user)):
    return DisasterRepository.list_disasters(status_filter="active")

@router.get("/missing-persons")
def search_missing(name: str, current_user: dict = Depends(get_current_user)):
    if not name or len(name.strip()) < 2:
        return []
    return DisasterRepository.search_missing_persons(name)

@router.post("/report-disaster")
async def report_disaster(
    disaster_type: str = Form(...),
    severity: SeverityEnum = Form("medium"),
    location: str = Form(...),
    state: str = Form(...),
    description: str = Form(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    photo: Optional[UploadFile] = File(None),
    current_user: dict = Depends(require_roles(["citizen"]))
):
    photo_path = None
    if photo and photo.filename:
        ext = os.path.splitext(photo.filename)[1].lower()
        if ext in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
            safe_name = f"{int(time.time())}_{uuid.uuid4().hex[:8]}{ext}"
            target_path = os.path.join(UPLOAD_DIR, safe_name)
            with open(target_path, "wb") as buffer:
                shutil.copyfileobj(photo.file, buffer)
            photo_path = f"/uploads/{safe_name}"

    disaster_id = DisasterRepository.create_disaster(
        disaster_type=disaster_type,
        severity=severity,
        location=location,
        state=state,
        reported_by=current_user["UserID"],
        description=description,
        lat=latitude,
        lng=longitude,
        photo_path=photo_path
    )
    return {
        "success": True,
        "disaster_id": disaster_id,
        "photo_path": photo_path,
        "message": "Disaster incident logged successfully."
    }
