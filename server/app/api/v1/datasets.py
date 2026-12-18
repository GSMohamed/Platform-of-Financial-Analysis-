from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import require_analyst, require_any_user, get_current_user
from app.core.errors import AppError
from app.db.session import get_db
from app.models import Dataset, Role, User
from app.schemas.dataset import CleaningReport, DatasetDetail, DatasetOut, ProfileReport, RowsUpdate
from app.services import cleaning as cleaning_svc
from app.services import profiling as profiling_svc
from app.services.audit_service import audit
from app.services.ingestion import parse_upload

router = APIRouter(prefix="/datasets", tags=["datasets"])


def _serialize(ds: Dataset) -> dict:
    return {
        "id": ds.id,
        "name": ds.name,
        "description": ds.description or "",
        "filename": ds.filename or "",
        "columns_meta": ds.columns_meta or [],
        "row_count": len(ds.rows or []),
        "status": ds.status,
        "owner_id": ds.owner_id,
        "created_at": ds.created_at.isoformat(),
        "updated_at": ds.updated_at.isoformat(),
    }


def _get_owned(db: Session, dataset_id: int, user: User) -> Dataset:
    ds = db.get(Dataset, dataset_id)
    if not ds:
        raise AppError(404, "dataset_not_found", "Dataset not found.")
    if user.role != Role.manager and ds.owner_id != user.id:
        raise AppError(403, "forbidden", "You can only access your own datasets.")
    return ds


@router.post("/upload", response_model=DatasetOut, status_code=201)
def upload_dataset(
    file: UploadFile = File(...),
    name: str = Form(...),
    description: str = Form(""),
    db: Session = Depends(get_db),
    user: User = Depends(require_analyst),
):
    content = file.file.read()
    rows, columns_meta = parse_upload(file.filename or "upload.csv", content)
    ds = Dataset(name=name.strip(), description=description, filename=file.filename or "", columns_meta=columns_meta, rows=rows, owner_id=user.id)
    db.add(ds)
    db.commit()
    db.refresh(ds)
    audit(db, user, "dataset.upload", "dataset", ds.id, {"name": ds.name, "rows": len(rows), "file": ds.filename})
    return _serialize(ds)


@router.get("")
def list_datasets(db: Session = Depends(get_db), user: User = Depends(require_any_user)):
    query = db.query(Dataset)
    if user.role != Role.manager:
        query = query.filter(Dataset.owner_id == user.id)
    datasets = query.order_by(Dataset.id.desc()).all()
    return [_serialize(ds) for ds in datasets]


@router.get("/{dataset_id}", response_model=DatasetDetail)
def get_dataset(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = _get_owned(db, dataset_id, user)
    out = _serialize(ds)
    out["rows"] = ds.rows or []
    return out


@router.put("/{dataset_id}/rows")
def update_rows(dataset_id: int, body: RowsUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = _get_owned(db, dataset_id, user)
    ds.rows = body.rows
    ds.updated_at = datetime.utcnow()
    db.commit()
    audit(db, user, "dataset.rows_update", "dataset", ds.id, {"rows": len(body.rows)})
    return {"id": ds.id, "row_count": len(body.rows), "updated_at": ds.updated_at.isoformat()}


@router.post("/{dataset_id}/clean", response_model=CleaningReport)
def clean_dataset(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = _get_owned(db, dataset_id, user)
    rows = ds.rows or []
    if not rows:
        raise AppError(400, "empty_dataset", "This dataset has no rows to clean.")

    df = cleaning_svc.dataframe_from_rows(rows)
    df, report = cleaning_svc.clean_dataframe(df)
    ds.rows = cleaning_svc.rows_from_dataframe(df)
    ds.columns_meta = [{"name": str(c), "dtype": str(df[c].dtype)} for c in df.columns]
    ds.status = "cleaned"
    ds.updated_at = datetime.utcnow()
    db.commit()
    audit(db, user, "dataset.clean", "dataset", ds.id, {"rules_applied": len(report["actions"]), "rows_after": report["rows_after"]})
    return report


@router.get("/{dataset_id}/profile", response_model=ProfileReport)
def profile_dataset(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = _get_owned(db, dataset_id, user)
    if not ds.rows:
        raise AppError(400, "empty_dataset", "This dataset has no rows.")
    df = cleaning_svc.dataframe_from_rows(ds.rows)
    return profiling_svc.profile_dataframe(df)


@router.delete("/{dataset_id}")
def delete_dataset(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ds = _get_owned(db, dataset_id, user)
    db.delete(ds)
    db.commit()
    audit(db, user, "dataset.delete", "dataset", dataset_id, {"name": ds.name})
    return {"message": f"Dataset '{ds.name}' deleted."}
