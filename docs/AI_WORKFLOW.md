# AI-Native Workflow Note — Docly

## 1. AI Tools Used
- **Antigravity (AI Coding Agent)** — used for codebase analysis, full-stack debugging, UI/UX refactoring, writing automated tests, and updating documentation.

## 2. Where AI Materially Sped Up My Work
- **Full-stack scaffolding & iteration:** Rapidly wired up FastAPI endpoints, Pydantic schemas, SQLAlchemy models, React Query hooks, and Tailwind UI components so more time went into product quality and edge cases.
- **Root-cause diagnosis across layers:** Quickly traced multi-file issues (e.g., why TipTap selection formatting failed, why React Query cached documents across user switches, and why `.docx` imports failed in Python 3.14 due to the wrong `docx` package shadowing `python-docx`).
- **UI polish:** Refactored the editor from a cramped side panel into a Google-Docs-style horizontal toolbar with active-state tracking, a floating `BubbleMenu` on text selection, and a cleaner document dashboard.

## 3. What AI-Generated Output I Changed or Rejected
- **Rejected dev-only mock auth:** Initial scaffolding used passwordless `X-User-Id` headers and hardcoded `alice@example.com` / `bob@example.com` lookups in `ShareDialog`. I replaced this with real account registration (`POST /auth/register`), password login (`POST /auth/login` with PBKDF2-SHA256 + signed Bearer tokens), protected routes, and live user lookup (`GET /users`).
- **Fixed broken TipTap integration:** Replaced invalid `editor.chains()` calls with `editor.chain().focus()...run()`, added `@tiptap/extension-underline`, prevented toolbar buttons from stealing focus (`onMouseDown={(e) => e.preventDefault()}`), and fixed a `useEffect` that called `setContent()` on every auto-save refetch (which wiped out the user's cursor and text selection).
- **Fixed form & file-upload bugs:** Added `type="button"` to permission toggle buttons inside `ShareDialog` (previously clicking Editor/Viewer submitted the form prematurely), fixed `FileUpload` validation so `.md` files with empty browser MIME types still validate by extension, and replaced `docx==0.2.4` in `.venv` with `python-docx==1.1.2`.

## 4. How I Verified Correctness, UX Quality, and Reliability
- **Automated tests:**
  - Backend (`pytest`): **11 tests** covering health, document CRUD, access control (`403` for viewers/non-owners), sharing, `.txt` and `.docx` file imports, unsupported file rejection (`400`), and auth (`401` when unauthenticated, `409` on duplicate email, registration/login).
  - Frontend (`vitest` + `tsc && vite build`): **3 unit tests** plus full TypeScript type-checking and production bundle verification.
- **End-to-end UX verification:**
  - Tested selecting text and applying Bold, Italic, Underline, Headings (`H1`–`H3`), and lists via both the top toolbar and floating `BubbleMenu`.
  - Tested creating two separate accounts, sharing a document as `editor` and `viewer`, verifying viewer read-only enforcement, and confirming persistence across page refreshes.
