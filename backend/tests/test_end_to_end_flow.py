import os
import io
import time
from fastapi.testclient import TestClient
from backend.main import app
from backend.database import db

def test_full_simplified_flow():
    client = TestClient(app)
    results = {}

    print("\n--- STARTING SIMPLIFIED FLOW END-TO-END TEST ---")

    # 1. Citizen Login
    print("\n[Step 1] Citizen Login (aarav.patil@gmail.com)...")
    res_login = client.post("/api/auth/login", json={
        "email": "aarav.patil@gmail.com",
        "password": "password123"
    })
    assert res_login.status_code == 200, f"Citizen login failed: {res_login.text}"
    citizen_token = res_login.json()["token"]
    citizen_user = res_login.json()["user"]
    print(f"  ✓ Citizen logged in as UserID {citizen_user['UserID']} ({citizen_user['Name']})")
    results["citizen_login"] = "PASS"

    # 2. Citizen Reports a Disaster with Photo Upload
    print("\n[Step 2] Citizen Reports Disaster with Photo Upload...")
    dummy_image = io.BytesIO(b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00\xff\xdb\x00C\x00\xff\xd9")
    report_data = {
        "disaster_type": "Flood",
        "severity": "critical",
        "location": "Khed Road, Chiplun Near Market",
        "state": "Maharashtra",
        "description": "Flash flood entered homes up to 10 feet. 5 people stranded on rooftop.",
        "latitude": 17.5323,
        "longitude": 73.5186
    }
    res_report = client.post(
        "/api/citizen/report-disaster",
        data=report_data,
        files={"photo": ("flood_chiplun.jpg", dummy_image, "image/jpeg")},
        headers={"Authorization": f"Bearer {citizen_token}"}
    )
    assert res_report.status_code == 200, f"Report disaster failed: {res_report.text}"
    report_json = res_report.json()
    new_disaster_id = report_json["disaster_id"]
    photo_path = report_json["photo_path"]
    assert new_disaster_id > 0
    assert photo_path and photo_path.startswith("/uploads/")
    
    # Check file exists on disk
    local_photo_file = photo_path.lstrip("/")
    assert os.path.exists(local_photo_file), f"Photo file not found on disk at {local_photo_file}"
    print(f"  ✓ Disaster #{new_disaster_id} created with PhotoPath '{photo_path}' (verified on disk: {os.path.getsize(local_photo_file)} bytes)")
    results["disaster_report_with_photo"] = "PASS"

    # 3. Citizen checks status of reported disasters
    print("\n[Step 3] Citizen checks 'My Reported Disasters'...")
    res_my_reports = client.get(
        "/api/citizen/my-reports",
        headers={"Authorization": f"Bearer {citizen_token}"}
    )
    assert res_my_reports.status_code == 200
    my_reports = res_my_reports.json()
    matching_disaster = next((d for d in my_reports if d["DisasterID"] == new_disaster_id), None)
    assert matching_disaster is not None
    assert matching_disaster["Status"] == "active"
    assert matching_disaster["PhotoPath"] == photo_path
    print(f"  ✓ Citizen sees newly reported Disaster #{new_disaster_id} with Status: {matching_disaster['Status']}")
    results["citizen_status_visibility"] = "PASS"

    # 4. Rescue Team sees newly reported disaster in real-time
    print("\n[Step 4] Rescue Team checks Active Disasters feed...")
    res_rescue_login = client.post("/api/auth/login", json={
        "email": "cmdt.verma@ndrf.gov.in",
        "password": "password123"
    })
    assert res_rescue_login.status_code == 200
    rescue_token = res_rescue_login.json()["token"]

    res_active = client.get(
        "/api/rescue/active-disasters",
        headers={"Authorization": f"Bearer {rescue_token}"}
    )
    assert res_active.status_code == 200
    active_disasters = res_active.json()
    rescue_matching = next((d for d in active_disasters if d["DisasterID"] == new_disaster_id), None)
    assert rescue_matching is not None
    assert rescue_matching["PhotoPath"] == photo_path
    assert rescue_matching["ReportedByPhone"] == "+919819234567"
    print(f"  ✓ Rescue team immediately sees Disaster #{new_disaster_id} in active feed with photo & reporter contact: {rescue_matching['ReportedByName']} ({rescue_matching['ReportedByPhone']})")
    results["rescue_realtime_visibility"] = "PASS"

    # 5. Shelter Manager sees newly reported disaster near shelter
    print("\n[Step 5] Shelter Manager checks Nearby Disasters...")
    res_shelter_login = client.post("/api/auth/login", json={
        "email": "rajesh.sawant@mcgm.gov.in",
        "password": "password123"
    })
    assert res_shelter_login.status_code == 200
    shelter_token = res_shelter_login.json()["token"]

    res_nearby = client.get(
        "/api/shelter/nearby-disasters",
        headers={"Authorization": f"Bearer {shelter_token}"}
    )
    assert res_nearby.status_code == 200
    nearby_disasters = res_nearby.json()
    shelter_matching = next((d for d in nearby_disasters if d["DisasterID"] == new_disaster_id), None)
    assert shelter_matching is not None
    distance_km = shelter_matching["DistanceKm"]
    assert distance_km is not None and distance_km < 5.0, f"Expected distance < 5 km, got {distance_km} km"
    print(f"  ✓ Shelter manager sees Disaster #{new_disaster_id} near shelter with Haversine distance: {distance_km} km!")
    results["shelter_nearby_disaster_visibility"] = "PASS"

    # 6. Nearest Shelter Agent Test (Chiplun)
    print("\n[Step 6] Nearest Shelter Agent (Haversine SQL calculation for Chiplun)...")
    res_nearest = client.post(
        "/api/agents/nearest-shelters",
        json={"latitude": 17.5323, "longitude": 73.5186},
        headers={"Authorization": f"Bearer {citizen_token}"}
    )
    assert res_nearest.status_code == 200
    nearest_data = res_nearest.json()
    shelters_returned = nearest_data["shelters"]
    assert len(shelters_returned) > 0, "No shelters returned"
    
    first_shelter = shelters_returned[0]
    print(f"  ✓ Nearest shelter found: {first_shelter['ShelterName']} ({first_shelter['DistanceKm']} km away)")
    print(f"    Available slots: {first_shelter['AvailableSlots']} of {first_shelter['Capacity']}")
    print(f"    Facilities: {first_shelter['Facilities'][:50]}...")
    print(f"    Contact: {first_shelter['ContactPhone']} (Manager: {first_shelter['ManagerName']})")
    
    # The closest shelter to Chiplun coordinates (17.5323, 73.5186) must be Chiplun Municipal High School Relief Camp (~0.4 km)
    assert "Chiplun" in first_shelter["ShelterName"]
    assert float(first_shelter["DistanceKm"]) < 1.0, f"Expected Chiplun shelter to be < 1.0 km, got {first_shelter['DistanceKm']}"
    
    # Second shelter should be Ratnagiri ZP Hall (~60 km)
    if len(shelters_returned) > 1:
        second_shelter = shelters_returned[1]
        print(f"  ✓ 2nd Nearest shelter: {second_shelter['ShelterName']} ({second_shelter['DistanceKm']} km away)")
        assert float(second_shelter["DistanceKm"]) > 30.0

    assert nearest_data["message"] is not None
    print(f"  ✓ Agent Response Mode: {nearest_data['mode']}")
    results["nearest_shelter_agent_haversine"] = "PASS"

    print("\n" + "="*60)
    print("ALL SIMPLIFIED FLOW TESTS PASSED SUCCESSFULLY (6/6)")
    print("="*60)
    assert len(results) == 6

if __name__ == "__main__":
    test_full_simplified_flow()
