import json
from typing import List, Dict, Any, Optional
from backend.database import db

class RequestRepository:
    @staticmethod
    def create_request(
        request_type: str,
        priority: str,
        people_count: int,
        citizen_id: int,
        disaster_id: int,
        location: str,
        description: str,
        lat: Optional[float] = None,
        lng: Optional[float] = None
    ) -> int:
        # Priority escalation is handled automatically by MySQL trigger trg_request_before_insert
        # (PeopleCount >= 20 and disaster severity is high/critical -> escalated to critical).
        insert_sql = """
        INSERT INTO EMERGENCY_REQUEST (RequestType, Priority, PeopleCount, CitizenID, DisasterID, Location, Latitude, Longitude, Description, Status)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'pending')
        """
        audit_sql = """
        INSERT INTO AUDIT_LOG (TableName, Action, RecordID, NewValues, ChangedBy)
        VALUES (%s, %s, %s, %s, %s)
        """
        
        # Single transaction for insert and audit log
        conn = db._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(
                    insert_sql,
                    (request_type, priority, people_count, citizen_id, disaster_id, location, lat, lng, description)
                )
                req_id = cursor.lastrowid
                
                # Fetch actual priority stored (in case trigger escalated it)
                cursor.execute("SELECT Priority FROM EMERGENCY_REQUEST WHERE RequestID = %s", (req_id,))
                stored_row = cursor.fetchone()
                effective_priority = stored_row["Priority"] if stored_row else priority

                audit_data = json.dumps({
                    "RequestType": request_type,
                    "Priority": effective_priority,
                    "PeopleCount": people_count,
                    "DisasterID": disaster_id
                })
                cursor.execute(
                    audit_sql,
                    ("EMERGENCY_REQUEST", "INSERT", str(req_id), audit_data, f"CITIZEN_{citizen_id}")
                )
            conn.commit()
            return req_id
        except Exception as e:
            conn.rollback()
            db._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

    @staticmethod
    def list_requests(
        status: Optional[str] = None,
        priority: Optional[str] = None,
        disaster_id: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        sql = """
        SELECT er.RequestID, er.RequestType, er.Priority, er.PeopleCount, er.Status,
               er.Location, er.Latitude, er.Longitude, er.Description, er.CreatedAt, er.ResolvedAt,
               c.CitizenID, u.Name AS CitizenName, u.Phone AS CitizenPhone, c.EmergencyContact,
               d.DisasterID, d.DisasterType, d.Location AS DisasterLocation, d.Severity AS DisasterSeverity, d.PhotoPath,
               rt.RescueTeamID, rt.TeamName, rt.Specialization AS TeamSpecialization, rt.Status AS TeamStatus
        FROM EMERGENCY_REQUEST er
        JOIN CITIZEN c ON er.CitizenID = c.CitizenID
        JOIN USER u ON c.CitizenID = u.UserID
        JOIN DISASTER d ON er.DisasterID = d.DisasterID
        LEFT JOIN RESCUE_TEAM rt ON er.RescueTeamID = rt.RescueTeamID
        WHERE 1=1
        """
        params = []
        if status:
            sql += " AND er.Status = %s"
            params.append(status)
        if priority:
            sql += " AND er.Priority = %s"
            params.append(priority)
        if disaster_id:
            sql += " AND er.DisasterID = %s"
            params.append(disaster_id)

        sql += """
        ORDER BY 
            CASE er.Status WHEN 'pending' THEN 1 WHEN 'assigned' THEN 2 WHEN 'en_route' THEN 3 ELSE 4 END,
            CASE er.Priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
            er.CreatedAt DESC
        """
        return db.execute_query(sql, tuple(params))

    @staticmethod
    def get_citizen_timeline(citizen_id: int) -> List[Dict[str, Any]]:
        sql = """
        SELECT er.RequestID, er.RequestType, er.Priority, er.PeopleCount, er.Status,
               er.Location, er.Description, er.CreatedAt, er.ResolvedAt,
               d.DisasterType, d.Location AS DisasterLocation,
               rt.TeamName, rt.Specialization, rt.Status AS TeamStatus
        FROM EMERGENCY_REQUEST er
        JOIN DISASTER d ON er.DisasterID = d.DisasterID
        LEFT JOIN RESCUE_TEAM rt ON er.RescueTeamID = rt.RescueTeamID
        WHERE er.CitizenID = %s
        ORDER BY er.CreatedAt DESC
        """
        return db.execute_query(sql, (citizen_id,))

    @staticmethod
    def get_team_queue(team_id: int) -> List[Dict[str, Any]]:
        sql = """
        SELECT er.RequestID, er.RequestType, er.Priority, er.PeopleCount, er.Status,
               er.Location, er.Latitude, er.Longitude, er.Description, er.CreatedAt,
               u.Name AS CitizenName, u.Phone AS CitizenPhone, c.EmergencyContact,
               d.DisasterType, d.Location AS DisasterLocation, d.Severity AS DisasterSeverity, d.PhotoPath
        FROM EMERGENCY_REQUEST er
        JOIN CITIZEN c ON er.CitizenID = c.CitizenID
        JOIN USER u ON c.CitizenID = u.UserID
        JOIN DISASTER d ON er.DisasterID = d.DisasterID
        WHERE er.RescueTeamID = %s AND er.Status IN ('assigned', 'en_route')
        ORDER BY 
            CASE er.Priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 ELSE 3 END,
            er.CreatedAt ASC
        """
        return db.execute_query(sql, (team_id,))

    @staticmethod
    def assign_rescue_team(request_id: int, team_id: int, assigned_by: str) -> Dict[str, Any]:
        return db.sp_assign_rescue_team(request_id, team_id, assigned_by)

    @staticmethod
    def close_emergency_request(request_id: int, closed_by: str) -> Dict[str, Any]:
        return db.sp_close_request(request_id, closed_by)

    @staticmethod
    def update_status(request_id: int, new_status: str) -> None:
        db.execute_write(
            "UPDATE EMERGENCY_REQUEST SET Status = %s WHERE RequestID = %s",
            (new_status, request_id)
        )

    @staticmethod
    def get_pending_critical_view() -> List[Dict[str, Any]]:
        return db.execute_query("SELECT * FROM v_pending_critical_requests")
