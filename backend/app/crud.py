from typing import Optional, List
from sqlalchemy.orm import Session, joinedload
from app import models, schemas
import json


# ---------- Users ----------
def get_user(db: Session, user_id: int) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.id == user_id).first()


def get_user_by_email(db: Session, email: str) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.email == email).first()


def list_users(db: Session, email: Optional[str] = None) -> List[models.User]:
    query = db.query(models.User)
    if email:
        query = query.filter(models.User.email.ilike(email.strip()))
    return query.order_by(models.User.id.asc()).all()


def create_user(
    db: Session, user: schemas.UserCreate, password_hash: Optional[str] = None
) -> models.User:
    db_user = models.User(
        email=user.email.strip().lower(),
        name=user.name.strip(),
        password_hash=password_hash,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


# ---------- Documents ----------
def get_document(db: Session, document_id: int) -> Optional[models.Document]:
    return (
        db.query(models.Document)
        .options(joinedload(models.Document.owner))
        .filter(models.Document.id == document_id)
        .first()
    )


def get_documents_for_user(
    db: Session, user_id: int
) -> List[models.Document]:
    """Return all documents a user owns or has access to via shares."""
    owned = db.query(models.Document).filter(models.Document.owner_id == user_id)
    shared = (
        db.query(models.Document)
        .join(models.DocumentShare)
        .filter(models.DocumentShare.user_id == user_id)
    )
    return owned.union(shared).all()


def create_document(db: Session, doc: schemas.DocumentCreate, owner_id: int) -> models.Document:
    content_json = doc.content.model_dump() if doc.content else {"type": "doc", "content": []}
    db_doc = models.Document(
        title=doc.title,
        content=json.dumps(content_json),
        owner_id=owner_id,
    )
    db.add(db_doc)
    db.commit()
    db.refresh(db_doc)
    return db_doc


def update_document(
    db: Session, document: models.Document, doc_update: schemas.DocumentUpdate
) -> models.Document:
    if doc_update.title is not None:
        document.title = doc_update.title
    if doc_update.content is not None:
        document.content = json.dumps(doc_update.content.model_dump())
    db.commit()
    db.refresh(document)
    return document


def delete_document(db: Session, document: models.Document) -> None:
    db.delete(document)
    db.commit()


# ---------- Shares ----------
def get_share(db: Session, document_id: int, user_id: int) -> Optional[models.DocumentShare]:
    return (
        db.query(models.DocumentShare)
        .filter(
            models.DocumentShare.document_id == document_id,
            models.DocumentShare.user_id == user_id,
        )
        .first()
    )


def create_share(db: Session, share: schemas.ShareCreate) -> models.DocumentShare:
    # Avoid duplicates
    existing = get_share(db, share.document_id, share.user_id)
    if existing:
        existing.permission = share.permission
        db.commit()
        db.refresh(existing)
        return existing

    db_share = models.DocumentShare(
        document_id=share.document_id,
        user_id=share.user_id,
        permission=share.permission,
    )
    db.add(db_share)
    db.commit()
    db.refresh(db_share)
    return db_share


def get_shares_for_document(db: Session, document_id: int) -> List[models.DocumentShare]:
    return (
        db.query(models.DocumentShare)
        .filter(models.DocumentShare.document_id == document_id)
        .all()
    )


def user_has_access(db: Session, document_id: int, user_id: int) -> bool:
    doc = get_document(db, document_id)
    if not doc:
        return False
    if doc.owner_id == user_id:
        return True
    share = get_share(db, document_id, user_id)
    return share is not None


def get_user_permission(db: Session, document_id: int, user_id: int) -> Optional[str]:
    doc = get_document(db, document_id)
    if not doc:
        return None
    if doc.owner_id == user_id:
        return "owner"
    share = get_share(db, document_id, user_id)
    if share:
        return share.permission
    return None


# ---------- Uploads ----------
def create_upload(
    db: Session,
    filename: str,
    original_filename: str,
    file_path: str,
    file_type: str,
    uploaded_by: int,
    document_id: Optional[int] = None,
) -> models.Upload:
    db_upload = models.Upload(
        filename=filename,
        original_filename=original_filename,
        file_path=file_path,
        file_type=file_type,
        document_id=document_id,
        uploaded_by=uploaded_by,
    )
    db.add(db_upload)
    db.commit()
    db.refresh(db_upload)
    return db_upload


def get_uploads_for_user(db: Session, user_id: int) -> List[models.Upload]:
    return db.query(models.Upload).filter(models.Upload.uploaded_by == user_id).all()