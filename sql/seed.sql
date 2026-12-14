USE disaster_management;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE AUDIT_LOG;
TRUNCATE TABLE NGO_DONATION;
TRUNCATE TABLE EMERGENCY_REQUEST;
TRUNCATE TABLE VICTIM;
TRUNCATE TABLE SHELTER;
TRUNCATE TABLE RESCUE_TEAM;
TRUNCATE TABLE DISASTER;
TRUNCATE TABLE SHELTER_MANAGER;
TRUNCATE TABLE NGO;
TRUNCATE TABLE VOLUNTEER;
TRUNCATE TABLE CITIZEN;
TRUNCATE TABLE USER;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. USERS 

INSERT INTO USER (UserID, Name, Email, Phone, UserType, Password) VALUES
-- Admin
(1, 'State Control Room Admin', 'admin@disaster.gov.in', '+919820011223', 'admin', 'pbkdf2:sha256:276516c2dd86258f7409f699bbfd8355:ca2b1e60c0fa70a0fb60d5b6883ad7a3df1e312e2b3372a6457591ef7cfd6b21'),
-- Citizens
(2, 'Aarav Patil', 'aarav.patil@gmail.com', '+919819234567', 'citizen', 'pbkdf2:sha256:f5e0c5fd3c9b3e09759fd9373c150946:58821f40aae24751a8a921a339627c40cc6404703df0c2ca11a0ce304298d5fb'),
(3, 'Ananya Sharma', 'ananya.sharma@gmail.com', '+919823456789', 'citizen', 'pbkdf2:sha256:0faa2755a9ce7541f22019e1051c3a60:d39e374ceb5b29bbefd6741dfb2f8a987d22e45233952a3158385ce93dcf2634'),
(4, 'Muhammed Rashid', 'm.rashid@outlook.com', '+919745123456', 'citizen', 'pbkdf2:sha256:de2c98c0e349d6a0ef3b44c392d6162d:0271a8eb81f3cd1fc4224c93d11a9450e932e12aa14b191bfe35ca32f77debca'),
(5, 'Bikram Gogoi', 'bikram.gogoi@assam.in', '+919435123789', 'citizen', 'pbkdf2:sha256:f79edb4dd53d8a0696db8eaf86c37dcc:061098fb5437674226e495fdc9ce39384b2984ccdc7403c51d3b867acde9ed82'),
(6, 'Pooja Rawat', 'pooja.rawat@yahoo.com', '+919412098765', 'citizen', 'pbkdf2:sha256:ee8dd20cc3decdb1b0192f2e911a65ff:40c2154a2b2fee1bdb7aad6ab6ec9b5662a011c02d89af8846cd45e426c21abf'),
-- Volunteers
(7, 'Devendra Kulkarni', 'devendra.k@volunteers.in', '+919922001144', 'volunteer', 'pbkdf2:sha256:ae8a774cc5274232ef8d2a8b253c8d63:ed2e4252c1657939ddb08a5b2b9f600f61b1c66eeceab4c10d050b7283d65fff'),
(8, 'Sneha Varma', 'sneha.varma@redcross.org.in', '+919847123999', 'volunteer', 'pbkdf2:sha256:19a12b4a212656aada43f5058f535029:8021d59c691c0e0d9c6d038c594dc98a528ae6423e0a4cfd73c5c40c3399194a'),
(9, 'Debojit Sarma', 'debojit.s@assamrelief.org', '+919435998877', 'volunteer', 'pbkdf2:sha256:d443d8338b7ef89faf52152f53b094f3:ad10f641bf1c0ea280d2495c5ad45f0879ccd9909ad8b0f1aade7518ee072812'),
-- NGOs
(10, 'Goonj Humanitarian Aid', 'contact@goonj.org', '+911126972351', 'ngo', 'pbkdf2:sha256:c5aa8f215ad61cb2472103548e610962:c1c7a0e033af09cdb68d0a4ca931aa75efde06d956cd6a76a4da13b907fe9205'),
(11, 'SEEDS India Relief Foundation', 'info@seedsindia.org', '+911140540880', 'ngo', 'pbkdf2:sha256:f415012b94d91713ec7053f9d0d4d99c:087f5e3622b3ef93fd007c4f254656d41eeec6a6453b5c05f0eb12e7d68c313f'),
(12, 'Doctors For You', 'response@doctorsforyou.org', '+919892012345', 'ngo', 'pbkdf2:sha256:250bee7c7e67bb2afc8d884bfdfbb9d0:ee550eab0ef76f3d85cbf892dbab7963692171caa781f1f00bd4bad0e0d77c8e'),
-- Shelter Managers
(13, 'Rajesh Sawant', 'rajesh.sawant@mcgm.gov.in', '+919820556677', 'shelter_manager', 'pbkdf2:sha256:30d4b5eb50a5256f337573b3f64853d6:6ccc23add1f291f63d89c198f9ee1d564a66749ab6b57fe2ff52d070b745e1fa'),
(14, 'Sister Mary Thomas', 'mary.thomas@keralacare.org', '+919447332211', 'shelter_manager', 'pbkdf2:sha256:e48bc1ed3453d6cf36bca8bc47a79c0f:2d312059a98e639ea8ebb2d93c35c8ca35bd465d40f2fc68754f3160faa5f901'),
(15, 'Pranab Saikia', 'pranab.s@disaster.assam.gov.in', '+919435012340', 'shelter_manager', 'pbkdf2:sha256:25fe34d1c0a5ca8d66725e47ebb68ca3:936ee648d2d4c0f99daf4f6f9a1c7ba6c659c6c47f376fb83724e0856919a2ed'),
-- Rescue Team Leaders
(16, 'Commandant Rajesh Verma', 'cmdt.verma@ndrf.gov.in', '+919811002233', 'rescue_team', 'pbkdf2:sha256:6bf2883a5b46e47374798af7ee34be8c:1af2b8b572a199ceece20e84529276db92948129c4e39bb98e0f852a2b2dac4a'),
(17, 'Inspector Manoj Nair', 'sdrf.nair@keralapolice.gov.in', '+919446001122', 'rescue_team', 'pbkdf2:sha256:b1a80dbabc54fac1c6ab5a5324702415:518a5f853689620f685cd646a200e1797f6a1ba33eda25a0bf05541805fc90bb'),
(18, 'Sub-Inspector Hemant Bisht', 'hemant.bisht@sdrf.uk.gov.in', '+919411122334', 'rescue_team', 'pbkdf2:sha256:824e1a45890449a35ebbe5a7fff53179:f4967fab0f57bb54eb64c87563f5b3d058ebc576432d234f6003c76248b4518a');

-- 2. SUBTYPE SPECIALIZATIONS

INSERT INTO CITIZEN (CitizenID, EmergencyContact, HomeAddress) VALUES
(2, '+919819000001', 'Khed Road, Chiplun, Ratnagiri, Maharashtra 415605'),
(3, '+919823000002', 'Dadar West, Mumbai, Maharashtra 400028'),
(4, '+919745000003', 'Chooralmala Town, Wayanad, Kerala 673577'),
(5, '+919435000004', 'Rangia Sub-division, Kamrup, Assam 781354'),
(6, '+919412000005', 'Main Bazaar, Joshimath, Chamoli, Uttarakhand 246443');

INSERT INTO VOLUNTEER (VolunteerID, Skills, AvailabilityStatus) VALUES
(7, 'First Aid, Boat Navigation, Ham Radio', 'available'),
(8, 'Nurse / Paramedic, Malayalam Translation, Camp Coordination', 'deployed'),
(9, 'Heavy Vehicle Driving, Water Purification, Drone Scouting', 'available');

INSERT INTO NGO (NGOID, NGOName, RegistrationNumber, HeadquartersLocation) VALUES
(10, 'Goonj Relief & Rehabilitation', 'NGO-MAH-2004-9871', 'New Delhi & Mumbai, India'),
(11, 'SEEDS Disaster Response Network', 'NGO-DEL-1994-4412', 'Vasant Kunj, New Delhi'),
(12, 'Doctors For You Medical NGO', 'NGO-MUM-2007-8821', 'Kurla West, Mumbai');

INSERT INTO SHELTER_MANAGER (ManagerID, ManagedSince, ShiftTiming) VALUES
(13, '2021-06-15', 'Morning & General (08:00 - 20:00)'),
(14, '2022-08-01', '24x7 Residential Relief'),
(15, '2020-05-10', 'Round-the-clock Emergency Cell');

-- 3. DISASTERS (6 Disasters across 4 Indian states)
INSERT INTO DISASTER (DisasterID, DisasterType, Severity, Location, State, Latitude, Longitude, ReportedAt, Status, ReportedBy, Description) VALUES
(1, 'Flood', 'high', 'Vashishti River Basin, Chiplun', 'Maharashtra', 17.532300, 73.518600, '2026-11-10 04:30:00', 'active', 2, 'Unprecedented torrential rainfall causing Vashishti river to breach banks. Chiplun market submerged in 10-12 feet water.'),
(2, 'Landslide', 'critical', 'Chooralmala & Meppadi, Wayanad', 'Kerala', 11.531200, 76.136200, '2026-11-11 02:15:00', 'active', 4, 'Massive twin landslides triggered by cloudbursts. Two hillside villages cut off; bridge washed away.'),
(3, 'Flood', 'high', 'Brahmaputra Basin, Barpeta & Silchar', 'Assam', 26.321400, 91.006700, '2026-11-08 09:00:00', 'active', 5, 'Brahmaputra flowing 1.8m above danger mark. Inundation across 14 revenue circles.'),
(4, 'Landslide', 'critical', 'Rishi Ganga Ravine, Chamoli', 'Uttarakhand', 30.556200, 79.567800, '2026-11-09 11:45:00', 'active', 6, 'Glacial lake breach followed by high velocity debris flow damaging access bridges.'),
(5, 'Flood', 'medium', 'Hindmata & Kurla Lowlands, Mumbai', 'Maharashtra', 19.017800, 72.847800, '2026-11-12 14:00:00', 'active', 3, 'High tide coinciding with heavy downpour creating localized inundation in railway subways.'),
(6, 'Cyclone', 'medium', 'Ratnagiri Coastal Fishing Belt', 'Maharashtra', 16.990200, 73.312000, '2026-11-07 18:00:00', 'contained', 1, 'Deep depression in Arabian sea caused wind gusts up to 90 km/h damaging coastal tin roofs.');

-- 4. SHELTERS (8 Shelters across affected states)
INSERT INTO SHELTER (ShelterID, ShelterName, Location, State, Capacity, Occupancy, Facilities, Resources, Status, ManagerID, ContactPhone, Latitude, Longitude) VALUES
(1, 'Chiplun Municipal High School Relief Camp', 'Shivaji Nagar, Chiplun', 'Maharashtra', 200, 0, 'Medical post, RO drinking water, Generator, Mobile charging station', '500 Rations, 300 Blankets, 50 First Aid kits', 'open', 13, '+919820556677', 17.535000, 73.521000),
(2, 'Ratnagiri Zilla Parishad Hall', 'Near Collector Office, Ratnagiri', 'Maharashtra', 150, 0, 'Community kitchen, Segregated dorms, Sanitation blocks', '350 Dry ration packets, Baby food', 'open', 13, '+919820556688', 16.994000, 73.300000),
(3, 'Meppadi Community Hall Camp', 'Meppadi Town, Wayanad', 'Kerala', 180, 0, 'Emergency trauma unit, Mental health counselors, Hot meals', '400 Bed rolls, Water purifier tanks, Torchlights', 'open', 14, '+919447332211', 11.552000, 76.128000),
(4, 'Kalpetta St. Joseph High School Shelter', 'Pinangode Road, Kalpetta, Wayanad', 'Kerala', 220, 0, 'Large auditorium, Pediatric care center, Wi-Fi terminal', '600 Food packs, 250 Hygiene kits', 'open', 14, '+919447332222', 11.605000, 76.083000),
(5, 'Barpeta Town Hall Disaster Center', 'Court Road, Barpeta', 'Assam', 250, 0, 'Community mega kitchen, Anti-venom stocks, Chlorination point', '800 ORS packets, 500 Tarpaulin sheets', 'open', 15, '+919435012340', 26.320000, 91.010000),
(6, 'Guwahati Sarusajai Sports Complex Base', 'Lokhra, Guwahati', 'Assam', 400, 0, 'Helipad access, Field hospital, 24-hour ambulance station', '1200 Ready meals, 1000 Mattresses', 'open', 15, '+919435012355', 26.115000, 91.758000),
(7, 'Joshimath Community Relief Center', 'Near Ropeway, Joshimath', 'Uttarakhand', 120, 0, 'Winter heating, Thermal blankets, High altitude medicines', '300 Heavy sleeping bags, Oxygen cylinders', 'open', 13, '+919412098711', 30.558000, 79.565000),
(8, 'Dadar Central Municipal School Shelter', 'Gokhale Road, Dadar, Mumbai', 'Maharashtra', 160, 0, 'Dry accommodation, Submersible de-watering pumps, Dry rations', '400 Emergency snacks, 200 Umbrellas', 'open', 13, '+919820112233', 19.019000, 72.843000);

-- 5. RESCUE TEAMS (10 Teams with diverse specializations)
INSERT INTO RESCUE_TEAM (RescueTeamID, TeamName, Specialization, MembersCount, Equipment, Status, LeaderUserID, CurrentBaseLocation, Latitude, Longitude) VALUES
(1, 'NDRF 5th Battalion Unit A', 'Water Rescue', 28, '4 Inflatable boats, Outboard motors, Life jackets, Sonar', 'available', 16, 'Chiplun Bypass Depot', 17.530000, 73.515000),
(2, 'NDRF 4th Battalion Unit C', 'Collapse Search & Rescue', 32, 'Victim locating cameras, Hydraulic cutters, Concrete spreaders', 'busy', 16, 'Chooralmala Base Camp', 11.535000, 76.138000),
(3, 'Maharashtra SDRF Team Alpha', 'Water Rescue', 20, 'FRP boats, Drone recon, Lifebuoys, Megaphones', 'busy', 16, 'Khed Road Outpost, Chiplun', 17.538000, 73.520000),
(4, 'Indian Coast Guard SAR Unit', 'Water Rescue', 18, 'Gemini inflatable craft, Thermal imaging, Helo-winch harnesses', 'available', 16, 'Ratnagiri Port Jetty', 16.985000, 73.280000),
(5, 'NDRF 1st Battalion Alpha', 'Water Rescue', 30, 'Deep flood rafts, Floating stretchers, Satellite comms', 'available', 16, 'Barpeta Ghat', 26.315000, 91.002000),
(6, 'Uttarakhand SDRF Mountain Squad', 'High Altitude', 22, 'Rope hauling systems, Avalanche beacons, Stretcher baskets', 'busy', 18, 'Joshimath Staging Ground', 30.554000, 79.569000),
(7, 'Mumbai Fire Brigade Disaster Cell', 'Collapse Search & Rescue', 25, 'Heavy crane lifters, Shoring timbers, Gas detectors', 'available', 16, 'Wadala Fire Command', 19.022000, 72.855000),
(8, 'Kerala Police Emergency Response Team', 'Medical First Response', 15, 'Mobile ICU van, Defibrillators, Splints, Emergency oxygen', 'available', 17, 'Kalpetta District Hospital Base', 11.610000, 76.085000),
(9, 'Assam SDRF Riverine Patrol', 'Water Rescue', 20, 'High speed motorized boats, Underwater dive kits', 'available', 16, 'Silchar Riverbank Station', 24.833000, 92.778000),
(10, 'National Hazmat & Chemical Unit', 'Hazmat', 24, 'Level-A suits, Decon showers, Air quality monitors', 'available', 16, 'Pune Emergency Hub', 18.520400, 73.856700);

-- 6. VICTIMS (42 Weak Entity Records: Composite PK (DisasterID, VictimID))
INSERT INTO VICTIM (DisasterID, VictimID, Name, Age, Gender, ConditionStatus, RescueStatus, ShelterID, Notes) VALUES
-- Chiplun Flood (Disaster 1)
(1, 101, 'Sunita Deshmukh', 48, 'Female', 'Minor Injuries', 'sheltered', 1, 'Evacuated from ground floor apartment near market'),
(1, 102, 'Vasant Deshmukh', 52, 'Male', 'Minor Injuries', 'sheltered', 1, 'Mild hypothermia, treated at camp medical post'),
(1, 103, 'Tanvi Deshmukh', 16, 'Female', 'Uninjured', 'sheltered', 1, 'Student, with parents'),
(1, 104, 'Ganesh Kadam', 71, 'Male', 'Critical', 'rescued', NULL, 'Diabetic shock and chest pain, referred to civil hospital'),
(1, 105, 'Meena Kadam', 66, 'Female', 'Minor Injuries', 'rescued', NULL, 'Knee contusion from floating debris'),
(1, 106, 'Rohan Shinde', 29, 'Male', 'Uninjured', 'sheltered', 1, 'Assisting camp volunteers with water distribution'),
(1, 107, 'Priyanka Shinde', 26, 'Female', 'Uninjured', 'sheltered', 1, 'Accompanied with 2-year old infant'),
(1, 108, 'Devdas Jadhav', 62, 'Male', 'Critical', 'trapped', NULL, 'Trapped on second floor rooftop near Shivaji bridge'),
(1, 109, 'Kalpana Jadhav', 58, 'Female', 'Minor Injuries', 'trapped', NULL, 'Awaiting boat evacuation with husband'),
(1, 110, 'Omkar Parab', 34, 'Male', 'Uninjured', 'sheltered', 2, 'Shifted from temporary staging area'),
(1, 111, 'Sushila Parab', 31, 'Female', 'Uninjured', 'sheltered', 2, 'Family accommodated in room 4'),

-- Wayanad Landslide (Disaster 2)
(2, 201, 'Jayan Nair', 45, 'Male', 'Minor Injuries', 'sheltered', 3, 'Pulled from mud silt near tea plantation office'),
(2, 202, 'Radha Nair', 41, 'Female', 'Minor Injuries', 'sheltered', 3, 'Fractured left arm, casted by Doctors For You'),
(2, 203, 'Abhiram Nair', 12, 'Male', 'Uninjured', 'sheltered', 3, 'Safe with family at Meppadi'),
(2, 204, 'Fathima Bano', 67, 'Female', 'Critical', 'rescued', NULL, 'Severe crush syndrome, admitted to Kalpetta ICU'),
(2, 205, 'Abdul Kareem', 70, 'Male', 'Deceased', 'deceased', NULL, 'Body recovered near Chooralmala riverbed'),
(2, 206, 'Sreerag K.', 24, 'Male', 'Minor Injuries', 'sheltered', 4, 'Wayanad youth volunteer caught in secondary slide'),
(2, 207, 'Anjali Menon', 33, 'Female', 'Critical', 'rescued', NULL, 'Spinal stabilization performed by NDRF medics'),
(2, 208, 'Kavitha Vijayan', 39, 'Female', 'Uninjured', 'sheltered', 4, 'Homemaker, sheltered with 3 relatives'),
(2, 209, 'Arun Vijayan', 42, 'Male', 'Minor Injuries', 'sheltered', 4, 'Superficial cuts from roof sheets'),
(2, 210, 'Biju Mathew', 51, 'Male', 'Critical', 'trapped', NULL, 'Trapped under fallen concrete slab in cellar'),
(2, 211, 'Mini Mathew', 48, 'Female', 'Critical', 'trapped', NULL, 'Cellular ping detected from plantation sector 3'),
(2, 212, 'Vishnu Prasad', 8, 'Male', 'Uninjured', 'sheltered', 3, 'Child united with grandmother in shelter 3'),

-- Assam Brahmaputra Flood (Disaster 3)
(3, 301, 'Hiren Kalita', 55, 'Male', 'Minor Injuries', 'sheltered', 5, 'Fought current to secure livestock'),
(3, 302, 'Maina Kalita', 50, 'Female', 'Uninjured', 'sheltered', 5, 'Receiving clean water and ration in Barpeta'),
(3, 303, 'Diganta Saikia', 38, 'Male', 'Uninjured', 'sheltered', 5, 'Farmer, village inundated up to 6 feet'),
(3, 304, 'Rumi Saikia', 34, 'Female', 'Minor Injuries', 'sheltered', 5, 'Infection on feet from stagnant water, medicated'),
(3, 305, 'Babul Das', 22, 'Male', 'Uninjured', 'sheltered', 6, 'Shifted by army helicopter to Guwahati sports arena'),
(3, 306, 'Monojit Baruah', 63, 'Male', 'Critical', 'trapped', NULL, 'Marooned on embankment near Sorbhog char area'),
(3, 307, 'Dipali Baruah', 59, 'Female', 'Critical', 'trapped', NULL, 'Without clean drinking water for past 24 hours'),
(3, 308, 'Pranjal Nath', 28, 'Male', 'Uninjured', 'sheltered', 6, 'College student volunteering at Guwahati base'),

-- Chamoli Glacial Flash Flood (Disaster 4)
(4, 401, 'Kundan Singh Negi', 49, 'Male', 'Minor Injuries', 'sheltered', 7, 'Tunnel maintenance technician safely extracted'),
(4, 402, 'Harish Rawat', 37, 'Male', 'Critical', 'rescued', NULL, 'Hypothermia and lung water aspiration'),
(4, 403, 'Pushpa Negi', 44, 'Female', 'Uninjured', 'sheltered', 7, 'Family sheltered at Joshimath camp'),
(4, 404, 'Suresh Chandra', 58, 'Male', 'Critical', 'trapped', NULL, 'Stranded across broken footbridge near Tapovan gorge'),
(4, 405, 'Madan Joshi', 31, 'Male', 'Minor Injuries', 'sheltered', 7, 'Trekking guide who led 4 tourists to high ridge'),

-- Mumbai Urban Flood (Disaster 5)
(5, 501, 'Sachin Kamble', 40, 'Male', 'Uninjured', 'sheltered', 8, 'Stranded commuter rescued from Hindmata flyover base'),
(5, 502, 'Shalini Kamble', 36, 'Female', 'Uninjured', 'sheltered', 8, 'Sheltered at Dadar Municipal School'),
(5, 503, 'Ramesh Gupta', 64, 'Male', 'Minor Injuries', 'sheltered', 8, 'Slipped in flooded train track, ankle sprain'),
(5, 504, 'Deepak Chaurasia', 29, 'Male', 'Uninjured', 'sheltered', 8, 'Auto driver whose vehicle got submerged'),

-- Ratnagiri Cyclone (Disaster 6)
(6, 601, 'Santosh Tandel', 52, 'Male', 'Minor Injuries', 'sheltered', 2, 'Fisherman whose trawler engine failed off Mirya bay'),
(6, 602, 'Dattaram Koli', 46, 'Male', 'Uninjured', 'sheltered', 2, 'Brought ashore by Coast Guard cutter');

-- Update Shelter recorded Occupancy to match actual victims
UPDATE SHELTER s 
SET s.Occupancy = (SELECT COUNT(*) FROM VICTIM v WHERE v.ShelterID = s.ShelterID);

-- 7. EMERGENCY REQUESTS (32 Detailed requests across all priorities)
INSERT INTO EMERGENCY_REQUEST (RequestID, RequestType, Priority, PeopleCount, Status, CitizenID, DisasterID, RescueTeamID, Location, Latitude, Longitude, Description, CreatedAt, ResolvedAt) VALUES
-- Pending Critical & High Requests (Ideal for Dispatch & Triage demo)
(1, 'Search & Rescue', 'critical', 4, 'pending', 2, 1, NULL, 'Behind Old Ganpati Temple, Shivaji Nagar, Chiplun', 17.534200, 73.519000, 'Water level touching ceiling of ground floor. 2 elderly patients and 2 adults unable to swim.', '2026-11-13 08:30:00', NULL),
(2, 'Medical Emergency', 'critical', 2, 'pending', 4, 2, NULL, 'Near Chooralmala Church Junction, Wayanad', 11.533000, 76.137000, 'Landslide rubble trapped grandfather; severe bleeding and breathing difficulty. Urgent paramedic needed.', '2026-11-13 09:15:00', NULL),
(3, 'Evacuation', 'high', 25, 'pending', 5, 3, NULL, 'Sorbhog Char, Barpeta, Assam', 26.330000, 91.020000, 'Island sandbar getting submerged rapidly. 25 villagers including 8 children stranded on earthen mound.', '2026-11-13 07:45:00', NULL),
(4, 'Evacuation', 'critical', 30, 'pending', 6, 4, NULL, 'Tapovan Access Road Gorge, Chamoli', 30.552000, 79.570000, 'Access bridge collapsed due to sudden river swell. 30 pilgrimage bus passengers stranded with no food.', '2026-11-13 08:00:00', NULL),
(5, 'Food & Water', 'medium', 12, 'pending', 2, 1, NULL, 'Pavan Talav Society, Chiplun', 17.529000, 73.512000, 'Family surrounded by 4 feet water. Clean drinking water exhausted since yesterday evening.', '2026-11-13 09:40:00', NULL),
(6, 'Shelter Needed', 'high', 8, 'pending', 4, 2, NULL, 'Attamala Hill Foot, Wayanad', 11.528000, 76.141000, 'House cracked from soil subsidence. Need immediate transport to nearest operational relief shelter.', '2026-11-13 10:10:00', NULL),

-- Assigned & En-Route Requests
(7, 'Search & Rescue', 'critical', 5, 'assigned', 4, 2, 2, 'Vellarmala School Sector, Wayanad', 11.536000, 76.135000, 'Mud buried roof of teacher quarters. Acoustic ping heard by local search party.', '2026-11-12 18:00:00', NULL),
(8, 'Search & Rescue', 'high', 3, 'en_route', 2, 1, 3, 'Gowalkot Road, Chiplun', 17.541000, 73.525000, 'Car caught in sudden flash surge. 3 occupants climbed on vehicle roof.', '2026-11-13 06:20:00', NULL),
(9, 'Search & Rescue', 'critical', 6, 'assigned', 6, 4, 6, 'Rishi Ganga Outflow Bank, Chamoli', 30.558000, 79.563000, 'Dam workers trapped on precarious rock face. High altitude ropes and harness required.', '2026-11-12 21:00:00', NULL),
(10, 'Evacuation', 'medium', 6, 'assigned', 3, 5, 7, 'Bail Bazar, Kurla West, Mumbai', 19.068000, 72.880000, 'Mithi river overflow entered ground tenements. Elders need assistance to Dadar shelter.', '2026-11-13 05:00:00', NULL),

-- Resolved Requests (For Workload & Efficiency Analytics)
(11, 'Search & Rescue', 'high', 4, 'resolved', 2, 1, 1, 'Markandi Bazar, Chiplun', 17.531000, 73.522000, 'Family saved by NDRF motorized boat and safely shifted to Chiplun High School Camp.', '2026-11-10 07:00:00', '2026-11-10 11:30:00'),
(12, 'Medical Emergency', 'critical', 1, 'resolved', 4, 2, 8, 'Meppadi Primary Health Center', 11.550000, 76.130000, 'Snakebite victim received anti-venom vial via quick response squad.', '2026-11-11 05:00:00', '2026-11-11 06:45:00'),
(13, 'Evacuation', 'high', 18, 'resolved', 5, 3, 5, 'Chenga Block, Barpeta', 26.290000, 91.035000, '18 villagers evacuated via flood rafts to Barpeta Town Hall.', '2026-11-09 10:00:00', '2026-11-09 15:30:00'),
(14, 'Evacuation', 'medium', 10, 'resolved', 3, 6, 4, 'Mirya Bandar, Ratnagiri', 17.010000, 73.290000, 'Fisherfolk families moved to Zilla Parishad Hall prior to high tidal surge.', '2026-11-08 08:00:00', '2026-11-08 12:00:00'),
(15, 'Food & Water', 'low', 8, 'resolved', 3, 5, 7, 'Hindmata Cinema Lane, Mumbai', 19.015000, 72.845000, 'Dry ration and bottled water distributed by civic team.', '2026-11-12 16:00:00', '2026-11-12 19:15:00'),
(16, 'Search & Rescue', 'high', 2, 'resolved', 2, 1, 1, 'Kaviltale, Chiplun', 17.525000, 73.510000, 'Two shopkeepers stranded on loft rescued by boat unit.', '2026-11-10 14:00:00', '2026-11-10 17:00:00'),
(17, 'Medical Emergency', 'critical', 1, 'resolved', 4, 2, 8, 'Chooralmala Tea Estate Quarters', 11.537000, 76.133000, 'Pregnant lady evacuated safely across river zipline by NDRF & medical squad.', '2026-11-11 12:00:00', '2026-11-11 15:10:00'),
(18, 'Shelter Needed', 'medium', 5, 'resolved', 6, 4, 6, 'Joshimath Ward 5', 30.559000, 79.562000, 'Cracked house evacuated; family admitted to Joshimath Community Center.', '2026-11-10 10:00:00', '2026-11-10 13:40:00'),
(19, 'Food & Water', 'medium', 15, 'resolved', 5, 3, 5, 'Mandia Village, Barpeta', 26.250000, 91.050000, 'Relief food kits dropped by SDRF patrol.', '2026-11-10 11:00:00', '2026-11-10 14:20:00'),
(20, 'Evacuation', 'high', 7, 'resolved', 2, 1, 3, 'Uktad Bridge approach, Chiplun', 17.545000, 73.530000, 'Stranded tractor passengers pulled to safety.', '2026-11-11 08:30:00', '2026-11-11 11:50:00'),
(21, 'Food & Water', 'low', 4, 'pending', 3, 5, NULL, 'Chunabhatti Station Road, Mumbai', 19.055000, 72.875000, 'Water logging entered houses, dry biscuits and drinking water needed.', '2026-11-13 10:20:00', NULL),
(22, 'Search & Rescue', 'high', 3, 'pending', 5, 3, NULL, 'Baghbor Char, Barpeta', 26.220000, 90.980000, 'Cattle herders stuck on rising sandbar.', '2026-11-13 08:50:00', NULL),
(23, 'Medical Emergency', 'critical', 1, 'pending', 6, 4, NULL, 'Helang, Chamoli Highway', 30.520000, 79.520000, 'Severe fracture from falling boulders on highway bypass.', '2026-11-13 10:05:00', NULL),
(24, 'Shelter Needed', 'medium', 7, 'pending', 2, 1, NULL, 'Bahadur Shaikh Naka, Chiplun', 17.538000, 73.535000, 'House filled with river silt; looking for shelter accommodation.', '2026-11-13 09:55:00', NULL),
(25, 'Evacuation', 'medium', 4, 'resolved', 4, 2, 8, 'Meppadi High School Lane', 11.554000, 76.126000, 'Family relocated to St. Joseph shelter.', '2026-11-11 16:30:00', '2026-11-11 18:45:00'),
(26, 'Search & Rescue', 'high', 5, 'resolved', 2, 1, 1, 'Karanjeshwari temple, Chiplun', 17.528000, 73.517000, 'Rescued 5 temple staff stranded by rising water.', '2026-11-10 19:00:00', '2026-11-10 22:15:00'),
(27, 'Food & Water', 'low', 12, 'resolved', 5, 3, 9, 'Kalgachia Market, Barpeta', 26.280000, 90.970000, 'Water bottles and ready food packs distributed.', '2026-11-11 14:00:00', '2026-11-11 17:30:00'),
(28, 'Medical Emergency', 'high', 2, 'resolved', 6, 4, 6, 'Govindghat Staging', 30.620000, 79.590000, 'Altitude sickness medication administered.', '2026-11-11 09:30:00', '2026-11-11 12:00:00'),
(29, 'Shelter Needed', 'medium', 3, 'resolved', 3, 5, 7, 'Kurla Railway Colony, Mumbai', 19.065000, 72.879000, 'Accommodated in Dadar civic school.', '2026-11-12 18:00:00', '2026-11-12 21:00:00'),
(30, 'Food & Water', 'low', 6, 'resolved', 4, 2, 8, 'Mundakkai Bridge Approach', 11.530000, 76.139000, 'Warm gruel and water distributed by volunteer team.', '2026-11-12 10:00:00', '2026-11-12 12:30:00'),
(31, 'Evacuation', 'high', 9, 'resolved', 2, 1, 1, 'Peth Map, Chiplun', 17.533000, 73.524000, 'Motorboat evacuation of two families.', '2026-11-11 06:00:00', '2026-11-11 09:20:00'),
(32, 'Search & Rescue', 'critical', 2, 'resolved', 6, 4, 6, 'Raini Village Ridge, Chamoli', 30.480000, 79.690000, 'Trapped road builders airlifted.', '2026-11-10 15:00:00', '2026-11-10 18:30:00');

-- 8. NGO DONATIONS (16 Humanitarian Contributions across all disasters)
INSERT INTO NGO_DONATION (DonationID, DonationType, ResourceName, Quantity, Unit, DonationDate, Purpose, NGOID, DisasterID) VALUES
-- Goonj donations (covers Disasters 1, 2, 3, 4, 5, 6)
(1, 'Rations & Food', 'Emergency Food Ration Kits (Atta, Rice, Dal, Oil)', 1200, 'Kits', '2026-11-10 14:00:00', 'Direct community distribution to flood victims in Chiplun', 10, 1),
(2, 'Blankets & Clothing', 'Thermal Fleece Blankets and Family Clothing Kits', 800, 'Kits', '2026-11-11 11:30:00', 'Disaster relief for displaced families in Wayanad landslide', 10, 2),
(3, 'Shelter Kits', 'Heavy Duty Waterproof Tarpaulin Sheets (15x18 ft)', 1500, 'Sheets', '2026-11-09 16:00:00', 'Makeshift embankment shelters in flooded Barpeta district', 10, 3),
(4, 'Blankets & Clothing', 'Sub-Zero Woolen Blankets and Heavy Jackets', 600, 'Units', '2026-11-10 10:00:00', 'High altitude warmth support in Chamoli landslide zone', 10, 4),
(5, 'Rations & Food', 'Dry Snack Packs (Chivda, Biscuits, Energy Bars)', 900, 'Packs', '2026-11-12 18:00:00', 'Distributed across Dadar and Kurla municipal shelters', 10, 5),
(6, 'Shelter Kits', 'Corrugated Roofing Repair Material & Tarps', 400, 'Bundles', '2026-11-08 12:00:00', 'Repair for cyclone damaged coastal fisherman cottages', 10, 6),

-- SEEDS India donations
(7, 'Clean Water', 'Mobile Water Filtration Cartridges & Chlorine Tabs', 2000, 'Units', '2026-11-10 16:45:00', 'Waterborne epidemic prevention in Chiplun town', 11, 1),
(8, 'Shelter Kits', 'Pre-fabricated Temporary Family Tent Units', 150, 'Tents', '2026-11-11 17:00:00', 'Camp extension outside Kalpetta school', 11, 2),
(9, 'Clean Water', '1000L Community Chlorination Water Storage Tanks', 25, 'Tanks', '2026-11-09 19:30:00', 'Installed at Barpeta and Silchar refugee relief camps', 11, 3),
(10, 'Shelter Kits', 'Insulated Weather-Proof Alpine Tents', 80, 'Tents', '2026-11-11 08:30:00', 'Camp staging near Joshimath ropeway terminal', 11, 4),
(11, 'Clean Water', 'Bottled Mineral Water 20L Carboys', 500, 'Carboys', '2026-11-12 19:00:00', 'Delivered to inundated low-income wards in Kurla', 11, 5),

-- Doctors For You Medical NGO donations
(12, 'Medical Supplies', 'Trauma Dressing & Suture Kits', 450, 'Kits', '2026-11-10 18:00:00', 'Equipping Chiplun primary health post', 12, 1),
(13, 'Medical Supplies', 'Anti-venom vials, Tetanus toxoid, Splints', 300, 'Vials', '2026-11-11 14:15:00', 'Urgent clinical supplies to Meppadi community health camp', 12, 2),
(14, 'Medical Supplies', 'Broad Spectrum Antibiotics and Oral Rehydration Salt', 2500, 'Packets', '2026-11-10 12:00:00', 'Gastrointestinal outbreak prevention in Assam flood camps', 12, 3),
(15, 'Medical Supplies', 'Portable Oxygen Concentrators & Burn Dressings', 40, 'Units', '2026-11-10 13:00:00', 'Dispatched to Joshimath field triage unit', 12, 4),
(16, 'Cash Grant', 'Direct Emergency Cash Transfers (INR 5000 per family)', 100, 'Beneficiaries', '2026-11-12 20:00:00', 'Immediate sustenance aid for slum families with submerged homes', 12, 5);

-- 9. AUDIT LOG (Sample historical trace of database actions)
INSERT INTO AUDIT_LOG (TableName, Action, RecordID, OldValues, NewValues, ChangedAt, ChangedBy) VALUES
('DISASTER', 'INSERT', '1', NULL, JSON_OBJECT('DisasterType', 'Flood', 'Severity', 'high', 'Location', 'Chiplun'), '2026-11-10 04:30:00', 'SYSTEM_INGEST'),
('DISASTER', 'INSERT', '2', NULL, JSON_OBJECT('DisasterType', 'Landslide', 'Severity', 'critical', 'Location', 'Wayanad'), '2026-11-11 02:15:00', 'SYSTEM_INGEST'),
('EMERGENCY_REQUEST', 'INSERT', '1', NULL, JSON_OBJECT('Priority', 'critical', 'PeopleCount', 4, 'Status', 'pending'), '2026-11-13 08:30:00', 'CITIZEN_AARAV'),
('EMERGENCY_REQUEST', 'UPDATE', '11', JSON_OBJECT('Status', 'assigned', 'RescueTeamID', 1), JSON_OBJECT('Status', 'resolved', 'RescueTeamID', 1), '2026-11-10 11:30:00', 'DISPATCH_PROC'),
('SHELTER', 'UPDATE', '1', JSON_OBJECT('Occupancy', 4), JSON_OBJECT('Occupancy', 6), '2026-11-10 15:00:00', 'TRIGGER_SYNC');

