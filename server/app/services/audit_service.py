import logging

from sqlalchemy.orm import Session

from app.models import AuditLog, User

logger = logging.getLogger("finance_analyzer.audit")


def audit(db: Session, user: User | None, action: str, entity: str = "", entity_id: str | int = "", detail: dict | None = None) -> None:
    """Record a security-relevant event. Never raises into the request path."""
    try:
        entry = AuditLog(
            user_id=user.id if user else None,
            user_email=user.email if user else "anonymous",
            action=action,
            entity=str(entity),
            entity_id=str(entity_id),
            detail=detail or {},
        )
        db.add(entry)
        db.commit()
    except Exception:  # noqa: BLE001 - audit must never break the request
        db.rollback()
        logger.warning("Failed to write audit entry for action=%s", action, exc_info=True)
