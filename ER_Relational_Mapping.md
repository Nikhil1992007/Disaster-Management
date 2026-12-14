# ER-to-Relational Schema Mapping & Normalization Specification

**Project:** Smart Disaster Management & Emergency Response System (SDMERS)  
**Database:** MySQL 8.0+ / InnoDB Engine  
**Course:** Database Management Systems (DBMS)  

---

## 1. Relational Schema Representation

```
USER(UserID [PK], Name, Email [UNIQUE], Phone, UserType, Password, CreatedAt)

CITIZEN(CitizenID [PK, FK -> USER.UserID], EmergencyContact, HomeAddress)
VOLUNTEER(VolunteerID [PK, FK -> USER.UserID], Skills, AvailabilityStatus)
NGO(NGOID [PK, FK -> USER.UserID], NGOName, RegistrationNumber [UNIQUE], HeadquartersLocation)
SHELTER_MANAGER(ManagerID [PK, FK -> USER.UserID], ManagedSince, ShiftTiming)

DISASTER(DisasterID [PK], DisasterType, Severity, Location, State, Latitude, Longitude, ReportedAt, Status, ReportedBy [FK -> USER.UserID], Description)

SHELTER(ShelterID [PK], ShelterName, Location, State, Capacity, Occupancy, Facilities, Resources, Status, ManagerID [FK -> SHELTER_MANAGER.ManagerID], ContactPhone, Latitude, Longitude)

RESCUE_TEAM(RescueTeamID [PK], TeamName, Specialization, MembersCount, Equipment, Status, LeaderUserID [FK -> USER.UserID], CurrentBaseLocation, Latitude, Longitude)

VICTIM(DisasterID [PK, FK -> DISASTER.DisasterID ON DELETE CASCADE], VictimID [PK], Name, Age, Gender, ConditionStatus, RescueStatus, ShelterID [FK -> SHELTER.ShelterID NULLABLE], IdentifiedAt, Notes)

EMERGENCY_REQUEST(RequestID [PK], RequestType, Priority, PeopleCount, Status, CitizenID [FK -> CITIZEN.CitizenID], DisasterID [FK -> DISASTER.DisasterID ON DELETE CASCADE], RescueTeamID [FK -> RESCUE_TEAM.RescueTeamID NULLABLE], Location, Latitude, Longitude, Description, CreatedAt, ResolvedAt)

NGO_DONATION(DonationID [PK], DonationType, ResourceName, Quantity, Unit, DonationDate, Purpose, NGOID [FK -> NGO.NGOID], DisasterID [FK -> DISASTER.DisasterID])

AUDIT_LOG(LogID [PK], TableName, Action, RecordID, OldValues, NewValues, ChangedAt, ChangedBy)
```

---

## 2. ER-to-Relational Mapping Rules Applied

### Rule 1: Regular Entity Types
- `USER`, `DISASTER`, `SHELTER`, `RESCUE_TEAM`, and `NGO_DONATION` map directly to relational tables with surrogate primary keys (`AUTO_INCREMENT` integer PKs).

### Rule 2: ISA Specialization / Generalization Hierarchy
- **Entity:** `USER` has subtypes `CITIZEN`, `VOLUNTEER`, `NGO`, and `SHELTER_MANAGER`.
- **Mapping Technique Chosen:** **Table-Per-Subtype (Class Table Inheritance)**.
- **Justification:**
  1. Each subtype holds distinct non-overlapping attributes (e.g. `EmergencyContact` for Citizen, `RegistrationNumber` for NGO, `ManagedSince` for Shelter Manager).
  2. Preserves strict `NOT NULL` constraints on subtype-specific columns without leaving sparse `NULL` values that occur in a single-table union approach.
  3. The subtype primary key is simultaneously a foreign key pointing to `USER(UserID)` with `ON DELETE CASCADE ON UPDATE CASCADE`.

### Rule 3: Weak Entity Types
- **Entity:** `VICTIM` is a weak entity dependent on identifying owner entity `DISASTER`.
- **Relational Representation:**
  - Composite Primary Key: `(DisasterID, VictimID)`
  - Foreign Key: `DisasterID` references `DISASTER(DisasterID)` with `ON DELETE CASCADE`. If a disaster is purged, its dependent casualty log is cascaded cleanly.

### Rule 4: Binary 1 : M Relationships
- `Reports (USER 1 : M DISASTER)`: Foreign key `ReportedBy` in `DISASTER` references `USER(UserID)`.
- `Sheltered At (SHELTER 1 : M VICTIM)`: Nullable foreign key `ShelterID` in `VICTIM` references `SHELTER(ShelterID)`.
- `Related To (DISASTER 1 : M EMERGENCY_REQUEST)`: Foreign key `DisasterID` in `EMERGENCY_REQUEST` references `DISASTER(DisasterID)`.
- `Handled By (RESCUE_TEAM 1 : M EMERGENCY_REQUEST)`: Nullable foreign key `RescueTeamID` in `EMERGENCY_REQUEST` references `RESCUE_TEAM(RescueTeamID)`. Set to `NULL` until a team is assigned.
- `Donates (NGO 1 : M NGO_DONATION)`: Foreign key `NGOID` in `NGO_DONATION` references `NGO(NGOID)`.

---

## 3. 3NF Normalization Justification

### First Normal Form (1NF)
- Every column contains atomic, indivisible scalar values.
- Multi-valued attributes like multiple contact phones are broken down; lists of skills/facilities are structured as atomic descriptive text or distinct relationship tables.
- No repeating groups or row arrays.

### Second Normal Form (2NF)
- The database satisfies 1NF.
- **No Partial Functional Dependencies:** Every non-prime attribute is fully functionally dependent on the whole candidate key.
  - In `VICTIM(DisasterID, VictimID)`: `Name`, `Age`, `Gender`, `ConditionStatus`, and `RescueStatus` depend on the composite key `(DisasterID, VictimID)`, not on `DisasterID` alone.
  - In all single-key tables (`USER`, `DISASTER`, etc.), partial dependency is mathematically impossible.

### Third Normal Form (3NF)
- The database satisfies 2NF.
- **No Transitive Dependencies ($X \rightarrow Y \rightarrow Z$ where $X$ is key and $Y$ is non-key):**
  - In `SHELTER`, manager contact details are not repeated; only `ManagerID` is stored. Manager contact details must be retrieved via `USER`.
  - In `EMERGENCY_REQUEST`, citizen phone numbers and home addresses are not stored; they are referenced through `CitizenID`.
  - In `NGO_DONATION`, NGO registration number and headquarters are not stored; only `NGOID` is stored.
  - **Derived Attribute Treatment:** `Occupancy` in `SHELTER` is mathematically a derived attribute ($\text{Occupancy} = \sum \text{Victims sheltered}$). Storing derived columns risks update anomalies; to solve this cleanly:
    1. A suite of transactional triggers (`AFTER INSERT`, `AFTER UPDATE`, `AFTER DELETE` on `VICTIM`) automatically recalibrates `SHELTER.Occupancy`.
    2. Analytical view `v_shelter_availability` provides an on-the-fly computed `COUNT(v.VictimID)` count to guarantee zero update anomalies.

---

## 4. Transactional Concurrency & Row-Level Locking

In high-stress emergency response, race conditions occur if two dispatchers assign the same rescue team simultaneously or admit victims beyond shelter limits.

### Procedure `sp_assign_rescue_team(request_id, team_id)`:
```sql
START TRANSACTION;
-- Row lock request
SELECT Status INTO v_req_status FROM EMERGENCY_REQUEST WHERE RequestID = p_request_id FOR UPDATE;
-- Row lock team
SELECT Status INTO v_team_status FROM RESCUE_TEAM WHERE RescueTeamID = p_team_id FOR UPDATE;

IF v_team_status <> 'available' THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Rescue team is busy or offline';
END IF;

UPDATE EMERGENCY_REQUEST SET RescueTeamID = p_team_id, Status = 'assigned' WHERE RequestID = p_request_id;
UPDATE RESCUE_TEAM SET Status = 'busy' WHERE RescueTeamID = p_team_id;
COMMIT;
```
- By using `SELECT ... FOR UPDATE`, InnoDB places an exclusive write lock on the target index records, serializing concurrent dispatch attempts and preventing double-booking.

