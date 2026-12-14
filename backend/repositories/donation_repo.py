import json
from typing import List, Dict, Any, Optional
from backend.database import db

class DonationRepository:
    @staticmethod
    def list_donations(disaster_id: Optional[int] = None, ngo_id: Optional[int] = None) -> List[Dict[str, Any]]:
        sql = """
        SELECT nd.DonationID, nd.DonationType, nd.ResourceName, nd.Quantity, nd.Unit,
               nd.DonationDate, nd.Purpose, nd.NGOID, nd.DisasterID,
               n.NGOName, n.RegistrationNumber,
               d.DisasterType, d.Location AS DisasterLocation, d.State AS DisasterState
        FROM NGO_DONATION nd
        JOIN NGO n ON nd.NGOID = n.NGOID
        JOIN DISASTER d ON nd.DisasterID = d.DisasterID
        WHERE 1=1
        """
        params = []
        if disaster_id:
            sql += " AND nd.DisasterID = %s"
            params.append(disaster_id)
        if ngo_id:
            sql += " AND nd.NGOID = %s"
            params.append(ngo_id)

        sql += " ORDER BY nd.DonationDate DESC"
        return db.execute_query(sql, tuple(params))

    @staticmethod
    def record_donation(
        ngo_id: int,
        disaster_id: int,
        donation_type: str,
        resource_name: str,
        quantity: int,
        unit: str,
        purpose: str
    ) -> int:
        if quantity <= 0:
            raise ValueError("Donation quantity must be greater than zero.")

        insert_sql = """
        INSERT INTO NGO_DONATION (DonationType, ResourceName, Quantity, Unit, Purpose, NGOID, DisasterID)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """
        audit_sql = """
        INSERT INTO AUDIT_LOG (TableName, Action, RecordID, NewValues, ChangedBy)
        VALUES (%s, %s, %s, %s, %s)
        """

        conn = db._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(
                    insert_sql,
                    (donation_type, resource_name, quantity, unit, purpose, ngo_id, disaster_id)
                )
                donation_id = cursor.lastrowid
                audit_data = json.dumps({
                    "ResourceName": resource_name,
                    "Quantity": quantity,
                    "Unit": unit,
                    "DonationType": donation_type,
                    "DisasterID": disaster_id
                })
                cursor.execute(
                    audit_sql,
                    ("NGO_DONATION", "INSERT", str(donation_id), audit_data, f"NGO_{ngo_id}")
                )
            conn.commit()
            return donation_id
        except Exception as e:
            conn.rollback()
            db._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

    @staticmethod
    def get_summary_view() -> List[Dict[str, Any]]:
        return db.execute_query("SELECT * FROM v_donation_summary")

    @staticmethod
    def list_volunteers(status_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        sql = """
        SELECT v.VolunteerID, u.Name, u.Email, u.Phone, v.Skills, v.AvailabilityStatus
        FROM VOLUNTEER v
        JOIN USER u ON v.VolunteerID = u.UserID
        """
        if status_filter:
            sql += " WHERE v.AvailabilityStatus = %s"
            return db.execute_query(sql, (status_filter,))
        return db.execute_query(sql)

    @staticmethod
    def update_volunteer_status(volunteer_id: int, status: str) -> None:
        db.execute_write("UPDATE VOLUNTEER SET AvailabilityStatus = %s WHERE VolunteerID = %s", (status, volunteer_id))
