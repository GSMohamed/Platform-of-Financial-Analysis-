from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_analyst
from app.core.errors import AppError
from app.db.session import get_db
from app.models import Report, User
from app.schemas.report import ReportIn, ReportOut, Section
from app.services.audit_service import audit

router = APIRouter(prefix="/reports", tags=["reports"])


def _serialize(r: Report) -> dict:
    return {
        "id": r.id,
        "title": r.title,
        "sections": r.sections or [],
        "owner_id": r.owner_id,
        "created_at": r.created_at.isoformat(),
        "updated_at": r.updated_at.isoformat(),
    }


@router.post("", response_model=ReportOut, status_code=201)
def create_report(body: ReportIn, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    report = Report(title=body.title, sections=[s.model_dump() for s in body.sections], owner_id=user.id)
    db.add(report)
    db.commit()
    db.refresh(report)
    audit(db, user, "report.create", "report", report.id, {"title": report.title, "sections": len(report.sections)})
    return _serialize(report)


@router.get("")
def list_reports(db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    query = db.query(Report)
    if user.role != User.Role.manager:
        query = query.filter(Report.owner_id == user.id)
    reports = query.order_by(Report.id.desc()).all()
    return [_serialize(r) for r in reports]


@router.get("/{report_id}")
def get_report(report_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    report = db.get(Report, report_id)
    if not report:
        raise AppError(404, "report_not_found", "Report not found.")
    if user.role != User.Role.manager and report.owner_id != user.id:
        raise AppError(403, "forbidden", "You can only view your own reports.")
    return _serialize(report)


@router.delete("/{report_id}")
def delete_report(report_id: int, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    report = db.get(Report, report_id)
    if not report:
        raise AppError(404, "report_not_found", "Report not found.")
    if user.role != User.Role.manager and report.owner_id != user.id:
        raise AppError(403, "forbidden", "You can only delete your own reports.")
    db.delete(report)
    db.commit()
    audit(db, user, "report.delete", "report", report_id, {"title": report.title})
    return {"message": f"Report '{report.title}' deleted."}
