# API Documentation

**Base URL (local dev):** `http://127.0.0.1:8555`  
**Interactive docs:** `http://127.0.0.1:8555/docs` (Swagger UI)  
**Auth:** Bearer JWT token required on all endpoints except `/health` and `/api/auth/login`

### Status Codes Used

| Code | Meaning |
|---|---|
| 200 | Success |
| 201 | Created |
| 400 | Invalid request / validation failure |
| 401 | Missing or invalid token |
| 403 | Insufficient role permission |
| 404 | Resource not found |
| 422 | Request body schema violation (FastAPI/Pydantic) |
| 429 | Rate limit exceeded |
| 500 | Internal server error |
| 501 | Not implemented (e.g. PDF export) |

---

## Health

### `GET /health`
No auth required.

**Response 200:**
```json
{ "status": "ok", "service": "GenSecNet API", "version": "1.0.0" }
```

---

## Authentication

### `POST /api/auth/register`
Roles allowed: Public. Registrants may select `admin`, `analyst`, or `viewer`.

**Request:**
```json
{ "email": "analyst@example.com", "password": "SecurePass123!", "role": "analyst" }
```
**Response 201:**
```json
{ "id": "uuid", "email": "analyst@example.com", "role": "analyst", "is_active": true }
```
**Errors:** 400 — email already registered

If `role` is omitted, the first account is `admin` and subsequent accounts are
`viewer`. Public role selection is enabled for local development; in a deployed
environment, restrict registration or require administrator approval because
anyone who can register can select `admin`.

---

### `POST /api/auth/login`
No auth required.

**Request:**
```json
{ "email": "analyst@example.com", "password": "SecurePass123!" }
```
**Response 200:**
```json
{ "access_token": "eyJ...", "token_type": "bearer" }
```
**Errors:** 400 — invalid credentials

---

### `GET /api/auth/me`
Auth: Bearer token

**Response 200:**
```json
{ "id": "uuid", "email": "analyst@example.com", "role": "analyst", "is_active": true }
```

### User management

If accounts already exist but there is no administrator, a trusted local operator
can promote the intended account from the `backend` directory with
`python -m app.bootstrap_admin admin@example.com`. The command refuses to make
changes if an administrator already exists. A trusted local operator who needs
to recover access can explicitly add another admin with
`python -m app.bootstrap_admin admin@example.com --force`; this requires shell
access to the backend host and does not demote existing administrators.

Administrators can create accounts with any supported role (`admin`, `analyst`,
or `viewer`) and list existing accounts. Password hashes are never returned.

#### `GET /api/users/`
Auth: admin

Returns user IDs, email addresses, roles, and active status.

#### `POST /api/users/`
Auth: admin

**Request:**
```json
{ "email": "analyst@example.com", "password": "Use-a-unique-password", "role": "analyst" }
```

Passwords must be 8–72 characters and at most 72 UTF-8 bytes. Duplicate email
addresses return 409. Public registration does not accept a role field.

---

## Dashboard

### `GET /api/dashboard/summary`
Auth: viewer+

**Response 200:**
```json
{
  "total_events": 1800,
  "total_alerts": 43,
  "high_severity": 7,
  "open_incidents": 3,
  "resolved_incidents": 128,
  "avg_latency_ms": 12,
  "generated_at": "2026-09-29T10:00:00Z"
}
```

### `GET /api/dashboard/trends`
Auth: viewer+  
Returns 7-day alert and event counts.

**Response 200:** `[{ "day": "Mon", "alerts": 12, "events": 840 }, ...]`

### `GET /api/dashboard/threat-distribution`
Auth: viewer+

**Response 200:** `[{ "name": "DDoS", "value": 38 }, ...]`

---

## Logs

### `POST /api/logs/upload`
Auth: analyst+  
Content-Type: multipart/form-data  
Max file size: 10 MB  
Accepted: `.csv`, `.json`

**Form field:** `file` (binary)

**Response 200:**
```json
{
  "filename": "network_logs.csv",
  "processed": 500,
  "alerts_generated": 12,
  "status": "success"
}
```
**Errors:** 400 — unsupported file type; 413 — file too large; 500 — parse failure

### `GET /api/logs`
Auth: viewer+  
Query params: `page=1`, `page_size=20`, `status=processed`

**Response 200:** `{ "items": [...], "total": 100, "page": 1, "page_size": 20 }`

### `GET /api/logs/{log_id}`
Auth: viewer+

### `DELETE /api/logs/{log_id}`
Auth: admin only

---

## Detection

### `POST /api/detection/predict`
Auth: analyst+

**Request:**
```json
{
  "features": {
    "Flow Duration": 12345,
    "Total Fwd Packets": 10,
    "Total Backward Packets": 8,
    "Fwd Packet Length Max": 1500,
    "Bwd Packet Length Max": 1200,
    "Flow Bytes/s": 5000.0,
    "Flow Packets/s": 2500.0
  }
}
```
**Response 200:**
```json
{ "prediction": "DDoS", "confidence": 0.94, "latency_ms": 11.2 }
```
**Errors:** 400 — missing or invalid feature names; 503 — model not loaded

### `POST /api/detection/batch`
Auth: analyst+  
**Request:** `{ "records": [ {...features...}, ... ] }`

### `GET /api/detection/history`
Auth: viewer+  
Query: `page`, `page_size`, `label`

### `GET /api/detection/model-info`
Auth: viewer+  
Returns model version, dataset mode, training date, feature list.

### `GET /api/detection/metrics`
Auth: viewer+  
Returns stored evaluation metrics from `models/metrics.json`.  
**Important:** Response includes `dataset_mode` field — do not present synthetic metrics as benchmark results.

---

## Alerts

### `GET /api/alerts`
Auth: viewer+  
Query: `page`, `page_size`, `severity`, `status`, `category`, `search`, `date_from`, `date_to`

**Response 200:**
```json
{
  "items": [
    {
      "id": "uuid",
      "timestamp": "2026-09-29T14:22:15Z",
      "threat_category": "DDoS",
      "severity": "High",
      "confidence": 0.94,
      "source_ip": "10.0.0.5",
      "destination_ip": "192.168.1.105",
      "status": "open",
      "incident_id": "uuid-or-null"
    }
  ],
  "total": 43,
  "page": 1,
  "page_size": 20
}
```

### `GET /api/alerts/{alert_id}`
Auth: viewer+

### `PATCH /api/alerts/{alert_id}`
Auth: analyst+  
**Request:** `{ "status": "investigating" }` or `{ "analyst_confirmed_label": "PortScan" }`  
Note: `original_ml_label` is never overwritten.

### `POST /api/alerts/{alert_id}/assign`
Auth: analyst+  
**Request:** `{ "user_id": "uuid" }`

---

## Incidents

### `GET /api/incidents`
Auth: viewer+  
Query: `page`, `page_size`, `status`, `severity`

### `POST /api/incidents`
Auth: analyst+  
**Request:** `{ "alert_ids": ["uuid", "uuid"], "title": "...", "severity": "High" }`  
Creates incident, runs correlation, records `correlation_rule`.

### `GET /api/incidents/{incident_id}`
Auth: viewer+

### `PATCH /api/incidents/{incident_id}`
Auth: analyst+  
**Request:** `{ "status": "contained", "summary": "..." }`

### `GET /api/incidents/{incident_id}/timeline`
Auth: viewer+  
Returns ordered list of `IncidentEvents`.

### `POST /api/incidents/{incident_id}/analyze`
Auth: analyst+  
Triggers RAG retrieval + LLM investigation (or ML-only fallback).  
**Response 202:** `{ "status": "processing", "report_id": "uuid" }`

### `GET /api/incidents/{incident_id}/analysis`
Auth: viewer+  
Returns the `AIReport` for this incident.  
Includes `is_llm_generated` and `limitations` fields.

---

## Knowledge Base

### `POST /api/knowledge/upload`
Auth: analyst+  
Content-Type: multipart/form-data  
Accepted: `.txt`, `.md`, `.pdf`

**Response 200:** `{ "document_id": "uuid", "status": "indexed", "chunk_count": 42 }`  
**Errors:** 400 — unsupported type; 413 — file too large

### `GET /api/knowledge`
Auth: viewer+  
Returns list of `KnowledgeDocuments` with metadata.

### `DELETE /api/knowledge/{document_id}`
Auth: analyst+  
Also removes associated `KnowledgeChunks` and ChromaDB vectors.

### `POST /api/knowledge/reindex`
Auth: admin only  
Re-embeds all documents. Long-running — consider background task.

### `POST /api/knowledge/search`
Auth: viewer+  
**Request:** `{ "query": "DDoS response playbook", "top_k": 5 }`  
**Response:** `[{ "document_id": "uuid", "content": "...", "score": 0.89, "source": "Playbook v2.md" }]`

---

## Response Actions

### `GET /api/actions`
Auth: viewer+  
Query: `incident_id`, `approval_status`

### `POST /api/actions/{action_id}/approve`
Auth: analyst+  
Records `approved_by`, sets `approval_status=approved`.

### `POST /api/actions/{action_id}/reject`
Auth: analyst+  
Records rejection, sets `execution_status=skipped`.

### `POST /api/actions/{action_id}/simulate`
Auth: analyst+  
Requires `approval_status=approved`.  
Sets `execution_status=simulated`, writes `simulation_result`.  
**Never executes real system changes.**

---

## Reports

### `GET /api/reports/{incident_id}/json`
Auth: viewer+  
Returns full structured report as JSON including incident, timeline, AI report, actions, limitations.

### `GET /api/reports/{incident_id}/pdf`
Auth: viewer+  
**Status: 501 Not Implemented** — requires fpdf2 integration.

---

## Audit Logs

### `GET /api/audit-logs`
Auth: admin only  
Query: `page`, `page_size`, `action`, `user_id`, `date_from`, `date_to`
