import json
from typing import List, Dict, Any, Optional
from backend.database import db

class DisasterRepository:
    @staticmethod
    def list_disasters(status_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        sql = """
        SELECT d.DisasterID, d.DisasterType, d.Severity, d.Location, d.State,
               d.Latitude, d.Longitude, d.PhotoPath, d.ReportedAt, d.Status, d.ReportedBy, d.Description,
               u.Name AS ReportedByName, u.Phone AS ReportedByPhone,
               (SELECT COUNT(*) FROM VICTIM v WHERE v.DisasterID = d.DisasterID) AS VictimCount,
               (SELECT COUNT(*) FROM EMERGENCY_REQUEST er WHERE er.DisasterID = d.DisasterID AND er.Status = 'pending') AS PendingRequestsCount
        FROM DISASTER d
        JOIN USER u ON d.ReportedBy = u.UserID
        """
        if status_filter:
            sql += " WHERE d.Status = %s"
            sql += " ORDER BY d.ReportedAt DESC"
            return db.execute_query(sql, (status_filter,))
        
        sql += " ORDER BY d.ReportedAt DESC"
        return db.execute_query(sql)

    @staticmethod
    def get_by_id(disaster_id: int) -> Optional[Dict[str, Any]]:
        sql = """
        SELECT d.*, u.Name AS ReportedByName, u.Phone AS ReportedByPhone
        FROM DISASTER d
        JOIN USER u ON d.ReportedBy = u.UserID
        WHERE d.DisasterID = %s
        """
        return db.execute_one(sql, (disaster_id,))

    @staticmethod
    def get_citizen_reports(user_id: int) -> List[Dict[str, Any]]:
        sql = """
        SELECT d.DisasterID, d.DisasterType, d.Severity, d.Location, d.State,
               d.Latitude, d.Longitude, d.PhotoPath, d.ReportedAt, d.Status, d.Description,
               (SELECT COUNT(*) FROM VICTIM v WHERE v.DisasterID = d.DisasterID) AS VictimCount,
               (SELECT COUNT(*) FROM EMERGENCY_REQUEST er WHERE er.DisasterID = d.DisasterID) AS RequestCount
        FROM DISASTER d
        WHERE d.ReportedBy = %s
        ORDER BY d.ReportedAt DESC
        """
        return db.execute_query(sql, (user_id,))

    @staticmethod
    def get_disasters_near_shelter(shelter_id: int, limit: int = 5) -> List[Dict[str, Any]]:
        shelter = db.execute_one("SELECT Latitude, Longitude, State FROM SHELTER WHERE ShelterID = %s", (shelter_id,))
        if not shelter or shelter.get("Latitude") is None:
            return db.execute_query(
                """
                SELECT d.*, u.Name AS ReportedByName, u.Phone AS ReportedByPhone, NULL AS DistanceKm
                FROM DISASTER d
                JOIN USER u ON d.ReportedBy = u.UserID
                WHERE d.Status = 'active'
                ORDER BY d.ReportedAt DESC
                LIMIT %s
                """,
                (limit,)
            )

        s_lat = float(shelter["Latitude"])
        s_lng = float(shelter["Longitude"])
        sql = """
        SELECT d.DisasterID, d.DisasterType, d.Severity, d.Location, d.State,
               d.Latitude, d.Longitude, d.PhotoPath, d.ReportedAt, d.Status, d.Description,
               u.Name AS ReportedByName, u.Phone AS ReportedByPhone,
               ROUND(
                   6371 * 2 * ASIN(
                       SQRT(
                           POWER(SIN(RADIANS((d.Latitude - %s) / 2)), 2) +
                           COS(RADIANS(%s)) * COS(RADIANS(d.Latitude)) *
                           POWER(SIN(RADIANS((d.Longitude - %s) / 2)), 2)
                       )
                   ), 1
               ) AS DistanceKm
        FROM DISASTER d
        JOIN USER u ON d.ReportedBy = u.UserID
        WHERE d.Status = 'active' AND d.Latitude IS NOT NULL AND d.Longitude IS NOT NULL
        ORDER BY DistanceKm ASC
        LIMIT %s
        """
        return db.execute_query(sql, (s_lat, s_lat, s_lng, limit))

    @staticmethod
    def create_disaster(
        disaster_type: str,
        severity: str,
        location: str,
        state: str,
        reported_by: int,
        description: str,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        photo_path: Optional[str] = None
    ) -> int:
        sql = """
        INSERT INTO DISASTER (DisasterType, Severity, Location, State, ReportedBy, Description, Latitude, Longitude, PhotoPath, Status)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'active')
        """
        return db.execute_write(sql, (disaster_type, severity, location, state, reported_by, description, lat, lng, photo_path))

    @staticmethod
    def update_status(disaster_id: int, status: str) -> None:
        db.execute_write("UPDATE DISASTER SET Status = %s WHERE DisasterID = %s", (status, disaster_id))

    @staticmethod
    def get_victims(disaster_id: int) -> List[Dict[str, Any]]:
        sql = """
        SELECT v.DisasterID, v.VictimID, v.Name, v.Age, v.Gender,
               v.ConditionStatus, v.RescueStatus, v.ShelterID, v.IdentifiedAt, v.Notes,
               s.ShelterName, s.Location AS ShelterLocation
        FROM VICTIM v
        LEFT JOIN SHELTER s ON v.ShelterID = s.ShelterID
        WHERE v.DisasterID = %s
        ORDER BY v.VictimID ASC
        """
        return db.execute_query(sql, (disaster_id,))

    @staticmethod
    def add_victim(
        disaster_id: int,
        name: str,
        age: int,
        gender: str,
        condition: str = "Minor Injuries",
        rescue_status: str = "trapped",
        shelter_id: Optional[int] = None,
        notes: str = ""
    ) -> int:
        conn = db._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(
                    "SELECT IFNULL(MAX(VictimID), 0) + 1 AS next_id FROM VICTIM WHERE DisasterID = %s FOR UPDATE",
                    (disaster_id,)
                )
                row = cursor.fetchone()
                next_victim_id = row["next_id"]

                insert_sql = """
                INSERT INTO VICTIM (DisasterID, VictimID, Name, Age, Gender, ConditionStatus, RescueStatus, ShelterID, Notes)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """
                cursor.execute(
                    insert_sql,
                    (disaster_id, next_victim_id, name, age, gender, condition, rescue_status, shelter_id, notes)
                )

                audit_sql = """
                INSERT INTO AUDIT_LOG (TableName, Action, RecordID, NewValues, ChangedBy)
                VALUES (%s, %s, %s, %s, %s)
                """
                audit_data = json.dumps({
                    "DisasterID": disaster_id,
                    "VictimID": next_victim_id,
                    "Name": name,
                    "Condition": condition,
                    "RescueStatus": rescue_status
                })
                cursor.execute(
                    audit_sql,
                    ("VICTIM", "INSERT", f"{disaster_id}-{next_victim_id}", audit_data, "VICTIM_REGISTRY")
                )
            conn.commit()
            return next_victim_id
        except Exception as e:
            conn.rollback()
            db._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

    @staticmethod
    def update_victim(
        disaster_id: int,
        victim_id: int,
        name: str,
        age: int,
        gender: str,
        condition: str,
        rescue_status: str,
        shelter_id: Optional[int] = None,
        notes: str = ""
    ) -> None:
        conn = db._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                update_sql = """
                UPDATE VICTIM
                SET Name = %s, Age = %s, Gender = %s, ConditionStatus = %s,
                    RescueStatus = %s, ShelterID = %s, Notes = %s
                WHERE DisasterID = %s AND VictimID = %s
                """
                cursor.execute(
                    update_sql,
                    (name, age, gender, condition, rescue_status, shelter_id, notes, disaster_id, victim_id)
                )
                audit_sql = """
                INSERT INTO AUDIT_LOG (TableName, Action, RecordID, NewValues, ChangedBy)
                VALUES (%s, %s, %s, %s, %s)
                """
                audit_data = json.dumps({
                    "DisasterID": disaster_id,
                    "VictimID": victim_id,
                    "Name": name,
                    "Condition": condition,
                    "RescueStatus": rescue_status,
                    "ShelterID": shelter_id
                })
                cursor.execute(
                    audit_sql,
                    ("VICTIM", "UPDATE", f"{disaster_id}-{victim_id}", audit_data, "VICTIM_REGISTRY")
                )
            conn.commit()
        except Exception as e:
            conn.rollback()
            db._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

    @staticmethod
    def search_missing_persons(search_name: str) -> List[Dict[str, Any]]:
        sql = """
        SELECT v.VictimID, v.Name, v.Age, v.Gender, v.RescueStatus, v.ConditionStatus,
               d.DisasterType, d.Location AS DisasterLocation, d.State,
               s.ShelterName, s.Location AS ShelterLocation, s.ContactPhone AS ShelterContactPhone
        FROM VICTIM v
        JOIN DISASTER d ON v.DisasterID = d.DisasterID
        LEFT JOIN SHELTER s ON v.ShelterID = s.ShelterID
        WHERE v.Name LIKE %s
        ORDER BY v.IdentifiedAt DESC
        LIMIT 20
        """
        return db.execute_query(sql, (f"%{search_name.strip()}%",))

    @staticmethod
    def get_active_summary_view() -> List[Dict[str, Any]]:
        return db.execute_query("SELECT * FROM v_active_disasters_summary")
