from pydantic import BaseModel, ConfigDict

from app.models.user import Role


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: Role
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class PasswordChangeRequest(BaseModel):
    old_password: str
    new_password: str
