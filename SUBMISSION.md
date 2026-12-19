# Submission — Docly (Collaborative Document Editor)

## Included Deliverables
- **Source Code:** `frontend/` (React + TypeScript + Vite + Tailwind + TipTap) and `backend/` (FastAPI + SQLAlchemy + SQLite)
- **[README.md](README.md):** Local setup, API reference, deployment instructions, and test commands
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md):** Architecture overview, data model, priorities, and tradeoffs
- **[docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md):** AI-native workflow note
- **Walkthrough Video:** `<add-your-loom-or-youtube-link>`

## Live Deployment
- **Live App URL:** `<add-your-vercel-url>`
- **Backend API URL:** `<add-your-render-url>`

## How to Test (Sharing & Accounts)
1. Open the live app (or `http://localhost:5173` locally).
2. Click **Create account** to register User A (e.g. `usera@example.com`), create a document, and apply rich-text formatting (Bold, Italic, Underline, Headings, Lists).
3. Open an incognito window (or click **Sign out**) and click **Create account** to register User B (e.g. `userb@example.com`).
4. Sign back in as User A, click **Share**, invite User B by email as **Editor** or **Viewer**, and copy the document link.
5. Sign in as User B:
   - The shared document appears under **Shared with me** with its permission badge.
   - As **Editor**, User B can edit and auto-save changes.
   - As **Viewer**, User B sees a read-only **View only** banner and edits are blocked (`403` on the API).

## What Is Working
- Account registration & sign-in (PBKDF2-SHA256 password hashing, signed Bearer tokens, show/hide password toggle, protected routes)
- Create, inline rename, edit, search, and delete documents
- Rich-text editing (Bold, Italic, Underline, Strikethrough, Inline Code, Headings H1–H3, Bulleted & Numbered Lists, Blockquote, Horizontal Rule, Undo/Redo, plus floating selection `BubbleMenu`)
- Debounced auto-save (`800ms`) with SQLite persistence across refreshes
- File import (`.txt`, `.md`, `.json`, `.docx`) into new editable documents
- Sharing with `owner`, `editor`, and `viewer` permissions + copyable document links

## Intentionally Deprioritized
- Real-time multi-cursor editing (Operational Transform / Y.js) — deferred in favor of reliable auto-save and role-based access control within the timebox.
- Document version history, inline comments, and PDF export.

## What I Would Build Next (2–4 Hours)
1. Real-time presence and collaborative cursors using Y.js + WebSockets.
2. Document version history snapshots with one-click restore.
3. Export to Markdown, `.docx`, and PDF.
4. Migrate SQLite to managed PostgreSQL for multi-instance production scaling.
