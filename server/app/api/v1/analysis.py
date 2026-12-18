from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_analyst
from app.core.errors import AppError
from app.db.session import get_db
from app.models import AnalysisRun, Dataset, Role, User
from app.schemas.analysis import AnalysisRunOut, PathDefinition, RunAnalysisRequest
from app.services import paths as paths_svc
from app.services.audit_service import audit

router = APIRouter(prefix="/analysis", tags=["analysis"])


@router.get("/paths", response_model=list[PathDefinition])
def list_paths(_=Depends(require_analyst)):
    return paths_svc.PATH_DEFINITIONS


@router.post("/runs", response_model=AnalysisRunOut, status_code=201)
def run_analysis(body: RunAnalysisRequest, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    ds = db.get(Dataset, body.dataset_id)
    if not ds:
        raise AppError(404, "dataset_not_found", "Dataset not found.")
    if user.role != Role.manager and ds.owner_id != user.id:
        raise AppError(403, "forbidden", "You can only analyze your own datasets.")
    if not ds.rows:
        raise AppError(400, "empty_dataset", "This dataset has no rows.")

    steps, result = paths_svc.run_path(body.path_type, ds.rows, body.params or {})

    has_error = any(s["status"] == "error" for s in steps)
    run = AnalysisRun(
        path_type=body.path_type,
        dataset_id=ds.id,
        params=body.params or {},
        steps=steps,
        result=result,
        status="error" if has_error else "done",
        owner_id=user.id,
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    audit(db, user, "analysis.run", "analysis_run", run.id, {"path": body.path_type, "dataset": ds.id, "status": run.status})
    return AnalysisRunOut(
        id=run.id,
        path_type=run.path_type,
        dataset_id=run.dataset_id,
        params=run.params or {},
        steps=run.steps or [],
        result=run.result or {},
        status=run.status,
        created_at=run.created_at,
    )


@router.get("/runs")
def list_runs(db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    query = db.query(AnalysisRun)
    if user.role != Role.manager:
        query = query.filter(AnalysisRun.owner_id == user.id)
    runs = query.order_by(AnalysisRun.id.desc()).limit(50).all()
    return [
        {
            "id": r.id,
            "path_type": r.path_type,
            "dataset_id": r.dataset_id,
            "params": r.params or {},
            "steps": r.steps or [],
            "result": r.result or {},
            "status": r.status,
            "created_at": r.created_at.isoformat(),
        }
        for r in runs
    ]


@router.get("/runs/{run_id}")
def get_run(run_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    run = db.get(AnalysisRun, run_id)
    if not run:
        raise AppError(404, "run_not_found", "Analysis run not found.")
    if user.role != Role.manager and run.owner_id != user.id:
        raise AppError(403, "forbidden", "You can only view your own analysis runs.")
    return {
        "id": run.id,
        "path_type": run.path_type,
        "dataset_id": run.dataset_id,
        "params": run.params or {},
        "steps": run.steps or [],
        "result": run.result or {},
        "status": run.status,
        "created_at": run.created_at.isoformat(),
    }
