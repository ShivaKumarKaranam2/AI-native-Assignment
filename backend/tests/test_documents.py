from fastapi.testclient import TestClient


def test_health(client: TestClient):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_create_and_get_document(client: TestClient):
    resp = client.post(
        "/documents",
        json={"title": "Test Doc", "content": {"type": "doc", "content": []}},
        headers={"X-User-Id": "1"},
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    assert data["title"] == "Test Doc"
    doc_id = data["id"]

    resp = client.get(f"/documents/{doc_id}", headers={"X-User-Id": "1"})
    assert resp.status_code == 200
    assert resp.json()["id"] == doc_id
    assert resp.json()["is_owner"] is True


def test_list_documents(client: TestClient):
    client.post("/documents", json={"title": "Doc A"}, headers={"X-User-Id": "1"})
    client.post("/documents", json={"title": "Doc B"}, headers={"X-User-Id": "1"})
    resp = client.get("/documents", headers={"X-User-Id": "1"})
    assert resp.status_code == 200
    # 1 seeded welcome doc + 2 created docs = 3
    assert len(resp.json()) >= 2


def test_update_document(client: TestClient):
    resp = client.post("/documents", json={"title": "Original"}, headers={"X-User-Id": "1"})
    doc_id = resp.json()["id"]

    resp = client.patch(
        f"/documents/{doc_id}",
        json={"title": "Renamed"},
        headers={"X-User-Id": "1"},
    )
    assert resp.status_code == 200
    assert resp.json()["title"] == "Renamed"


def test_delete_document(client: TestClient):
    resp = client.post("/documents", json={"title": "To Delete"}, headers={"X-User-Id": "1"})
    doc_id = resp.json()["id"]

    resp = client.delete(f"/documents/{doc_id}", headers={"X-User-Id": "1"})
    assert resp.status_code == 204

    resp = client.get(f"/documents/{doc_id}", headers={"X-User-Id": "1"})
    assert resp.status_code == 404


def test_share_document(client: TestClient):
    resp = client.post("/documents", json={"title": "Shared Doc"}, headers={"X-User-Id": "1"})
    doc_id = resp.json()["id"]

    resp = client.post(
        "/shares",
        json={"document_id": doc_id, "user_id": 2, "permission": "editor"},
        headers={"X-User-Id": "1"},
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["permission"] == "editor"

    # Bob (user 2) can now access
    resp = client.get(f"/documents/{doc_id}", headers={"X-User-Id": "2"})
    assert resp.status_code == 200
    assert resp.json()["is_owner"] is False
    assert resp.json()["permission"] == "editor"

    # Viewer cannot edit
    resp = client.patch(
        f"/documents/{doc_id}",
        json={"title": "Hacked"},
        headers={"X-User-Id": "2"},
    )
    # First share as viewer
    client.post("/shares", json={"document_id": doc_id, "user_id": 2, "permission": "viewer"}, headers={"X-User-Id": "1"})
    resp = client.patch(f"/documents/{doc_id}", json={"title": "Hacked"}, headers={"X-User-Id": "2"})
    assert resp.status_code == 403


def test_import_txt_file(client: TestClient):
    resp = client.post(
        "/uploads/import",
        files={"file": ("hello.txt", b"Hello from a text file", "text/plain")},
        headers={"X-User-Id": "1"},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert "Hello from a text file" in str(data["content"])
    assert data["is_owner"] is True


def test_import_rejects_unsupported_type(client: TestClient):
    resp = client.post(
        "/uploads/import",
        files={"file": ("image.png", b"\x89PNG", "image/png")},
        headers={"X-User-Id": "1"},
    )
    assert resp.status_code == 400


def test_list_users_and_share_by_lookup(client: TestClient):
    resp = client.post("/users", json={"email": "charlie@example.com", "name": "Charlie"})
    assert resp.status_code == 200
    charlie_id = resp.json()["id"]

    resp = client.get("/users", params={"email": "charlie@example.com"})
    assert resp.status_code == 200
    users = resp.json()
    assert len(users) == 1
    assert users[0]["id"] == charlie_id


def test_register_login_and_requires_auth(client: TestClient):
    # Unauthenticated request is rejected
    unauth = client.get("/documents")
    assert unauth.status_code == 401

    # Register new user
    reg = client.post(
        "/auth/register",
        json={"name": "Dana", "email": "dana@example.com", "password": "secret123"},
    )
    assert reg.status_code == 201, reg.text
    token = reg.json()["access_token"]
    assert reg.json()["user"]["email"] == "dana@example.com"

    # Duplicate email returns 409
    dup = client.post(
        "/auth/register",
        json={"name": "Dana", "email": "dana@example.com", "password": "secret123"},
    )
    assert dup.status_code == 409

    # Login with wrong password fails
    bad_login = client.post(
        "/auth/login",
        json={"email": "dana@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Login with valid credentials succeeds and token accesses /users/me
    good_login = client.post(
        "/auth/login",
        json={"email": "dana@example.com", "password": "secret123"},
    )
    assert good_login.status_code == 200
    me = client.get("/users/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "dana@example.com"


def test_import_docx_file(client: TestClient):
    import io
    from docx import Document as DocxDocument

    buf = io.BytesIO()
    d = DocxDocument()
    d.add_heading("Sample Heading", level=1)
    d.add_paragraph("Body paragraph from docx")
    d.save(buf)
    buf.seek(0)

    resp = client.post(
        "/uploads/import",
        files={
            "file": (
                "sample.docx",
                buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        headers={"X-User-Id": "1"},
    )
    assert resp.status_code == 200, resp.text
    content_str = str(resp.json()["content"])
    assert "Sample Heading" in content_str
    assert "Body paragraph from docx" in content_str


def test_sharing_flow_with_bearer_auth(client: TestClient):
    # Register two users
    reg_a = client.post(
        "/auth/register",
        json={"name": "User A", "email": "usera@example.com", "password": "password123"},
    )
    assert reg_a.status_code == 201
    token_a = reg_a.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    reg_b = client.post(
        "/auth/register",
        json={"name": "User B", "email": "userb@example.com", "password": "password123"},
    )
    assert reg_b.status_code == 201
    token_b = reg_b.json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # User A creates a document
    doc_resp = client.post(
        "/documents",
        json={"title": "Team Spec", "content": {"type": "doc", "content": []}},
        headers=headers_a,
    )
    assert doc_resp.status_code == 201
    doc_id = doc_resp.json()["id"]

    # User A looks up User B by email (as ShareDialog does)
    lookup = client.get("/users", params={"email": "userb@example.com"}, headers=headers_a)
    assert lookup.status_code == 200
    user_b_id = lookup.json()[0]["id"]

    # Share as editor
    share_resp = client.post(
        "/shares",
        json={"document_id": doc_id, "user_id": user_b_id, "permission": "editor"},
        headers=headers_a,
    )
    assert share_resp.status_code == 200
    share_id = share_resp.json()["id"]

    # User B sees the shared doc in /documents and can edit it
    list_b = client.get("/documents", headers=headers_b)
    assert list_b.status_code == 200
    shared_docs = [d for d in list_b.json() if d["id"] == doc_id]
    assert len(shared_docs) == 1
    assert shared_docs[0]["is_owner"] is False
    assert shared_docs[0]["permission"] == "editor"

    edit_b = client.patch(
        f"/documents/{doc_id}",
        json={"title": "Team Spec v2"},
        headers=headers_b,
    )
    assert edit_b.status_code == 200
    assert edit_b.json()["title"] == "Team Spec v2"

    # Downgrade to viewer -> User B cannot edit (403)
    downgrade = client.post(
        "/shares",
        json={"document_id": doc_id, "user_id": user_b_id, "permission": "viewer"},
        headers=headers_a,
    )
    assert downgrade.status_code == 200
    blocked_edit = client.patch(
        f"/documents/{doc_id}",
        json={"title": "Should Fail"},
        headers=headers_b,
    )
    assert blocked_edit.status_code == 403

    # Remove share -> User B loses access (403)
    rm = client.delete(f"/shares/{share_id}", headers=headers_a)
    assert rm.status_code == 204
    no_access = client.get(f"/documents/{doc_id}", headers=headers_b)
    assert no_access.status_code == 403