# Database Schema

**Development database:** SQLite (`backend/gensecnet.db`)  
**Production database:** PostgreSQL (set `DATABASE_URL` env var)

> All primary keys are UUIDs (string). All tables include `created_at` and `updated_at` timestamps.

---

## Entity Relationship Overview

```mermaid
erDiagram
    Users ||--o{ LogEvents : "uploads"
    Users ||--o{ ResponseActions : "requests"
    Users ||--o{ AuditLogs : "generates"
    LogEvents ||--o{ Predictions : "has"
    LogEvents ||--o{ Alerts : "triggers"
    Alerts }o--|| Incidents : "correlated into"
    Incidents ||--o{ IncidentEvents : "timeline"
    Incidents ||--o{ AIReports : "investigated by"
    Incidents ||--o{ ResponseActions : "recommends"
    KnowledgeDocuments ||--o{ KnowledgeChunks : "split into"
    AIReports }o--o{ KnowledgeChunks : "references"
```

---

## Table Definitions

### 1. Users

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID (String) | PK | |
| `email` | String(255) | UNIQUE, NOT NULL, INDEX | |
| `hashed_password` | String | NOT NULL | bcrypt hash, never plaintext |
| `role` | String | NOT NULL, default `viewer` | `admin`, `analyst`, `viewer` |
| `is_active` | Boolean | NOT NULL, default `True` | |
| `created_at` | DateTime | NOT NULL, default `now()` | |
| `updated_at` | DateTime | NOT NULL, `onupdate=now()` | |

### 2. LogEvents

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `uploaded_by` | UUID | FK → Users.id | |
| `filename` | String | NOT NULL | Original upload filename |
| `source_ip` | String(45) | nullable | |
| `destination_ip` | String(45) | nullable | |
| `protocol` | String(20) | nullable | |
| `timestamp` | DateTime | nullable | Timestamp from original log record |
| `raw_features` | JSON | nullable | Parsed numerical features from CSV/JSON |
| `status` | String | NOT NULL, default `pending` | `pending`, `processed`, `failed` |
| `created_at` | DateTime | NOT NULL | Upload ingestion time |

### 3. Predictions

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `log_event_id` | UUID | FK → LogEvents.id, INDEX | |
| `model_version` | String | NOT NULL | e.g. `rf-v1.0.0` |
| `dataset_mode` | String | NOT NULL | `cicids2017` or `synthetic` — **never mix results** |
| `predicted_label` | String | NOT NULL | e.g. `BENIGN`, `DDoS`, `PortScan` |
| `confidence` | Float | NOT NULL | 0.0–1.0 |
| `latency_ms` | Float | nullable | Inference time |
| `feature_vector` | JSON | nullable | Snapshot of features used |
| `created_at` | DateTime | NOT NULL | |

### 4. Alerts

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `log_event_id` | UUID | FK → LogEvents.id | |
| `prediction_id` | UUID | FK → Predictions.id | |
| `incident_id` | UUID | FK → Incidents.id, nullable | Set after correlation |
| `assigned_to` | UUID | FK → Users.id, nullable | |
| `timestamp` | DateTime | NOT NULL, INDEX | Alert creation time |
| `threat_category` | String | NOT NULL | |
| `severity` | String | NOT NULL | `Low`, `Medium`, `High`, `Critical` |
| `confidence` | Float | NOT NULL | From ML prediction |
| `priority_score` | Float | nullable | Computed from severity + confidence + correlation count |
| `priority_reason` | Text | nullable | Human-readable explanation of priority |
| `source_ip` | String(45) | nullable | |
| `destination_ip` | String(45) | nullable | |
| `status` | String | NOT NULL, default `open` | `open`, `investigating`, `resolved`, `false_positive` |
| `original_ml_label` | String | NOT NULL | ML model's original prediction — not overwritten by analyst |
| `analyst_confirmed_label` | String | nullable | Analyst-corrected classification |
| `created_at` | DateTime | NOT NULL | |
| `updated_at` | DateTime | NOT NULL | |

### 5. Incidents

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `title` | String | NOT NULL | Auto-generated or analyst-edited |
| `summary` | Text | nullable | |
| `threat_category` | String | NOT NULL | |
| `severity` | String | NOT NULL | |
| `status` | String | NOT NULL, default `open` | `open`, `investigating`, `contained`, `resolved`, `closed` |
| `correlation_rule` | Text | nullable | Records why alerts were grouped |
| `created_at` | DateTime | NOT NULL, INDEX | |
| `updated_at` | DateTime | NOT NULL | |

### 6. IncidentEvents (Timeline)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `incident_id` | UUID | FK → Incidents.id, INDEX | |
| `event_type` | String | NOT NULL | `alert_added`, `analyst_note`, `ai_investigation`, `action_approved`, `action_simulated` |
| `description` | Text | NOT NULL | |
| `actor` | String | nullable | User ID or `system` |
| `timestamp` | DateTime | NOT NULL | |

### 7. AIReports

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `incident_id` | UUID | FK → Incidents.id, INDEX | |
| `generated_by` | UUID | FK → Users.id, nullable | |
| `llm_provider` | String | nullable | `huggingface`, `openai`, `local`, `none` |
| `model_name` | String | nullable | e.g. `gpt-4o`, `mistral-7b` |
| `summary` | Text | NOT NULL | |
| `threat_category` | String | nullable | |
| `severity_recommendation` | String | nullable | |
| `evidence` | JSON | nullable | List of evidence items |
| `possible_impact` | Text | nullable | |
| `uncertainty` | Text | nullable | What was unknown or assumed |
| `recommended_steps` | JSON | nullable | Ordered list of actions |
| `rag_sources_used` | JSON | nullable | List of KnowledgeChunk IDs cited |
| `limitations` | Text | NOT NULL | Required field — states what is unknown |
| `is_llm_generated` | Boolean | NOT NULL, default `False` | False = ML-only fallback mode |
| `raw_llm_response` | Text | nullable | For debugging — never exposed via API |
| `created_at` | DateTime | NOT NULL | |

### 8. KnowledgeDocuments

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `uploaded_by` | UUID | FK → Users.id | |
| `title` | String | NOT NULL | |
| `source_url` | String | nullable | Original source URL, if applicable |
| `file_type` | String | NOT NULL | `txt`, `md`, `pdf` |
| `version` | String | nullable | |
| `is_indexed` | Boolean | NOT NULL, default `False` | |
| `chunk_count` | Integer | nullable | Set after chunking |
| `created_at` | DateTime | NOT NULL | |

### 9. KnowledgeChunks

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `document_id` | UUID | FK → KnowledgeDocuments.id, INDEX | |
| `chunk_index` | Integer | NOT NULL | Position in document |
| `content` | Text | NOT NULL | Extracted text content |
| `chroma_id` | String | UNIQUE, nullable | Corresponding ChromaDB vector ID |
| `embedding_model` | String | nullable | e.g. `all-MiniLM-L6-v2` |
| `created_at` | DateTime | NOT NULL | |

### 10. ResponseActions

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `incident_id` | UUID | FK → Incidents.id, INDEX | |
| `requested_by` | UUID | FK → Users.id | |
| `approved_by` | UUID | FK → Users.id, nullable | |
| `action_type` | String | NOT NULL | e.g. `block_ip`, `isolate_host`, `log_monitor` |
| `action_description` | Text | NOT NULL | Human-readable description |
| `reason` | Text | NOT NULL | Why this action was recommended |
| `evidence` | Text | nullable | Evidence supporting the action |
| `priority` | String | NOT NULL | `Critical`, `High`, `Medium`, `Low` |
| `requires_approval` | Boolean | NOT NULL, default `True` | |
| `approval_status` | String | NOT NULL, default `pending` | `pending`, `approved`, `rejected`, `auto_approved` |
| `execution_status` | String | NOT NULL, default `pending` | `pending`, `simulated`, `skipped` |
| `simulation_result` | Text | nullable | Description of simulated outcome |
| `is_real_execution` | Boolean | NOT NULL, default `False` | **Always False in current implementation** |
| `created_at` | DateTime | NOT NULL | |
| `updated_at` | DateTime | NOT NULL | |

### 11. AuditLogs

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `user_id` | UUID | FK → Users.id, nullable | Null for system events |
| `action` | String | NOT NULL, INDEX | e.g. `login`, `upload_log`, `approve_action` |
| `resource_type` | String | nullable | e.g. `Alert`, `Incident`, `ResponseAction` |
| `resource_id` | UUID | nullable | ID of the affected resource |
| `details` | JSON | nullable | Additional context |
| `ip_address` | String(45) | nullable | |
| `timestamp` | DateTime | NOT NULL, INDEX | |

---

## Indexes Summary

| Table | Indexed Columns |
|---|---|
| Users | email |
| LogEvents | status, created_at |
| Predictions | log_event_id |
| Alerts | incident_id, timestamp, status |
| Incidents | status, created_at |
| IncidentEvents | incident_id |
| AIReports | incident_id |
| KnowledgeChunks | document_id |
| ResponseActions | incident_id, approval_status |
| AuditLogs | user_id, action, timestamp |

---

## Approval & Execution State Transitions

```
ResponseAction.approval_status:
  pending → approved   (by analyst/admin)
  pending → rejected   (by analyst/admin)
  pending → auto_approved (if requires_approval=False)

ResponseAction.execution_status:
  pending → simulated  (after approval — ALWAYS simulated, never real in current build)
  pending → skipped    (after rejection)
```
