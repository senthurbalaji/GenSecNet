"""
GenSecNet Backend Test Suite
Covers: auth, RBAC, log upload, inference, alerts, incidents, RAG fallback,
        response workflow, audit logging, reports
"""
import io
import json
import uuid
from datetime import datetime
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import Base, engine, SessionLocal
from app.models.all_models import User, LogEvent, Prediction, Alert, Incident, ResponseAction, AuditLog

client = TestClient(app)

# ─────────────────────────────────────────────
# Fixtures
# ─────────────────────────────────────────────

@pytest.fixture(scope="session", autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    yield

@pytest.fixture(scope="session")
def analyst_token():
    """Return a JWT for a fresh admin account (for testing all privileged endpoints)."""
    email, pwd = "analyst_test@example.com", "analyst1234!"
    client.post("/api/auth/register", json={"email": email, "password": pwd})
    # Elevate to admin role in DB so RBAC tests work
    db = SessionLocal()
    user = db.query(User).filter(User.email == email).first()
    if user:
        user.role = "admin"
        db.commit()
    db.close()
    res = client.post("/api/auth/login", data={"username": email, "password": pwd})
    assert res.status_code == 200
    return res.json()["access_token"]

@pytest.fixture(scope="session")
def auth_headers(analyst_token):
    return {"Authorization": f"Bearer {analyst_token}"}

# ─────────────────────────────────────────────
# PHASE 1 – Health Check
# ─────────────────────────────────────────────

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "version" in data

# ─────────────────────────────────────────────
# PHASE 2 – Authentication
# ─────────────────────────────────────────────

def test_register_new_user():
    res = client.post("/api/auth/register", json={
        "email": "newuser@example.com", "password": "strongpass99"
    })
    assert res.status_code in [200, 400]  # 400 if already exists

def test_register_and_login():
    email, pwd = "test@example.com", "password123"
    client.post("/api/auth/register", json={"email": email, "password": pwd})
    login_res = client.post("/api/auth/login", data={"username": email, "password": pwd})
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()

@pytest.mark.parametrize("role", ["admin", "analyst", "viewer"])
def test_register_honors_selected_role(role):
    email = f"register-{role}-{uuid.uuid4().hex}@example.com"
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "registration-password", "role": role},
    )
    assert response.status_code == 200
    assert response.json()["role"] == role

def test_register_rejects_unknown_role():
    response = client.post(
        "/api/auth/register",
        json={
            "email": f"register-invalid-{uuid.uuid4().hex}@example.com",
            "password": "registration-password",
            "role": "superuser",
        },
    )
    assert response.status_code == 422

def test_login_wrong_password():
    res = client.post("/api/auth/login", data={
        "username": "test@example.com", "password": "wrongpassword"
    })
    assert res.status_code == 401

def test_login_nonexistent_user():
    res = client.post("/api/auth/login", data={
        "username": "nobody@example.com", "password": "anything"
    })
    assert res.status_code == 401

def test_me_endpoint(auth_headers):
    res = client.get("/api/auth/me", headers=auth_headers)
    assert res.status_code == 200
    assert "email" in res.json()

def test_invalid_token_rejected():
    res = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert res.status_code == 401

def test_missing_token_rejected():
    res = client.get("/api/auth/me")
    assert res.status_code == 401

def test_admin_can_create_accounts_for_each_role(auth_headers):
    suffix = uuid.uuid4().hex
    for role in ("admin", "analyst", "viewer"):
        email, password = f"{role}-{suffix}@example.com", "role-test-password"
        created = client.post(
            "/api/users/",
            json={"email": email, "password": password, "role": role},
            headers=auth_headers,
        )
        assert created.status_code == 201
        assert created.json()["role"] == role
        assert "hashed_password" not in created.json()

        login = client.post(
            "/api/auth/login",
            data={"username": email, "password": password},
        )
        assert login.status_code == 200

    listed = client.get("/api/users/", headers=auth_headers)
    assert listed.status_code == 200
    assert {f"{role}-{suffix}@example.com" for role in ("admin", "analyst", "viewer")} <= {
        user["email"] for user in listed.json()
    }

def test_user_management_requires_admin(auth_headers):
    suffix = uuid.uuid4().hex
    viewer_email = f"viewer-{suffix}@example.com"
    client.post(
        "/api/auth/register",
        json={"email": viewer_email, "password": "viewer-test-password"},
    )
    viewer_login = client.post(
        "/api/auth/login",
        data={"username": viewer_email, "password": "viewer-test-password"},
    )
    viewer_headers = {"Authorization": f"Bearer {viewer_login.json()['access_token']}"}
    body = {"email": f"new-{suffix}@example.com", "password": "new-user-password", "role": "analyst"}

    assert client.get("/api/users/", headers=viewer_headers).status_code == 403
    assert client.post("/api/users/", json=body, headers=viewer_headers).status_code == 403
    assert client.get("/api/users/").status_code == 401
    assert client.post("/api/users/", json=body).status_code == 401

# ─────────────────────────────────────────────
# PHASE 3 – Dashboard
# ─────────────────────────────────────────────

def test_get_dashboard_summary(auth_headers):
    assert client.get("/api/dashboard/summary").status_code == 401
    res = client.get("/api/dashboard/summary", headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert "total_events" in data
    assert "total_alerts" in data

# ─────────────────────────────────────────────
# PHASE 4 – Log Upload
# ─────────────────────────────────────────────

MINIMAL_CSV = (
    " Destination Port, Flow Duration, Total Fwd Packets, Total Backward Packets,"
    "Total Length of Fwd Packets, Total Length of Bwd Packets, Fwd Packet Length Max,"
    "Fwd Packet Length Min, Fwd Packet Length Mean, Fwd Packet Length Std,"
    "Bwd Packet Length Max, Bwd Packet Length Min, Bwd Packet Length Mean,"
    "Bwd Packet Length Std, Flow Bytes/s, Flow Packets/s, Flow IAT Mean,"
    "Flow IAT Std, Flow IAT Max, Flow IAT Min, Fwd IAT Total, Fwd IAT Mean,"
    "Fwd IAT Std, Fwd IAT Max, Fwd IAT Min, Bwd IAT Total, Bwd IAT Mean,"
    "Bwd IAT Std, Bwd IAT Max, Bwd IAT Min, Fwd PSH Flags, Bwd PSH Flags,"
    "Fwd URG Flags, Bwd URG Flags, Fwd Header Length, Bwd Header Length,"
    "Fwd Packets/s, Bwd Packets/s, Min Packet Length, Max Packet Length,"
    "Packet Length Mean, Packet Length Std, Packet Length Variance,"
    "FIN Flag Count, SYN Flag Count, RST Flag Count, PSH Flag Count,"
    "ACK Flag Count, URG Flag Count, CWE Flag Count, ECE Flag Count,"
    "Down/Up Ratio, Average Packet Size, Avg Fwd Segment Size,"
    "Avg Bwd Segment Size, Fwd Header Length.1, Fwd Avg Bytes/Bulk,"
    "Fwd Avg Packets/Bulk, Fwd Avg Bulk Rate, Bwd Avg Bytes/Bulk,"
    "Bwd Avg Packets/Bulk, Bwd Avg Bulk Rate, Subflow Fwd Packets,"
    "Subflow Fwd Bytes, Subflow Bwd Packets, Subflow Bwd Bytes,"
    "Init_Win_bytes_forward, Init_Win_bytes_backward, act_data_pkt_fwd,"
    "min_seg_size_forward, Active Mean, Active Std, Active Max, Active Min,"
    "Idle Mean, Idle Std, Idle Max, Idle Min, Label\n"
    " 80,0,1,0,0,0,0,0,0.0,0.0,0,0,0.0,0.0,0.0,0.0,0.0,0.0,0,0,0,0.0,0.0,0,0,0,0.0,0.0,0,0,0,0,0,0,20,0,0.0,0.0,0,0,0.0,0.0,0.0,0,0,0,0,0,0,0,0,0,0.0,0.0,0.0,20,0,0,0,0,0,0,1,0,1,0,65535,0,1,20,0.0,0.0,0,0,0.0,0.0,0,0,BENIGN\n"
)

def test_log_upload(auth_headers):
    csv_with_metadata = MINIMAL_CSV.replace(
        "Label\n", "Label, Source IP, Destination IP, Timestamp, Protocol\n"
    ).replace(
        "BENIGN\n", "BENIGN,192.0.2.10,198.51.100.20,2017-07-07 12:34:56,6\n"
    )
    csv_bytes = csv_with_metadata.encode()
    res = client.post(
        "/api/logs/upload",
        files={"file": ("metadata_log.csv", io.BytesIO(csv_bytes), "text/csv")},
        headers=auth_headers
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "success"
    assert data["processed"] >= 1
    db = SessionLocal()
    try:
        log = db.query(LogEvent).filter(LogEvent.filename == "metadata_log.csv").order_by(LogEvent.created_at.desc()).first()
        assert log is not None
        assert log.source_ip == "192.0.2.10"
        assert log.destination_ip == "198.51.100.20"
        assert log.protocol == "6"
        assert log.timestamp.isoformat() == "2017-07-07T12:34:56"
        for alert in log.alerts:
            assert alert.source_ip == log.source_ip
            assert alert.destination_ip == log.destination_ip
    finally:
        db.close()

def test_log_upload_without_auth():
    csv_bytes = MINIMAL_CSV.encode()
    res = client.post(
        "/api/logs/upload",
        files={"file": ("test.csv", io.BytesIO(csv_bytes), "text/csv")},
    )
    assert res.status_code == 401

def test_log_list(auth_headers):
    res = client.get("/api/logs/", headers=auth_headers)
    assert res.status_code == 200
    assert isinstance(res.json(), list)

# ─────────────────────────────────────────────
# PHASE 5 – Detection Inference
# ─────────────────────────────────────────────

def test_detection_predict_missing_features(auth_headers):
    res = client.post("/api/detection/predict", json={"features": {}}, headers=auth_headers)
    assert res.status_code == 422 or (res.status_code == 400 and "Missing" in res.json().get("detail",""))

# ─────────────────────────────────────────────
# PHASE 6 – Alerts
# ─────────────────────────────────────────────

def test_get_alerts(auth_headers):
    res = client.get("/api/alerts/", headers=auth_headers)
    assert res.status_code == 200
    assert isinstance(res.json(), list)

def test_legacy_flow_endpoint_metadata_is_returned(auth_headers):
    db = SessionLocal()
    try:
        log = LogEvent(
            filename="legacy_metadata.csv",
            status="processed",
            raw_features={
                " Source IP": "203.0.113.12",
                " Destination IP": "198.51.100.44",
                " Protocol": 17,
                " Timestamp": "2017-07-07 13:00:00",
            },
        )
        db.add(log)
        db.flush()
        prediction = Prediction(
            log_event_id=log.id,
            model_version="test-model",
            dataset_mode="test",
            predicted_label="DDoS",
            confidence=0.95,
        )
        db.add(prediction)
        db.flush()
        alert = Alert(
            log_event_id=log.id,
            prediction_id=prediction.id,
            timestamp=datetime.utcnow(),
            threat_category="DDoS",
            severity="High",
            confidence=0.95,
            original_ml_label="DDoS",
            status="open",
        )
        db.add(alert)
        db.commit()
        alert_id = alert.id
    finally:
        db.close()

    alert_response = client.get(f"/api/alerts/{alert_id}", headers=auth_headers)
    assert alert_response.status_code == 200
    assert alert_response.json()["source_ip"] == "203.0.113.12"
    assert alert_response.json()["destination_ip"] == "198.51.100.44"

    logs_response = client.get(
        "/api/logs/",
        params={"search": "legacy_metadata.csv"},
        headers=auth_headers,
    )
    assert logs_response.status_code == 200
    assert logs_response.json()[0]["source_ip"] == "203.0.113.12"
    assert logs_response.json()[0]["destination_ip"] == "198.51.100.44"
    assert logs_response.json()[0]["protocol"] == "17"

# ─────────────────────────────────────────────
# PHASE 7 – Incidents
# ─────────────────────────────────────────────

def _create_test_incident_via_db() -> str:
    """Create a test incident directly in the DB to avoid dependency on alert generation."""
    db = SessionLocal()
    try:
        # create a dummy log, prediction, alert, then incident
        log = LogEvent(filename="pytest_log.csv", status="processed")
        db.add(log)
        db.commit()
        db.refresh(log)

        pred = Prediction(
            log_event_id=log.id,
            model_version="rf_v1",
            dataset_mode="cicids2017_subset",
            predicted_label="DDoS",
            confidence=0.99
        )
        db.add(pred)
        db.commit()
        db.refresh(pred)

        alert = Alert(
            log_event_id=log.id,
            prediction_id=pred.id,
            timestamp=__import__("datetime").datetime.utcnow(),
            threat_category="DDoS",
            severity="High",
            confidence=0.99,
            original_ml_label="DDoS",
            status="open"
        )
        db.add(alert)
        db.commit()
        db.refresh(alert)
        return alert.id
    finally:
        db.close()

def test_create_incident(auth_headers):
    alert_id = _create_test_incident_via_db()
    res = client.post("/api/incidents/", json={
        "title": "Pytest DDoS Incident",
        "threat_category": "DDoS",
        "severity": "High",
        "alert_ids": [alert_id]
    }, headers=auth_headers)
    assert res.status_code == 200
    assert "incident_id" in res.json()

def test_list_incidents(auth_headers):
    res = client.get("/api/incidents/", headers=auth_headers)
    assert res.status_code == 200
    assert isinstance(res.json(), list)

# ─────────────────────────────────────────────
# PHASE 8 – AI Analysis Fallback
# ─────────────────────────────────────────────

def _get_first_incident_id() -> str | None:
    db = SessionLocal()
    inc = db.query(Incident).first()
    db.close()
    return str(inc.id) if inc else None

def test_analyze_incident_ml_fallback(auth_headers):
    inc_id = _get_first_incident_id()
    if not inc_id:
        pytest.skip("No incidents in DB — run incident creation test first")
    res = client.post(f"/api/incidents/{inc_id}/analyze", headers=auth_headers)
    assert res.status_code == 200
    res2 = client.get(f"/api/incidents/{inc_id}/analysis", headers=auth_headers)
    assert res2.status_code == 200
    assert res2.json()["is_llm_generated"] is False

def test_analyze_incident_with_openai(auth_headers, monkeypatch):
    from app.routers import incidents as incidents_router

    alert_id = _create_test_incident_via_db()
    incident_response = client.post(
        "/api/incidents/",
        json={
            "title": "OpenAI integration test",
            "threat_category": "DDoS",
            "severity": "High",
            "alert_ids": [alert_id],
        },
        headers=auth_headers,
    )
    incident_id = incident_response.json()["incident_id"]
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.setenv("OPENAI_API_KEY", "test-only-key")
    monkeypatch.setenv("LLM_MODEL_NAME", "test-model")
    calls = []

    class MockResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "choices": [{
                    "message": {
                        "content": json.dumps({
                            "summary": "Observed DDoS activity in test evidence.",
                            "threat_category": "DDoS",
                            "severity_recommendation": "High",
                            "possible_impact": "Service availability may be affected.",
                            "uncertainty": "Only one flow record was available.",
                            "recommended_steps": ["Review the source telemetry."],
                        })
                    }
                }]
            }

    def mock_post(url, **kwargs):
        calls.append((url, kwargs))
        return MockResponse()

    monkeypatch.setattr(incidents_router.httpx, "post", mock_post)
    response = client.post(f"/api/incidents/{incident_id}/analyze", headers=auth_headers)

    assert response.status_code == 200
    assert response.json()["is_llm_generated"] is True
    assert calls[0][0] == "https://api.openai.com/v1/chat/completions"
    assert calls[0][1]["headers"]["Authorization"] == "Bearer test-only-key"
    assert calls[0][1]["json"]["model"] == "test-model"

    analysis = client.get(f"/api/incidents/{incident_id}/analysis", headers=auth_headers)
    assert analysis.status_code == 200
    assert analysis.json()["llm_provider"] == "openai"
    assert analysis.json()["model_name"] == "test-model"
    assert analysis.json()["summary"] == "Observed DDoS activity in test evidence."
    assert analysis.json()["recommended_steps"] == ["Review the source telemetry."]

def test_openai_analysis_requires_api_key(auth_headers, monkeypatch):
    alert_id = _create_test_incident_via_db()
    incident_response = client.post(
        "/api/incidents/",
        json={
            "title": "OpenAI config test",
            "threat_category": "DDoS",
            "severity": "High",
            "alert_ids": [alert_id],
        },
        headers=auth_headers,
    )
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)

    response = client.post(
        f"/api/incidents/{incident_response.json()['incident_id']}/analyze",
        headers=auth_headers,
    )
    assert response.status_code == 503
    assert response.json()["detail"] == (
        "LLM_PROVIDER is set to openai, but OPENAI_API_KEY is not configured."
    )

# ─────────────────────────────────────────────
# PHASE 9 – Response Actions
# ─────────────────────────────────────────────

def _create_test_action(incident_id: str) -> str:
    db = SessionLocal()
    try:
        action = ResponseAction(
            incident_id=incident_id,
            action_type="block_ip",
            action_description="Block source IP (pytest)",
            reason="DDoS traffic detected",
            priority="High",
            requested_by=None
        )
        db.add(action)
        db.commit()
        db.refresh(action)
        return action.id
    finally:
        db.close()

def test_approve_and_simulate_action(auth_headers):
    inc_id = _get_first_incident_id()
    if not inc_id:
        pytest.skip("No incidents in DB")
    action_id = _create_test_action(inc_id)
    # Approve
    res = client.post(f"/api/actions/{action_id}/approve", headers=auth_headers)
    assert res.status_code == 200
    # Simulate
    res2 = client.post(f"/api/actions/{action_id}/simulate", headers=auth_headers)
    assert res2.status_code == 200
    assert "simulation_result" in res2.json()
    assert "NO REAL COMMAND" in res2.json()["simulation_result"]

# ─────────────────────────────────────────────
# PHASE 10 – Reports
# ─────────────────────────────────────────────

def test_list_reports(auth_headers):
    res = client.get("/api/reports/", headers=auth_headers)
    assert res.status_code == 200
    assert isinstance(res.json(), list)

def test_report_json_for_incident(auth_headers):
    inc_id = _get_first_incident_id()
    if not inc_id:
        pytest.skip("No incidents in DB")
    res = client.get(f"/api/reports/{inc_id}/json", headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert "title" in data
    assert "severity" in data
    assert "generated_at" in data

def test_report_404_for_missing(auth_headers):
    res = client.get("/api/reports/nonexistent-id/json", headers=auth_headers)
    assert res.status_code == 404

# ─────────────────────────────────────────────
# PHASE 11 – RAG Knowledge Base fallback
# ─────────────────────────────────────────────

def test_rag_search_returns_fallback(auth_headers):
    res = client.post("/api/knowledge/search", json={"query": "incident response", "top_k": 3}, headers=auth_headers)
    # Either a list (RAG enabled) or 501 (RAG disabled fallback)
    assert res.status_code in [200, 501]
    if res.status_code == 200:
        assert isinstance(res.json(), list)

def test_knowledge_list(auth_headers):
    res = client.get("/api/knowledge/", headers=auth_headers)
    assert res.status_code == 200
    assert isinstance(res.json(), list)
