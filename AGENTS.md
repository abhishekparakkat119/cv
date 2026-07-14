# Parakkat OS / CV Screener

This repository currently holds two things:

- `docs/` + `PARAKKAT_OS.md` — the **Parakkat OS** design package. Documentation only; there is no runnable Parakkat OS code yet (it is in an "awaiting design approval" phase).
- Root Python files (`main.py`, `database.py`, `models.py`, `schemas.py`, `services/`, `templates/`, `frontend/`) — the runnable **CV Screener**, a Claude-powered resume screening FastAPI backend. This is the only application that can actually be run.

## Cursor Cloud specific instructions

### What runs
- The runnable app is the **CV Screener** FastAPI backend. Dev server: `uvicorn main:app --reload --port 8000`. Interactive API docs at `http://localhost:8000/docs`; branded public application page at `http://localhost:8000/apply/<job_id>`. Standard run/deploy commands are in `README.md` and `DEPLOY_RAILWAY.md`.
- `frontend/Dashboard.jsx` is a standalone React/Tailwind component, **not** wired into any build system here. Running it requires a separate Vite project as described in `README.md`; it is optional and not needed to run/test the backend.

### Non-obvious gotchas
- The app modules (`models.py`, `schemas.py`, `services/`, `templates/`, `requirements.txt`, etc.) were historically shipped only inside `cv-screener.zip`; they are now committed at the repo root so `main.py` imports resolve. `cv-screener.zip` is a redundant snapshot of the same app — do not run from inside it.
- `runtime.txt` pins `python-3.11` (for Railway), but the app runs fine on the system Python 3.12 here.
- The database is SQLite (`cv_screener.db`, auto-created) by default; tables are auto-created on import and on startup, so no migration step is needed. Set `DATABASE_URL` to use Postgres.
- **AI scoring requires `ANTHROPIC_API_KEY`.** Uploading a CV (`POST /apply`, `POST /upload`, `/ingest/*`) queues a background task that calls Claude. Without the key, the candidate lands in `status: "error"` with `error_message: "ANTHROPIC_API_KEY not set"` — this is graceful, expected behavior, and the rest of the API (jobs, uploads, candidate listing, branded apply page, CSV export) works fully without it. Optional env vars: `CLAUDE_MODEL` (default `claude-sonnet-4-6`), `META_ACCESS_TOKEN` (for `/ingest/meta`), `UPLOAD_DIR`.

### Testing / linting
- There is no automated test suite and no configured linter/formatter in this repo. The `# noqa` comments in the source imply ruff/flake8 conventions, but no config or dependency is present. A basic sanity check is `python -m py_compile main.py database.py models.py schemas.py services/*.py`.
