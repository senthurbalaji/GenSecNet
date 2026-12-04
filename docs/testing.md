# Testing Plan and Results

> **Note:** This document separates test *plans* from test *results*. Until a test has been executed, its result column reads "Not run." No test is marked passed until it has been executed.

---

## 1. Environment

| Item | Value |
|---|---|
| Python | 3.14.6 |
| Node.js | 24.11.1 |
| pytest | (in requirements.txt — not yet run) |
| Backend test framework | pytest + httpx (async test client) |
| Frontend test framework | Vitest + React Testing Library (planned) |
| LLM calls in tests | Mocked — no API key required |
| Dataset in tests | Synthetic only — no CICIDS-2017 in CI |

---

## 2. Backend Unit Tests

### 2.1 Authentication

| Test | Description | Result |
|---|---|---|
| `test_register_success` | POST /api/auth/register with valid data returns 201 | Not run |
| `test_register_duplicate_email` | Duplicate email returns 400 | Not run |
| `test_login_valid` | Valid credentials return JWT token | Not run |
| `test_login_invalid_password` | Wrong password returns 400 | Not run |
| `test_get_me_authenticated` | GET /api/auth/me with valid token returns user | Not run |
| `test_get_me_unauthenticated` | No token returns 401 | Not run |

### 2.2 Log Upload

| Test | Description | Result |
|---|---|---|
| `test_upload_csv_valid` | Valid CSV returns 200 with processed count | Not run |
| `test_upload_json_valid` | Valid JSON returns 200 | Not run |
| `test_upload_unsupported_type` | `.exe` file returns 400 | Not run |
| `test_upload_too_large` | File > 10 MB returns 413 | Not run |
| `test_upload_malformed_csv` | Corrupt CSV returns 500 with error detail | Not run |
| `test_upload_no_auth` | No token returns 401 | Not run |
| `test_upload_viewer_role` | Viewer role returns 403 | Not run |

### 2.3 ML Prediction

| Test | Description | Result |
|---|---|---|
| `test_predict_valid_features` | Correct feature dict returns prediction + confidence | Not run |
| `test_predict_missing_feature` | Missing key returns 400 with feature name | Not run |
| `test_predict_extra_feature` | Extra key is ignored or returns 400 | Not run |
| `test_predict_invalid_value` | Non-numeric feature value returns 422 | Not run |
| `test_batch_predict` | POST /api/detection/batch with 10 records returns 10 results | Not run |
| `test_metrics_endpoint` | GET /api/detection/metrics includes `dataset_mode` field | Not run |

### 2.4 Alerts

| Test | Description | Result |
|---|---|---|
| `test_list_alerts_pagination` | Page 1 returns ≤ page_size items | Not run |
| `test_filter_alerts_by_severity` | Severity=High returns only High alerts | Not run |
| `test_update_alert_status` | PATCH status=investigating returns 200 | Not run |
| `test_assign_alert` | POST /assign with valid user_id returns 200 | Not run |
| `test_analyst_confirmed_label_stored` | `original_ml_label` unchanged after analyst correction | Not run |

### 2.5 Incidents

| Test | Description | Result |
|---|---|---|
| `test_create_incident_from_alerts` | POST /incidents with alert_ids creates incident | Not run |
| `test_incident_timeline` | GET /incidents/{id}/timeline returns ordered events | Not run |
| `test_correlation_rule_stored` | Incident stores `correlation_rule` description | Not run |

### 2.6 RAG

| Test | Description | Result |
|---|---|---|
| `test_knowledge_upload_txt` | TXT upload returns indexed status | Not run |
| `test_knowledge_upload_unsupported` | `.docx` file returns 400 | Not run |
| `test_knowledge_search_returns_results` | Query returns list with score and source | Not run |
| `test_knowledge_search_empty_db` | Empty vector store returns empty list, not error | Not run |

### 2.7 LLM Investigation

| Test | Description | Result |
|---|---|---|
| `test_analyze_no_llm_configured` | Returns ML-only mode response with `is_llm_generated=False` | Not run |
| `test_analyze_valid_llm_response` | Mocked LLM returns valid JSON schema → stored in AIReport | Not run |
| `test_analyze_invalid_json_from_llm` | Mocked invalid JSON → retry → error response, no fabrication | Not run |
| `test_analyze_llm_timeout` | Mocked timeout → structured error returned | Not run |
| `test_limitations_field_present` | All AIReport responses include non-empty `limitations` | Not run |

### 2.8 Response Actions

| Test | Description | Result |
|---|---|---|
| `test_approve_action` | POST /approve returns 200 and sets approval_status=approved | Not run |
| `test_reject_action` | POST /reject returns 200 and sets execution_status=skipped | Not run |
| `test_simulate_requires_approval` | Simulate before approval returns 400 | Not run |
| `test_simulate_sets_simulated_only` | `is_real_execution` is always False | Not run |
| `test_viewer_cannot_approve` | Viewer role on approve returns 403 | Not run |

### 2.9 Audit Logging

| Test | Description | Result |
|---|---|---|
| `test_login_creates_audit_log` | Login action appears in AuditLogs | Not run |
| `test_approve_action_creates_audit_log` | Action approval recorded in AuditLogs | Not run |
| `test_audit_log_viewer_cannot_access` | GET /api/audit-logs as viewer returns 403 | Not run |

---

## 3. Integration Tests

### Full Workflow Test

```
Upload CSV log → Preprocess → ML prediction → Create Alert →
Correlate into Incident → Search Knowledge Base →
Generate AI Investigation (mocked LLM) → Approve Response Action →
Generate JSON Report
```

| Step | Test Name | Result |
|---|---|---|
| 1 | `test_upload_triggers_ml` | Not run |
| 2 | `test_ml_creates_alert` | Not run |
| 3 | `test_alert_correlates_to_incident` | Not run |
| 4 | `test_rag_retrieval_for_incident` | Not run |
| 5 | `test_ai_investigation_generated` | Not run |
| 6 | `test_action_approved_and_simulated` | Not run |
| 7 | `test_report_generated_with_full_data` | Not run |

---

## 4. ML Evaluation Tests

These are run separately after model training, not as part of the pytest suite.

| Metric | Required | Result |
|---|---|---|
| Accuracy | Per class + weighted avg | Not measured |
| Precision | Per class + macro avg | Not measured |
| Recall | Per class + macro avg | Not measured |
| F1-Score | Per class + macro avg | Not measured |
| False Positive Rate | Overall + per class | Not measured |
| False Negative Rate | Overall + per class | Not measured |
| Confusion Matrix | Full matrix | Not measured |
| Prediction latency (ms) | Mean + 95th percentile | Not measured |
| Logistic Regression baseline | All above metrics | Not measured |
| Random Forest | All above metrics | Not measured |
| Dataset mode label | Must be in metrics.json | Not measured |

---

## 5. Frontend Tests (Planned with Vitest)

| Test | Description | Result |
|---|---|---|
| `Dashboard renders stat cards` | 6 stat cards visible on load | Not run |
| `Dashboard shows backend offline warning` | When API unavailable, warning banner shown | Not run |
| `Alerts table renders rows` | Table shows rows from mock data | Not run |
| `Alert severity filter works` | Selecting High hides Medium/Low rows | Not run |
| `Log upload accepts CSV` | File input with .csv shows upload button | Not run |
| `Log upload rejects exe` | .exe shows error message | Not run |
| `Investigation button triggers loading state` | Spinner visible while generating | Not run |
| `Report download button fires request` | JSON download initiates | Not run |
| `Approve action changes status label` | After approve click, label changes to Approved | Not run |
| `Settings LLM provider selector works` | Selecting HuggingFace shows API key input | Not run |

---

## 6. RAG Evaluation Cases (Manual)

| Scenario | Query | Expected top source | Minimum similarity | Result |
|---|---|---|---|---|
| DDoS incident | "DDoS UDP flood response block firewall" | Incident Response Playbook | ≥ 0.7 | Not run |
| Port scan | "port scan SYN probe detection" | MITRE ATT&CK T1595 | ≥ 0.65 | Not run |
| Bot C2 | "botnet command control C2 traffic detection" | MITRE ATT&CK T1071 | ≥ 0.6 | Not run |
| Empty KB | "any query" | (empty result, no error) | — | Not run |

---

## 7. Running the Tests

```bash
# Backend
cd backend
venv\Scripts\pytest.exe tests/ -v

# Frontend (once Vitest is configured)
cd frontend
npm test
```

**All external LLM calls must be mocked in tests. No real API keys required.**
