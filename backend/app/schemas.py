from pydantic import BaseModel, Field
from typing import Optional, List, Any
from datetime import datetime


# ---- User ----
class UserBase(BaseModel):
    email: str
    name: str


class UserCreate(UserBase):
    pass


class UserResponse(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


# ---- Document ----
class DocumentContent(BaseModel):
    """TipTap / ProseMirror JSON content"""
    type: str = "doc"
    content: List[Any] = Field(default_factory=list)


class DocumentBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    content: Optional[DocumentContent] = None


class DocumentCreate(DocumentBase):
    pass


class DocumentUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    content: Optional[DocumentContent] = None


class DocumentResponse(DocumentBase):
    id: int
    owner_id: int
    owner_name: Optional[str] = None
    is_owner: bool = False
    permission: Optional[str] = None  # "editor" or "viewer" if shared
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentListItem(BaseModel):
    id: int
    title: str
    content: Optional[DocumentContent] = None
    owner_id: int
    owner_name: Optional[str] = None
    is_owner: bool = False
    permission: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ---- Share ----
class ShareCreate(BaseModel):
    document_id: int
    user_id: int
    permission: str = Field(default="editor", pattern="^(editor|viewer)$")


class ShareResponse(BaseModel):
    id: int
    document_id: int
    user_id: int
    user_email: str
    user_name: str
    permission: str
    created_at: datetime

    class Config:
        from_attributes = True


# ---- Upload ----
class UploadResponse(BaseModel):
    id: int
    filename: str
    original_filename: str
    file_type: str
    document_id: Optional[int] = None
    uploaded_by: int
    created_at: datetime

    class Config:
        from_attributes = True


# ---- Auth ----
class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse