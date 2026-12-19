# Architecture — Docly

## Priorities & Tradeoffs

### 1. Ship a coherent MVP over feature completeness
The goal is a usable collaborative document editor, not a full Google Docs clone. We prioritized:
- Core CRUD for documents (create, read, update, delete)
- Rich text that persists cleanly (bold, italic, underline, strikethrough, inline code, headings H1–H3, bulleted & numbered lists, blockquotes, horizontal rules)
- Real user registration, password-based sign-in, and role-based sharing (`owner`, `editor`, `viewer`)
- File import (`.txt`, `.md`, `.json`, `.docx`) that converts uploaded files into editable documents

Real-time collaborative editing (Operational Transform / Y.js) was explicitly deferred — it adds significant complexity and isn't required to demonstrate full-stack capability.

### 2. SQLite for simplicity
SQLite was chosen over PostgreSQL because:
- Zero configuration — works locally and on Render without external services
- File-based, easy to back up and inspect
- Sufficient for the documented user scale

**Known limitation:** Render's free tier has an ephemeral filesystem. SQLite data will reset on each redeploy unless a Render persistent disk is attached. For production, use a persistent disk or migrate to PostgreSQL.

### 3. TipTap / ProseMirror for rich text
TipTap provides a headless, extensible rich-text editor based on ProseMirror. Content is stored as ProseMirror JSON in a SQLite `TEXT` column, which preserves formatting (bold, italic, underline, headings, lists, blockquotes) without needing binary formats like `.docx`. Imported `.docx` files are parsed server-side via `python-docx` into TipTap JSON nodes.

### 4. Lightweight token-based authentication
Instead of relying on external auth providers or a dev-only mock header, Docly implements self-contained authentication in `backend/app/auth.py`:
- Passwords hashed with `hashlib.pbkdf2_hmac` (SHA-256, 100,000 iterations, per-user random salt) and verified with `hmac.compare_digest`
- Signed HMAC-SHA256 Bearer tokens with a 7-day TTL (`SECRET_KEY` env var)
- Protected frontend routes (`ProtectedRoute`) and automatic `401` redirect to `/login`

### 5. Frontend deployment on Vercel
- Built with Vite → static output (`dist/`)
- `vercel.json` configures SPA rewrites (all routes → `index.html`)
- `VITE_API_BASE_URL` env var points to the Render backend
- CORS on the backend must allow the Vercel domain

### 6. Backend deployment on Render
- FastAPI app served by Uvicorn
- `render.yaml` defines the service, environment variables, and optional persistent disk
- Alembic migrations available for schema evolution (`alembic upgrade head`)

## Data Model

```
User (id, email, name, password_hash, created_at)
  └─ owns many Documents
  └─ has many DocumentShares (access granted to them)
  └─ has many Uploads

Document (id, title, content JSON, owner_id, created_at, updated_at)
  └─ owned by one User
  └─ has many DocumentShares (who can access it)
  └─ has many Uploads (files attached/imported)

DocumentShare (id, document_id, user_id, permission, created_at)
  └─ permission: "editor" or "viewer"

Upload (id, filename, original_filename, file_path, file_type, document_id, uploaded_by, created_at)
```

## Security Considerations

- All document and share endpoints require authentication (`401` when unauthenticated)
- All document endpoints check `user_has_access()` — users can only read/write documents they own or have been shared with
- Viewers cannot update documents (`403` enforced)
- Only owners can delete documents, view share lists, or manage shares
- File uploads are restricted to `.txt`, `.md`, `.json`, and `.docx` MIME types
- CORS is configurable via `FRONTEND_URL` env var

**Not production-ready:** No rate limiting, no email verification / password reset flow, and no HTTPS enforcement at the app level (Render/Vercel handle TLS).

## Local Development

```bash
docker-compose up --build
```

Or run services separately:

```bash
# Terminal 1 — backend
cd backend && uvicorn app.main:app --reload

# Terminal 2 — frontend
cd frontend && npm run dev
```

## Future Enhancements

1. Real-time collaboration (Y.js / WebSocket)
2. Document comments and suggestions
3. File attachments per document (not just import)
4. PostgreSQL instead of SQLite
5. Full-text document search
6. Export to PDF / `.docx`
7. Document versions / history
