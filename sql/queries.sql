
USE disaster_management;

-- ==============================================================================
-- CATEGORY 1: JOINS (Equijoin, Non-Equijoin, Self, Natural, Outer Joins)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Query 1: Equijoin (4-Table Join)
-- Title: Pending Emergency Requests with Citizen & Disaster Context
-- Description: Multi-table equijoin linking emergency requests to citizens, user profiles, and active disasters.
-- ------------------------------------------------------------------------------
SELECT 
    er.RequestID,
    er.RequestType,
    er.Priority,
    er.PeopleCount,
    er.Location AS RequestLocation,
    u.Name AS CitizenName,
    u.Phone AS CitizenPhone,
    d.DisasterType,
    d.Severity AS DisasterSeverity,
    d.State
FROM EMERGENCY_REQUEST er
JOIN CITIZEN c ON er.CitizenID = c.CitizenID
JOIN USER u ON c.CitizenID = u.UserID
JOIN DISASTER d ON er.DisasterID = d.DisasterID
WHERE er.Status = 'pending'
ORDER BY er.CreatedAt DESC;

-- ------------------------------------------------------------------------------
-- Query 2: Non-Equijoin (Range & Capacity Comparison)
-- Title: Shelters with Sufficient Free Beds for Pending Evacuation Requests
-- Description: Non-equijoin matching pending requests against open shelters whose remaining capacity meets or exceeds people count.
-- ------------------------------------------------------------------------------
SELECT 
    er.RequestID,
    s.ShelterName,
    s.State,
    er.PeopleCount,
    (s.Capacity - s.Occupancy) AS AvailableSlots
FROM EMERGENCY_REQUEST er
JOIN SHELTER s ON (s.Capacity - s.Occupancy) >= er.PeopleCount
WHERE er.Status = 'pending'
  AND s.Status = 'open'
ORDER BY AvailableSlots DESC
LIMIT 20;

-- ------------------------------------------------------------------------------
-- Query 3: Self Join
-- Title: Co-Occurring Disasters Within the Same State
-- Description: Self-join on DISASTER matching distinct disaster events occurring within the same state.
-- ------------------------------------------------------------------------------
SELECT 
    d1.State,
    d1.DisasterID AS Disaster_A_ID,
    d1.DisasterType AS Disaster_A_Type,
    d1.Location AS Disaster_A_Location,
    d2.DisasterID AS Disaster_B_ID,
    d2.DisasterType AS Disaster_B_Type,
    d2.Location AS Disaster_B_Location
FROM DISASTER d1
JOIN DISASTER d2 ON d1.State = d2.State AND d1.DisasterID < d2.DisasterID
ORDER BY d1.State;

-- ------------------------------------------------------------------------------
-- Query 4: Natural Join
-- Title: Citizen Profiles Joined Naturally with User Identity
-- Description: SQL NATURAL JOIN automatically linking CITIZEN and user projection on shared column CitizenID.
-- ------------------------------------------------------------------------------
SELECT 
    CitizenID,
    EmergencyContact,
    HomeAddress
FROM CITIZEN
NATURAL JOIN (
    SELECT UserID AS CitizenID, Name, Email, Phone FROM USER WHERE UserType = 'citizen'
) u;

-- ------------------------------------------------------------------------------
-- Query 5: LEFT OUTER JOIN
-- Title: All Disasters and Total Humanitarian Aid Received
-- Description: Preserves all disasters including those with zero NGO donations using LEFT JOIN.
-- ------------------------------------------------------------------------------
SELECT 
    d.DisasterID,
    d.DisasterType,
    d.Location,
    d.Status,
    COUNT(nd.DonationID) AS TotalDonationEvents,
    IFNULL(SUM(nd.Quantity), 0) AS TotalSuppliesReceived
FROM DISASTER d
LEFT JOIN NGO_DONATION nd ON d.DisasterID = nd.DisasterID
GROUP BY d.DisasterID, d.DisasterType, d.Location, d.Status
ORDER BY TotalSuppliesReceived DESC;

-- ------------------------------------------------------------------------------
-- Query 6: RIGHT OUTER JOIN
-- Title: All Rescue Teams and Their Currently Active Missions
-- Description: Preserves all rescue teams regardless of whether they currently have an active mission assigned.
-- ------------------------------------------------------------------------------
SELECT 
    rt.RescueTeamID,
    rt.TeamName,
    rt.Specialization,
    rt.Status AS TeamStatus,
    er.RequestID,
    er.Priority AS RequestPriority,
    er.Status AS RequestStatus
FROM EMERGENCY_REQUEST er
RIGHT JOIN RESCUE_TEAM rt ON er.RescueTeamID = rt.RescueTeamID AND er.Status IN ('assigned', 'en_route')
ORDER BY rt.RescueTeamID;

-- ------------------------------------------------------------------------------
-- Query 7: FULL OUTER JOIN Emulation (UNION of LEFT & RIGHT Joins)
-- Title: Complete Matrix of Rescue Teams and High-Priority Requests
-- Description: Emulates ANSI FULL OUTER JOIN in MySQL by combining LEFT JOIN and RIGHT JOIN via UNION.
-- ------------------------------------------------------------------------------
SELECT 
    rt.RescueTeamID,
    rt.TeamName,
    rt.Status AS TeamStatus,
    er.RequestID,
    er.Priority,
    er.Status AS RequestStatus
FROM RESCUE_TEAM rt
LEFT JOIN EMERGENCY_REQUEST er ON rt.RescueTeamID = er.RescueTeamID AND er.Priority IN ('critical', 'high')
UNION
SELECT 
    rt.RescueTeamID,
    rt.TeamName,
    rt.Status AS TeamStatus,
    er.RequestID,
    er.Priority,
    er.Status AS RequestStatus
FROM RESCUE_TEAM rt
RIGHT JOIN EMERGENCY_REQUEST er ON rt.RescueTeamID = er.RescueTeamID AND er.Priority IN ('critical', 'high');

-- ==============================================================================
-- CATEGORY 2: AGGREGATION, GROUP BY & HAVING
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Query 8: GROUP BY + HAVING (Shelter Utilization)
-- Title: Shelter Occupancy & Capacity Utilization Percentages
-- Description: Aggregates victim counts per shelter and filters active utilization using HAVING.
-- ------------------------------------------------------------------------------
SELECT 
    s.ShelterID,
    s.ShelterName,
    s.State,
    s.Capacity,
    COUNT(v.VictimID) AS CurrentVictims,
    ROUND((COUNT(v.VictimID) / s.Capacity) * 100, 2) AS UtilizationPercentage
FROM SHELTER s
LEFT JOIN VICTIM v ON s.ShelterID = v.ShelterID
GROUP BY s.ShelterID, s.ShelterName, s.State, s.Capacity
HAVING UtilizationPercentage > 0 -- Can filter > 80.00 in high-stress simulation
ORDER BY UtilizationPercentage DESC;

-- ------------------------------------------------------------------------------
-- Query 9: GROUP BY + HAVING (Repeat Citizen Reporters)
-- Title: Citizens Logging Multiple Emergency SOS Requests
-- Description: Identifies high-frequency SOS reporters and total people covered via GROUP BY and HAVING.
-- ------------------------------------------------------------------------------
SELECT 
    c.CitizenID,
    u.Name,
    u.Phone,
    COUNT(er.RequestID) AS TotalRequestsLogged,
    SUM(er.PeopleCount) AS TotalPeopleReported
FROM CITIZEN c
JOIN USER u ON c.CitizenID = u.UserID
JOIN EMERGENCY_REQUEST er ON c.CitizenID = er.CitizenID
GROUP BY c.CitizenID, u.Name, u.Phone
HAVING COUNT(er.RequestID) > 1
ORDER BY TotalRequestsLogged DESC;

-- ------------------------------------------------------------------------------
-- Query 10: Conditional Aggregation (CASE + GROUP BY)
-- Title: Victim Demographics by Age Group and Rescue Status
-- Description: Categorizes victims into Pediatric, Adult, and Geriatric cohorts across disaster types.
-- ------------------------------------------------------------------------------
SELECT 
    d.DisasterType,
    CASE 
        WHEN v.Age < 18 THEN 'Pediatric (<18 yrs)'
        WHEN v.Age BETWEEN 18 AND 59 THEN 'Adult (18-59 yrs)'
        ELSE 'Geriatric (60+ yrs)'
    END AS AgeGroup,
    v.RescueStatus,
    COUNT(*) AS VictimCount
FROM VICTIM v
JOIN DISASTER d ON v.DisasterID = d.DisasterID
GROUP BY d.DisasterType, AgeGroup, v.RescueStatus
ORDER BY d.DisasterType, AgeGroup;

-- ==============================================================================
-- CATEGORY 3: SUBQUERIES & RELATIONAL DIVISION
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Query 11: Nested Subquery in HAVING
-- Title: Disasters with Above-Average Victim Count
-- Description: Compares each disaster's casualty count against the global average across all disasters.
-- ------------------------------------------------------------------------------
SELECT 
    d.DisasterID,
    d.DisasterType,
    d.Location,
    d.State,
    COUNT(v.VictimID) AS TotalVictims
FROM DISASTER d
JOIN VICTIM v ON d.DisasterID = v.DisasterID
GROUP BY d.DisasterID, d.DisasterType, d.Location, d.State
HAVING COUNT(v.VictimID) > (
    SELECT AVG(VictimTally)
    FROM (
        SELECT COUNT(VictimID) AS VictimTally
        FROM VICTIM
        GROUP BY DisasterID
    ) SubAvg
)
ORDER BY TotalVictims DESC;

-- ------------------------------------------------------------------------------
-- Query 12: Correlated Subquery
-- Title: Shelters Exceeding Their Own State's Average Occupancy
-- Description: Evaluates each shelter's occupancy against a correlated subquery computing its state mean.
-- ------------------------------------------------------------------------------
SELECT 
    s1.ShelterID,
    s1.ShelterName,
    s1.State,
    s1.Capacity,
    s1.Occupancy
FROM SHELTER s1
WHERE s1.Occupancy >= (
    SELECT AVG(s2.Occupancy)
    FROM SHELTER s2
    WHERE s2.State = s1.State
);

-- ------------------------------------------------------------------------------
-- Query 13: EXISTS Subquery
-- Title: Disasters with Unresolved Critical Medical Emergencies
-- Description: Uses EXISTS to locate disasters that currently have pending critical medical requests.
-- ------------------------------------------------------------------------------
SELECT 
    d.DisasterID,
    d.DisasterType,
    d.Location,
    d.Severity
FROM DISASTER d
WHERE EXISTS (
    SELECT 1 
    FROM EMERGENCY_REQUEST er 
    WHERE er.DisasterID = d.DisasterID 
      AND er.RequestType = 'Medical Emergency'
      AND er.Priority = 'critical'
      AND er.Status = 'pending'
);

-- ------------------------------------------------------------------------------
-- Query 14: Relational Division (Double NOT EXISTS)
-- Title: Universal Relief Partner NGOs (Donated to ALL Active Disasters)
-- Description: Pure relational division (NGO / Active Disasters) using double NOT EXISTS.
-- ------------------------------------------------------------------------------
SELECT 
    n.NGOID,
    n.NGOName,
    n.HeadquartersLocation
FROM NGO n
WHERE NOT EXISTS (
    -- Set of active disasters
    SELECT d.DisasterID
    FROM DISASTER d
    WHERE d.Status = 'active'
    AND NOT EXISTS (
        -- Check if this NGO donated to that disaster
        SELECT 1
        FROM NGO_DONATION nd
        WHERE nd.NGOID = n.NGOID 
          AND nd.DisasterID = d.DisasterID
    )
);

-- ------------------------------------------------------------------------------
-- Query 15: Universal Quantification (> ALL)
-- Title: Mega-Shelters Larger Than Every Shelter in Uttarakhand
-- Description: Uses > ALL quantifier to identify shelters exceeding all Uttarakhand shelter capacities.
-- ------------------------------------------------------------------------------
SELECT 
    s.ShelterID,
    s.ShelterName,
    s.State,
    s.Capacity
FROM SHELTER s
WHERE s.Capacity > ALL (
    SELECT Capacity 
    FROM SHELTER 
    WHERE State = 'Uttarakhand'
);

-- ==============================================================================
-- CATEGORY 4: COMMON TABLE EXPRESSIONS (CTE & RECURSIVE CTE)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Query 16: Multi-CTE Operational Risk Matrix
-- Title: Active Disaster Risk Assessment (Victims vs. Unresolved SOS)
-- Description: Combines two CTEs (victim severity and pending SOS load) into a ranked risk summary.
-- ------------------------------------------------------------------------------
WITH DisasterVictimCount AS (
    SELECT DisasterID, COUNT(*) AS TotalVictims,
           SUM(CASE WHEN ConditionStatus = 'Critical' THEN 1 ELSE 0 END) AS CriticalCount
    FROM VICTIM
    GROUP BY DisasterID
),
DisasterRequestCount AS (
    SELECT DisasterID, COUNT(*) AS TotalRequests,
           SUM(PeopleCount) AS TotalPeopleNeedingRescue
    FROM EMERGENCY_REQUEST
    WHERE Status IN ('pending', 'assigned', 'en_route')
    GROUP BY DisasterID
)
SELECT 
    d.DisasterID,
    d.DisasterType,
    d.Location,
    d.Severity,
    IFNULL(vc.TotalVictims, 0) AS TotalVictims,
    IFNULL(vc.CriticalCount, 0) AS CriticalVictims,
    IFNULL(rc.TotalRequests, 0) AS PendingRequests,
    IFNULL(rc.TotalPeopleNeedingRescue, 0) AS TotalPeopleAtRisk
FROM DISASTER d
LEFT JOIN DisasterVictimCount vc ON d.DisasterID = vc.DisasterID
LEFT JOIN DisasterRequestCount rc ON d.DisasterID = rc.DisasterID
WHERE d.Status = 'active'
ORDER BY CriticalVictims DESC, TotalPeopleAtRisk DESC;

-- ------------------------------------------------------------------------------
-- Query 17: Recursive CTE
-- Title: 5-Stage Escalation Forecast Timeline for Critical Disasters
-- Description: Generates a 5-stage recursive deployment horizon for active critical disasters.
-- ------------------------------------------------------------------------------
WITH RECURSIVE EscalationTimeline AS (
    -- Anchor member
    SELECT 
        DisasterID,
        DisasterType,
        Location,
        1 AS HourHorizon,
        CAST(Severity AS CHAR(60)) AS ForecastedSeverity,
        CAST('Initial Assessment' AS CHAR(100)) AS ActionMilestone
    FROM DISASTER
    WHERE Status = 'active' AND Severity = 'critical'
    
    UNION ALL
    
    -- Recursive member
    SELECT 
        DisasterID,
        DisasterType,
        Location,
        HourHorizon + 1,
        CASE 
            WHEN HourHorizon + 1 = 2 THEN 'critical (Escalating rainfall)'
            WHEN HourHorizon + 1 = 3 THEN 'critical (Bridge collapse warning)'
            WHEN HourHorizon + 1 = 4 THEN 'critical (Full evacuation zone)'
            ELSE 'Contained / Stabilizing'
        END,
        CONCAT('Horizon +', (HourHorizon + 1) * 6, 'h NDRF Deployment Stage ', HourHorizon + 1)
    FROM EscalationTimeline
    WHERE HourHorizon < 5
)
SELECT * FROM EscalationTimeline;

-- ==============================================================================
-- CATEGORY 5: WINDOW FUNCTIONS (RANK, DENSE_RANK, ROW_NUMBER, SUM, LAG)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Query 18: Window Function - RANK()
-- Title: Rescue Team Performance Ranking by Resolved Missions
-- Description: Ranks rescue units by total resolved requests using RANK() OVER.
-- ------------------------------------------------------------------------------
SELECT 
    rt.RescueTeamID,
    rt.TeamName,
    rt.Specialization,
    rt.MembersCount,
    COUNT(er.RequestID) AS TotalResolvedMissions,
    RANK() OVER (ORDER BY COUNT(er.RequestID) DESC) AS PerformanceRank
FROM RESCUE_TEAM rt
JOIN EMERGENCY_REQUEST er ON rt.RescueTeamID = er.RescueTeamID
WHERE er.Status = 'resolved'
GROUP BY rt.RescueTeamID, rt.TeamName, rt.Specialization, rt.MembersCount;

-- ------------------------------------------------------------------------------
-- Query 19: Window Function - DENSE_RANK()
-- Title: Within-State Disaster Severity Ranking by Victim Count
-- Description: Ranks disasters within each state partition using DENSE_RANK().
-- ------------------------------------------------------------------------------
SELECT 
    d.State,
    d.DisasterID,
    d.DisasterType,
    d.Location,
    COUNT(v.VictimID) AS TotalVictims,
    DENSE_RANK() OVER (
        PARTITION BY d.State 
        ORDER BY COUNT(v.VictimID) DESC
    ) AS StateVictimRank
FROM DISASTER d
LEFT JOIN VICTIM v ON d.DisasterID = v.DisasterID
GROUP BY d.State, d.DisasterID, d.DisasterType, d.Location;

-- ------------------------------------------------------------------------------
-- Query 20: Window Function - ROW_NUMBER()
-- Title: Top 2 Highest-Priority Active Requests per Disaster Type
-- Description: Extracts the top 2 unresolved requests per disaster category using ROW_NUMBER().
-- ------------------------------------------------------------------------------
WITH RankedRequests AS (
    SELECT 
        er.RequestID,
        d.DisasterType,
        er.Priority,
        er.PeopleCount,
        er.Location,
        er.Description,
        ROW_NUMBER() OVER (
            PARTITION BY d.DisasterType 
            ORDER BY 
                CASE er.Priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
                er.PeopleCount DESC
        ) AS RowSeq
    FROM EMERGENCY_REQUEST er
    JOIN DISASTER d ON er.DisasterID = d.DisasterID
    WHERE er.Status IN ('pending', 'assigned')
)
SELECT * 
FROM RankedRequests 
WHERE RowSeq <= 2;

-- ------------------------------------------------------------------------------
-- Query 21: Window Function - Running SUM()
-- Title: Cumulative Aid Received per Disaster Over Time
-- Description: Calculates running cumulative quantity using framing clause.
-- ------------------------------------------------------------------------------
SELECT 
    d.DisasterType,
    d.Location,
    nd.DonationDate,
    nd.ResourceName,
    nd.Quantity,
    SUM(nd.Quantity) OVER (
        PARTITION BY nd.DisasterID 
        ORDER BY nd.DonationDate 
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS RunningTotalSupplies
FROM NGO_DONATION nd
JOIN DISASTER d ON nd.DisasterID = d.DisasterID
ORDER BY nd.DisasterID, nd.DonationDate;

-- ------------------------------------------------------------------------------
-- Query 22: Window Function - LAG()
-- Title: Gap Between Successive Emergency Requests in the State of Maharashtra
-- Description: Evaluates time delta between incidents to detect surge clusters.
-- ------------------------------------------------------------------------------
SELECT 
    er.RequestID,
    d.Location,
    er.CreatedAt,
    LAG(er.CreatedAt, 1) OVER (ORDER BY er.CreatedAt) AS PreviousRequestTime,
    TIMESTAMPDIFF(MINUTE, LAG(er.CreatedAt, 1) OVER (ORDER BY er.CreatedAt), er.CreatedAt) AS MinutesSinceLastIncident
FROM EMERGENCY_REQUEST er
JOIN DISASTER d ON er.DisasterID = d.DisasterID
WHERE d.State = 'Maharashtra'
ORDER BY er.CreatedAt;

-- ==============================================================================
-- CATEGORY 6: SET OPERATIONS (UNION, INTERSECT, EXCEPT)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Query 23: UNION ALL
-- Title: Unified Emergency Activity Stream
-- Description: Consolidates requests, admissions, and donations into a single chronological feed.
-- ------------------------------------------------------------------------------
SELECT 
    CreatedAt AS EventTimestamp,
    'EMERGENCY_REQUEST' AS ActivityType,
    CONCAT(RequestType, ' (', Priority, ') - ', PeopleCount, ' people at ', Location) AS Details
FROM EMERGENCY_REQUEST
UNION ALL
SELECT 
    IdentifiedAt AS EventTimestamp,
    'VICTIM_IDENTIFIED' AS ActivityType,
    CONCAT('Victim: ', Name, ', Age: ', Age, ', Status: ', RescueStatus) AS Details
FROM VICTIM
UNION ALL
SELECT 
    DonationDate AS EventTimestamp,
    'NGO_DONATION' AS ActivityType,
    CONCAT(ResourceName, ' (Qty: ', Quantity, ') donated for Disaster #', DisasterID) AS Details
FROM NGO_DONATION
ORDER BY EventTimestamp DESC
LIMIT 15;

-- ------------------------------------------------------------------------------
-- Query 24: INTERSECT Emulation
-- Title: States Having Both Active Floods AND Active Shelters
-- Description: ANSI INTERSECT emulated via INNER JOIN or IN clause.
-- ------------------------------------------------------------------------------
SELECT DISTINCT State 
FROM DISASTER 
WHERE DisasterType = 'Flood' AND Status = 'active'
AND State IN (
    SELECT DISTINCT State 
    FROM SHELTER 
    WHERE Status = 'open'
);

-- ------------------------------------------------------------------------------
-- Query 25: EXCEPT Emulation
-- Title: Rescue Teams with Water Specialization That Have NEVER Handled Landslides
-- Description: Set difference (A EXCEPT B) emulated via NOT IN / LEFT JOIN.
-- ------------------------------------------------------------------------------
SELECT 
    rt.RescueTeamID, 
    rt.TeamName, 
    rt.Specialization
FROM RESCUE_TEAM rt
WHERE rt.Specialization = 'Water Rescue'
AND rt.RescueTeamID NOT IN (
    SELECT DISTINCT er.RescueTeamID
    FROM EMERGENCY_REQUEST er
    JOIN DISASTER d ON er.DisasterID = d.DisasterID
    WHERE d.DisasterType = 'Landslide' AND er.RescueTeamID IS NOT NULL
);

-- ==============================================================================
-- CATEGORY 7: OPERATIONAL DISPATCH & QUERY PLANS (EXPLAIN)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Query 26: Intelligent Dispatch Matcher
-- Title: Match Available Rescue Teams to Pending Request Specialization
-- Description: Dynamic mapping of request requirements to available team assets.
-- ------------------------------------------------------------------------------
SELECT 
    er.RequestID,
    er.RequestType,
    er.Priority,
    er.PeopleCount,
    er.Location AS RequestLocation,
    rt.RescueTeamID AS CandidateTeamID,
    rt.TeamName,
    rt.Specialization,
    rt.MembersCount,
    rt.Equipment,
    rt.CurrentBaseLocation
FROM EMERGENCY_REQUEST er
JOIN RESCUE_TEAM rt ON (
    (er.RequestType IN ('Search & Rescue', 'Evacuation') AND rt.Specialization IN ('Water Rescue', 'Collapse Search & Rescue'))
    OR (er.RequestType = 'Medical Emergency' AND rt.Specialization = 'Medical First Response')
    OR (rt.Specialization = 'Water Rescue')
)
WHERE er.Status = 'pending' 
  AND rt.Status = 'available'
ORDER BY 
    CASE er.Priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 ELSE 3 END,
    rt.MembersCount DESC;

-- ------------------------------------------------------------------------------
-- Query 27: EXPLAIN Plan 1 - Critical Request Queue Filtering
-- Title: Index Scan on Status and Priority Composite Index
-- Description: EXPLAIN execution plan analyzing composite index scan on EMERGENCY_REQUEST(Status, Priority).
-- ------------------------------------------------------------------------------
EXPLAIN
SELECT RequestID, RequestType, Priority, PeopleCount, Location
FROM EMERGENCY_REQUEST
WHERE Status = 'pending' AND Priority = 'critical';

-- ------------------------------------------------------------------------------
-- Query 28: EXPLAIN Plan 2 - Victim Shelter Lookup
-- Title: Foreign Key Index Optimization on VICTIM(ShelterID)
-- Description: EXPLAIN execution plan analyzing foreign key index optimization on VICTIM(ShelterID).
-- ------------------------------------------------------------------------------
EXPLAIN
SELECT v.VictimID, v.Name, v.ConditionStatus, s.ShelterName
FROM VICTIM v
JOIN SHELTER s ON v.ShelterID = s.ShelterID
WHERE s.Status = 'open';

