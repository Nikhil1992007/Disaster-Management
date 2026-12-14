# Smart Disaster Management & Emergency Response System (SDMERS)
### A Full-Stack DBMS Course Project with Visible MySQL 8 Queries, Stored Procedures, Triggers, Views & AI Agents

![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat&logo=fastapi&logoColor=white)
![MySQL](https://img.shields.io/badge/Database-MySQL_8.0-4479A1?style=flat&logo=mysql&logoColor=white)
![React](https://img.shields.io/badge/Frontend-React_18_+_Vite-61DAFB?style=flat&logo=react&logoColor=black)
![TailwindCSS](https://img.shields.io/badge/UI-TailwindCSS-38B2AC?style=flat&logo=tailwind-css&logoColor=white)
![Normalization](https://img.shields.io/badge/Schema-3NF_Normalized-blueviolet)

---

## 1. Project Overview & Architectural Highlights

SDMERS is an emergency response coordination platform designed specifically as an exemplary **Database Management Systems (DBMS)** capstone project. 
Unlike standard web apps that conceal SQL behind an Object-Relational Mapper (ORM), **SDMERS uses 100% raw, parameterized SQL across a clean repository layer**. Every query, transaction, trigger, and view is prominently visible in the code and accessible live in the application's **SQL Lab**.

### Core Technical Highlights:
- **Zero ORM:** Raw parameterized SQL only (no SQLAlchemy, Tortoise, or Django ORM).
- **MySQL 8.0 Advanced Features:**
  - **Stored Procedures with Locking Transactions:** `sp_assign_rescue_team`, `sp_admit_victim_to_shelter`, and `sp_close_request` utilizing `START TRANSACTION`, `SELECT ... FOR UPDATE`, and `ROLLBACK` on exceptions.
  - **Automated Triggers:** Synchronizes derived shelter occupancy, enforces capacity constraints via `SIGNAL SQLSTATE`, auto-escalates mass-casualty priorities, and streams audit traces into `AUDIT_LOG`.
  - **5 Analytical Views:** `v_active_disasters_summary`, `v_shelter_availability`, `v_team_workload`, `v_pending_critical_requests`, and `v_donation_summary`.
  - **28 Categorized SQL Queries:** Covering Equijoin, Non-Equijoin, Self Join, Natural Join, Outer Joins, GROUP BY + HAVING, Correlated Subqueries, Relational Division with `NOT EXISTS`, CTEs, Recursive CTEs, Window Functions (`RANK`, `DENSE_RANK`, `ROW_NUMBER`, Running `SUM`, `LAG`), Set Operations, and `EXPLAIN` execution plans.
- **Role-Based Portals:** Tailored interfaces for `Admin`, `Citizen`, `Rescue Team`, `Shelter Manager`, `Volunteer`, and `NGO`.
- **Database-Grounded AI Agents:** 6 specialized agents calling strictly parameterized, read-only SQL functions with full grounding transparency ("Data Used" inspector) and offline fallback.
- **Emergency UI/UX:** Responsive emergency theme (deep navy + red/amber accents), interactive Leaflet map, Recharts data analytics, and floating multilingual AI chat.

---

## 2. Quick Demo Accounts

For immediate evaluation, the login page features **1-Click Quick Demo Login** buttons. Every account uses the default password `password123`:

| Role | Name | Email | Password | Primary Capability |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | State Control Room Admin | `admin@disaster.gov.in` | `password123` | Command Center, Live Map, Dispatch, SQL Lab & Audit Logs |
| **Citizen** | Aarav Patil | `aarav.patil@gmail.com` | `password123` | GPS SOS reporting, AI Triage, Track Requests, Shelter Finder |
| **Rescue Team** | Commandant Rajesh Verma | `cmdt.verma@ndrf.gov.in` | `password123` | Priority Mission Queue, En-Route / Resolve Actions (`sp_close_request`) |
| **Shelter Manager**| Rajesh Sawant | `rajesh.sawant@mcgm.gov.in` | `password123` | Occupancy sync, Admit Victims (`sp_admit_victim_to_shelter`) |
| **Volunteer** | Devendra Kulkarni | `devendra.k@volunteers.in` | `password123` | Skill-matched field missions (Boat navigation, First Aid) |
| **NGO** | Goonj Humanitarian Aid | `contact@goonj.org` | `password123` | Record supply donations, Disaster needs, Relational Division |

---

## 3. How to Run Locally

### Option A: Local Run (Fastest)

#### 1. Install Backend Dependencies & Provision Database
Install Python requirements, then run the automated root setup script (connects to MySQL 8, creates database, executes all schemas, stored procedures, triggers, views, seeds demo accounts, creates read-only user, and generates `.env`):
```bash
pip install -r backend/requirements.txt
python setup.py
```

#### 2. Backend (FastAPI)
```bash
# In project root (requires MySQL 8 running locally)
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
API Documentation & Swagger UI: **`http://localhost:8000/docs`**

#### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

### Option B: Docker Compose (Full Stack with MySQL 8)

```bash
# Copy environment template and configure MYSQL_PASSWORD & JWT_SECRET in .env
cp .env.example .env

# Build and run MySQL 8.0, Backend, and Frontend containers simultaneously
docker-compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API Docs: `http://localhost:8000/docs`
- MySQL 8: `localhost:3306` (configured via `.env`)

---

## 4. How Each Project Requirement Maps to this Codebase

| Requirement | Implementation in SDMERS | Exact File / Line Reference |
| :--- | :--- | :--- |
| **MySQL 8 Raw SQL (No ORM)** | Connection pool executing raw parameterized SQL exclusively | `backend/database.py`, `backend/repositories/` |
| **Table-Per-Subtype ISA Hierarchy** | `USER` specialized into `CITIZEN`, `VOLUNTEER`, `NGO`, `SHELTER_MANAGER` | `sql/schema.sql`, `ER_Relational_Mapping.md` |
| **Weak Entity with Composite PK** | `VICTIM(DisasterID, VictimID)` with `ON DELETE CASCADE` | `sql/schema.sql` (Line 95) |
| **Derived Occupancy Sync via Triggers** | `AFTER INSERT`, `UPDATE`, `DELETE` on `VICTIM` recalibrating `SHELTER.Occupancy` | `sql/procedures_triggers_views.sql` (Lines 195-255) |
| **Enforce Capacity via Triggers** | `BEFORE UPDATE` on `VICTIM` blocking overcapacity with `SIGNAL SQLSTATE` | `sql/procedures_triggers_views.sql` (Lines 175-194) |
| **Priority Escalation Trigger** | Mass rescue ($\ge 20$ people) auto-escalates priority to `critical` | `sql/procedures_triggers_views.sql` (Lines 256-274) |
| **Audit Log Trigger** | Changes written to `AUDIT_LOG` with JSON old/new values | `sql/procedures_triggers_views.sql` (Lines 275-296) |
| **Stored Procedures with Row Locks** | `sp_assign_rescue_team`, `sp_admit_victim_to_shelter`, `sp_close_request` (`FOR UPDATE`) | `sql/procedures_triggers_views.sql` (Lines 15-170) |
| **Analytical Views** | 5 Views for active disasters, live shelter availability, workload rankings | `sql/procedures_triggers_views.sql` (Lines 300-410) |
| **28 Categorized SQL Queries** | Equi/Non-equi/Self/Natural/Outer joins, Relational Division, Recursive CTE, Window funcs | `sql/queries.sql`, `backend/repositories/sql_lab_repo.py` |
| **SQL Lab UI Page** | Interactive runner, raw syntax view, tabular results, charts, custom SELECT sandbox | `frontend/src/pages/admin/SqlLabPage.jsx` |
| **Role-Based Auth (JWT + Bcrypt)** | Route guards in FastAPI (`require_roles`) and React Context | `backend/auth/security.py`, `frontend/src/App.jsx` |
| **Database-Grounded AI Agents** | Triage, Dispatch, Shelter Allocation, Chat, Resource Matching, SitRep (Deterministic rule-based heuristics by default; Google Gemini 1.5-enhanced with strict JSON triage & multilingual phrasing when GEMINI_API_KEY is configured) | `backend/agents/`, `backend/agents/llm.py` |
| **PDF Situation Report Generator** | Formal SitRep generation using ReportLab with one-click download | `backend/agents/sitrep_agent.py` |

---

## 5. 5-Minute Viva Walkthrough Script (For Exam / Presentation)

*Use this structured 5-minute explanation during your viva evaluation.*

### Minute 1: ER Design & ISA Specialization
> "Good morning, examiners. The core of this project is a 3NF-normalized relational database built for multi-agency emergency response. 
> Looking at the schema in `sql/schema.sql`, we model a `USER` generalization hierarchy using the **Table-Per-Subtype** design pattern. Base credentials reside in `USER`, while specialized attributes reside in `CITIZEN` (`EmergencyContact`), `VOLUNTEER` (`Skills`), `NGO` (`RegistrationNumber`), and `SHELTER_MANAGER` (`ManagedSince`). Subtype primary keys are simultaneously foreign keys referencing `USER(UserID)` with `ON DELETE CASCADE`.
> For casualties, `VICTIM` is designed as a **Weak Entity** identified by composite primary key `(DisasterID, VictimID)`. When a disaster record is deleted, all dependent victim logs are cascaded atomically."

### Minute 2: Normalization to 3NF & Derived Attribute Handling
> "The schema satisfies Third Normal Form (3NF):
> 1. **1NF:** Every column contains atomic scalar values without repeating arrays.
> 2. **2NF:** In composite key `VICTIM(DisasterID, VictimID)`, attributes like `ConditionStatus` and `RescueStatus` depend on the whole composite key, eliminating partial dependencies.
> 3. **3NF:** We eliminated transitive dependencies ($X \rightarrow Y \rightarrow Z$). For example, `SHELTER` only stores `ManagerID`, without duplicating contact numbers.
> Furthermore, `Shelter.Occupancy` is technically a derived attribute ($\sum \text{Victims sheltered}$). Rather than allowing update anomalies, we maintain it through synchronized `AFTER INSERT`, `UPDATE`, and `DELETE` database triggers, and verify it with the analytical view `v_shelter_availability` using `COUNT(v.VictimID)`."

### Minute 3: Stored Procedure with Row-Level Locking (`sp_assign_rescue_team`)
> "Let us look at procedure `sp_assign_rescue_team` in `sql/procedures_triggers_views.sql`. In an emergency, two operators might attempt to dispatch the same rescue team simultaneously.
> To prevent race conditions, the procedure initiates a transaction with `START TRANSACTION` and executes:
> `SELECT Status FROM RESCUE_TEAM WHERE RescueTeamID = p_team_id FOR UPDATE;`
> This places an exclusive write lock on the target index row. If the team is not `available`, the procedure triggers a `ROLLBACK` and raises `SIGNAL SQLSTATE '45000'`. If available, it atomically sets the request to `assigned`, the team to `busy`, logs the event into `AUDIT_LOG`, and commits."

### Minute 4: Triggers in Action
> "Our database features four triggers. Notice trigger `trg_victim_before_update`: when a victim is being assigned to a shelter, the trigger inspects the shelter's current occupancy and capacity. If $\text{Occupancy} \ge \text{Capacity}$, it aborts the operation with `SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Shelter capacity limit reached'`.
> Similarly, trigger `trg_request_before_insert` inspects incoming emergency requests: if the affected people count $\ge 20$ and the disaster severity is `high` or `critical`, it automatically escalates the priority column to `critical`."

### Minute 5: Advanced SQL & The SQL Lab Showcase
> "Finally, let us open the **SQL Lab** in our frontend:
> 1. **Relational Division (Query #14):** Using double `NOT EXISTS`, we identify NGOs who have donated to *every* active disaster. This is pure relational division ($A \div B$).
> 2. **Window Functions (Query #18 & #21):** We use `RANK() OVER (ORDER BY resolved_requests DESC)` to rank rescue team efficiency, and a running cumulative sum `SUM(Quantity) OVER (PARTITION BY DisasterID ORDER BY DonationDate ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)` for aid accumulation.
> 3. **Recursive CTE (Query #17):** Simulates a multi-stage operational severity escalation timeline.
> Every query can be executed live with real-time execution times displayed in milliseconds."

---

## 6. Core Simplified Operations & Real-Time Flow

SDMERS implements a core end-to-end incident reporting, triage, and multi-agency response flow operating strictly on MySQL 8:

1. **Citizen Incident Reporting (`POST /api/citizen/report-disaster`):**
   - Citizen provides incident type, severity, location, description, and optional photo upload.
   - **"Use My Location"** button auto-populates exact browser GPS coordinates (`latitude`, `longitude`).
   - Photos are stored in `/uploads/` and tracked in `DISASTER.PhotoPath`.
   - Citizens can track the live status (`active`, `contained`, `resolved`) and photo previews of their reported incidents (`GET /api/citizen/my-reports`).

2. **10-Second Telemetry Sync for Response Teams:**
   - **Rescue Command (`GET /api/rescue/active-disasters`):** Auto-refreshes every 10 seconds to show newly reported disasters with severity, location, photo, and citizen reporter contact phone number. Rescuers can claim and mark missions `en_route` or `resolved`.
   - **Shelter Logistics (`GET /api/shelter/nearby-disasters`):** Auto-refreshes every 10 seconds to display disasters in the shelter's vicinity, sorted dynamically by spherical distance.

3. **Nearest Shelter AI Agent (`POST /api/agents/nearest-shelters`):**
   - Available to all authenticated users via the top navigation bar and dashboard pills.
   - Uses the **Haversine trigonometric formula** directly in MySQL 8 to query open relief shelters (`Status = 'open' AND (Capacity - Occupancy) > 0`).
   - Returns the 3 closest shelters with distance in kilometers, available beds, on-site facilities, and manager contact phone.
   - Operates 100% offline with deterministic heuristics, and optionally uses Google Gemini to phrase reassuring advice when an API key is provided.

4. **Security & Route Guarding:**
   - **SQL Lab is hidden** from non-admin navigation and restricted by server-side `require_roles(["admin"])`.
   - Public registration allows only `citizen`, `volunteer`, `ngo`, and `shelter_manager`.
   - Every API endpoint derives user identity strictly from the verified JWT access token.

---

## 7. Running the Automated Test Suite

To verify all database constraints, concurrency row locks, and the end-to-end flow:

```bash
# Run the complete test suite with pytest
python -m pytest backend/tests -v
```

This tests:
- Stored procedure concurrency row locks (`SELECT ... FOR UPDATE` blocking double assignments)
- Trigger enforcement (capacity limits, occupancy recalibration, priority escalation)
- Real salted PBKDF2 password verification
- Citizen disaster reporting with photo upload & disk persistence
- Real-time visibility on rescue and shelter feeds
- Haversine distance accuracy for Chiplun coordinates (~0.4 km)


