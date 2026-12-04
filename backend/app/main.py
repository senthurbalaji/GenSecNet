from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import auth, detection, rag, logs, dashboard, reports, users
from app.core.database import engine, Base
import app.models  # Imports the models to register with Base

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="GenSecNet API",
    description="Enhancing Autonomous Threat Mitigation — A Generative AI-Driven Framework for Real-Time Cyber Incident Response and Log Analysis",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router,       prefix="/api/auth",       tags=["Authentication"])
app.include_router(users.router,      prefix="/api/users",      tags=["User Management"])
app.include_router(logs.router,       prefix="/api/logs",       tags=["Log Ingestion"])
app.include_router(detection.router,  prefix="/api/detection",  tags=["ML Detection"])
app.include_router(dashboard.router,  prefix="/api/dashboard",  tags=["Dashboard"])
app.include_router(rag.router,        prefix="/api/knowledge",  tags=["RAG Knowledge Base"])
app.include_router(reports.router,    prefix="/api/reports",    tags=["Reports"])
from app.routers import alerts, incidents, responses, audit, system
app.include_router(alerts.router,     prefix="/api/alerts",     tags=["Alerts"])
app.include_router(incidents.router,  prefix="/api/incidents",  tags=["Incidents"])
app.include_router(responses.router,  prefix="/api/actions",    tags=["Responses"])
app.include_router(audit.router,      prefix="/api/audit",      tags=["Audit"])
app.include_router(system.router,     prefix="/api/system",     tags=["System"])


@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "GenSecNet API", "version": "1.0.0"}
