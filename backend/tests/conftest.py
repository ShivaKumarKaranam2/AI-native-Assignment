import os
from fastapi.testclient import TestClient
import pytest

TEST_DB = "./test_app.db"

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"

from app.main import app  # noqa: E402
from app.database import SessionLocal, engine, Base  # noqa: E402


@pytest.fixture(scope="function")
def db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    yield db
    db.close()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db):
    from app.seed import seed

    seed()
    return TestClient(app)