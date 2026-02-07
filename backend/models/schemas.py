# Pydantic schemas for API request/response
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


# ─── Person ───────────────────────────────────────────────

class PersonCreate(BaseModel):
    name: str
    email: str
    role: str
    team: str

class PersonOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    team: str
    avatar_color: str
    created_at: datetime
    class Config:
        from_attributes = True


# ─── Message ──────────────────────────────────────────────

class MessageCreate(BaseModel):
    sender_id: int
    recipient_ids: List[int]
    content: str
    channel: str = "email"
    subject: str = ""

class MessageOut(BaseModel):
    id: int
    sender_id: int
    content: str
    channel: str
    subject: str
    timestamp: datetime
    topics: list
    sentiment: float
    importance: float
    sender_name: Optional[str] = None
    recipient_names: Optional[List[str]] = None
    class Config:
        from_attributes = True


# ─── Knowledge ────────────────────────────────────────────

class KnowledgeCreate(BaseModel):
    title: str
    content: str
    category: str = "fact"
    tags: List[str] = []
    created_by: Optional[int] = None

class KnowledgeUpdate(BaseModel):
    content: str
    change_reason: str = ""
    changed_by: Optional[int] = None

class KnowledgeOut(BaseModel):
    id: int
    title: str
    content: str
    category: str
    status: str
    confidence: float
    version: int
    tags: list
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True

class KnowledgeVersionOut(BaseModel):
    id: int
    entry_id: int
    version: int
    content: str
    change_reason: str
    timestamp: datetime
    class Config:
        from_attributes = True


# ─── Conflict ─────────────────────────────────────────────

class ConflictOut(BaseModel):
    id: int
    entry_a_id: int
    entry_b_id: Optional[int]
    description: str
    severity: str
    status: str
    detected_at: datetime
    resolved_at: Optional[datetime]
    class Config:
        from_attributes = True


# ─── AI Action ────────────────────────────────────────────

class AIActionOut(BaseModel):
    id: int
    action_type: str
    description: str
    reasoning: str
    agent: str
    target_people: list
    status: str
    created_at: datetime
    class Config:
        from_attributes = True


# ─── Graph / Analytics ────────────────────────────────────

class GraphNode(BaseModel):
    id: str
    label: str
    type: str  # person, team, topic, decision
    group: str = ""
    size: float = 1.0
    color: str = "#6366f1"
    metadata: dict = {}

class GraphEdge(BaseModel):
    source: str
    target: str
    weight: float = 1.0
    label: str = ""
    type: str = "communication"

class GraphData(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]


class DailyDigest(BaseModel):
    date: str
    summary: str
    key_decisions: List[str]
    new_knowledge: int
    messages_processed: int
    conflicts_detected: int
    top_topics: List[dict]
    communication_heatmap: List[dict]


class AskQuestion(BaseModel):
    question: str
    person_id: Optional[int] = None


class AskResponse(BaseModel):
    answer: str
    sources: List[dict] = []
    related_people: List[str] = []
    confidence: float = 0.0
    agent_reasoning: List[dict] = []
