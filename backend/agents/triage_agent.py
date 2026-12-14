import re
import json
from typing import Dict, Any, Optional
from backend.agents.agent_base import BaseAIAgent
from backend.agents.llm import gemini_generate

ALLOWED_REQUEST_TYPES = ["Evacuation", "Medical Emergency", "Food & Water", "Search & Rescue", "Shelter Required"]
ALLOWED_PRIORITIES = ["low", "medium", "high", "critical"]

class TriageAgent(BaseAIAgent):
    def __init__(self):
        super().__init__(name="TriageAgent", role="Citizen & Admin Emergency Triage")

    def process_sos(self, text: str, user_location: str = "", acting_user: str = "CITIZEN") -> Dict[str, Any]:
        """
        Parses unstructured emergency SOS text and extracts RequestType, PeopleCount, Priority,
        and matches with active disasters in the database.
        Uses Gemini JSON mode if configured, falling back to deterministic keyword rules.
        """
        sql_used = "SELECT DisasterID, DisasterType, Location, State, Severity FROM DISASTER WHERE Status = 'active'"
        active_disasters = self.execute_grounded_sql(sql_used)
        data_used = [{"tool": "get_active_disasters", "sql": sql_used, "records": len(active_disasters)}]

        # 1. Match active disaster based on location/context
        matched_disaster = None
        combined_text = f"{text} {user_location}".lower()
        for d in active_disasters:
            loc_words = [w.lower() for w in re.split(r'[\s,]+', f"{d['Location']} {d['State']}")]
            if any(w in combined_text for w in loc_words if len(w) > 3):
                matched_disaster = d
                break
        if not matched_disaster and active_disasters:
            matched_disaster = active_disasters[0]

        # 2. Try Gemini LLM extraction first
        llm_prompt = (
            f"You are an emergency response triage AI. Analyze the following emergency SOS message.\n"
            f"SOS Text: \"{text}\"\n"
            f"Location Context: \"{user_location}\"\n"
            f"Output a valid JSON object strictly matching this schema:\n"
            f"{{\n"
            f"  \"request_type\": one of {ALLOWED_REQUEST_TYPES},\n"
            f"  \"people_count\": integer >= 1,\n"
            f"  \"priority\": one of {ALLOWED_PRIORITIES},\n"
            f"  \"reason\": \"brief explanation\"\n"
            f"}}\n"
            f"Respond ONLY with the raw JSON object."
        )

        gemini_response = gemini_generate(llm_prompt, json_mode=True)
        mode = "rules"
        parsed = None

        if gemini_response:
            try:
                data = json.loads(gemini_response)
                req_t = data.get("request_type")
                pri = data.get("priority")
                cnt = data.get("people_count")
                if req_t in ALLOWED_REQUEST_TYPES and pri in ALLOWED_PRIORITIES and isinstance(cnt, int) and cnt >= 1:
                    parsed = {
                        "request_type": req_t,
                        "people_count": cnt,
                        "priority": pri,
                        "reasoning": data.get("reason", "Parsed via Gemini emergency model.")
                    }
                    mode = "gemini"
            except Exception:
                parsed = None

        # 3. Fallback to grounded deterministic rules
        if not parsed:
            # Detect People Count
            people_count = 1
            num_patterns = [
                r'(\d+)\s*(?:people|persons|family members|seniors|children|elderly|adults|members|stranded)',
                r'(?:family of|group of)\s*(\d+)',
                r'(\d+)\s*(?:of us|trapped)'
            ]
            for pat in num_patterns:
                m = re.search(pat, text, re.IGNORECASE)
                if m:
                    people_count = int(m.group(1))
                    break
            
            word_map = {"two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "dozen": 12}
            for word, val in word_map.items():
                if re.search(rf'\b{word}\s*(?:people|persons|family members|seniors|children|elderly)', text, re.IGNORECASE):
                    people_count = val
                    break

            # Detect Request Type
            lower_sos = text.lower()
            if any(w in lower_sos for w in ["heart", "breath", "bleed", "fracture", "doctor", "ambulance", "medicine", "injured", "hospital", "snakebite", "diabetic", "infant"]):
                req_type = "Medical Emergency"
            elif any(w in lower_sos for w in ["evacuate", "boat", "submerged", "rising water", "swept", "island", "cut off", "stranded"]):
                req_type = "Evacuation"
            elif any(w in lower_sos for w in ["food", "water", "hungry", "starving", "thirst", "rations", "drinking water"]):
                req_type = "Food & Water"
            elif any(w in lower_sos for w in ["shelter", "homeless", "cracked house", "roof blown", "nowhere to go"]):
                req_type = "Shelter Required"
            else:
                req_type = "Search & Rescue"

            # Detect Priority
            if any(w in lower_sos for w in ["critical", "dying", "immediate", "drowning", "unconscious", "heart attack", "collapsed building", "severed"]):
                priority = "critical"
            elif people_count >= 10 or any(w in lower_sos for w in ["trapped", "urgent", "rising water", "infants", "senior citizen"]):
                priority = "high"
            elif any(w in lower_sos for w in ["need food", "need water", "rations", "blanket", "dry clothes"]):
                priority = "medium"
            else:
                priority = "medium"

            parsed = {
                "request_type": req_type,
                "people_count": people_count,
                "priority": priority,
                "reasoning": f"Parsed using keyword triage heuristics (type: {req_type}, size: {people_count})."
            }

        response = {
            "mode": mode,
            "data_used": data_used,
            "matched_disaster": matched_disaster,
            "extracted": parsed
        }
        self.log_agent_action("TRIAGE_EVALUATION", response, user_identity=acting_user)
        return response
