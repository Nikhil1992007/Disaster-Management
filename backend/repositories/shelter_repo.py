import json
from typing import List, Dict, Any, Optional
from backend.database import db

class ShelterRepository:
    @staticmethod
    def list_shelters() -> List[Dict[str, Any]]:
        """Returns all shelters using view v_shelter_availability."""
        return db.execute_query("SELECT * FROM v_shelter_availability ORDER BY ShelterID ASC")

    @staticmethod
    def get_shelter_victims(shelter_id: int) -> List[Dict[str, Any]]:
        sql = """
        SELECT v.DisasterID, v.VictimID, v.Name, v.Age, v.Gender,
               v.ConditionStatus, v.RescueStatus, v.IdentifiedAt, v.Notes,
               d.DisasterType, d.Location AS DisasterLocation
        FROM VICTIM v
        JOIN DISASTER d ON v.DisasterID = d.DisasterID
        WHERE v.ShelterID = %s
        ORDER BY v.IdentifiedAt DESC
        """
        return db.execute_query(sql, (shelter_id,))

    @staticmethod
    def admit_victim(disaster_id: int, victim_id: int, shelter_id: int, admitted_by: str) -> Dict[str, Any]:
        return db.sp_admit_victim_to_shelter(disaster_id, victim_id, shelter_id, admitted_by)

    @staticmethod
    def discharge_victim(disaster_id: int, victim_id: int, discharged_by: str) -> Dict[str, Any]:
        conn = db._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                # 1. Fetch current shelter
                cursor.execute(
                    "SELECT ShelterID FROM VICTIM WHERE DisasterID = %s AND VictimID = %s FOR UPDATE",
                    (disaster_id, victim_id)
                )
                victim = cursor.fetchone()
                if not victim or not victim["ShelterID"]:
                    raise ValueError("Victim is not currently assigned to any shelter")

                old_shelter = victim["ShelterID"]

                # 2. Update victim (MySQL trigger trg_victim_after_update automatically decrements SHELTER.Occupancy)
                cursor.execute(
                    "UPDATE VICTIM SET ShelterID = NULL, RescueStatus = 'rescued' WHERE DisasterID = %s AND VictimID = %s",
                    (disaster_id, victim_id)
                )

                # 3. Transactional Audit Log with json.dumps
                audit_old = json.dumps({"ShelterID": old_shelter, "RescueStatus": "sheltered"})
                audit_new = json.dumps({"ShelterID": None, "RescueStatus": "rescued"})
                cursor.execute(
                    "INSERT INTO AUDIT_LOG (TableName, Action, RecordID, OldValues, NewValues, ChangedBy) VALUES (%s, %s, %s, %s, %s, %s)",
                    ("VICTIM", "UPDATE", f"{disaster_id}-{victim_id}", audit_old, audit_new, discharged_by)
                )
            conn.commit()
            return {"success": True, "message": f"Victim #{victim_id} discharged from Shelter #{old_shelter}"}
        except Exception as e:
            conn.rollback()
            db._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

    @staticmethod
    def update_shelter(
        shelter_id: int,
        capacity: int,
        facilities: str,
        resources: str,
        status: str
    ) -> None:
        # Validate that new capacity does not violate the CHECK constraint (Capacity >= Occupancy)
        current = db.execute_one(
            "SELECT Capacity, Occupancy FROM SHELTER WHERE ShelterID = %s",
            (shelter_id,)
        )
        if not current:
            raise ValueError(f"Shelter #{shelter_id} not found.")

        current_occ = current["Occupancy"]
        if capacity < current_occ:
            raise ValueError(
                f"Cannot reduce capacity to {capacity}; shelter currently has {current_occ} occupants. "
                "Discharge or transfer occupants before reducing capacity."
            )

        sql = """
        UPDATE SHELTER 
        SET Capacity = %s, Facilities = %s, Resources = %s, Status = %s
        WHERE ShelterID = %s
        """
        db.execute_write(sql, (capacity, facilities, resources, status, shelter_id))

    @staticmethod
    def list_rescue_teams() -> List[Dict[str, Any]]:
        """Returns all rescue teams and workload rank from view v_team_workload."""
        return db.execute_query("SELECT * FROM v_team_workload ORDER BY OperationalStatus ASC, EfficiencyRank ASC")
