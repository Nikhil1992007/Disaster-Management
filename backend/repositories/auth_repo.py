from typing import Optional, Dict, Any
from backend.database import db
from backend.auth.security import hash_password, verify_password

class AuthRepository:
    @staticmethod
    def get_by_email(email: str) -> Optional[Dict[str, Any]]:
        return db.execute_one(
            """
            SELECT u.UserID, u.Name, u.Email, u.Phone, u.UserType, u.Password,
                   c.EmergencyContact, c.HomeAddress,
                   v.Skills, v.AvailabilityStatus,
                   n.NGOName, n.RegistrationNumber,
                   sm.ManagedSince
            FROM USER u
            LEFT JOIN CITIZEN c ON u.UserID = c.CitizenID
            LEFT JOIN VOLUNTEER v ON u.UserID = v.VolunteerID
            LEFT JOIN NGO n ON u.UserID = n.NGOID
            LEFT JOIN SHELTER_MANAGER sm ON u.UserID = sm.ManagerID
            WHERE u.Email = %s
            """,
            (email.lower().strip(),)
        )

    @staticmethod
    def get_by_id(user_id: int) -> Optional[Dict[str, Any]]:
        return db.execute_one(
            """
            SELECT u.UserID, u.Name, u.Email, u.Phone, u.UserType,
                   c.EmergencyContact, c.HomeAddress,
                   v.Skills, v.AvailabilityStatus,
                   n.NGOName, n.RegistrationNumber,
                   sm.ManagedSince
            FROM USER u
            LEFT JOIN CITIZEN c ON u.UserID = c.CitizenID
            LEFT JOIN VOLUNTEER v ON u.UserID = v.VolunteerID
            LEFT JOIN NGO n ON u.UserID = n.NGOID
            LEFT JOIN SHELTER_MANAGER sm ON u.UserID = sm.ManagerID
            WHERE u.UserID = %s
            """,
            (user_id,)
        )

    @staticmethod
    def register_user(
        name: str,
        email: str,
        phone: str,
        user_type: str,
        password: str,
        extra_data: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        extra_data = extra_data or {}
        email_clean = email.lower().strip()
        
        # Check uniqueness
        existing = db.execute_one("SELECT UserID FROM USER WHERE Email = %s", (email_clean,))
        if existing:
            raise ValueError(f"An account with email {email_clean} already exists.")

        pwd_hash = hash_password(password)
        # 1. Insert into base USER table
        user_id = db.execute_write(
            "INSERT INTO USER (Name, Email, Phone, UserType, Password) VALUES (%s, %s, %s, %s, %s)",
            (name, email_clean, phone, user_type, pwd_hash)
        )

        # 2. Insert into ISA subtype table
        if user_type == "citizen":
            emergency_contact = extra_data.get("emergency_contact", phone)
            home_address = extra_data.get("home_address", "")
            db.execute_write(
                "INSERT INTO CITIZEN (CitizenID, EmergencyContact, HomeAddress) VALUES (%s, %s, %s)",
                (user_id, emergency_contact, home_address)
            )
        elif user_type == "volunteer":
            skills = extra_data.get("skills", "General Assistance, First Aid")
            db.execute_write(
                "INSERT INTO VOLUNTEER (VolunteerID, Skills, AvailabilityStatus) VALUES (%s, %s, 'available')",
                (user_id, skills)
            )
        elif user_type == "ngo":
            ngo_name = extra_data.get("ngo_name", name)
            reg_num = extra_data.get("reg_number", f"NGO-{user_id}-REG")
            hq = extra_data.get("hq_location", "India")
            db.execute_write(
                "INSERT INTO NGO (NGOID, NGOName, RegistrationNumber, HeadquartersLocation) VALUES (%s, %s, %s, %s)",
                (user_id, ngo_name, reg_num, hq)
            )
        elif user_type == "shelter_manager":
            db.execute_write(
                "INSERT INTO SHELTER_MANAGER (ManagerID, ManagedSince) VALUES (%s, CURRENT_DATE)",
                (user_id,)
            )

        return AuthRepository.get_by_id(user_id)

