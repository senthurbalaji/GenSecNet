# GenSecNet System Architecture

## Status Key
- ✅ **Implemented** — code exists and has been reviewed
- 🔬 **Verified** — feature was started and its basic behaviour tested
- 🔲 **Pending** — not yet completed

---

## Architecture Diagram

```mermaid
flowchart TD
    subgraph Offline["Offline Model Training (one-time setup)"]
        DS[("CICIDS-2017 CSVs\nor Synthetic Data")]
        PRE[Preprocessing Pipeline\nStandardScaler · Feature Selection\nLabel Encoding · NaN/Inf handling]
        TRAIN[Model Training\nBaseline: Logistic Regression\nCurrent Dev Model: Random Forest\nPlanned: XGBoost]
        EVAL[Evaluation\nPrecision · Recall · F1 · FPR\nConfusion Matrix · Latency]
        SAVE[("Saved Artefacts\nmodel.joblib · scaler.joblib\nfeatures.joblib · metrics.json")]
        DS --> PRE --> TRAIN --> EVAL --> SAVE
    end

    subgraph Frontend["React / Vite Frontend  (port 5173)"]
        UI_LOGIN[Login Page]
        UI_DASH[Dashboard]
        UI_ALERTS[Live Alerts]
        UI_LOGS[Log Ingestion]
        UI_DETECT[Threat Detection]
        UI_INC[Incident Details + AI Investigation]
        UI_PLAY[Response Playbooks]
        UI_KB[Knowledge Base]
        UI_RPT[Reports]
        UI_SET[Settings]
    end

    subgraph Backend["FastAPI Backend  (port 8555)"]
        AUTH[Authentication · JWT · RBAC]
        INGEST[Log Ingestion & Validation\nCSV · JSON · File size limit]
        INFER[ML Inference Service\nLoad model.joblib → predict]
        ALERT_SVC[Alert Creation & Prioritisation]
        CORR[Incident Correlation Engine\nIP · Category · Time-window rules]
        RAG_SVC[RAG Service\nSentenceTransformers embeddings\nChromaDB vector search]
        LLM_SVC[LLM Investigation Service\nConfigurable provider · JSON schema validation\nFallback: ML-only mode when no API key]
        ACTION_SVC[Response Action Service\nApprove · Reject · Simulate only]
        AUDIT[Audit Logger]
        REPORT[Report Generator\nJSON · PDF placeholder]
    end

    subgraph DB["Database  (SQLite dev · PostgreSQL prod)"]
        T_USR[(Users)]
        T_LOG[(LogEvents)]
        T_PRED[(Predictions)]
        T_ALERT[(Alerts)]
        T_INC[(Incidents)]
        T_INCEVT[(IncidentEvents / Timeline)]
        T_AI[(AIReports)]
        T_CHUNK[(KnowledgeChunks)]
        T_ACT[(ResponseActions)]
        T_AUDIT[(AuditLogs)]
    end

    subgraph VEC["Vector Store  (ChromaDB local)"]
        VECDB[(Embedded Knowledge Chunks)]
    end

    UI_LOGS -->|"POST /api/logs/upload"| INGEST
    INGEST --> INFER
    INGEST --> T_LOG
    INFER --> T_PRED
    INFER --> ALERT_SVC
    ALERT_SVC --> T_ALERT
    ALERT_SVC --> CORR
    CORR --> T_INC
    CORR --> T_INCEVT

    UI_INC -->|"POST /api/incidents/{id}/analyze"| RAG_SVC
    RAG_SVC --> VECDB
    RAG_SVC --> LLM_SVC
    LLM_SVC --> T_AI
    LLM_SVC --> AUDIT

    UI_PLAY -->|"POST /api/actions/{id}/approve"| ACTION_SVC
    ACTION_SVC --> T_ACT
    ACTION_SVC --> AUDIT

    UI_KB -->|"POST /api/knowledge/upload"| RAG_SVC
    RAG_SVC --> T_CHUNK

    Backend --> DB
    AUTH --> T_USR
    REPORT --> T_INC
    REPORT --> T_AI

    UI_DASH -->|"GET /api/dashboard/summary"| Backend
    UI_ALERTS -->|"GET /api/alerts"| Backend

    style Offline fill:#1e293b,color:#94a3b8
    style Frontend fill:#0f172a,color:#94a3b8
    style Backend fill:#0c1a2e,color:#94a3b8
    style DB fill:#14230f,color:#94a3b8
    style VEC fill:#1a1a0f,color:#94a3b8
```

---

## Component Status

| Component | Status | Notes |
|---|---|---|
| FastAPI backend skeleton | ✅ Implemented | `app/main.py`, all routers mounted |
| Auth router (register/login/me) | ✅ Implemented | Placeholder hashing — bcrypt planned |
| Log upload endpoint | ✅ Implemented | CSV/JSON, pandas parse, mock alert gen |
| Dashboard endpoints | ✅ Implemented | Summary, trends, threat-distribution |
| ML Detection endpoints | ✅ Implemented | Predict, metrics (mock inference) |
| RAG upload/search endpoints | ✅ Implemented | File validation, mock retrieval |
| Reports endpoints (JSON) | ✅ Implemented | Hard-coded demo incidents |
| SQLite DB init | 🔲 Pending | Models defined, `Base.metadata.create_all` not wired |
| Real ML training pipeline | 🔲 Pending | `train_model.py` exists, not yet run |
| Real model inference | 🔲 Pending | Endpoints return mock predictions |
| ChromaDB vector store | 🔲 Pending | Not yet initialised |
| LLM provider integration | 🔲 Pending | Simulated in frontend only |
| JWT auth + RBAC | 🔲 Pending | Token returned is a placeholder |
| Audit logging | 🔲 Pending | Router exists, DB table pending |
| PDF report generation | 🔲 Pending | fpdf2 in requirements, not implemented |
| Frontend — all 9 pages | ✅ Implemented | Files created, hot-reloaded |
| Frontend ↔ Backend API wiring | 🔬 Verified | Dashboard fetch tested; others need E2E test |
| Automated tests (pytest) | 🔲 Pending | |

---

## Security Architecture

```mermaid
flowchart LR
    Browser -->|HTTPS| CORS[CORS Middleware\nOrigin allowlist]
    CORS --> AUTH_MW[JWT Middleware\nBearer token validation]
    AUTH_MW --> RBAC{Role Check\nadmin · analyst · viewer}
    RBAC -->|Allowed| Handler[Route Handler]
    RBAC -->|Denied| 403[403 Forbidden]
    Handler --> InputVal[Pydantic Validation\nFile type · size · schema]
    InputVal --> DB_Safe[SQLAlchemy ORM\nParameterised queries]
    Handler --> AuditLog[(Audit Log)]
```

### Role Permissions Matrix

| Action | admin | analyst | viewer |
|---|---|---|---|
| Upload logs | ✅ | ✅ | ❌ |
| Run ML prediction | ✅ | ✅ | ✅ (read) |
| Create/update incidents | ✅ | ✅ | ❌ |
| Approve response actions | ✅ | ✅ | ❌ |
| Simulate response actions | ✅ | ✅ | ❌ |
| Upload knowledge documents | ✅ | ✅ | ❌ |
| Manage users | ✅ | ❌ | ❌ |
| View audit logs | ✅ | ✅ | ❌ |
| Export reports | ✅ | ✅ | ✅ |

> **Important:** All response actions are **simulated only** in the current implementation.  
> No firewall rules, account lockouts, endpoint isolations, or shell commands are executed.
