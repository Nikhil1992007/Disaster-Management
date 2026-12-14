from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from backend.repositories.auth_repo import AuthRepository
from backend.auth.security import verify_password, get_current_user
from backend.auth.jwt_handler import create_access_token

router = APIRouter(prefix="/auth", tags=["Authentication"])

class RegisterRequest(BaseModel):
    name: str
    email: str
    phone: str
    user_type: str
    password: str
    extra_data: Optional[Dict[str, Any]] = None

class LoginRequest(BaseModel):
    email: str
    password: str

@router.post("/register")
def register(req: RegisterRequest):
    public_allowed_types = ["citizen", "volunteer", "ngo", "shelter_manager"]
    if req.user_type in ("admin", "rescue_team"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Registration as '{req.user_type}' is restricted to seed data and administrative provisioning."
        )
    if req.user_type not in public_allowed_types:
        raise HTTPException(status_code=400, detail=f"Invalid UserType. Public registration allows: {public_allowed_types}")

    try:
        user = AuthRepository.register_user(
            name=req.name,
            email=req.email,
            phone=req.phone,
            user_type=req.user_type,
            password=req.password,
            extra_data=req.extra_data
        )
        token = create_access_token({"sub": str(user["UserID"]), "email": user["Email"], "role": user["UserType"]})
        return {"user": user, "token": token}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/login")
def login(req: LoginRequest):
    user = AuthRepository.get_by_email(req.email)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    if not verify_password(req.password, user["Password"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    # Exclude password before sending
    user_data = {k: v for k, v in user.items() if k != "Password"}
    token = create_access_token({"sub": str(user["UserID"]), "email": user["Email"], "role": user["UserType"]})
    return {"user": user_data, "token": token}

@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    user = AuthRepository.get_by_id(current_user["UserID"])
    return {k: v for k, v in user.items() if k != "Password"}

@router.get("/demo-accounts")
def get_demo_accounts():
    """Provides pre-seeded accounts for 1-click evaluation login on the frontend."""
    return [
        {
            "role": "admin",
            "name": "State Control Room Admin",
            "email": "admin@disaster.gov.in",
            "password": "password123",
            "description": "Full access to Command Center, Live Map, Dispatch, SQL Lab & Audit Logs"
        },
        {
            "role": "citizen",
            "name": "Aarav Patil (Citizen)",
            "email": "aarav.patil@gmail.com",
            "password": "password123",
            "description": "SOS reporting, Request tracking, Shelter finder, Missing person search"
        },
        {
            "role": "rescue_team",
            "name": "NDRF Leader Rajesh Verma",
            "email": "cmdt.verma@ndrf.gov.in",
            "password": "password123",
            "description": "Assigned rescue dispatch queue, En-route/Complete missions, Victim list"
        },
        {
            "role": "shelter_manager",
            "name": "Rajesh Sawant (Manager)",
            "email": "rajesh.sawant@mcgm.gov.in",
            "password": "password123",
            "description": "Chiplun Relief Camp management, Victim admissions & capacity tracking"
        },
        {
            "role": "volunteer",
            "name": "Devendra Kulkarni",
            "email": "devendra.k@volunteers.in",
            "password": "password123",
            "description": "Skill matching (Boat Navigation, First Aid), Field task sign-ups"
        },
        {
            "role": "ngo",
            "name": "Goonj Humanitarian Aid",
            "email": "contact@goonj.org",
            "password": "password123",
            "description": "Record relief aid donations, Track disaster resource shortages"
        }
    ]
