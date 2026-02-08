# Database setup and models
from sqlalchemy import create_engine, Column, Integer, String, Text, DateTime, Float, ForeignKey, Boolean, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime
import os

DATABASE_URL = "sqlite:///./nexus.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ─── ORM Models ───────────────────────────────────────────────

class Person(Base):
    __tablename__ = "people"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    role = Column(String)
    team = Column(String)
    avatar_color = Column(String, default="#6366f1")
    created_at = Column(DateTime, default=datetime.utcnow)
    # Gamification fields
    xp = Column(Integer, default=0)
    level = Column(Integer, default=1)
    streak_days = Column(Integer, default=0)
    badges = Column(JSON, default=[])
    last_active = Column(DateTime, default=datetime.utcnow)
    data_source = Column(String, default="manual")  # manual, enron, snap, maillist

    sent_messages = relationship("Message", foreign_keys="Message.sender_id", back_populates="sender")
    received_messages = relationship("MessageRecipient", back_populates="person")


class Team(Base):
    __tablename__ = "teams"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    description = Column(Text, default="")
    color = Column(String, default="#6366f1")
    department_id = Column(Integer, nullable=True)  # from SNAP dataset


class TeamConnection(Base):
    """Directed relationship between teams (e.g. Engineering -> Product)."""
    __tablename__ = "team_connections"
    id = Column(Integer, primary_key=True, index=True)
    source_team = Column(String, index=True)
    target_team = Column(String, index=True)
    connection_type = Column(String, default="collaboration")  # collaboration, dependency, reporting, advisory
    strength = Column(Float, default=0.5)  # 0-1
    message_count = Column(Integer, default=0)  # cross-team messages
    description = Column(Text, default="")
    last_updated = Column(DateTime, default=datetime.utcnow)


class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True, index=True)
    sender_id = Column(Integer, ForeignKey("people.id"))
    content = Column(Text)
    channel = Column(String, default="email")  # email, slack, meeting, voice
    subject = Column(String, default="")
    timestamp = Column(DateTime, default=datetime.utcnow)
    topics = Column(JSON, default=[])
    sentiment = Column(Float, default=0.0)
    importance = Column(Float, default=0.5)
    data_source = Column(String, default="manual")  # manual, enron, snap, maillist

    sender = relationship("Person", foreign_keys=[sender_id], back_populates="sent_messages")
    recipients = relationship("MessageRecipient", back_populates="message")


class MessageRecipient(Base):
    __tablename__ = "message_recipients"
    id = Column(Integer, primary_key=True, index=True)
    message_id = Column(Integer, ForeignKey("messages.id"))
    person_id = Column(Integer, ForeignKey("people.id"))

    message = relationship("Message", back_populates="recipients")
    person = relationship("Person", back_populates="received_messages")


class KnowledgeEntry(Base):
    __tablename__ = "knowledge_entries"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    content = Column(Text)
    category = Column(String)  # decision, fact, policy, update
    status = Column(String, default="active")  # active, superseded, archived
    confidence = Column(Float, default=1.0)
    source_message_id = Column(Integer, ForeignKey("messages.id"), nullable=True)
    created_by = Column(Integer, ForeignKey("people.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow)
    version = Column(Integer, default=1)
    tags = Column(JSON, default=[])


class KnowledgeVersion(Base):
    __tablename__ = "knowledge_versions"
    id = Column(Integer, primary_key=True, index=True)
    entry_id = Column(Integer, ForeignKey("knowledge_entries.id"))
    version = Column(Integer)
    content = Column(Text)
    changed_by = Column(Integer, ForeignKey("people.id"), nullable=True)
    change_reason = Column(String, default="")
    timestamp = Column(DateTime, default=datetime.utcnow)


class Conflict(Base):
    __tablename__ = "conflicts"
    id = Column(Integer, primary_key=True, index=True)
    entry_a_id = Column(Integer, ForeignKey("knowledge_entries.id"))
    entry_b_id = Column(Integer, ForeignKey("knowledge_entries.id"), nullable=True)
    description = Column(Text)
    severity = Column(String, default="medium")  # low, medium, high, critical
    status = Column(String, default="open")  # open, reviewing, resolved
    detected_at = Column(DateTime, default=datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)


class AIAction(Base):
    __tablename__ = "ai_actions"
    id = Column(Integer, primary_key=True, index=True)
    action_type = Column(String)  # route, amplify, restrict, summarize, flag
    description = Column(Text)
    reasoning = Column(Text, default="")
    agent = Column(String, default="coordinator")  # coordinator, memory, critic, chief
    target_people = Column(JSON, default=[])
    status = Column(String, default="pending")  # pending, executed, dismissed
    created_at = Column(DateTime, default=datetime.utcnow)


# ─── Chief Agent Models ──────────────────────────────────────

class ChiefDecision(Base):
    """Autonomous decisions made by the AI Chief Agent."""
    __tablename__ = "chief_decisions"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String)
    description = Column(Text)
    category = Column(String, default="operational")  # operational, strategic, financial, hr, escalation
    severity = Column(String, default="medium")  # low, medium, high, critical
    status = Column(String, default="pending")  # pending, approved, rejected, auto_executed
    requires_ceo_approval = Column(Boolean, default=False)
    ceo_notified = Column(Boolean, default=False)
    ceo_response = Column(Text, nullable=True)
    auto_actions_taken = Column(JSON, default=[])
    related_knowledge_ids = Column(JSON, default=[])
    related_conflict_ids = Column(JSON, default=[])
    created_at = Column(DateTime, default=datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)


class EmailLog(Base):
    """Log of all emails sent/received by the AI Chief."""
    __tablename__ = "email_logs"
    id = Column(Integer, primary_key=True, index=True)
    direction = Column(String)  # inbound, outbound
    from_addr = Column(String)
    to_addr = Column(String)
    subject = Column(String)
    body = Column(Text)
    status = Column(String, default="sent")  # sent, failed, received, processed, awaiting_info
    related_decision_id = Column(Integer, ForeignKey("chief_decisions.id"), nullable=True)
    missing_fields = Column(JSON, default=[])  # fields the CEO didn't provide
    stat_request_type = Column(String, nullable=True)  # overview, team, financial, custom
    created_at = Column(DateTime, default=datetime.utcnow)


# ─── Gamification Models ─────────────────────────────────────

class Badge(Base):
    """Achievement badges that people can earn."""
    __tablename__ = "badges"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True)
    description = Column(Text)
    icon = Column(String, default="award")  # lucide icon name
    category = Column(String, default="general")  # general, communication, knowledge, leadership, streak
    xp_value = Column(Integer, default=50)
    requirement = Column(Text, default="")
    color = Column(String, default="#f59e0b")


class Leaderboard(Base):
    """Weekly/monthly leaderboard snapshots."""
    __tablename__ = "leaderboard"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(Integer, ForeignKey("people.id"))
    period = Column(String)  # weekly, monthly, all_time
    period_start = Column(DateTime)
    xp_earned = Column(Integer, default=0)
    rank = Column(Integer, default=0)
    messages_sent = Column(Integer, default=0)
    knowledge_created = Column(Integer, default=0)
    conflicts_resolved = Column(Integer, default=0)
    decisions_made = Column(Integer, default=0)


class DatasetMeta(Base):
    """Track which datasets have been loaded."""
    __tablename__ = "dataset_meta"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True)  # enron, snap, maillist
    loaded_at = Column(DateTime, default=datetime.utcnow)
    record_count = Column(Integer, default=0)
    description = Column(Text, default="")


def init_db():
    Base.metadata.create_all(bind=engine)
