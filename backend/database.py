import time
import logging
from typing import Any, List, Dict, Optional, Tuple
from collections import deque
import pymysql
import pymysql.cursors
from dbutils.pooled_db import PooledDB
from backend.config import settings

logger = logging.getLogger("SDMERS_DB")
logging.basicConfig(level=logging.INFO)

# Circular buffer storing the last 100 raw SQL queries executed (for Viva & SQL Lab live viewer)
recent_executed_queries = deque(maxlen=100)

class DatabaseManager:
    def __init__(self):
        self.mode = "mysql"
        self._read_pool: Optional[PooledDB] = None
        self._write_pool: Optional[PooledDB] = None
        self._readonly_user_pool: Optional[PooledDB] = None
        self._init_connection_pools()

    def _init_connection_pools(self):
        """Initializes real MySQL 8 connection pools. Fails fast if MySQL is unreachable."""
        try:
            # 1. Test direct connectivity first
            test_conn = pymysql.connect(
                host=settings.MYSQL_HOST,
                port=settings.MYSQL_PORT,
                user=settings.MYSQL_USER,
                password=settings.MYSQL_PASSWORD,
                database=settings.MYSQL_DATABASE,
                charset="utf8mb4",
                cursorclass=pymysql.cursors.DictCursor,
                connect_timeout=5
            )
            test_conn.close()
        except Exception as e:
            msg = (
                f"\n{'='*70}\n"
                f"FATAL DATABASE ERROR: Unable to connect to MySQL 8 on {settings.MYSQL_HOST}:{settings.MYSQL_PORT}.\n"
                f"Database: '{settings.MYSQL_DATABASE}', User: '{settings.MYSQL_USER}'.\n"
                f"Details: {e}\n"
                f"Please ensure MySQL 8 is running and credentials in .env are correct.\n"
                f"{'='*70}\n"
            )
            logger.error(msg)
            raise RuntimeError(msg) from e

        # 2. Main read pool with autocommit=True so reused connections never serve stale snapshots
        self._read_pool = PooledDB(
            creator=pymysql,
            maxconnections=15,
            mincached=2,
            maxcached=5,
            blocking=True,
            host=settings.MYSQL_HOST,
            port=settings.MYSQL_PORT,
            user=settings.MYSQL_USER,
            password=settings.MYSQL_PASSWORD,
            database=settings.MYSQL_DATABASE,
            charset="utf8mb4",
            cursorclass=pymysql.cursors.DictCursor,
            autocommit=True
        )

        # 3. Main write pool with autocommit=False for explicit transactions
        self._write_pool = PooledDB(
            creator=pymysql,
            maxconnections=15,
            mincached=2,
            maxcached=5,
            blocking=True,
            host=settings.MYSQL_HOST,
            port=settings.MYSQL_PORT,
            user=settings.MYSQL_USER,
            password=settings.MYSQL_PASSWORD,
            database=settings.MYSQL_DATABASE,
            charset="utf8mb4",
            cursorclass=pymysql.cursors.DictCursor,
            autocommit=False
        )

        # 4. Read-only user pool (SELECT only) for SQL Lab custom queries & AI grounding
        try:
            self._readonly_user_pool = PooledDB(
                creator=pymysql,
                maxconnections=10,
                mincached=1,
                maxcached=4,
                blocking=True,
                host=settings.MYSQL_HOST,
                port=settings.MYSQL_PORT,
                user=settings.MYSQL_READONLY_USER,
                password=settings.MYSQL_READONLY_PASSWORD,
                database=settings.MYSQL_DATABASE,
                charset="utf8mb4",
                cursorclass=pymysql.cursors.DictCursor,
                autocommit=True
            )
            # Test readonly pool
            ro_conn = self._readonly_user_pool.connection()
            ro_conn.close()
            logger.info("Read-only MySQL pool initialized as user '%s'.", settings.MYSQL_READONLY_USER)
        except Exception as e:
            logger.warning(
                "Read-only user '%s' pool could not be initialized (%s). Falling back to read pool with query restrictions.",
                settings.MYSQL_READONLY_USER, e
            )
            self._readonly_user_pool = self._read_pool

        logger.info(
            "MySQL 8 connection pools initialized successfully on %s:%s (DB: %s)",
            settings.MYSQL_HOST, settings.MYSQL_PORT, settings.MYSQL_DATABASE
        )

    def execute_query(
        self, query: str, params: Optional[Tuple] = None, readonly_user: bool = False
    ) -> List[Dict[str, Any]]:
        """Executes a SELECT query using the connection pool with autocommit=True."""
        start_time = time.perf_counter()
        params = params or ()
        pool = self._readonly_user_pool if readonly_user else self._read_pool

        conn = pool.connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(query, params)
                results = cursor.fetchall()
        finally:
            conn.close()

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        recent_executed_queries.append({
            "timestamp": time.strftime("%H:%M:%S"),
            "sql": query.strip(),
            "params": str(params),
            "rows": len(results),
            "duration_ms": duration_ms,
            "engine": "MYSQL 8"
        })
        return results

    def execute_one(
        self, query: str, params: Optional[Tuple] = None, readonly_user: bool = False
    ) -> Optional[Dict[str, Any]]:
        results = self.execute_query(query, params, readonly_user=readonly_user)
        return results[0] if results else None

    def execute_write(self, query: str, params: Optional[Tuple] = None) -> int:
        """Executes INSERT/UPDATE/DELETE within a managed transaction and returns last_id or rowcount."""
        start_time = time.perf_counter()
        params = params or ()

        conn = self._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(query, params)
                last_id = cursor.lastrowid or cursor.rowcount
            conn.commit()
        except Exception as e:
            conn.rollback()
            self._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        recent_executed_queries.append({
            "timestamp": time.strftime("%H:%M:%S"),
            "sql": query.strip(),
            "params": str(params),
            "rows": 1,
            "duration_ms": duration_ms,
            "engine": "MYSQL 8"
        })
        return last_id

    def execute_transaction(self, operations: List[Tuple[str, Tuple]]) -> List[Any]:
        """
        Executes multiple SQL statements sequentially in a single atomic transaction.
        operations: List of (query_sql, params_tuple)
        """
        start_time = time.perf_counter()
        results = []

        conn = self._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                for sql, params in operations:
                    cursor.execute(sql, params)
                    results.append(cursor.lastrowid or cursor.rowcount)
            conn.commit()
        except Exception as e:
            conn.rollback()
            self._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        recent_executed_queries.append({
            "timestamp": time.strftime("%H:%M:%S"),
            "sql": f"TRANSACTION ({len(operations)} statements)",
            "params": f"statements={len(operations)}",
            "rows": len(results),
            "duration_ms": duration_ms,
            "engine": "MYSQL 8"
        })
        return results

    def _handle_mysql_error(self, e: Exception):
        """Converts MySQL SIGNAL errors (1644) into clean ValueError messages."""
        if isinstance(e, (pymysql.err.OperationalError, pymysql.err.InternalError)):
            if len(e.args) >= 2 and e.args[0] == 1644:
                raise ValueError(e.args[1]) from e

    # --------------------------------------------------------------------------
    # STORED PROCEDURES (Strictly delegates to MySQL stored procedures)
    # --------------------------------------------------------------------------
    def sp_assign_rescue_team(
        self, request_id: int, team_id: int, assigned_by: str = "DISPATCH_AGENT"
    ) -> Dict[str, Any]:
        """Calls MySQL stored procedure sp_assign_rescue_team."""
        start_time = time.perf_counter()
        conn = self._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                cursor.callproc("sp_assign_rescue_team", (request_id, team_id, assigned_by))
            conn.commit()
        except Exception as e:
            conn.rollback()
            self._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        recent_executed_queries.append({
            "timestamp": time.strftime("%H:%M:%S"),
            "sql": f"CALL sp_assign_rescue_team({request_id}, {team_id}, '{assigned_by}');",
            "params": f"request_id={request_id}, team_id={team_id}, assigned_by={assigned_by}",
            "rows": 1,
            "duration_ms": duration_ms,
            "engine": "MYSQL 8"
        })
        return {
            "success": True,
            "message": f"Team #{team_id} successfully assigned to Request #{request_id}",
            "duration_ms": duration_ms
        }

    def sp_admit_victim_to_shelter(
        self, disaster_id: int, victim_id: int, shelter_id: int, admitted_by: str = "SHELTER_MGR"
    ) -> Dict[str, Any]:
        """Calls MySQL stored procedure sp_admit_victim_to_shelter."""
        start_time = time.perf_counter()
        conn = self._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                cursor.callproc("sp_admit_victim_to_shelter", (disaster_id, victim_id, shelter_id, admitted_by))
            conn.commit()
        except Exception as e:
            conn.rollback()
            self._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        recent_executed_queries.append({
            "timestamp": time.strftime("%H:%M:%S"),
            "sql": f"CALL sp_admit_victim_to_shelter({disaster_id}, {victim_id}, {shelter_id}, '{admitted_by}');",
            "params": f"disaster_id={disaster_id}, victim_id={victim_id}, shelter_id={shelter_id}, admitted_by={admitted_by}",
            "rows": 1,
            "duration_ms": duration_ms,
            "engine": "MYSQL 8"
        })
        return {
            "success": True,
            "message": f"Victim #{victim_id} admitted to Shelter #{shelter_id}",
            "duration_ms": duration_ms
        }

    def sp_close_request(
        self, request_id: int, closed_by: str = "DISPATCH_SYSTEM"
    ) -> Dict[str, Any]:
        """Calls MySQL stored procedure sp_close_request."""
        start_time = time.perf_counter()
        conn = self._write_pool.connection()
        try:
            with conn.cursor() as cursor:
                cursor.callproc("sp_close_request", (request_id, closed_by))
            conn.commit()
        except Exception as e:
            conn.rollback()
            self._handle_mysql_error(e)
            raise e
        finally:
            conn.close()

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        recent_executed_queries.append({
            "timestamp": time.strftime("%H:%M:%S"),
            "sql": f"CALL sp_close_request({request_id}, '{closed_by}');",
            "params": f"request_id={request_id}, closed_by={closed_by}",
            "rows": 1,
            "duration_ms": duration_ms,
            "engine": "MYSQL 8"
        })
        return {
            "success": True,
            "message": f"Request #{request_id} resolved and team released",
            "duration_ms": duration_ms
        }

# Lazy instantiation or startup check
_db_instance: Optional[DatabaseManager] = None

def get_db() -> DatabaseManager:
    global _db_instance
    if _db_instance is None:
        _db_instance = DatabaseManager()
    return _db_instance

class _DBProxy:
    """Proxy providing convenient direct access to the database manager instance."""
    def __getattr__(self, name):
        return getattr(get_db(), name)

db = _DBProxy()
