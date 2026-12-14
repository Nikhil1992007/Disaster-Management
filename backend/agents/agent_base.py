import json
import logging
from typing import Dict, Any, List, Optional
from backend.config import settings
from backend.database import db

logger = logging.getLogger("SDMERS_AI")

class BaseAIAgent:
    """Base class for all grounded AI agents with tool execution and fallback support."""
    
    def __init__(self, name: str, role: str):
        self.name = name
        self.role = role

    def log_agent_action(self, action: str, details: Dict[str, Any], user_identity: str = "AI_AGENT"):
        """Logs all agent actions or recommended proposals to AUDIT_LOG with the real acting user."""
        try:
            db.execute_write(
                "INSERT INTO AUDIT_LOG (TableName, Action, RecordID, NewValues, ChangedBy) VALUES (%s, %s, %s, %s, %s)",
                ("AI_AGENT_ACTION", "INSERT", self.name, json.dumps(details), user_identity)
            )
        except Exception as e:
            logger.warning("Could not write agent action to audit log: %s", e)

    def execute_grounded_sql(self, sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
        """Executes a strictly read-only parameterized query on the read-only MySQL pool."""
        return db.execute_query(sql, params, readonly_user=True)
