DROP DATABASE IF EXISTS disaster_management;
CREATE DATABASE disaster_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE disaster_management;

-- ------------------------------------------------------------------------------
-- 1. BASE ENTITY: USER
-- ------------------------------------------------------------------------------
CREATE TABLE USER (
    UserID INT AUTO_INCREMENT PRIMARY KEY,
    Name VARCHAR(100) NOT NULL,
    Email VARCHAR(120) NOT NULL UNIQUE,
    Phone VARCHAR(20) NOT NULL,
    UserType ENUM('citizen', 'volunteer', 'ngo', 'shelter_manager', 'rescue_team', 'admin') NOT NULL,
    Password VARCHAR(255) NOT NULL,
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_email (Email),
    INDEX idx_user_type (UserType)
);

-- ------------------------------------------------------------------------------
-- 2. ISA SPECIALIZATIONS (Table-per-subtype, PK is FK to USER.UserID)
-- ------------------------------------------------------------------------------
CREATE TABLE CITIZEN (
    CitizenID INT PRIMARY KEY,
    EmergencyContact VARCHAR(20) NOT NULL,
    HomeAddress VARCHAR(255),
    CONSTRAINT fk_citizen_user FOREIGN KEY (CitizenID) REFERENCES USER(UserID) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE VOLUNTEER (
    VolunteerID INT PRIMARY KEY,
    Skills VARCHAR(255) NOT NULL,
    AvailabilityStatus ENUM('available', 'deployed', 'unavailable') DEFAULT 'available',
    CONSTRAINT fk_volunteer_user FOREIGN KEY (VolunteerID) REFERENCES USER(UserID) ON DELETE CASCADE ON UPDATE CASCADE,
    INDEX idx_volunteer_status (AvailabilityStatus)
);

CREATE TABLE NGO (
    NGOID INT PRIMARY KEY,
    NGOName VARCHAR(150) NOT NULL,
    RegistrationNumber VARCHAR(50) NOT NULL UNIQUE,
    HeadquartersLocation VARCHAR(150) NOT NULL,
    CONSTRAINT fk_ngo_user FOREIGN KEY (NGOID) REFERENCES USER(UserID) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE SHELTER_MANAGER (
    ManagerID INT PRIMARY KEY,
    ManagedSince DATE NOT NULL,
    ShiftTiming VARCHAR(50) DEFAULT '24x7 Emergency',
    CONSTRAINT fk_manager_user FOREIGN KEY (ManagerID) REFERENCES USER(UserID) ON DELETE CASCADE ON UPDATE CASCADE
);

-- ------------------------------------------------------------------------------
-- 3. DISASTER ENTITY
-- ------------------------------------------------------------------------------
CREATE TABLE DISASTER (
    DisasterID INT AUTO_INCREMENT PRIMARY KEY,
    DisasterType ENUM('Flood', 'Earthquake', 'Cyclone', 'Landslide', 'Fire', 'Industrial') NOT NULL,
    Severity ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'medium',
    Location VARCHAR(150) NOT NULL,
    State VARCHAR(100) NOT NULL,
    Latitude DECIMAL(10, 8),
    Longitude DECIMAL(11, 8),
    ReportedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    Status ENUM('active', 'contained', 'resolved') NOT NULL DEFAULT 'active',
    ReportedBy INT NOT NULL,
    Description TEXT,
    PhotoPath VARCHAR(255) NULL,
    CONSTRAINT fk_disaster_reporter FOREIGN KEY (ReportedBy) REFERENCES USER(UserID) ON UPDATE CASCADE,
    INDEX idx_disaster_status (Status),
    INDEX idx_disaster_severity (Severity),
    INDEX idx_disaster_state_type (State, DisasterType)
);

-- ------------------------------------------------------------------------------
-- 4. SHELTER ENTITY
-- ------------------------------------------------------------------------------
CREATE TABLE SHELTER (
    ShelterID INT AUTO_INCREMENT PRIMARY KEY,
    ShelterName VARCHAR(150) NOT NULL,
    Location VARCHAR(150) NOT NULL,
    State VARCHAR(100) NOT NULL,
    Capacity INT NOT NULL,
    Occupancy INT NOT NULL DEFAULT 0,
    Facilities TEXT,
    Resources TEXT,
    Status ENUM('open', 'full', 'closed') NOT NULL DEFAULT 'open',
    ManagerID INT NOT NULL,
    ContactPhone VARCHAR(20),
    Latitude DECIMAL(10, 8),
    Longitude DECIMAL(11, 8),
    CONSTRAINT chk_shelter_capacity CHECK (Capacity > 0),
    CONSTRAINT chk_shelter_occupancy CHECK (Occupancy >= 0 AND Occupancy <= Capacity),
    CONSTRAINT fk_shelter_manager FOREIGN KEY (ManagerID) REFERENCES SHELTER_MANAGER(ManagerID) ON UPDATE CASCADE,
    INDEX idx_shelter_status (Status),
    INDEX idx_shelter_location (Location),
    INDEX idx_shelter_state (State)
);

-- ------------------------------------------------------------------------------
-- 5. RESCUE_TEAM ENTITY
-- ------------------------------------------------------------------------------
CREATE TABLE RESCUE_TEAM (
    RescueTeamID INT AUTO_INCREMENT PRIMARY KEY,
    TeamName VARCHAR(120) NOT NULL,
    Specialization ENUM('Water Rescue', 'Collapse Search & Rescue', 'Medical First Response', 'Firefighting', 'High Altitude', 'Hazmat') NOT NULL,
    MembersCount INT NOT NULL,
    Equipment TEXT,
    Status ENUM('available', 'busy', 'offline') NOT NULL DEFAULT 'available',
    LeaderUserID INT NOT NULL,
    CurrentBaseLocation VARCHAR(150) NOT NULL,
    Latitude DECIMAL(10, 8),
    Longitude DECIMAL(11, 8),
    CONSTRAINT chk_team_members CHECK (MembersCount > 0),
    CONSTRAINT fk_team_leader FOREIGN KEY (LeaderUserID) REFERENCES USER(UserID) ON UPDATE CASCADE,
    INDEX idx_team_status (Status),
    INDEX idx_team_specialization (Specialization)
);

-- ------------------------------------------------------------------------------
-- 6. VICTIM ENTITY (Weak Entity: Composite PK (DisasterID, VictimID))
-- ------------------------------------------------------------------------------
CREATE TABLE VICTIM (
    DisasterID INT NOT NULL,
    VictimID INT NOT NULL,
    Name VARCHAR(100) NOT NULL,
    Age INT NOT NULL,
    Gender ENUM('Male', 'Female', 'Other') NOT NULL,
    ConditionStatus ENUM('Uninjured', 'Minor Injuries', 'Critical', 'Deceased') NOT NULL DEFAULT 'Minor Injuries',
    RescueStatus ENUM('trapped', 'rescued', 'sheltered', 'deceased') NOT NULL DEFAULT 'trapped',
    ShelterID INT NULL,
    IdentifiedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    Notes VARCHAR(255),
    PRIMARY KEY (DisasterID, VictimID),
    CONSTRAINT chk_victim_age CHECK (Age >= 0),
    CONSTRAINT fk_victim_disaster FOREIGN KEY (DisasterID) REFERENCES DISASTER(DisasterID) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_victim_shelter FOREIGN KEY (ShelterID) REFERENCES SHELTER(ShelterID) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_victim_status (RescueStatus),
    INDEX idx_victim_shelter (ShelterID),
    INDEX idx_victim_name (Name)
);

-- ------------------------------------------------------------------------------
-- 7. EMERGENCY_REQUEST ENTITY
-- ------------------------------------------------------------------------------
CREATE TABLE EMERGENCY_REQUEST (
    RequestID INT AUTO_INCREMENT PRIMARY KEY,
    RequestType ENUM('Evacuation', 'Medical Emergency', 'Food & Water', 'Search & Rescue', 'Shelter Needed') NOT NULL,
    Priority ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'medium',
    PeopleCount INT NOT NULL DEFAULT 1,
    Status ENUM('pending', 'assigned', 'en_route', 'resolved', 'cancelled') NOT NULL DEFAULT 'pending',
    CitizenID INT NOT NULL,
    DisasterID INT NOT NULL,
    RescueTeamID INT NULL,
    Location VARCHAR(200) NOT NULL,
    Latitude DECIMAL(10, 8),
    Longitude DECIMAL(11, 8),
    Description TEXT,
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    ResolvedAt DATETIME NULL,
    CONSTRAINT chk_people_count CHECK (PeopleCount > 0),
    CONSTRAINT fk_request_citizen FOREIGN KEY (CitizenID) REFERENCES CITIZEN(CitizenID) ON UPDATE CASCADE,
    CONSTRAINT fk_request_disaster FOREIGN KEY (DisasterID) REFERENCES DISASTER(DisasterID) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_request_team FOREIGN KEY (RescueTeamID) REFERENCES RESCUE_TEAM(RescueTeamID) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_request_status_priority (Status, Priority),
    INDEX idx_request_created (CreatedAt),
    INDEX idx_request_disaster (DisasterID)
);

-- ------------------------------------------------------------------------------
-- 8. NGO_DONATION ENTITY
-- ------------------------------------------------------------------------------
CREATE TABLE NGO_DONATION (
    DonationID INT AUTO_INCREMENT PRIMARY KEY,
    DonationType ENUM('Rations & Food', 'Medical Supplies', 'Clean Water', 'Blankets & Clothing', 'Shelter Kits', 'Cash Grant') NOT NULL,
    ResourceName VARCHAR(150) NOT NULL,
    Quantity INT NOT NULL,
    Unit VARCHAR(50) NOT NULL DEFAULT 'Units',
    DonationDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    Purpose VARCHAR(255) NOT NULL,
    NGOID INT NOT NULL,
    DisasterID INT NOT NULL,
    CONSTRAINT chk_donation_quantity CHECK (Quantity > 0),
    CONSTRAINT fk_donation_ngo FOREIGN KEY (NGOID) REFERENCES NGO(NGOID) ON UPDATE CASCADE,
    CONSTRAINT fk_donation_disaster FOREIGN KEY (DisasterID) REFERENCES DISASTER(DisasterID) ON UPDATE CASCADE,
    INDEX idx_donation_date (DonationDate),
    INDEX idx_donation_ngo (NGOID),
    INDEX idx_donation_disaster (DisasterID)
);

-- ------------------------------------------------------------------------------
-- 9. AUDIT_LOG ENTITY
-- ------------------------------------------------------------------------------
CREATE TABLE AUDIT_LOG (
    LogID INT AUTO_INCREMENT PRIMARY KEY,
    TableName VARCHAR(50) NOT NULL,
    Action ENUM('INSERT', 'UPDATE', 'DELETE') NOT NULL,
    RecordID VARCHAR(50) NOT NULL,
    OldValues JSON NULL,
    NewValues JSON NULL,
    ChangedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    ChangedBy VARCHAR(100) DEFAULT 'SYSTEM',
    INDEX idx_audit_table_action (TableName, Action),
    INDEX idx_audit_time (ChangedAt)
);

-- ------------------------------------------------------------------------------
-- 10. VOLUNTEER_ASSIGNMENT ENTITY
-- ------------------------------------------------------------------------------
CREATE TABLE VOLUNTEER_ASSIGNMENT (
    VolunteerID INT NOT NULL,
    DisasterID INT NOT NULL,
    AssignedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    Status ENUM('assigned', 'active', 'completed') DEFAULT 'assigned',
    PRIMARY KEY (VolunteerID, DisasterID),
    CONSTRAINT fk_volassign_vol FOREIGN KEY (VolunteerID) REFERENCES VOLUNTEER(VolunteerID) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_volassign_disaster FOREIGN KEY (DisasterID) REFERENCES DISASTER(DisasterID) ON DELETE CASCADE ON UPDATE CASCADE,
    INDEX idx_volassign_status (Status)
);


