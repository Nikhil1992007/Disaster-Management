import os
import re
import time
from typing import List, Dict, Any, Optional
from backend.database import db, recent_executed_queries

CHART_HINTS = {
    2: "bar",
    5: "bar",
    8: "bar",
    9: "bar",
    10: "pie",
    11: "bar",
    12: "bar",
    15: "bar",
    16: "bar",
    18: "bar",
    19: "bar",
    21: "line"
}

class SqlLabRepository:
    _cached_queries: Optional[List[Dict[str, Any]]] = None

    @classmethod
    def _parse_queries_file(cls) -> List[Dict[str, Any]]:
        """Parses sql/queries.sql as the single authoritative source of truth for the 28 queries."""
        if cls._cached_queries is not None:
            return cls._cached_queries

        # Locate queries.sql
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        file_path = os.path.join(base_dir, "sql", "queries.sql")
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Could not find SQL queries showcase file at {file_path}")

        with open(file_path, "r", encoding="utf-8") as f:
            text = f.read()

        cat_matches = list(re.finditer(r'-- =+\s*\n-- CATEGORY \d+:\s*(.+?)\s*\n-- =+', text))

        pattern = re.compile(
            r'-- Query\s+(\d+):\s*([^\n]+)\n-- Title:\s*([^\n]+)\n-- Description:\s*([^\n]+)\n-- -+\n(.*?)(?=(?:-- -+\n-- Query\s+\d+:|-- =+\n-- CATEGORY|\Z))',
            re.DOTALL
        )

        parsed_queries = []
        for m in pattern.finditer(text):
            qid = int(m.group(1))
            qtype = m.group(2).strip()
            title = m.group(3).strip()
            desc = m.group(4).strip()
            sql = m.group(5).strip().rstrip(';') + ';'

            # Find enclosing category
            pos = m.start()
            cat = "General"
            for c in reversed(cat_matches):
                if c.start() < pos:
                    cat = c.group(1).strip()
                    break

            parsed_queries.append({
                "id": qid,
                "type": qtype,
                "title": title,
                "description": desc,
                "category": cat,
                "sql": sql,
                "recommended_chart": CHART_HINTS.get(qid),
                "is_explain": qid in (27, 28) or sql.strip().upper().startswith("EXPLAIN")
            })

        cls._cached_queries = parsed_queries
        return cls._cached_queries

    @classmethod
    def get_all_queries_meta(cls) -> List[Dict[str, Any]]:
        queries = cls._parse_queries_file()
        return [
            {
                "id": q["id"],
                "category": q["category"],
                "type": q["type"],
                "title": q["title"],
                "description": q["description"],
                "recommended_chart": q["recommended_chart"],
                "is_explain": q["is_explain"],
                "sql": q["sql"]
            }
            for q in queries
        ]

    @classmethod
    def run_query_by_id(cls, query_id: int) -> Dict[str, Any]:
        queries = cls._parse_queries_file()
        match = next((q for q in queries if q["id"] == query_id), None)
        if not match:
            raise ValueError(f"Prepared showcase Query #{query_id} not found.")

        start = time.perf_counter()
        results = db.execute_query(match["sql"])
        duration = round((time.perf_counter() - start) * 1000, 2)
        columns = list(results[0].keys()) if results else []

        return {
            "id": match["id"],
            "title": match["title"],
            "category": match["category"],
            "description": match["description"],
            "sql": match["sql"],
            "recommended_chart": match.get("recommended_chart"),
            "columns": columns,
            "rows": results,
            "row_count": len(results),
            "duration_ms": duration
        }

    @staticmethod
    def run_custom_query(sql_text: str) -> Dict[str, Any]:
        """
        Safely executes user SELECT queries with strict read-only validation.
        Runs under the read-only MySQL user connection to enforce database-level isolation.
        """
        clean_sql = sql_text.strip()

        # 1. Reject multiple statements
        if ";" in clean_sql.rstrip(";"):
            raise ValueError("Only single SQL statements are permitted.")

        # 2. Strict read-only keywords check
        disallowed_keywords = [
            r"\bINSERT\b", r"\bUPDATE\b", r"\bDELETE\b", r"\bDROP\b",
            r"\bALTER\b", r"\bTRUNCATE\b", r"\bCREATE\b", r"\bGRANT\b",
            r"\bREVOKE\b", r"\bEXEC\b", r"\bCALL\b",
            r"\bINTO\s+OUTFILE\b", r"\bINTO\s+DUMPFILE\b",
            r"\bSLEEP\s*\(", r"\bBENCHMARK\s*\("
        ]
        for pattern in disallowed_keywords:
            if re.search(pattern, clean_sql, flags=re.IGNORECASE):
                raise ValueError(
                    "Forbidden statement or function. Only safe SELECT, WITH, and EXPLAIN queries are permitted in SQL Lab."
                )

        # 3. Must begin with SELECT, WITH, or EXPLAIN
        if not re.match(r"^(SELECT|WITH|EXPLAIN)\b", clean_sql, flags=re.IGNORECASE):
            raise ValueError("Query must begin with SELECT, WITH, or EXPLAIN.")

        # 4. Limit enforcement if missing and not EXPLAIN
        if not re.search(r"\bLIMIT\b", clean_sql, flags=re.IGNORECASE) and not clean_sql.upper().startswith("EXPLAIN"):
            clean_sql = clean_sql.rstrip(";") + " LIMIT 100;"

        start = time.perf_counter()
        # Execute query using the dedicated read-only MySQL user connection pool
        results = db.execute_query(clean_sql, readonly_user=True)
        duration = round((time.perf_counter() - start) * 1000, 2)
        columns = list(results[0].keys()) if results else []

        return {
            "sql": clean_sql,
            "columns": columns,
            "rows": results,
            "row_count": len(results),
            "duration_ms": duration
        }

    @staticmethod
    def get_live_execution_buffer() -> List[Dict[str, Any]]:
        return list(recent_executed_queries)
