from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_manager
from app.core.errors import AppError
from app.core.security import hash_password
from app.db.session import get_db
from app.models.user import Role, User
from app.schemas.user import UserCreate, UserUpdate
from app.services.audit_service import audit

router = APIRouter(prefix="/users", tags=["users"])


@router.get("")
def list_users(db: Session = Depends(get_db), _=Depends(require_manager)):
    users = db.query(User).order_by(User.id).all()
    return [
        {"id": u.id, "email": u.email, "full_name": u.full_name, "role": u.role.value, "is_active": u.is_active, "created_at": u.created_at.isoformat()}
        for u in users
    ]


@router.post("", status_code=201)
def create_user(body: UserCreate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    email = body.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise AppError(409, "email_taken", "A user with this email already exists.")
    user = User(email=email, full_name=body.full_name, hashed_password=hash_password(body.password), role=body.role)
    db.add(user)
    db.commit()
    db.refresh(user)
    audit(db, manager, "user.create", "user", user.id, {"email": email, "role": body.role.value})
    return {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role.value, "is_active": user.is_active}


@router.patch("/{user_id}")
def update_user(user_id: int, body: UserUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    user = db.get(User, user_id)
    if not user:
        raise AppError(404, "user_not_found", "User not found.")
    if body.full_name is not None:
        user.full_name = body.full_name
    if body.role is not None:
        if user.id == manager.id and body.role != Role.manager:
            raise AppError(400, "cannot_demote_self", "You cannot demote your own manager account.")
        user.role = body.role
    if body.is_active is not None:
        if user.id == manager.id and not body.is_active:
            raise AppError(400, "cannot_disable_self", "You cannot disable your own account.")
        user.is_active = body.is_active
    if body.password is not None:
        user.hashed_password = hash_password(body.password)
    db.commit()
    audit(db, manager, "user.update", "user", user.id, body.model_dump(exclude={"password"}, exclude_none=True))
    return {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role.value, "is_active": user.is_active}


@router.delete("/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    user = db.get(User, user_id)
    if not user:
        raise AppError(404, "user_not_found", "User not found.")
    if user.id == manager.id:
        raise AppError(400, "cannot_delete_self", "You cannot delete your own account.")
    email = user.email
    db.delete(user)
    db.commit()
    audit(db, manager, "user.delete", "user", user_id, {"email": email})
    return {"message": f"User {email} deleted."}
