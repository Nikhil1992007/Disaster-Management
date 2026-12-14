import os
import io
import datetime
from typing import Dict, Any, List
from backend.agents.agent_base import BaseAIAgent
from backend.database import db

reportlab_available = False
try:
    from reportlab.lib.pagesizes import letter
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib import colors
    reportlab_available = True
except ImportError:
    pass

class SituationReportAgent(BaseAIAgent):
    def __init__(self):
        super().__init__(name="SituationReportAgent", role="Command Center SitRep Generator")

    def generate_sitrep_data(self, acting_user: str = "ADMIN") -> Dict[str, Any]:
        """
        Executes analytical queries to assemble the daily operational situation report.
        """
        # 1. Active Disasters
        disasters_sql = "SELECT * FROM v_active_disasters_summary"
        disasters = self.execute_grounded_sql(disasters_sql)

        # 2. Requests Summary
        req_sql = """
        SELECT 
            COUNT(*) AS TotalRequests,
            SUM(CASE WHEN Status = 'pending' THEN 1 ELSE 0 END) AS PendingRequests,
            SUM(CASE WHEN Status = 'assigned' THEN 1 ELSE 0 END) AS AssignedRequests,
            SUM(CASE WHEN Status = 'resolved' THEN 1 ELSE 0 END) AS ResolvedRequests,
            SUM(CASE WHEN Priority = 'critical' AND Status != 'resolved' THEN 1 ELSE 0 END) AS UnresolvedCriticalRequests,
            SUM(PeopleCount) AS TotalPeopleAtRisk
        FROM EMERGENCY_REQUEST
        """
        req_summary = self.execute_grounded_sql(req_sql)[0]

        # 3. Shelter Occupancy
        shelter_sql = """
        SELECT 
            COUNT(*) AS TotalShelters,
            SUM(Capacity) AS TotalCapacity,
            SUM(Occupancy) AS TotalRecordedOccupancy,
            ROUND(SUM(Occupancy) * 100.0 / SUM(Capacity), 2) AS OverallOccupancyRate
        FROM SHELTER
        """
        shelter_summary = self.execute_grounded_sql(shelter_sql)[0]

        # 4. Top Rescue Teams
        teams_sql = "SELECT * FROM v_team_workload LIMIT 5"
        top_teams = self.execute_grounded_sql(teams_sql)

        now_str = datetime.datetime.now().strftime("%d-%b-%Y %H:%M hrs IST")

        report_markdown = f"""# NATIONAL EMERGENCY OPERATIONS CENTER (NEOC)
## DAILY SITUATION REPORT (SITREP)
**Report Issued:** {now_str}  
**Classification:** OPERATIONAL — IMMEDIATE ACTION  

---

### 1. EXECUTIVE SUMMARY
- **Active Critical Disasters:** {len(disasters)} incidents under coordinated response across Maharashtra, Kerala, Assam, and Uttarakhand.
- **Total Emergency Requests:** {req_summary['TotalRequests']} logged | **Pending:** {req_summary['PendingRequests']} | **Resolved:** {req_summary['ResolvedRequests']} ({round(req_summary['ResolvedRequests']*100.0/req_summary['TotalRequests'], 1) if req_summary['TotalRequests'] else 0}% clearance).
- **High Risk Citizens:** {req_summary['UnresolvedCriticalRequests']} unresolved critical requests impacting immediate lives.
- **Shelter Network:** {shelter_summary['TotalShelters']} facilities open with {shelter_summary['TotalCapacity']} total capacity ({shelter_summary['OverallOccupancyRate']}% aggregate occupancy).

---

### 2. DISASTER ZONE SUMMARY
"""
        for d in disasters:
            report_markdown += f"- **{d['DisasterType']} ({d['Severity'].upper()})** at {d['Location']}, {d['State']} — {d['TotalVictims']} victims logged ({d['CriticalConditionVictims']} critical), {d['UnresolvedRequests']} requests active.\n"

        report_markdown += f"""
---

### 3. TACTICAL PRIORITIES FOR NEXT 24 HOURS
1. Prioritize helicopter winch evacuations in Chamoli (Rishi Ganga ravine).
2. Expedite water purification tanker deliveries to Chiplun High School relief camp.
3. Deploy Reserve SDRF medical units to Meppadi Community Hall, Wayanad.
"""

        result = {
            "mode": "rules",
            "timestamp": now_str,
            "executive_summary": {
                "active_disasters_count": len(disasters),
                "total_requests": req_summary["TotalRequests"],
                "pending_requests": req_summary["PendingRequests"],
                "resolved_requests": req_summary["ResolvedRequests"],
                "unresolved_critical": req_summary["UnresolvedCriticalRequests"],
                "total_people_at_risk": req_summary["TotalPeopleAtRisk"],
                "shelter_capacity": shelter_summary["TotalCapacity"],
                "shelter_occupancy_rate": shelter_summary["OverallOccupancyRate"]
            },
            "disasters": disasters,
            "top_teams": top_teams,
            "markdown_report": report_markdown,
            "data_used": [
                {"tool": "v_active_disasters_summary", "sql": disasters_sql},
                {"tool": "req_sql", "sql": req_sql},
                {"tool": "shelter_sql", "sql": shelter_sql},
                {"tool": "v_team_workload", "sql": teams_sql}
            ]
        }
        self.log_agent_action("SITREP_GENERATION", {"timestamp": now_str}, user_identity=acting_user)
        return result

    def generate_pdf_bytes(self) -> bytes:
        """Builds a formal PDF document from the current SitRep metrics using ReportLab."""
        sitrep = self.generate_sitrep_data()
        if not reportlab_available:
            return sitrep["markdown_report"].encode("utf-8")
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontSize=16,
            textColor=colors.HexColor('#1E293B'),
            spaceAfter=6
        )
        sub_style = ParagraphStyle(
            'SubStyle',
            parent=styles['Normal'],
            fontSize=10,
            textColor=colors.HexColor('#64748B'),
            spaceAfter=12
        )
        body_style = ParagraphStyle(
            'BodyStyle',
            parent=styles['Normal'],
            fontSize=9,
            leading=13,
            textColor=colors.HexColor('#334155')
        )
        header_cell = ParagraphStyle(
            'HeaderCell',
            parent=styles['Normal'],
            fontSize=9,
            fontName="Helvetica-Bold",
            textColor=colors.white
        )

        elements = []
        elements.append(Paragraph("SMART DISASTER MANAGEMENT & EMERGENCY RESPONSE SYSTEM", title_style))
        elements.append(Paragraph(f"Official National Daily Situation Report (SitRep) — Issued: {sitrep['timestamp']}", sub_style))
        elements.append(Spacer(1, 10))

        # Metrics Table
        ex = sitrep["executive_summary"]
        kpi_data = [
            [
                Paragraph("<b>Active Disasters</b>", body_style), str(ex["active_disasters_count"]),
                Paragraph("<b>Total SOS Requests</b>", body_style), str(ex["total_requests"])
            ],
            [
                Paragraph("<b>Pending Critical Requests</b>", body_style), str(ex["unresolved_critical"]),
                Paragraph("<b>Resolved Missions</b>", body_style), str(ex["resolved_requests"])
            ],
            [
                Paragraph("<b>Shelter Capacity</b>", body_style), str(ex["shelter_capacity"]),
                Paragraph("<b>Shelter Utilization</b>", body_style), f"{ex['shelter_occupancy_rate']}%"
            ]
        ]
        t = Table(kpi_data, colWidths=[150, 100, 150, 100])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F8FAFC')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
            ('PADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(t)
        elements.append(Spacer(1, 15))

        # Active Disasters Table
        elements.append(Paragraph("<b>ACTIVE DISASTER THEATERS</b>", styles['Heading3']))
        d_table_data = [[
            Paragraph("Disaster", header_cell),
            Paragraph("Severity", header_cell),
            Paragraph("Location", header_cell),
            Paragraph("State", header_cell),
            Paragraph("Casualties", header_cell),
            Paragraph("Pending Req", header_cell)
        ]]
        for d in sitrep["disasters"]:
            d_table_data.append([
                Paragraph(d["DisasterType"], body_style),
                Paragraph(d["Severity"].upper(), body_style),
                Paragraph(d["Location"], body_style),
                Paragraph(d["State"], body_style),
                str(d["TotalVictims"]),
                str(d["UnresolvedRequests"])
            ])
        dt = Table(d_table_data, colWidths=[80, 60, 150, 80, 65, 75])
        dt.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#0F172A')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F1F5F9')]),
            ('PADDING', (0, 0), (-1, -1), 5),
        ]))
        elements.append(dt)
        elements.append(Spacer(1, 15))

        # Strategic Action Items
        elements.append(Paragraph("<b>STRATEGIC TACTICAL ACTION ITEMS (NEXT 24 HOURS)</b>", styles['Heading3']))
        elements.append(Paragraph("1. Maintain continuous aerial drone surveillance in Wayanad and Chamoli landslide gorges.", body_style))
        elements.append(Paragraph("2. Deploy secondary motorboat rafts from Pune NDRF hub to Chiplun low-lying neighborhoods.", body_style))
        elements.append(Paragraph("3. Facilitate immediate NGO medical restocking of antibiotics and anti-venom in Barpeta and Meppadi.", body_style))

        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()
