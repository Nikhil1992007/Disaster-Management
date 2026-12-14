

USE disaster_management;

--  a: TRIGGERS

DELIMITER $$

DROP TRIGGER IF EXISTS trg_victim_before_update$$
CREATE TRIGGER trg_victim_before_update
BEFORE UPDATE ON VICTIM
FOR EACH ROW
BEGIN
    DECLARE v_capacity INT;
    DECLARE v_occupancy INT;

    -- Check only if ShelterID is changing and being assigned to a non-null shelter
    IF NEW.ShelterID IS NOT NULL AND (OLD.ShelterID IS NULL OR OLD.ShelterID <> NEW.ShelterID) THEN
        SELECT Capacity, Occupancy INTO v_capacity, v_occupancy
        FROM SHELTER
        WHERE ShelterID = NEW.ShelterID;

        IF v_occupancy >= v_capacity THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Trigger Exception: Shelter capacity limit reached. Assignment blocked.';
        END IF;
    END IF;
END$$

-- 2. trg_victim_after_insert: Sync Shelter Occupancy on Insert
DROP TRIGGER IF EXISTS trg_victim_after_insert$$
CREATE TRIGGER trg_victim_after_insert
AFTER INSERT ON VICTIM
FOR EACH ROW
BEGIN
    IF NEW.ShelterID IS NOT NULL THEN
        UPDATE SHELTER
        SET Occupancy = (SELECT COUNT(*) FROM VICTIM WHERE ShelterID = NEW.ShelterID)
        WHERE ShelterID = NEW.ShelterID;

        -- Auto-flag shelter status if full
        UPDATE SHELTER
        SET Status = 'full'
        WHERE ShelterID = NEW.ShelterID AND Occupancy >= Capacity AND Status = 'open';
    END IF;
END$$

-- 3. trg_victim_after_update: Sync Shelter Occupancy on Update
DROP TRIGGER IF EXISTS trg_victim_after_update$$
CREATE TRIGGER trg_victim_after_update
AFTER UPDATE ON VICTIM
FOR EACH ROW
BEGIN
    -- Recalculate old shelter if changed
    IF OLD.ShelterID IS NOT NULL AND (NEW.ShelterID IS NULL OR OLD.ShelterID <> NEW.ShelterID) THEN
        UPDATE SHELTER
        SET Occupancy = (SELECT COUNT(*) FROM VICTIM WHERE ShelterID = OLD.ShelterID)
        WHERE ShelterID = OLD.ShelterID;

        UPDATE SHELTER
        SET Status = 'open'
        WHERE ShelterID = OLD.ShelterID AND Occupancy < Capacity AND Status = 'full';
    END IF;

    -- Recalculate new shelter if assigned
    IF NEW.ShelterID IS NOT NULL AND (OLD.ShelterID IS NULL OR OLD.ShelterID <> NEW.ShelterID) THEN
        UPDATE SHELTER
        SET Occupancy = (SELECT COUNT(*) FROM VICTIM WHERE ShelterID = NEW.ShelterID)
        WHERE ShelterID = NEW.ShelterID;

        UPDATE SHELTER
        SET Status = 'full'
        WHERE ShelterID = NEW.ShelterID AND Occupancy >= Capacity AND Status = 'open';
    END IF;
END$$

-- 4. trg_victim_after_delete: Sync Shelter Occupancy on Delete
DROP TRIGGER IF EXISTS trg_victim_after_delete$$
CREATE TRIGGER trg_victim_after_delete
AFTER DELETE ON VICTIM
FOR EACH ROW
BEGIN
    IF OLD.ShelterID IS NOT NULL THEN
        UPDATE SHELTER
        SET Occupancy = (SELECT COUNT(*) FROM VICTIM WHERE ShelterID = OLD.ShelterID)
        WHERE ShelterID = OLD.ShelterID;

        UPDATE SHELTER
        SET Status = 'open'
        WHERE ShelterID = OLD.ShelterID AND Occupancy < Capacity AND Status = 'full';
    END IF;
END$$

-- 5. trg_request_before_insert: Auto-escalate Priority for Large Scale Requests
DROP TRIGGER IF EXISTS trg_request_before_insert$$
CREATE TRIGGER trg_request_before_insert
BEFORE INSERT ON EMERGENCY_REQUEST
FOR EACH ROW
BEGIN
    DECLARE v_severity VARCHAR(20);

    SELECT Severity INTO v_severity
    FROM DISASTER
    WHERE DisasterID = NEW.DisasterID;

    IF NEW.PeopleCount >= 20 AND v_severity IN ('high', 'critical') THEN
        SET NEW.Priority = 'critical';
    END IF;
END$$

-- 6. trg_request_audit_update: Audit Log on Emergency Request Status Changes
DROP TRIGGER IF EXISTS trg_request_audit_update$$
CREATE TRIGGER trg_request_audit_update
AFTER UPDATE ON EMERGENCY_REQUEST
FOR EACH ROW
BEGIN
    IF OLD.Status <> NEW.Status OR OLD.RescueTeamID <=> NEW.RescueTeamID THEN
        INSERT INTO AUDIT_LOG (TableName, Action, RecordID, OldValues, NewValues, ChangedBy)
        VALUES (
            'EMERGENCY_REQUEST',
            'UPDATE',
            CAST(NEW.RequestID AS CHAR),
            JSON_OBJECT('Status', OLD.Status, 'Priority', OLD.Priority, 'RescueTeamID', OLD.RescueTeamID),
            JSON_OBJECT('Status', NEW.Status, 'Priority', NEW.Priority, 'RescueTeamID', NEW.RescueTeamID),
            'TRIGGER_AUDIT'
        );
    END IF;
END$$

DELIMITER ;

-- b: ANALYTICAL VIEWS

-- 1. v_active_disasters_summary
CREATE OR REPLACE VIEW v_active_disasters_summary AS
SELECT 
    d.DisasterID,
    d.DisasterType,
    d.Severity,
    d.Location,
    d.State,
    d.ReportedAt,
    d.Status AS DisasterStatus,
    u.Name AS ReportedByName,
    COUNT(DISTINCT v.VictimID) AS TotalVictims,
    SUM(CASE WHEN v.RescueStatus = 'trapped' THEN 1 ELSE 0 END) AS TrappedVictims,
    SUM(CASE WHEN v.RescueStatus = 'rescued' THEN 1 ELSE 0 END) AS RescuedVictims,
    SUM(CASE WHEN v.RescueStatus = 'sheltered' THEN 1 ELSE 0 END) AS ShelteredVictims,
    SUM(CASE WHEN v.ConditionStatus = 'Critical' THEN 1 ELSE 0 END) AS CriticalConditionVictims,
    COUNT(DISTINCT er.RequestID) AS TotalEmergencyRequests,
    SUM(CASE WHEN er.Status IN ('pending', 'assigned', 'en_route') THEN 1 ELSE 0 END) AS UnresolvedRequests,
    IFNULL(SUM(dtn.Quantity), 0) AS TotalAidUnitsReceived
FROM DISASTER d
JOIN USER u ON d.ReportedBy = u.UserID
LEFT JOIN VICTIM v ON d.DisasterID = v.DisasterID
LEFT JOIN EMERGENCY_REQUEST er ON d.DisasterID = er.DisasterID
LEFT JOIN NGO_DONATION dtn ON d.DisasterID = dtn.DisasterID
WHERE d.Status = 'active'
GROUP BY d.DisasterID, d.DisasterType, d.Severity, d.Location, d.State, d.ReportedAt, d.Status, u.Name;

-- 2. v_shelter_availability
CREATE OR REPLACE VIEW v_shelter_availability AS
SELECT 
    s.ShelterID,
    s.ShelterName,
    s.Location,
    s.State,
    s.Capacity,
    s.Occupancy AS RecordedOccupancy,
    COUNT(v.VictimID) AS ComputedLiveOccupancy,
    (s.Capacity - COUNT(v.VictimID)) AS AvailableSlots,
    ROUND((COUNT(v.VictimID) / s.Capacity) * 100, 2) AS OccupancyPercentage,
    s.Status AS ShelterStatus,
    sm.ManagerID,
    u.Name AS ManagerName,
    s.ContactPhone,
    s.Facilities,
    s.Resources,
    s.Latitude,
    s.Longitude
FROM SHELTER s
JOIN SHELTER_MANAGER sm ON s.ManagerID = sm.ManagerID
JOIN USER u ON sm.ManagerID = u.UserID
LEFT JOIN VICTIM v ON s.ShelterID = v.ShelterID
GROUP BY s.ShelterID, s.ShelterName, s.Location, s.State, s.Capacity, s.Occupancy, s.Status, sm.ManagerID, u.Name, s.ContactPhone, s.Facilities, s.Resources, s.Latitude, s.Longitude;

-- 3. v_team_workload
CREATE OR REPLACE VIEW v_team_workload AS
SELECT 
    rt.RescueTeamID,
    rt.TeamName,
    rt.Specialization,
    rt.MembersCount,
    rt.Status AS OperationalStatus,
    u.Name AS LeaderName,
    u.Phone AS LeaderPhone,
    rt.CurrentBaseLocation,
    rt.Latitude,
    rt.Longitude,
    COUNT(er.RequestID) AS TotalAssignedRequests,
    SUM(CASE WHEN er.Status IN ('assigned', 'en_route') THEN 1 ELSE 0 END) AS ActiveMissions,
    SUM(CASE WHEN er.Status = 'resolved' THEN 1 ELSE 0 END) AS CompletedMissions,
    RANK() OVER (ORDER BY SUM(CASE WHEN er.Status = 'resolved' THEN 1 ELSE 0 END) DESC) AS EfficiencyRank
FROM RESCUE_TEAM rt
JOIN USER u ON rt.LeaderUserID = u.UserID
LEFT JOIN EMERGENCY_REQUEST er ON rt.RescueTeamID = er.RescueTeamID
GROUP BY rt.RescueTeamID, rt.TeamName, rt.Specialization, rt.MembersCount, rt.Status, u.Name, u.Phone, rt.CurrentBaseLocation, rt.Latitude, rt.Longitude;

-- 4. v_pending_critical_requests
CREATE OR REPLACE VIEW v_pending_critical_requests AS
SELECT 
    er.RequestID,
    er.RequestType,
    er.Priority,
    er.PeopleCount,
    er.Location AS IncidentLocation,
    er.Description,
    er.CreatedAt,
    TIMESTAMPDIFF(MINUTE, er.CreatedAt, NOW()) AS ElapsedMinutesWaiting,
    d.DisasterID,
    d.DisasterType,
    d.Severity AS DisasterSeverity,
    d.State AS DisasterState,
    u.Name AS CitizenName,
    u.Phone AS CitizenPhone,
    c.EmergencyContact
FROM EMERGENCY_REQUEST er
JOIN DISASTER d ON er.DisasterID = d.DisasterID
JOIN CITIZEN c ON er.CitizenID = c.CitizenID
JOIN USER u ON c.CitizenID = u.UserID
WHERE er.Status = 'pending' AND er.Priority IN ('critical', 'high')
ORDER BY 
    CASE er.Priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 ELSE 3 END,
    er.CreatedAt ASC;

-- 5. v_donation_summary
CREATE OR REPLACE VIEW v_donation_summary AS
SELECT 
    dtn.DisasterID,
    d.DisasterType,
    d.Location AS DisasterLocation,
    n.NGOID,
    n.NGOName,
    dtn.DonationType,
    COUNT(dtn.DonationID) AS DonationEvents,
    SUM(dtn.Quantity) AS TotalQuantity,
    MAX(dtn.DonationDate) AS LatestDonationDate
FROM NGO_DONATION dtn
JOIN NGO n ON dtn.NGOID = n.NGOID
JOIN DISASTER d ON dtn.DisasterID = d.DisasterID
GROUP BY dtn.DisasterID, d.DisasterType, d.Location, n.NGOID, n.NGOName, dtn.DonationType;



DELIMITER $$

--  c: STORED PROCEDURES (With Row-level Locking & Transactions)


DROP PROCEDURE IF EXISTS sp_assign_rescue_team$$
CREATE PROCEDURE sp_assign_rescue_team(
    IN p_request_id INT,
    IN p_team_id INT,
    IN p_assigned_by VARCHAR(100)
)
proc_label: BEGIN
    DECLARE v_req_status VARCHAR(20);
    DECLARE v_team_status VARCHAR(20);
    DECLARE v_team_name VARCHAR(120);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- 1. Lock and verify the emergency request
    SELECT Status INTO v_req_status
    FROM EMERGENCY_REQUEST
    WHERE RequestID = p_request_id
    FOR UPDATE;

    IF v_req_status IS NULL THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Emergency request not found';
    END IF;

    IF v_req_status IN ('resolved', 'cancelled') THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Cannot assign team to a resolved or cancelled request';
    END IF;

    -- 2. Lock and verify the rescue team
    SELECT Status, TeamName INTO v_team_status, v_team_name
    FROM RESCUE_TEAM
    WHERE RescueTeamID = p_team_id
    FOR UPDATE;

    IF v_team_status IS NULL THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Rescue team not found';
    END IF;

    IF v_team_status <> 'available' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Rescue team is currently not available (busy or offline)';
    END IF;

    -- 3. Execute atomic state changes
    UPDATE EMERGENCY_REQUEST
    SET RescueTeamID = p_team_id,
        Status = 'assigned'
    WHERE RequestID = p_request_id;

    UPDATE RESCUE_TEAM
    SET Status = 'busy'
    WHERE RescueTeamID = p_team_id;

    -- 4. Audit logging
    INSERT INTO AUDIT_LOG (TableName, Action, RecordID, OldValues, NewValues, ChangedBy)
    VALUES (
        'EMERGENCY_REQUEST',
        'UPDATE',
        CAST(p_request_id AS CHAR),
        JSON_OBJECT('Status', v_req_status, 'RescueTeamID', NULL),
        JSON_OBJECT('Status', 'assigned', 'RescueTeamID', p_team_id, 'TeamName', v_team_name),
        IFNULL(p_assigned_by, 'DISPATCH_PROC')
    );

    COMMIT;
END proc_label$$

DELIMITER ;


DROP PROCEDURE IF EXISTS sp_admit_victim_to_shelter$$
CREATE PROCEDURE sp_admit_victim_to_shelter(
    IN p_disaster_id INT,
    IN p_victim_id INT,
    IN p_shelter_id INT,
    IN p_admitted_by VARCHAR(100)
)
proc_label: BEGIN
    DECLARE v_capacity INT;
    DECLARE v_occupancy INT;
    DECLARE v_status VARCHAR(20);
    DECLARE v_old_shelter_id INT;
    DECLARE v_old_rescue_status VARCHAR(20);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- 1. Lock and inspect shelter capacity
    SELECT Capacity, Occupancy, Status INTO v_capacity, v_occupancy, v_status
    FROM SHELTER
    WHERE ShelterID = p_shelter_id
    FOR UPDATE;

    IF v_capacity IS NULL THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Shelter not found';
    END IF;

    IF v_status = 'closed' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Shelter is currently closed to new admissions';
    END IF;

    IF v_occupancy >= v_capacity THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Shelter is at 100% capacity. Admission rejected.';
    END IF;

    -- 2. Lock victim record
    SELECT ShelterID, RescueStatus INTO v_old_shelter_id, v_old_rescue_status
    FROM VICTIM
    WHERE DisasterID = p_disaster_id AND VictimID = p_victim_id
    FOR UPDATE;

    IF v_old_rescue_status IS NULL THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Victim record does not exist';
    END IF;

    -- 3. Update victim (occupancy trigger will sync count)
    UPDATE VICTIM
    SET ShelterID = p_shelter_id,
        RescueStatus = 'sheltered'
    WHERE DisasterID = p_disaster_id AND VictimID = p_victim_id;

    -- 4. Audit Log
    INSERT INTO AUDIT_LOG (TableName, Action, RecordID, OldValues, NewValues, ChangedBy)
    VALUES (
        'VICTIM',
        'UPDATE',
        CONCAT(p_disaster_id, '-', p_victim_id),
        JSON_OBJECT('ShelterID', v_old_shelter_id, 'RescueStatus', v_old_rescue_status),
        JSON_OBJECT('ShelterID', p_shelter_id, 'RescueStatus', 'sheltered'),
        IFNULL(p_admitted_by, 'SHELTER_MGR')
    );

    COMMIT;
END proc_label$$

DELIMITER ;


DROP PROCEDURE IF EXISTS sp_close_request$$
CREATE PROCEDURE sp_close_request(
    IN p_request_id INT,
    IN p_closed_by VARCHAR(100)
)
proc_label: BEGIN
    DECLARE v_team_id INT;
    DECLARE v_status VARCHAR(20);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT Status, RescueTeamID INTO v_status, v_team_id
    FROM EMERGENCY_REQUEST
    WHERE RequestID = p_request_id
    FOR UPDATE;

    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Request not found';
    END IF;

    IF v_status = 'resolved' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Request is already resolved';
    END IF;

    -- Mark request resolved
    UPDATE EMERGENCY_REQUEST
    SET Status = 'resolved',
        ResolvedAt = NOW()
    WHERE RequestID = p_request_id;

    -- Release rescue team if one was assigned
    IF v_team_id IS NOT NULL THEN
        UPDATE RESCUE_TEAM
        SET Status = 'available'
        WHERE RescueTeamID = v_team_id;
    END IF;

    -- Audit Log
    INSERT INTO AUDIT_LOG (TableName, Action, RecordID, OldValues, NewValues, ChangedBy)
    VALUES (
        'EMERGENCY_REQUEST',
        'UPDATE',
        CAST(p_request_id AS CHAR),
        JSON_OBJECT('Status', v_status),
        JSON_OBJECT('Status', 'resolved', 'ResolvedAt', NOW(), 'TeamReleased', v_team_id),
        IFNULL(p_closed_by, 'DISPATCH_SYSTEM')
    );

    COMMIT;
END proc_label$$

DELIMITER ;

