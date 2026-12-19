from app.database import SessionLocal, engine
from app import models


def seed():
    """Seed mock users and a sample document for demo purposes."""
    db = SessionLocal()
    try:
        # Seeded users
        alice = (
            db.query(models.User).filter(models.User.email == "alice@example.com").first()
        )
        if not alice:
            alice = models.User(email="alice@example.com", name="Alice")
            db.add(alice)
            db.commit()
            db.refresh(alice)

        bob = db.query(models.User).filter(models.User.email == "bob@example.com").first()
        if not bob:
            bob = models.User(email="bob@example.com", name="Bob")
            db.add(bob)
            db.commit()
            db.refresh(bob)

        # Seed a sample document owned by Alice
        existing = (
            db.query(models.Document)
            .filter(models.Document.owner_id == alice.id)
            .first()
        )
        if not existing:
            import json

            sample_doc = models.Document(
                title="Welcome to Docly",
                content=json.dumps(
                    {
                        "type": "doc",
                        "content": [
                            {
                                "type": "heading",
                                "attrs": {"level": 1},
                                "content": [
                                    {"type": "text", "text": "Welcome to Docly"}
                                ],
                            },
                            {
                                "type": "paragraph",
                                "content": [
                                    {
                                        "type": "text",
                                        "text": "This is a collaborative document. Try bold, italic, underline, headings and lists.",
                                    }
                                ],
                            },
                            {
                                "type": "bulletList",
                                "content": [
                                    {
                                        "type": "listItem",
                                        "content": [
                                            {
                                                "type": "paragraph",
                                                "content": [
                                                    {"type": "text", "text": "Create documents"}
                                                ],
                                            }
                                        ],
                                    },
                                    {
                                        "type": "listItem",
                                        "content": [
                                            {
                                                "type": "paragraph",
                                                "content": [
                                                    {"type": "text", "text": "Share with teammates"}
                                                ],
                                            }
                                        ],
                                    },
                                ],
                            },
                        ],
                    }
                ),
                owner_id=alice.id,
            )
            db.add(sample_doc)
            db.commit()
    finally:
        db.close()