from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_manager
from app.db.session import get_db
from app.models import AuditLog

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("")
def list_audit(db: Session = Depends(get_db), _=Depends(require_manager)):
    entries = db.query(AuditLog).order_by(AuditLog.id.desc()).limit(200).all()
    return [
        {
            "id": e.id,
            "user_id": e.user_id,
            "user_email": e.user_email,
            "action": e.action,
            "entity": e.entity,
            "entity_id": e.entity_id,
            "detail": e.detail or {},
            "created_at": e.created_at.isoformat(),
        }
        for e in entries
    ]
