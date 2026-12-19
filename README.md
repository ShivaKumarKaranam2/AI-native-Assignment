# Docly — Collaborative Document Editor

A lightweight Google Docs alternative built with **React + TypeScript** (frontend) and **Python + FastAPI + SQLite** (backend). Frontend deploys to **Vercel**, backend to **Render**.

## Live Deployment

- **Frontend (Vercel):** `<add-your-vercel-url>`
- **Backend API (Render):** `<add-your-render-url>`

## Features

- **Accounts & Authentication** — Create your own account or sign in with email & password (PBKDF2-SHA256 password hashing + signed Bearer tokens)
- **Document Creation & Editing** — Create, rename inline, edit, search, and delete documents
- **Rich Text Formatting** — Bold, italic, underline, strikethrough, inline code, headings (`H1`–`H3`), bulleted & numbered lists, blockquotes, horizontal rules, undo/redo, and a floating selection toolbar via TipTap
- **Auto-save** — Debounced auto-save on every change (`800ms` debounce)
- **File Import** — Upload `.txt`, `.md`, `.json`, or `.docx` files to create new editable documents
- **Sharing** — Share documents with other registered users by email as `editor` or `viewer`, update permissions, remove access, or copy document links; owned vs. shared documents are clearly distinguished
- **Persistence** — SQLite database; documents, users, and sharing permissions survive refresh and restart

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Rich Text | TipTap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`) |
| State | TanStack Query (React Query) |
| Backend | Python 3.12+, FastAPI, SQLAlchemy |
| Database | SQLite (file-based) |
| Auth | PBKDF2-SHA256 + HMAC-SHA256 Bearer tokens |
| Deploy | Vercel (frontend), Render (backend) |

## Project Structure

```
ai-native-dev/
├── backend/                 # FastAPI + SQLAlchemy + SQLite
│   ├── app/
│   │   ├── main.py          # API routes
│   │   ├── auth.py          # Password hashing + Bearer token signing/verification
│   │   ├── models.py        # SQLAlchemy models (User, Document, DocumentShare, Upload)
│   │   ├── schemas.py       # Pydantic schemas
│   │   ├── crud.py          # Database operations
│   │   ├── database.py      # DB connection + session
│   │   └── seed.py          # Optional demo seed data
│   ├── tests/               # pytest (11 tests)
│   ├── alembic/             # DB migrations
│   ├── requirements.txt
│   ├── Dockerfile
│   └── render.yaml          # Render deployment config
├── frontend/                # React + Vite + TypeScript
│   ├── public/
│   │   └── logo.svg         # Favicon
│   ├── src/
│   │   ├── components/      # DocEditor, ShareDialog, FileUpload, DoclyLogo
│   │   ├── pages/           # Home, Editor, Login
│   │   ├── hooks/           # useDocuments
│   │   ├── lib/             # API client, query client
│   │   └── types/           # TypeScript interfaces
│   ├── src/test/            # vitest (3 tests)
│   ├── vercel.json          # Vercel deployment config
│   └── Dockerfile
├── docker-compose.yml       # Local development
├── docs/
│   └── ARCHITECTURE.md      # Architecture decisions
└── README.md
```

## Quick Start

### Option 1: Docker Compose (recommended)

```bash
docker-compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API docs: http://localhost:8000/docs

### Option 2: Manual

**Backend:**
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

Set `VITE_API_BASE_URL=http://localhost:8000` for the frontend to connect to the backend (defaults to `http://localhost:8000`).

Open http://localhost:5173, click **Create account** to register a user, and start creating or sharing documents.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| POST | `/auth/register` | Create a new user account and return Bearer token |
| POST | `/auth/login` | Sign in with email & password and return Bearer token |
| GET | `/users/me` | Current authenticated user |
| GET | `/users` | List/lookup users (supports `?email=` filter) |
| GET | `/documents` | List owned + shared documents |
| POST | `/documents` | Create document |
| GET | `/documents/{id}` | Get document (access-checked) |
| PATCH | `/documents/{id}` | Update title/content (owner or editor) |
| DELETE | `/documents/{id}` | Delete document (owner only) |
| POST | `/shares` | Share document with user |
| GET | `/shares` | List shares for current user |
| GET | `/documents/{id}/shares` | List shares on a document (owner only) |
| DELETE | `/shares/{share_id}` | Remove share (owner only) |
| POST | `/uploads` | Upload a file (`.txt`, `.md`, `.json`, `.docx`) |
| POST | `/uploads/import` | Import `.txt`, `.md`, `.json`, or `.docx` as a new editable document |

## Deployment

### Frontend → Vercel

1. Push code to GitHub
2. Import the `frontend` directory in Vercel
3. Build command: `npm run build`
4. Output directory: `dist`
5. Add env var: `VITE_API_BASE_URL=https://your-backend.onrender.com`
6. Deploy

### Backend → Render

1. Push code to GitHub
2. Create a new **Web Service** on Render pointing to `backend`
3. Build command: `pip install -r requirements.txt`
4. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Add env vars:
   - `FRONTEND_URL=https://your-frontend.vercel.app`
   - `SECRET_KEY=<strong-random-secret>`
6. Add a **Disk** (persistent storage) mounted at `/app` for SQLite persistence (1GB minimum)
7. Deploy

> ⚠️ **SQLite on Render**: Render's free tier has an ephemeral filesystem — data resets on redeploy unless a persistent disk is attached or you migrate to PostgreSQL.

## Testing

```bash
# Backend (11 tests)
cd backend
PYTHONPATH=. pytest tests/ -v

# Frontend (3 tests)
cd frontend
npm run test
```

## Known Limitations

- **No real-time collaboration** — Last-write-wins auto-save; no operational transform or Y.js
- **SQLite on Render free tier** — Data resets on redeploy without a persistent disk
- **No document version history** — Edits overwrite the latest ProseMirror JSON state

## License

MIT
