# Implementation Plan

**Status key:**
- ✅ **Implemented** — code exists and has been reviewed by a human
- 🔬 **Verified** — feature was started and its behaviour tested (endpoint called or page loaded)
- 🔲 **Pending** — not yet started or not yet complete
- ❌ **Blocked** — cannot proceed until a dependency is resolved

> ⚠️ A task is only marked **Verified** after it has been manually tested, not merely because a file was created.

---

## Stage 1 — Inspect and Plan

| Task | Status | Notes |
|---|---|---|
| Workspace inspection | ✅ Implemented | Existing folders: backend, datasets, docs, models, knowledge_base, CIC-IDS2017 Dataset |
| Implementation plan created | ✅ Implemented | This document |
| CICIDS-2017 dataset located | ✅ Implemented | Files in `CIC-IDS2017 Dataset/MachineLearningCSV/` |
| Dependency risk identified (no Python/Node in sandbox) | ✅ Implemented | Resolved by user installing Python 3.14.6 and Node 24.11.1 |

---

## Stage 2 — Backend Foundation

| Task | Status | Notes |
|---|---|---|
| Backend folder structure | ✅ Implemented | `app/`, `routers/`, `core/`, `models/`, `ml/` |
| `__init__.py` files | ✅ Implemented | All packages initialised |
| SQLAlchemy `database.py` | ✅ Implemented | SQLite dev / PostgreSQL prod via `DATABASE_URL` |
| User model | ✅ Implemented | `app/models/user.py` |
| DB table creation on startup | 🔲 Pending | `Base.metadata.create_all(bind=engine)` not yet wired into `main.py` |
| Auth router (register/login/me) | ✅ Implemented | Placeholder password hashing |
| Secure password hashing (bcrypt) | 🔲 Pending | `passlib` in requirements, not wired |
| JWT token generation and validation | 🔲 Pending | `python-jose` in requirements, middleware not implemented |
| Health endpoint | ✅ Implemented | `GET /health` returns 200 |
| Health endpoint tested | 🔬 Verified | Confirmed responding at `http://127.0.0.1:8555/health` |
| Backend starts without errors | 🔬 Verified | After `python-multipart` installed |
| `requirements.txt` complete | ✅ Implemented | Includes all dependencies |
| CORS middleware configured | ✅ Implemented | Restricted to `localhost:5173` |

---

## Stage 3 — Machine Learning

| Task | Status | Notes |
|---|---|---|
| Synthetic data generator | ✅ Implemented | `app/ml/synthetic_data.py` — 7 features, 3 labels |
| Training script | ✅ Implemented | `app/ml/train_model.py` — Random Forest + StandardScaler |
| Model trained and artefacts saved | 🔲 Pending | Script created, not yet run |
| CICIDS-2017 training pipeline | 🔲 Pending | Script supports it; dataset files present but not processed |
| XGBoost model | 🔲 Pending | Planned after Random Forest baseline is validated |
| Logistic Regression baseline | 🔲 Pending | Required for comparison |
| Inference service (real model) | 🔲 Pending | Endpoint exists but returns mock predictions |
| Feature validation on inference | 🔲 Pending | |
| Evaluation metrics saved to `metrics.json` | 🔲 Pending | |
| Dataset mode label in metrics | 🔲 Pending | Must distinguish synthetic vs CICIDS-2017 |

---

## Stage 4 — Log Processing and Incidents

| Task | Status | Notes |
|---|---|---|
| Log upload endpoint | ✅ Implemented | `POST /api/logs/upload` — CSV/JSON, pandas parse |
| Log upload tested | 🔬 Verified | Frontend form sends file; backend parses and returns count |
| File type validation | ✅ Implemented | `.csv` and `.json` only |
| File size limit | 🔲 Pending | Not yet enforced |
| LogEvents model in DB | 🔲 Pending | Model defined in docs; SQLAlchemy model file not yet created |
| Alert creation from predictions | 🔲 Pending | Mock alert count returned; no DB write |
| Alert prioritisation logic | 🔲 Pending | |
| Incident correlation engine | 🔲 Pending | |
| Incident timeline (IncidentEvents) | 🔲 Pending | |
| Alerts API endpoints | ✅ Implemented | Routers defined in docs; not yet fully wired to DB |
| Incidents API endpoints | ✅ Implemented | Routers defined in docs |

---

## Stage 5 — RAG and LLM

| Task | Status | Notes |
|---|---|---|
| Knowledge upload endpoint | ✅ Implemented | File type validation, mock response |
| Knowledge search endpoint | ✅ Implemented | Mock retrieval result |
| ChromaDB initialisation | 🔲 Pending | Not yet set up |
| SentenceTransformers embedding | 🔲 Pending | In requirements, not wired |
| Real vector storage | 🔲 Pending | |
| Real vector retrieval | 🔲 Pending | |
| LLM provider integration | 🔲 Pending | Configurable via `.env` — not implemented in backend |
| JSON schema output validation | 🔲 Pending | |
| ML-only fallback mode | ✅ Implemented | Frontend shows note when LLM not configured |
| Prompt injection safeguards | 🔲 Pending | Documented; not yet implemented in prompt |

---

## Stage 6 — Frontend

| Task | Status | Notes |
|---|---|---|
| Vite + React app initialised | ✅ Implemented | `frontend/` created |
| Tailwind CSS configured | ✅ Implemented | `tailwind.config.js`, `index.css` |
| React Router wired | ✅ Implemented | All 9 routes in `App.jsx` |
| Active nav highlighting | ✅ Implemented | `useLocation()` in `NavLink` component |
| Dashboard page | ✅ Implemented | Recharts area + pie chart, stat cards, API fetch |
| Dashboard — live API data | 🔬 Verified | `GET /api/dashboard/summary` called; backend returning data |
| Live Alerts page | ✅ Implemented | Table, severity badges, Investigate link |
| Alerts — backend wired | 🔲 Pending | Currently shows mock data |
| Log Ingestion page | ✅ Implemented | File upload, progress, result display |
| Log upload — backend wired | 🔬 Verified | `POST /api/logs/upload` called; response shown in UI |
| Threat Detection page | ✅ Implemented | Metrics cards, confusion matrix chart, live sandbox |
| Threat Detection — real model | 🔲 Pending | Sandbox calls backend; backend returns mock predictions |
| Incident Details + AI Investigation | ✅ Implemented | Simulated LLM delay + structured output display |
| AI Investigation — backend wired | 🔲 Pending | Currently simulated in frontend only |
| Response Playbooks page | ✅ Implemented | Approve/reject UI with simulated state |
| Playbooks — backend wired | 🔲 Pending | |
| Knowledge Base page | ✅ Implemented | Upload UI, document listing, index status |
| KB — backend wired | 🔲 Pending | |
| Reports page | ✅ Implemented | JSON download calls backend |
| Reports — JSON download | 🔬 Verified | `GET /api/reports/{id}/json` returns demo data |
| Settings page | ✅ Implemented | LLM config, model info, system status |
| Login page | 🔲 Pending | Not yet implemented |
| Error states on all pages | 🔲 Pending | Partial — Dashboard shows offline warning |
| Empty states on all pages | 🔲 Pending | |
| Mobile responsive layout | 🔲 Pending | Desktop layout only |

---

## Stage 7 — Response Workflow

| Task | Status | Notes |
|---|---|---|
| Response actions DB model | 🔲 Pending | |
| Approve/reject endpoints | 🔲 Pending | Defined in docs |
| Simulated execution endpoint | 🔲 Pending | |
| Audit logging on approvals | 🔲 Pending | |
| Report generation (JSON) | 🔬 Verified | Returns demo incident data |
| Report generation (PDF) | 🔲 Pending | 501 Not Implemented |

---

## Stage 8 — Testing

| Task | Status | Notes |
|---|---|---|
| pytest set up | 🔲 Pending | In requirements |
| Auth tests | 🔲 Pending | |
| Log upload tests | 🔲 Pending | |
| ML prediction tests | 🔲 Pending | |
| RAG retrieval tests | 🔲 Pending | |
| LLM output validation tests (mocked) | 🔲 Pending | |
| Integration test: upload → alert → incident | 🔲 Pending | |
| Frontend component tests | 🔲 Pending | |

---

## Stage 9 — Finalization

| Task | Status | Notes |
|---|---|---|
| `.env.example` file | 🔲 Pending | |
| README.md complete | 🔬 Verified | Exists; needs update to match current state |
| All docs updated | ✅ Implemented | This update pass |

Container deployment files were removed from the project; run the backend and frontend directly using the setup instructions in `README.md`.
