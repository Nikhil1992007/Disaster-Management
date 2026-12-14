from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Literal
from backend.auth.security import get_current_user, require_roles, get_optional_user
from backend.repositories.donation_repo import DonationRepository
from backend.repositories.disaster_repo import DisasterRepository

router = APIRouter(prefix="/ngo", tags=["NGO Donations"])

DonationTypeEnum = Literal[
    "Rations & Food",
    "Medical Supplies",
    "Clean Water",
    "Blankets & Clothing",
    "Shelter Kits",
    "Cash Grant"
]

class RecordDonationRequest(BaseModel):
    disaster_id: int
    donation_type: DonationTypeEnum
    resource_name: str
    quantity: int = Field(..., gt=0)
    unit: str = "Units"
    purpose: str

@router.get("/donations")
def get_donations(current_user: dict = Depends(require_roles(["ngo", "admin"]))):
    ngo_id = current_user["UserID"] if current_user["UserType"] == "ngo" else None
    return DonationRepository.list_donations(ngo_id=ngo_id)

@router.post("/record-donation")
def record_donation(req: RecordDonationRequest, current_user: dict = Depends(require_roles(["ngo"]))):
    try:
        donation_id = DonationRepository.record_donation(
            ngo_id=current_user["UserID"],
            disaster_id=req.disaster_id,
            donation_type=req.donation_type,
            resource_name=req.resource_name,
            quantity=req.quantity,
            unit=req.unit,
            purpose=req.purpose
        )
        return {"success": True, "donation_id": donation_id, "message": "Relief supply contribution recorded in national ledger."}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/disaster-needs")
def get_disaster_needs(current_user: Optional[dict] = Depends(get_optional_user)):
    """Shows active disasters with current relief aid gaps."""
    return DisasterRepository.get_active_summary_view()
