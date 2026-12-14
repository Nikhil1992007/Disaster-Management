from fastapi import APIRouter, HTTPException, Depends, Response
from pydantic import BaseModel
from typing import Optional, Dict, Any
from backend.auth.security import get_current_user, require_roles, get_optional_user
from backend.agents.triage_agent import TriageAgent
from backend.agents.dispatch_agent import DispatchAgent
from backend.agents.shelter_agent import ShelterAllocationAgent
from backend.agents.chat_assistant import CitizenChatAssistant
from backend.agents.resource_agent import ResourceMatchingAgent
from backend.agents.sitrep_agent import SituationReportAgent

router = APIRouter(prefix="/agents", tags=["AI Agents Hub"])

triage_agent = TriageAgent()
dispatch_agent = DispatchAgent()
shelter_agent = ShelterAllocationAgent()
chat_assistant = CitizenChatAssistant()
resource_agent = ResourceMatchingAgent()
sitrep_agent = SituationReportAgent()

class TriageRequest(BaseModel):
    message: str
    location: Optional[str] = ""

class DispatchRecommendationRequest(BaseModel):
    request_id: int

class ShelterRecommendationRequest(BaseModel):
    disaster_id: int
    victim_id: int

class ChatMessageRequest(BaseModel):
    message: str

class NearestShelterRequest(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    city: Optional[str] = None

@router.post("/triage")
def run_triage(
    req: TriageRequest,
    current_user: dict = Depends(require_roles(["citizen", "admin"]))
):
    return triage_agent.process_sos(req.message, req.location, acting_user=f"{current_user['UserType'].upper()}_{current_user['UserID']}")

@router.post("/dispatch")
def run_dispatch(
    req: DispatchRecommendationRequest,
    current_user: dict = Depends(require_roles(["admin", "rescue_team"]))
):
    try:
        return dispatch_agent.recommend_team_for_request(req.request_id, acting_user=f"{current_user['UserType'].upper()}_{current_user['UserID']}")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/shelter-allocation")
def run_shelter_allocation(
    req: ShelterRecommendationRequest,
    current_user: dict = Depends(require_roles(["shelter_manager", "admin"]))
):
    try:
        return shelter_agent.recommend_shelter_for_victim(req.disaster_id, req.victim_id, acting_user=f"{current_user['UserType'].upper()}_{current_user['UserID']}")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/chat")
def run_chat(
    req: ChatMessageRequest,
    current_user: Optional[dict] = Depends(get_optional_user)
):
    user_id = current_user["UserID"] if current_user else None
    user_role = current_user["UserType"] if current_user else "citizen"
    return chat_assistant.chat(
        req.message,
        user_id=user_id,
        user_role=user_role
    )

@router.post("/nearest-shelters")
def find_nearest_shelters(
    req: NearestShelterRequest,
    current_user: Optional[dict] = Depends(get_optional_user)
):
    acting_user = f"{current_user['UserType'].upper()}_{current_user['UserID']}" if current_user else "CITIZEN_ANON"
    return shelter_agent.find_nearest_shelters(
        latitude=req.latitude,
        longitude=req.longitude,
        city_name=req.city,
        acting_user=acting_user
    )

@router.get("/resource-matching")
def run_resource_matching(
    current_user: dict = Depends(require_roles(["ngo", "volunteer", "admin"]))
):
    return resource_agent.match_resources(acting_user=f"{current_user['UserType'].upper()}_{current_user['UserID']}")

@router.get("/sitrep")
def get_sitrep(
    current_user: dict = Depends(require_roles(["admin"]))
):
    return sitrep_agent.generate_sitrep_data(acting_user=f"ADMIN_{current_user['UserID']}")

@router.get("/sitrep/pdf")
def download_sitrep_pdf(
    current_user: dict = Depends(require_roles(["admin"]))
):
    pdf_bytes = sitrep_agent.generate_pdf_bytes()
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=NDRF_Situation_Report.pdf"}
    )
