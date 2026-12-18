from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import LoginRequest, PasswordChangeRequest, TokenResponse, UserOut
from app.services.audit_service import audit

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.lower().strip()).first()
    if not user or not verify_password(body.password, user.hashed_password):
        raise AppError(401, "invalid_credentials", "Invalid email or password.")
    if not user.is_active:
        raise AppError(403, "account_disabled", "This account has been disabled. Contact your manager.")

    settings = get_settings()
    token = create_access_token(user.email, user.role.value, settings.access_token_expire_minutes, settings.secret_key)
    audit(db, user, "login", "user", user.id, {"role": user.role.value})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.put("/password")
def change_password(
    body: PasswordChangeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(body.old_password, user.hashed_password):
        raise AppError(400, "wrong_password", "The current password is incorrect.")
    if len(body.new_password) < 8:
        raise AppError(400, "weak_password", "The new password must be at least 8 characters.")
    user.hashed_password = hash_password(body.new_password)
    db.commit()
    audit(db, user, "password_change", "user", user.id, {})
    return {"message": "Password updated successfully."}
