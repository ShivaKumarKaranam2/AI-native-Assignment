import os
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, status, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from sqlalchemy import text
from sqlalchemy.orm import Session
from typing import List, Optional

from app import models, schemas, crud, auth
from app.database import engine, get_db, Base

Base.metadata.create_all(bind=engine)


def _ensure_user_password_column():
    with engine.connect() as conn:
        cols = [row[1] for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()]
        if "password_hash" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255)"))
            conn.commit()


_ensure_user_password_column()

app = FastAPI(title="Docly — Google Docs Alternative", version="1.0.0")

FRONTEND_URL = os.getenv("FRONTEND_URL", "*")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL] if FRONTEND_URL != "*" else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_current_user_id(
    authorization: Optional[str] = Header(None, alias="Authorization"),
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
) -> int:
    if authorization:
        scheme, _, token = authorization.partition(" ")
        if scheme.lower() != "bearer" or not token:
            raise HTTPException(status_code=401, detail="Invalid authorization header")
        user_id = auth.decode_access_token(token)
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid or expired token")
        return user_id

    if x_user_id:
        try:
            return int(x_user_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid X-User-Id header")

    raise HTTPException(status_code=401, detail="Authentication required")


@app.on_event("startup")
def seed_data():
    from app.seed import seed
    seed()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/auth/register", response_model=schemas.AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: schemas.RegisterRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    existing = crud.get_user_by_email(db, normalized_email)
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    password_hash = auth.hash_password(payload.password)
    user = crud.create_user(
        db,
        schemas.UserCreate(email=normalized_email, name=payload.name),
        password_hash=password_hash,
    )
    token = auth.create_access_token(user.id)
    return schemas.AuthResponse(access_token=token, user=user)


@app.post("/auth/login", response_model=schemas.AuthResponse)
def login(payload: schemas.LoginRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    user = crud.get_user_by_email(db, normalized_email)
    if not user or not auth.verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = auth.create_access_token(user.id)
    return schemas.AuthResponse(access_token=token, user=user)


@app.get("/users/me", response_model=schemas.UserResponse)
def get_me(user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.get("/users", response_model=List[schemas.UserResponse])
def list_users_endpoint(email: Optional[str] = None, db: Session = Depends(get_db)):
    return crud.list_users(db, email=email)


@app.post("/users", response_model=schemas.UserResponse)
def create_user_endpoint(user: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = crud.get_user_by_email(db, user.email)
    if existing:
        return existing
    return crud.create_user(db, user)


@app.get("/documents", response_model=List[schemas.DocumentListItem])
def list_documents(user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    docs = crud.get_documents_for_user(db, user_id)
    result = []
    for doc in docs:
        is_owner = doc.owner_id == user_id
        permission = None if is_owner else crud.get_user_permission(db, doc.id, user_id)
        result.append(
            schemas.DocumentListItem(
                id=doc.id,
                title=doc.title,
                content=doc.get_content_json() if doc.content else None,
                owner_id=doc.owner_id,
                owner_name=doc.owner.name if doc.owner else None,
                is_owner=is_owner,
                permission=permission,
                created_at=doc.created_at,
                updated_at=doc.updated_at,
            )
        )
    return result


@app.post("/documents", response_model=schemas.DocumentListItem, status_code=status.HTTP_201_CREATED)
def create_document(doc: schemas.DocumentCreate, user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    db_doc = crud.create_document(db, doc, owner_id=user_id)
    return schemas.DocumentListItem(
        id=db_doc.id,
        title=db_doc.title,
        content=db_doc.get_content_json(),
        owner_id=db_doc.owner_id,
        owner_name=db_doc.owner.name if db_doc.owner else None,
        is_owner=True,
        permission=None,
        created_at=db_doc.created_at,
        updated_at=db_doc.updated_at,
    )


@app.get("/documents/{document_id}", response_model=schemas.DocumentListItem)
def get_document(document_id: int, user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    doc = crud.get_document(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not crud.user_has_access(db, document_id, user_id):
        raise HTTPException(status_code=403, detail="No access to this document")
    is_owner = doc.owner_id == user_id
    permission = None if is_owner else crud.get_user_permission(db, doc.id, user_id)
    return schemas.DocumentListItem(
        id=doc.id,
        title=doc.title,
        content=doc.get_content_json(),
        owner_id=doc.owner_id,
        owner_name=doc.owner.name if doc.owner else None,
        is_owner=is_owner,
        permission=permission,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )


@app.patch("/documents/{document_id}", response_model=schemas.DocumentListItem)
def update_document(document_id: int, doc_update: schemas.DocumentUpdate, user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    if not crud.user_has_access(db, document_id, user_id):
        raise HTTPException(status_code=403, detail="No access to this document")
    permission = crud.get_user_permission(db, document_id, user_id)
    if permission == "viewer":
        raise HTTPException(status_code=403, detail="Viewer cannot edit this document")
    doc = crud.get_document(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    updated = crud.update_document(db, doc, doc_update)
    is_owner = updated.owner_id == user_id
    perm = None if is_owner else crud.get_user_permission(db, updated.id, user_id)
    return schemas.DocumentListItem(
        id=updated.id,
        title=updated.title,
        content=updated.get_content_json(),
        owner_id=updated.owner_id,
        owner_name=updated.owner.name if updated.owner else None,
        is_owner=is_owner,
        permission=perm,
        created_at=updated.created_at,
        updated_at=updated.updated_at,
    )


@app.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: int, user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    doc = crud.get_document(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.owner_id != user_id:
        raise HTTPException(status_code=403, detail="Only the owner can delete a document")
    crud.delete_document(db, doc)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/shares", response_model=schemas.ShareResponse)
def share_document(share: schemas.ShareCreate, user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    doc = crud.get_document(db, share.document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.owner_id != user_id:
        raise HTTPException(status_code=403, detail="Only the owner can share this document")
    target_user = crud.get_user(db, share.user_id)
    if not target_user:
        raise HTTPException(status_code=404, detail="User to share with not found")
    db_share = crud.create_share(db, share)
    return schemas.ShareResponse(
        id=db_share.id, document_id=db_share.document_id, user_id=db_share.user_id,
        user_email=target_user.email, user_name=target_user.name,
        permission=db_share.permission, created_at=db_share.created_at,
    )


@app.get("/shares", response_model=List[schemas.ShareResponse])
def list_my_shares(user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    shares = db.query(models.DocumentShare).filter(models.DocumentShare.user_id == user_id).all()
    return [
        schemas.ShareResponse(
            id=s.id, document_id=s.document_id, user_id=s.user_id,
            user_email=s.user.email, user_name=s.user.name,
            permission=s.permission, created_at=s.created_at,
        )
        for s in shares
    ]


@app.get("/documents/{document_id}/shares", response_model=List[schemas.ShareResponse])
def list_document_shares(document_id: int, user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    doc = crud.get_document(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.owner_id != user_id:
        raise HTTPException(status_code=403, detail="Only the owner can view shares")
    shares = crud.get_shares_for_document(db, document_id)
    return [
        schemas.ShareResponse(
            id=s.id, document_id=s.document_id, user_id=s.user_id,
            user_email=s.user.email, user_name=s.user.name,
            permission=s.permission, created_at=s.created_at,
        )
        for s in shares
    ]


@app.delete("/shares/{share_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_share(share_id: int, user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    share = db.query(models.DocumentShare).filter(models.DocumentShare.id == share_id).first()
    if not share:
        raise HTTPException(status_code=404, detail="Share not found")
    doc = crud.get_document(db, share.document_id)
    if doc.owner_id != user_id:
        raise HTTPException(status_code=403, detail="Only the owner can remove shares")
    db.delete(share)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


ALLOWED_TYPES = {
    "text/plain",
    "text/markdown",
    "application/json",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def parse_docx_to_tiptap(contents: bytes) -> dict:
    """Parse a .docx file and convert to TipTap JSON."""
    import io
    from docx import Document

    doc = Document(io.BytesIO(contents))
    content_nodes = []

    for paragraph in doc.paragraphs:
        text = paragraph.text.strip()
        if not text:
            continue

        # Determine heading level based on style
        style_name = paragraph.style.name.lower() if paragraph.style else ""
        level = None
        if "heading 1" in style_name or "title" in style_name:
            level = 1
        elif "heading 2" in style_name:
            level = 2
        elif "heading 3" in style_name:
            level = 3

        if level:
            content_nodes.append({
                "type": "heading",
                "attrs": {"level": level},
                "content": [{"type": "text", "text": text}],
            })
        else:
            content_nodes.append({
                "type": "paragraph",
                "content": [{"type": "text", "text": text}],
            })

    if not content_nodes:
        content_nodes = [{"type": "paragraph", "content": [{"type": "text", "text": ""}]}]

    return {"type": "doc", "content": content_nodes}


@app.post("/uploads", response_model=schemas.UploadResponse)
async def upload_file(file: UploadFile = File(...), user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail=f"File type {file.content_type} not supported. Allowed: .txt, .md, .json, .docx")
    upload_dir = os.getenv("UPLOAD_DIR", "./uploads")
    os.makedirs(upload_dir, exist_ok=True)
    safe_name = f"{user_id}_{file.filename}"
    file_path = os.path.join(upload_dir, safe_name)
    contents = await file.read()
    with open(file_path, "wb") as f:
        f.write(contents)
    db_upload = crud.create_upload(
        db=db, filename=safe_name, original_filename=file.filename,
        file_path=file_path, file_type=file.content_type or "application/octet-stream",
        uploaded_by=user_id,
    )
    return schemas.UploadResponse(
        id=db_upload.id, filename=db_upload.filename, original_filename=db_upload.original_filename,
        file_type=db_upload.file_type, document_id=db_upload.document_id,
        uploaded_by=db_upload.uploaded_by, created_at=db_upload.created_at,
    )


@app.post("/uploads/import", response_model=schemas.DocumentListItem)
async def import_file_as_document(file: UploadFile = File(...), user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail=f"File type {file.content_type} not supported. Allowed: .txt, .md, .json, .docx")
    contents = await file.read()

    if file.content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        content_json = parse_docx_to_tiptap(contents)
    else:
        try:
            text = contents.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(status_code=400, detail="File must be UTF-8 encoded text")
        content_json = {
            "type": "doc",
            "content": [{"type": "paragraph", "content": [{"type": "text", "text": text}]}],
        }

    title = file.filename or "Imported Document"
    doc_create = schemas.DocumentCreate(title=title, content=schemas.DocumentContent(**content_json))
    db_doc = crud.create_document(db, doc_create, owner_id=user_id)
    upload_dir = os.getenv("UPLOAD_DIR", "./uploads")
    os.makedirs(upload_dir, exist_ok=True)
    safe_name = f"{user_id}_{file.filename}"
    file_path = os.path.join(upload_dir, safe_name)
    with open(file_path, "wb") as f:
        f.write(contents)
    crud.create_upload(
        db=db, filename=safe_name, original_filename=file.filename,
        file_path=file_path, file_type=file.content_type or "text/plain",
        uploaded_by=user_id, document_id=db_doc.id,
    )
    return schemas.DocumentListItem(
        id=db_doc.id, title=db_doc.title, content=db_doc.get_content_json(),
        owner_id=db_doc.owner_id, owner_name=db_doc.owner.name if db_doc.owner else None,
        is_owner=True, permission=None, created_at=db_doc.created_at, updated_at=db_doc.updated_at,
    )