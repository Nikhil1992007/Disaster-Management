import re
import json
from typing import Dict, Any, List, Optional
from backend.agents.agent_base import BaseAIAgent
from backend.agents.llm import gemini_generate
from backend.agents.shelter_agent import ShelterAllocationAgent, KNOWN_CITIES

class CitizenChatAssistant(BaseAIAgent):
    def __init__(self):
        super().__init__(name="CitizenChatAssistant", role="Multilingual Public Disaster Assistant")
        self.shelter_agent = ShelterAllocationAgent()

    def detect_language(self, message: str) -> str:
        devanagari = bool(re.search(r'[\u0900-\u097F]', message))
        if devanagari:
            if any(w in message for w in ["आहे", "कुठे", "मदत", "कशी", "करावी", "सांगा", "माझे", "आश्रय", "माहिती", "नमस्कार", "शिबिर", "निवारा"]):
                return "mr"
            return "hi"
        lower = message.lower()
        if any(w in lower for w in ["kothe", "ahe", "madat", "sang", "maza", "kuthe", "shibir", "nivara"]):
            return "mr"
        if any(w in lower for w in ["kahan", "madad", "kripya", "batao", "mera", "chahiye", "kaha"]):
            return "hi"
        return "en"

    def chat(self, message: str, user_id: Optional[int] = None, user_role: str = "citizen") -> Dict[str, Any]:
        lang = self.detect_language(message)
        clean_msg = message.lower()
        data_used = []
        emergency_contacts = {
            "National Emergency": "112",
            "NDRF Helpline": "+91-11-24363260",
            "Disaster Helpline": "1078"
        }
        sql_facts = []
        shelters_found = []
        reply_override = None

        # 1. Query: Status of citizen's emergency request
        if any(w in clean_msg for w in [
            "status", "my request", "request id", "kiti vel", "meri request", 
            "स्थिति", "स्टेटस", "माझी विनंती", "विनंतीची स्थिती", "मदतीची स्थिती"
        ]):
            if user_id:
                sql = """
                SELECT er.RequestID, er.RequestType, er.Priority, er.Status, er.PeopleCount,
                       er.CreatedAt, rt.TeamName, rt.Status AS TeamStatus, u.Phone AS LeaderPhone
                FROM EMERGENCY_REQUEST er
                LEFT JOIN RESCUE_TEAM rt ON er.RescueTeamID = rt.RescueTeamID
                LEFT JOIN USER u ON rt.LeaderUserID = u.UserID
                WHERE er.CitizenID = %s
                ORDER BY er.CreatedAt DESC LIMIT 1
                """
                req = self.execute_grounded_sql(sql, (int(user_id),))
                data_used.append({"tool": "get_citizen_request", "sql": sql, "records": len(req)})
                if req:
                    r = req[0]
                    team_info = f"Assigned Team: {r['TeamName']} ({r['LeaderPhone'] or 'Contact Control Room'})" if r.get('TeamName') else "Assigned Team: Pending tactical dispatch"
                    sql_facts.append(
                        f"Your Emergency Request #{r['RequestID']} ({r['RequestType']}): Status is '{r['Status'].upper()}', "
                        f"Priority: '{r['Priority'].upper()}', People requiring aid: {r['PeopleCount']}. {team_info}."
                    )
                else:
                    sql_facts.append("No active emergency SOS requests found under your registered citizen account.")
            else:
                sql_facts.append("Please log in as a citizen to track your specific emergency SOS requests.")

        # 2. Query: Shelters / safe locations / camps
        elif any(w in clean_msg for w in [
            "shelter", "nearest", "safe place", "kothe", "kahan", "kaha", "ashray", "camp",
            "निवारा", "आश्रय", "कॅम्प", "शिबिर", "shibir", "relief camp", "safe zone", 
            "बेड", "खाट", "शेल्टर", "राहत", "नजदीक", "नजदीकी"
        ]):
            # Detect if a known city was mentioned
            detected_city = None
            for city_key in KNOWN_CITIES.keys():
                if city_key in clean_msg:
                    detected_city = city_key
                    break

            # Execute Haversine-based nearest shelter lookup via ShelterAllocationAgent
            shelter_res = self.shelter_agent.find_nearest_shelters(
                city_name=detected_city,
                acting_user=f"CITIZEN_{user_id or 'ANON'}"
            )
            data_used.extend(shelter_res.get("data_used", []))
            shelters_found = shelter_res.get("shelters", [])

            if shelters_found:
                city_label = detected_city.title() if detected_city else "Chiplun (Current Operational Sector)"
                
                # Format grounded facts for LLM / fallback
                lines = []
                for idx, s in enumerate(shelters_found, 1):
                    lines.append(
                        f"{idx}. {s['ShelterName']} at {s['Location']}, {s['State']}: "
                        f"{s['DistanceKm']} km away, {s['AvailableSlots']} free beds of {s['Capacity']}. "
                        f"Facilities: {s['Facilities']}. Contact: {s['ManagerName']} ({s['ContactPhone']})."
                    )
                sql_facts.append(f"Nearest verified emergency shelters relative to {city_label}: {' '.join(lines)}")

                # Multilingual deterministic response if Gemini is offline
                if lang == "mr":
                    mr_lines = []
                    for idx, s in enumerate(shelters_found, 1):
                        mr_lines.append(
                            f"{idx}. **{s['ShelterName']}** — {s['Location']}, {s['State']}\n"
                            f"   • **अंतर:** {s['DistanceKm']} किमी\n"
                            f"   • **उपलब्ध खाटा:** {s['AvailableSlots']} (एकूण क्षमता: {s['Capacity']})\n"
                            f"   • **सुविधा:** {s['Facilities']}\n"
                            f"   • **व्यवस्थापक संपर्क:** {s['ManagerName']} ({s['ContactPhone']})"
                        )
                    reply_override = (
                        f"### 🏥 जवळची अधिकृत आपत्कालीन मदत शिबिरे\n"
                        f"*परिसर: **{city_label}***\n\n"
                        + "\n\n".join(mr_lines) +
                        f"\n\n🚨 *तातडीच्या मदतीसाठी थेट राष्ट्रीय आपत्कालीन क्रमांक **112** किंवा **1078** वर कॉल करा.*"
                    )
                elif lang == "hi":
                    hi_lines = []
                    for idx, s in enumerate(shelters_found, 1):
                        hi_lines.append(
                            f"{idx}. **{s['ShelterName']}** — {s['Location']}, {s['State']}\n"
                            f"   • **दूरी:** {s['DistanceKm']} किमी\n"
                            f"   • **उपलब्ध बिस्तर:** {s['AvailableSlots']} (कुल क्षमता: {s['Capacity']})\n"
                            f"   • **सुविधाएं:** {s['Facilities']}\n"
                            f"   • **प्रबंधक संपर्क:** {s['ManagerName']} ({s['ContactPhone']})"
                        )
                    reply_override = (
                        f"### 🏥 नजदीकी सत्यापित आपातकालीन राहत शिविर\n"
                        f"*क्षेत्र: **{city_label}***\n\n"
                        + "\n\n".join(hi_lines) +
                        f"\n\n🚨 *जीवन रक्षक आपातकाल के लिए कृपया सीधे राष्ट्रीय हेल्पलाइन **112** या **1078** पर संपर्क करें।*"
                    )
                else:
                    en_lines = []
                    for idx, s in enumerate(shelters_found, 1):
                        en_lines.append(
                            f"{idx}. **{s['ShelterName']}** — {s['Location']}, {s['State']}\n"
                            f"   • **Distance:** {s['DistanceKm']} km away\n"
                            f"   • **Available Beds:** {s['AvailableSlots']} free (Total: {s['Capacity']})\n"
                            f"   • **Facilities:** {s['Facilities']}\n"
                            f"   • **Shelter Manager:** {s['ManagerName']} ({s['ContactPhone']})"
                        )
                    reply_override = (
                        f"### 🏥 Nearest Verified Emergency Relief Shelters\n"
                        f"*Location Sector: **{city_label}***\n\n"
                        + "\n\n".join(en_lines) +
                        f"\n\n🚨 *For immediate emergency evacuation or rescue assistance, call **112** (National Emergency) or **1078**.*"
                    )
            else:
                sql_facts.append("All immediate municipal shelters in this sector are currently operating at maximum capacity. State relief camps are opening shortly.")

        # 3. Query: General active disaster information
        else:
            sql = "SELECT DisasterType, Location, State, Severity FROM DISASTER WHERE Status = 'active' LIMIT 3"
            disasters = self.execute_grounded_sql(sql)
            data_used.append({"tool": "get_active_disasters", "sql": sql, "records": len(disasters)})
            if disasters:
                disaster_strs = [f"{d['DisasterType']} in {d['Location']}, {d['State']} (Severity: {d['Severity'].upper()})" for d in disasters]
                sql_facts.append(f"Current active disaster zones: {'; '.join(disaster_strs)}.")
            else:
                sql_facts.append("No active disaster alerts currently declared in the state system.")

        grounded_context = " ".join(sql_facts)

        # Try Gemini multilingual phrasing if configured and reachable
        mode = "rules"
        reply = None

        target_lang = "Marathi" if lang == "mr" else "Hindi" if lang == "hi" else "English"
        llm_prompt = (
            f"You are the official Smart Disaster Management emergency assistant for India.\n"
            f"User Query: \"{message}\"\n"
            f"Verified Grounded Facts from SQL Database: \"{grounded_context}\"\n"
            f"Emergency Helplines: National Emergency: 112 | NDRF: +91-11-24363260 | Disaster Helpline: 1078.\n"
            f"Respond politely and clearly in {target_lang}. Use ONLY the facts provided above; do not make up facts. "
            f"Always remind the user of 112 / NDRF for life-threatening emergencies."
        )

        gemini_text = gemini_generate(llm_prompt, json_mode=False)
        if gemini_text:
            reply = gemini_text
            mode = "gemini"

        # Deterministic multilingual fallback if Gemini is not configured, forbidden, or offline
        if not reply:
            if reply_override:
                reply = reply_override
            elif lang == "mr":
                reply = (
                    f"{grounded_context}\n\n"
                    f"तातडीच्या मदतीसाठी थेट राष्ट्रीय आपत्कालीन क्रमांक **112** किंवा NDRF मदत केंद्र (+91-11-24363260) वर संपर्क साधा."
                )
            elif lang == "hi":
                reply = (
                    f"{grounded_context}\n\n"
                    f"जीवन रक्षक आपातकाल के लिए कृपया सीधे राष्ट्रीय हेल्पलाइन **112** या NDRF नियंत्रण कक्ष (+91-11-24363260) पर कॉल करें।"
                )
            else:
                reply = (
                    f"{grounded_context}\n\n"
                    f"For immediate life-threatening assistance, call **112** (National Emergency) or **1078** (Disaster Helpline)."
                )

        response = {
            "mode": mode,
            "language": lang,
            "reply": reply,
            "data_used": data_used,
            "shelters": shelters_found,
            "emergency_helplines": emergency_contacts
        }
        self.log_agent_action("CITIZEN_CHAT_INQUIRY", {"query": message, "mode": mode}, user_identity=f"USER_{user_id or 'ANON'}")
        return response
