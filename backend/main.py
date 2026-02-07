"""
NexusAI — Superhuman AI Chief of Staff
FastAPI Backend Server
"""
from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import os

# Load .env file
from dotenv import load_dotenv
load_dotenv()

from database.db import init_db, get_db, Person, Team, Message, MessageRecipient, KnowledgeEntry, KnowledgeVersion, Conflict, AIAction
from models.schemas import (
    PersonCreate, PersonOut, MessageCreate, MessageOut,
    KnowledgeCreate, KnowledgeUpdate, KnowledgeOut, KnowledgeVersionOut,
    ConflictOut, AIActionOut, GraphData, DailyDigest,
    AskQuestion, AskResponse
)
from agents.memory import MemoryAgent
from agents.critic import CriticAgent
from agents.coordinator import CoordinatorAgent
from agents.summarizer import SummarizerAgent
from services.knowledge_graph import KnowledgeGraphService
from services.openai_service import is_openai_available, get_model
from seed_data import seed_database

# ─── App Setup ────────────────────────────────────────────

app = FastAPI(
    title="NexusAI",
    description="AI Operating System for Organizational Communication",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    init_db()
    seed_database()


# ─── WebSocket for real-time updates ─────────────────────

connected_clients: List[WebSocket] = []


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    connected_clients.append(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        connected_clients.remove(websocket)


async def broadcast(event: dict):
    for client in connected_clients:
        try:
            await client.send_json(event)
        except Exception:
            pass


# ─── Health ───────────────────────────────────────────────

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "NexusAI",
        "version": "1.0.0",
        "openai_connected": is_openai_available(),
        "openai_model": get_model() if is_openai_available() else None,
    }


# ─── People ──────────────────────────────────────────────

@app.get("/api/people", response_model=List[PersonOut])
def list_people(team: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(Person)
    if team:
        q = q.filter(Person.team == team)
    return q.order_by(Person.name).all()


@app.get("/api/people/{person_id}", response_model=PersonOut)
def get_person(person_id: int, db: Session = Depends(get_db)):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    return person


@app.post("/api/people", response_model=PersonOut)
def create_person(data: PersonCreate, db: Session = Depends(get_db)):
    person = Person(**data.model_dump())
    db.add(person)
    db.commit()
    db.refresh(person)
    return person


@app.get("/api/people/{person_id}/context")
def person_context(person_id: int, db: Session = Depends(get_db)):
    """Get instant context view for a person (onboarding view)."""
    agent = MemoryAgent(db)
    return agent.get_context_for_person(person_id)


# ─── Teams ───────────────────────────────────────────────

@app.get("/api/teams")
def list_teams(db: Session = Depends(get_db)):
    teams = db.query(Team).all()
    result = []
    for t in teams:
        count = db.query(Person).filter(Person.team == t.name).count()
        result.append({
            "id": t.id,
            "name": t.name,
            "description": t.description,
            "color": t.color,
            "member_count": count
        })
    return result


@app.get("/api/teams/{team_name}/summary")
def team_summary(team_name: str, hours: int = 24, db: Session = Depends(get_db)):
    agent = SummarizerAgent(db)
    return agent.team_activity_summary(team_name, hours)


# ─── Messages ────────────────────────────────────────────

@app.get("/api/messages")
def list_messages(limit: int = 50, channel: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(Message)
    if channel:
        q = q.filter(Message.channel == channel)
    messages = q.order_by(Message.timestamp.desc()).limit(limit).all()

    result = []
    for m in messages:
        sender = db.query(Person).filter(Person.id == m.sender_id).first()
        recipients = db.query(MessageRecipient).filter(MessageRecipient.message_id == m.id).all()
        recv_names = []
        for r in recipients:
            p = db.query(Person).filter(Person.id == r.person_id).first()
            if p:
                recv_names.append(p.name)

        result.append({
            "id": m.id,
            "sender_id": m.sender_id,
            "sender_name": sender.name if sender else "Unknown",
            "content": m.content,
            "channel": m.channel,
            "subject": m.subject,
            "timestamp": m.timestamp.isoformat(),
            "topics": m.topics or [],
            "sentiment": m.sentiment,
            "importance": m.importance,
            "recipient_names": recv_names
        })

    return result


@app.post("/api/messages")
async def create_message(data: MessageCreate, db: Session = Depends(get_db)):
    """
    Create a new message and trigger the agent pipeline:
    1. Memory agent analyzes and extracts knowledge
    2. Coordinator routes to relevant stakeholders
    3. Critic checks for conflicts
    """
    msg = Message(
        sender_id=data.sender_id,
        content=data.content,
        channel=data.channel,
        subject=data.subject,
        timestamp=datetime.utcnow()
    )
    db.add(msg)
    db.flush()

    for rid in data.recipient_ids:
        mr = MessageRecipient(message_id=msg.id, person_id=rid)
        db.add(mr)
    db.commit()

    # Run agent pipeline
    memory = MemoryAgent(db)
    coordinator = CoordinatorAgent(db)
    critic = CriticAgent(db)

    # Step 1: Memory agent processes
    memory_result = memory.process_message(msg)

    # Step 2: Coordinator routes
    routing = coordinator.route_message(msg)

    # Step 3: Critic scans for new conflicts
    new_conflicts = critic.scan_for_conflicts()

    # Broadcast update
    await broadcast({
        "type": "new_message",
        "message_id": msg.id,
        "agent_results": {
            "memory": memory_result,
            "routing": routing,
            "conflicts": new_conflicts
        }
    })

    return {
        "message_id": msg.id,
        "agent_pipeline": {
            "memory": memory_result,
            "routing": routing,
            "new_conflicts": new_conflicts
        }
    }


# ─── Knowledge Base ──────────────────────────────────────

@app.get("/api/knowledge", response_model=List[KnowledgeOut])
def list_knowledge(category: Optional[str] = None, status: str = "active", db: Session = Depends(get_db)):
    q = db.query(KnowledgeEntry).filter(KnowledgeEntry.status == status)
    if category:
        q = q.filter(KnowledgeEntry.category == category)
    return q.order_by(KnowledgeEntry.updated_at.desc()).all()


@app.get("/api/knowledge/{entry_id}", response_model=KnowledgeOut)
def get_knowledge(entry_id: int, db: Session = Depends(get_db)):
    entry = db.query(KnowledgeEntry).filter(KnowledgeEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Knowledge entry not found")
    return entry


@app.post("/api/knowledge", response_model=KnowledgeOut)
async def create_knowledge(data: KnowledgeCreate, db: Session = Depends(get_db)):
    entry = KnowledgeEntry(**data.model_dump(), version=1)
    db.add(entry)
    db.flush()

    version = KnowledgeVersion(
        entry_id=entry.id, version=1,
        content=data.content, changed_by=data.created_by,
        change_reason="Initial creation"
    )
    db.add(version)
    db.commit()
    db.refresh(entry)

    await broadcast({"type": "knowledge_created", "entry_id": entry.id, "title": entry.title})
    return entry


@app.put("/api/knowledge/{entry_id}")
async def update_knowledge(entry_id: int, data: KnowledgeUpdate, db: Session = Depends(get_db)):
    agent = MemoryAgent(db)
    result = agent.update_knowledge(entry_id, data.content, data.changed_by, data.change_reason)

    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])

    await broadcast({"type": "knowledge_updated", "entry_id": entry_id})
    return result


@app.get("/api/knowledge/{entry_id}/versions", response_model=List[KnowledgeVersionOut])
def knowledge_versions(entry_id: int, db: Session = Depends(get_db)):
    return db.query(KnowledgeVersion).filter(
        KnowledgeVersion.entry_id == entry_id
    ).order_by(KnowledgeVersion.version.desc()).all()


# ─── Knowledge Graph ─────────────────────────────────────

@app.get("/api/graph")
def get_graph(db: Session = Depends(get_db)):
    """Get the full organizational knowledge graph."""
    service = KnowledgeGraphService(db)
    return service.to_json()


@app.get("/api/graph/stakeholders")
def get_stakeholders(db: Session = Depends(get_db)):
    """Get stakeholder map with influence scores."""
    service = KnowledgeGraphService(db)
    return service.get_stakeholder_map()


@app.get("/api/graph/communication-flow")
def get_communication_flow(db: Session = Depends(get_db)):
    """Get team-level communication flow data."""
    service = KnowledgeGraphService(db)
    return service.get_communication_flow()


# ─── Conflicts ───────────────────────────────────────────

@app.get("/api/conflicts", response_model=List[ConflictOut])
def list_conflicts(status: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(Conflict)
    if status:
        q = q.filter(Conflict.status == status)
    return q.order_by(Conflict.detected_at.desc()).all()


@app.put("/api/conflicts/{conflict_id}/resolve")
def resolve_conflict(conflict_id: int, db: Session = Depends(get_db)):
    conflict = db.query(Conflict).filter(Conflict.id == conflict_id).first()
    if not conflict:
        raise HTTPException(status_code=404, detail="Conflict not found")
    conflict.status = "resolved"
    conflict.resolved_at = datetime.utcnow()
    db.commit()
    return {"status": "resolved", "id": conflict_id}


@app.get("/api/conflicts/scan")
def scan_conflicts(db: Session = Depends(get_db)):
    """Manually trigger conflict scan."""
    critic = CriticAgent(db)
    conflicts = critic.scan_for_conflicts()
    overload = critic.check_overload()
    stale = critic.detect_stale_knowledge()
    gaps = critic.detect_knowledge_gaps()
    return {
        "new_conflicts": conflicts,
        "overloaded_people": overload,
        "stale_knowledge": stale,
        "knowledge_gaps": gaps
    }


# ─── AI Actions ──────────────────────────────────────────

@app.get("/api/ai-actions", response_model=List[AIActionOut])
def list_ai_actions(limit: int = 20, db: Session = Depends(get_db)):
    return db.query(AIAction).order_by(AIAction.created_at.desc()).limit(limit).all()


# ─── Daily Digest ────────────────────────────────────────

@app.get("/api/digest")
def daily_digest(hours: int = 48, db: Session = Depends(get_db)):
    coordinator = CoordinatorAgent(db)
    return coordinator.generate_daily_digest(hours)


# ─── AI Assistant (Ask anything) ─────────────────────────

@app.post("/api/ask")
def ask_ai(data: AskQuestion, db: Session = Depends(get_db)):
    """Ask the AI Chief of Staff any organizational question."""
    coordinator = CoordinatorAgent(db)
    return coordinator.answer_question(data.question, data.person_id)


# ─── Analytics ───────────────────────────────────────────

@app.get("/api/analytics/overview")
def analytics_overview(db: Session = Depends(get_db)):
    """Get high-level organizational analytics."""
    total_people = db.query(Person).count()
    total_messages = db.query(Message).count()
    total_knowledge = db.query(KnowledgeEntry).filter(KnowledgeEntry.status == "active").count()
    total_decisions = db.query(KnowledgeEntry).filter(
        KnowledgeEntry.category == "decision",
        KnowledgeEntry.status == "active"
    ).count()
    open_conflicts = db.query(Conflict).filter(Conflict.status.in_(["open", "reviewing"])).count()
    total_actions = db.query(AIAction).count()

    # Channel distribution
    channels = {}
    for msg in db.query(Message).all():
        channels[msg.channel] = channels.get(msg.channel, 0) + 1

    # Team activity
    teams = db.query(Team).all()
    team_activity = []
    for t in teams:
        people_ids = [p.id for p in db.query(Person).filter(Person.team == t.name).all()]
        msg_count = db.query(Message).filter(Message.sender_id.in_(people_ids)).count() if people_ids else 0
        team_activity.append({"team": t.name, "messages": msg_count, "color": t.color})

    return {
        "total_people": total_people,
        "total_messages": total_messages,
        "total_knowledge": total_knowledge,
        "total_decisions": total_decisions,
        "open_conflicts": open_conflicts,
        "total_ai_actions": total_actions,
        "channel_distribution": channels,
        "team_activity": team_activity
    }


# ─── Process all existing messages through agents ────────

@app.post("/api/process-all")
def process_all_messages(db: Session = Depends(get_db)):
    """Re-process all messages through the agent pipeline."""
    memory = MemoryAgent(db)
    messages = db.query(Message).all()
    results = []
    for msg in messages:
        result = memory.process_message(msg)
        results.append(result)

    # Run conflict scan
    critic = CriticAgent(db)
    conflicts = critic.scan_for_conflicts()

    return {
        "processed": len(results),
        "new_conflicts": conflicts
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
