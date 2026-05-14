Moodly backend — FastAPI + SQLite (MVP)

Quick start (Windows PowerShell):

```powershell
cd 'C:\Users\geret\OneDrive\Escritorio\app_Moodly\backend'
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
# run dev server
uvicorn app.main:app --reload --port 8000
```

API overview (MVP):
- POST /auth/anon -> create anonymous user and return token
- GET  /cards -> list demo cards
- POST /entries -> save an entry (Authorization: Bearer <token>)
- GET  /entries/{user_id} -> fetch entries for user

Data: SQLite DB file `moodly.db` will be created in the backend folder.

Notes:
- This scaffold uses SQLite + SQLAlchemy. For production, migrate to Postgres and enable TLS.
- The JWT secret is stored in environment variable `MOODLY_SECRET` if present, otherwise a default is used ( rotate in prod ).
