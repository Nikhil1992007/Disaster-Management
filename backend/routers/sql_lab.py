from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from backend.auth.security import require_roles
from backend.repositories.sql_lab_repo import SqlLabRepository

router = APIRouter(prefix="/sql-lab", tags=["SQL Lab"])

class CustomQueryRequest(BaseModel):
    sql: str

@router.get("/queries")
def get_query_catalog(current_user: dict = Depends(require_roles(["admin"]))):
    return SqlLabRepository.get_all_queries_meta()

@router.post("/run/{query_id}")
def run_prepared(query_id: int, current_user: dict = Depends(require_roles(["admin"]))):
    try:
        return SqlLabRepository.run_query_by_id(query_id)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/custom")
def run_custom_query(req: CustomQueryRequest, current_user: dict = Depends(require_roles(["admin"]))):
    try:
        return SqlLabRepository.run_custom_query(req.sql)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"SQL Execution Error: {str(e)}")

@router.get("/live-buffer")
def get_live_execution_buffer(current_user: dict = Depends(require_roles(["admin"]))):
    return SqlLabRepository.get_live_execution_buffer()
