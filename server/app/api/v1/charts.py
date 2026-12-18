from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_analyst
from app.core.errors import AppError
from app.db.session import get_db
from app.models import Chart, Dataset, Role, User
from app.schemas.chart import ChartConfigIn, ChartDataOut, ChartPreviewIn
from app.services import chart_data as chart_svc
from app.services.audit_service import audit

router = APIRouter(prefix="/charts", tags=["charts"])


def _serialize(c: Chart) -> dict:
    return {
        "id": c.id,
        "title": c.title,
        "type": c.type,
        "dataset_id": c.dataset_id,
        "x_column": c.x_column,
        "y_columns": c.y_columns or [],
        "agg": c.agg,
        "category": c.category or "",
        "colors": c.colors or [],
        "options": c.options or {},
        "owner_id": c.owner_id,
        "created_at": c.created_at.isoformat(),
        "updated_at": c.updated_at.isoformat(),
    }


def _get_owned(db: Session, chart_id: int, user: User) -> Chart:
    chart = db.get(Chart, chart_id)
    if not chart:
        raise AppError(404, "chart_not_found", "Chart not found.")
    if user.role != Role.manager and chart.owner_id != user.id:
        raise AppError(403, "forbidden", "You can only access your own charts.")
    return chart


@router.post("", status_code=201)
def create_chart(body: ChartConfigIn, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    if body.type not in ("line", "bar", "area", "pie", "scatter"):
        raise AppError(400, "invalid_chart_type", "Chart type must be one of line, bar, area, pie, scatter.")
    chart = Chart(
        title=body.title.strip(),
        type=body.type,
        dataset_id=body.dataset_id,
        x_column=body.x_column,
        y_columns=body.y_columns,
        agg=body.agg,
        category=body.category or "",
        colors=body.colors,
        options=body.options,
        owner_id=user.id,
    )
    db.add(chart)
    db.commit()
    db.refresh(chart)
    audit(db, user, "chart.create", "chart", chart.id, {"title": chart.title, "type": chart.type})
    return _serialize(chart)


@router.get("")
def list_charts(db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    query = db.query(Chart)
    if user.role != Role.manager:
        query = query.filter(Chart.owner_id == user.id)
    charts = query.order_by(Chart.id.desc()).all()
    return [_serialize(c) for c in charts]


@router.get("/{chart_id}")
def get_chart(chart_id: int, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    return _serialize(_get_owned(db, chart_id, user))


@router.put("/{chart_id}")
def update_chart(chart_id: int, body: ChartConfigIn, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    chart = _get_owned(db, chart_id, user)
    chart.title = body.title.strip()
    chart.type = body.type
    chart.dataset_id = body.dataset_id
    chart.x_column = body.x_column
    chart.y_columns = body.y_columns
    chart.agg = body.agg
    chart.category = body.category or ""
    chart.colors = body.colors
    chart.options = body.options
    chart.updated_at = datetime.utcnow()
    db.commit()
    audit(db, user, "chart.update", "chart", chart.id, {"title": chart.title})
    return _serialize(chart)


@router.delete("/{chart_id}")
def delete_chart(chart_id: int, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    chart = _get_owned(db, chart_id, user)
    db.delete(chart)
    db.commit()
    audit(db, user, "chart.delete", "chart", chart_id, {"title": chart.title})
    return {"message": f"Chart '{chart.title}' deleted."}


@router.post("/preview", response_model=ChartDataOut)
def preview_chart(body: ChartPreviewIn, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    """Live aggregation preview for the Chart Studio — no persistence."""
    ds = db.get(Dataset, body.dataset_id)
    if not ds:
        raise AppError(404, "dataset_not_found", "Dataset not found.")
    if user.role != Role.manager and ds.owner_id != user.id:
        raise AppError(403, "forbidden", "You can only use your own datasets.")
    if not ds.rows:
        raise AppError(400, "empty_dataset", "This dataset has no rows.")
    return chart_svc.build_chart_data(ds.rows, body.x_column, body.y_columns, body.agg, body.type, body.category or None)


@router.get("/{chart_id}/data", response_model=ChartDataOut)
def chart_data(chart_id: int, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    chart = _get_owned(db, chart_id, user)
    if not chart.dataset_id:
        raise AppError(400, "no_dataset", "This chart is not linked to a dataset.")
    ds = db.get(Dataset, chart.dataset_id)
    if not ds or not ds.rows:
        raise AppError(400, "empty_dataset", "The linked dataset has no rows.")
    data = chart_svc.build_chart_data(
        ds.rows, chart.x_column, chart.y_columns or [], chart.agg, chart.type, chart.category or None
    )
    return data
