from typing import Dict, Any, List
from backend.agents.agent_base import BaseAIAgent
from backend.database import db

class DispatchAgent(BaseAIAgent):
    def __init__(self):
        super().__init__(name="DispatchAgent", role="Command Center Tactical Dispatcher")

    def recommend_team_for_request(self, request_id: int, acting_user: str = "DISPATCH_AGENT") -> Dict[str, Any]:
        """
        Analyzes a pending emergency request, inspects all rescue teams' current operational workload,
        equipment, and specialization, and recommends the optimal team with grounding transparency.
        """
        req_sql = """
        SELECT er.RequestID, er.RequestType, er.Priority, er.PeopleCount, er.Location, er.Description,
               d.DisasterID, d.DisasterType, d.Severity AS DisasterSeverity, d.State
        FROM EMERGENCY_REQUEST er
        JOIN DISASTER d ON er.DisasterID = d.DisasterID
        WHERE er.RequestID = %s
        """
        request = self.execute_grounded_sql(req_sql, (request_id,))
        if not request:
            raise ValueError(f"Emergency request #{request_id} not found.")
        request = request[0]

        # Grounded search for candidate teams
        teams_sql = """
        SELECT rt.RescueTeamID, rt.TeamName, rt.Specialization, rt.MembersCount,
               rt.Equipment, rt.Status, rt.CurrentBaseLocation, u.Name AS LeaderName, u.Phone AS LeaderPhone,
               (SELECT COUNT(*) FROM EMERGENCY_REQUEST er2 WHERE er2.RescueTeamID = rt.RescueTeamID AND er2.Status = 'resolved') AS CompletedMissions,
               (SELECT COUNT(*) FROM EMERGENCY_REQUEST er3 WHERE er3.RescueTeamID = rt.RescueTeamID AND er3.Status IN ('assigned', 'en_route')) AS ActiveMissions
        FROM RESCUE_TEAM rt
        JOIN USER u ON rt.LeaderUserID = u.UserID
        WHERE rt.Status = 'available'
        ORDER BY rt.MembersCount DESC
        """
        available_teams = self.execute_grounded_sql(teams_sql)

        if not available_teams:
            return {
                "mode": "rules",
                "request": request,
                "recommended_team": None,
                "reasoning": "Zero available rescue teams in the pool. All units are currently deployed or offline. Recommend escalating to neighboring state SDRF or NDRF HQ.",
                "data_used": [{"tool": "teams_sql", "sql": teams_sql, "results_found": 0}],
                "action_ready": False
            }

        # Scoring candidate teams based on specialization alignment and equipment match
        req_type = request["RequestType"]
        scored_teams = []
        for team in available_teams:
            score = 0
            reasons = []
            spec = team["Specialization"]

            if req_type in ("Search & Rescue", "Evacuation"):
                if spec in ("Water Rescue", "Collapse Search & Rescue"):
                    score += 40
                    reasons.append(f"Primary tactical fit for {spec}")
                elif spec == "High Altitude" and request["State"] == "Uttarakhand":
                    score += 45
                    reasons.append("High altitude alpine terrain specialist")
            elif req_type == "Medical Emergency":
                if spec == "Medical First Response":
                    score += 50
                    reasons.append("Certified medical first responder team")
                else:
                    score += 20
            elif req_type in ("Food & Water", "Shelter Needed"):
                score += 30
                reasons.append("General evacuation & logistics capable")

            # Bonus for team capacity and clean workload
            score += min(team["MembersCount"], 30)
            if team["ActiveMissions"] == 0:
                score += 15
                reasons.append("Zero active workload (100% idle capacity)")

            scored_teams.append({
                "team": team,
                "score": score,
                "match_reasons": reasons
            })

        scored_teams.sort(key=lambda x: x["score"], reverse=True)
        best = scored_teams[0]
        rec_team = best["team"]

        explanation = (
            f"Recommended {rec_team['TeamName']} (Team #{rec_team['RescueTeamID']}) with score {best['score']}. "
            f"Key factors: {', '.join(best['match_reasons'])}. "
            f"Equipped with: {rec_team['Equipment']} at base {rec_team['CurrentBaseLocation']}."
        )

        result = {
            "mode": "rules",
            "request_id": request_id,
            "request_details": request,
            "recommended_team": rec_team,
            "alternative_candidates": [st["team"] for st in scored_teams[1:3]],
            "reasoning": explanation,
            "data_used": [
                {"tool": "req_sql", "sql": req_sql, "params": f"request_id={request_id}"},
                {"tool": "teams_sql", "sql": teams_sql, "teams_evaluated": len(available_teams)}
            ],
            "action_ready": True,
            "stored_procedure_to_call": "sp_assign_rescue_team",
            "procedure_arguments": {
                "p_request_id": request_id,
                "p_team_id": rec_team["RescueTeamID"]
            }
        }
        self.log_agent_action("TACTICAL_DISPATCH_RECOMMENDATION", {"request_id": request_id, "team_id": rec_team["RescueTeamID"]}, user_identity=acting_user)
        return result

