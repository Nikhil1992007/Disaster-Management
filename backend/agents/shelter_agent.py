from typing import Dict, Any, List, Optional
from backend.agents.agent_base import BaseAIAgent
from backend.agents.llm import gemini_generate
from backend.database import db

KNOWN_CITIES = {
    "chiplun": (17.5323, 73.5186),
    "ratnagiri": (16.9902, 73.3120),
    "mumbai": (19.0760, 72.8777),
    "pune": (18.5204, 73.8567),
    "wayanad": (11.6854, 76.1320),
    "meppadi": (11.5513, 76.1264),
    "chooralmala": (11.5300, 76.1400),
    "guwahati": (26.1445, 91.7362),
    "barpeta": (26.3216, 91.0064),
    "silchar": (24.8333, 92.7789),
    "joshimath": (30.5564, 79.5664),
    "chamoli": (30.4100, 79.3200),
    "uttarkashi": (30.7268, 78.4354),
    "kerala": (10.8505, 76.2711),
    "assam": (26.2006, 92.9376),
    "uttarakhand": (30.0668, 79.0193),
    "maharashtra": (19.7515, 75.7139)
}

class ShelterAllocationAgent(BaseAIAgent):
    def __init__(self):
        super().__init__(name="ShelterAllocationAgent", role="Relief Logistics & Shelter Coordinator")

    def find_nearest_shelters(
        self,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        city_name: Optional[str] = None,
        acting_user: str = "CITIZEN"
    ) -> Dict[str, Any]:
        """
        Executes a pure SQL query using the Haversine distance formula to find the 3 nearest open
        shelters with available capacity relative to the user's GPS coordinates or typed city.
        Works 100% offline; if GEMINI_API_KEY is configured, phrases the answer.
        """
        # 1. Resolve coordinates
        resolved_city = None
        if latitude is None or longitude is None:
            if city_name:
                clean_city = city_name.strip().lower()
                for key, coords in KNOWN_CITIES.items():
                    if key in clean_city or clean_city in key:
                        latitude, longitude = coords
                        resolved_city = key.title()
                        break
            
            # If still None, search database for matching location
            if latitude is None and city_name:
                sh_match = db.execute_one(
                    "SELECT Latitude, Longitude, Location FROM SHELTER WHERE (Location LIKE %s OR State LIKE %s) AND Latitude IS NOT NULL LIMIT 1",
                    (f"%{city_name}%", f"%{city_name}%")
                )
                if sh_match:
                    latitude = float(sh_match["Latitude"])
                    longitude = float(sh_match["Longitude"])
                    resolved_city = sh_match["Location"]

            # Fallback default: Chiplun, Maharashtra
            if latitude is None or longitude is None:
                latitude, longitude = KNOWN_CITIES["chiplun"]
                resolved_city = "Chiplun (Default Emergency Focal Point)"

        # 2. Haversine SQL Query
        haversine_sql = """
        SELECT 
            s.ShelterID,
            s.ShelterName,
            s.Location,
            s.State,
            s.Capacity,
            s.Occupancy AS RecordedOccupancy,
            (s.Capacity - s.Occupancy) AS AvailableSlots,
            s.Facilities,
            s.Resources,
            s.ContactPhone,
            s.Latitude,
            s.Longitude,
            u.Name AS ManagerName,
            ROUND(
                6371 * 2 * ASIN(
                    SQRT(
                        POWER(SIN(RADIANS((s.Latitude - %s) / 2)), 2) +
                        COS(RADIANS(%s)) * COS(RADIANS(s.Latitude)) *
                        POWER(SIN(RADIANS((s.Longitude - %s) / 2)), 2)
                    )
                ), 1
            ) AS DistanceKm
        FROM SHELTER s
        JOIN SHELTER_MANAGER sm ON s.ManagerID = sm.ManagerID
        JOIN USER u ON sm.ManagerID = u.UserID
        WHERE s.Status = 'open'
          AND (s.Capacity - s.Occupancy) > 0
          AND s.Latitude IS NOT NULL
          AND s.Longitude IS NOT NULL
        ORDER BY DistanceKm ASC
        LIMIT 3
        """
        shelters = self.execute_grounded_sql(haversine_sql, (latitude, latitude, longitude))

        # Convert Decimal values to float for JSON serialization
        for s in shelters:
            if s.get("Latitude") is not None:
                s["Latitude"] = float(s["Latitude"])
            if s.get("Longitude") is not None:
                s["Longitude"] = float(s["Longitude"])
            if s.get("DistanceKm") is not None:
                s["DistanceKm"] = float(s["DistanceKm"])

        data_used = [{
            "tool": "haversine_nearest_shelter_sql",
            "sql": haversine_sql.strip(),
            "origin_lat": latitude,
            "origin_lng": longitude,
            "shelters_found": len(shelters)
        }]

        # 3. Phrasing (Rule-based or Gemini-phrased if configured)
        shelter_lines = []
        for i, s in enumerate(shelters, 1):
            shelter_lines.append(
                f"{i}. **{s['ShelterName']}** in {s['Location']}, {s['State']}\n"
                f"   - **Distance:** {s['DistanceKm']} km away\n"
                f"   - **Available Beds:** {s['AvailableSlots']} of {s['Capacity']}\n"
                f"   - **Facilities:** {s['Facilities']}\n"
                f"   - **Manager Contact:** {s['ManagerName']} ({s['ContactPhone']})"
            )

        grounded_facts = "\n".join(shelter_lines) if shelter_lines else "No open shelters with free capacity found nearby."

        mode = "rules"
        phrased_answer = None

        # Call Gemini if available
        llm_prompt = (
            f"You are the official Smart Disaster Management assistant for India.\n"
            f"User Location: Latitude {latitude}, Longitude {longitude} ({resolved_city or 'GPS Coordinates'})\n"
            f"Nearest Open Shelters Computed via SQL Haversine Formula:\n{grounded_facts}\n\n"
            f"Provide a clear, reassuring, and concise response to the citizen guiding them to these shelters. "
            f"Use ONLY the facts above (shelter names, distances, beds, facilities, and phone numbers). Do NOT invent details. "
            f"Remind them to call 112 if they need immediate rescue."
        )
        gemini_res = gemini_generate(llm_prompt, json_mode=False)
        if gemini_res:
            phrased_answer = gemini_res
            mode = "gemini"
        else:
            phrased_answer = (
                f"### Nearest Verified Emergency Shelters\n"
                f"*Coordinates: {latitude:.4f}, {longitude:.4f} {f'({resolved_city})' if resolved_city else ''}*\n\n"
                f"{grounded_facts}\n\n"
                f"🚨 *For immediate emergency evacuation or rescue assistance, call **112** (National Emergency) or **1078**.*"
            )

        response = {
            "mode": mode,
            "origin": {
                "latitude": latitude,
                "longitude": longitude,
                "city": resolved_city
            },
            "shelters": shelters,
            "nearest_shelters": shelters,
            "count": len(shelters),
            "message": phrased_answer,
            "formatted_answer": phrased_answer,
            "data_used": data_used
        }
        self.log_agent_action("NEAREST_SHELTER_LOOKUP", {"origin_lat": latitude, "origin_lng": longitude, "mode": mode}, user_identity=acting_user)
        return response

    def recommend_shelter_for_victim(self, disaster_id: int, victim_id: int, acting_user: str = "SHELTER_MGR") -> Dict[str, Any]:
        """
        Recommends the best shelter for a specific victim based on victim's age, medical condition,
        and live shelter capacity and facilities from v_shelter_availability.
        """
        # 1. Fetch victim details
        victim_sql = """
        SELECT v.DisasterID, v.VictimID, v.Name, v.Age, v.Gender, v.ConditionStatus, v.RescueStatus,
               d.DisasterType, d.Location AS DisasterLocation, d.State
        FROM VICTIM v
        JOIN DISASTER d ON v.DisasterID = d.DisasterID
        WHERE v.DisasterID = %s AND v.VictimID = %s
        """
        victim_rows = self.execute_grounded_sql(victim_sql, (disaster_id, victim_id))
        if not victim_rows:
            raise ValueError(f"Victim record #{disaster_id}-{victim_id} not found.")
        victim = victim_rows[0]

        # 2. Query shelter availability view
        shelters_sql = """
        SELECT ShelterID, ShelterName, Location, State, Capacity, RecordedOccupancy,
               ComputedLiveOccupancy, AvailableSlots, OccupancyPercentage,
               ShelterStatus, ManagerName, ContactPhone, Facilities, Resources
        FROM v_shelter_availability
        WHERE ShelterStatus = 'open' AND AvailableSlots > 0
        ORDER BY AvailableSlots DESC
        """
        open_shelters = self.execute_grounded_sql(shelters_sql)

        if not open_shelters:
            return {
                "mode": "rules",
                "victim": victim,
                "recommended_shelter": None,
                "reasoning": "All registered shelters in the zone are at 100% capacity or closed. Immediate authorization required to deploy pre-fab temporary camp units.",
                "data_used": [{"tool": "v_shelter_availability", "sql": shelters_sql, "results": 0}],
                "action_ready": False
            }

        # 3. Score candidate shelters
        scored = []
        for s in open_shelters:
            score = 0
            reasons = []

            # Proximity match by State
            if s["State"] == victim["State"]:
                score += 50
                reasons.append(f"Located in same state ({s['State']})")
            else:
                score += 10

            # Condition matching
            facil = (s["Facilities"] or "").lower()
            if victim["ConditionStatus"] in ("Critical", "Minor Injuries"):
                if "medical" in facil or "hospital" in facil or "trauma" in facil:
                    score += 40
                    reasons.append("Equipped with on-site medical post / trauma unit")

            if victim["Age"] < 12 or victim["Age"] > 65:
                if "pediatric" in facil or "community kitchen" in facil or "heating" in facil:
                    score += 30
                    reasons.append("Vulnerable age group facilities present")

            # Capacity margin
            score += min(s["AvailableSlots"], 30)
            reasons.append(f"{s['AvailableSlots']} available slots ({100 - s['OccupancyPercentage']:.1f}% spare)")

            scored.append({
                "shelter": s,
                "score": score,
                "reasons": reasons
            })

        scored.sort(key=lambda x: x["score"], reverse=True)
        best = scored[0]
        rec = best["shelter"]

        explanation = (
            f"Allocated {rec['ShelterName']} (Shelter #{rec['ShelterID']}) in {rec['Location']} with match score {best['score']}. "
            f"Rationale: {'; '.join(best['reasons'])}. Managed by {rec['ManagerName']} ({rec['ContactPhone']})."
        )

        result = {
            "mode": "rules",
            "victim": victim,
            "recommended_shelter": rec,
            "alternatives": [item["shelter"] for item in scored[1:3]],
            "reasoning": explanation,
            "data_used": [
                {"tool": "victim_sql", "sql": victim_sql, "params": f"{disaster_id}, {victim_id}"},
                {"tool": "v_shelter_availability", "sql": shelters_sql, "candidates_checked": len(open_shelters)}
            ],
            "action_ready": True,
            "stored_procedure_to_call": "sp_admit_victim_to_shelter",
            "procedure_arguments": {
                "p_disaster_id": disaster_id,
                "p_victim_id": victim_id,
                "p_shelter_id": rec["ShelterID"]
            }
        }
        self.log_agent_action("SHELTER_ALLOCATION_RECOMMENDATION", {"victim_id": victim_id, "shelter_id": rec["ShelterID"]}, user_identity=acting_user)
        return result
