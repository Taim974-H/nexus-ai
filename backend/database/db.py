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

    sent_messages = relationship("Message", foreign_keys="Message.sender_id", back_populates="sender")
    received_messages = relationship("MessageRecipient", back_populates="person")


class Team(Base):
    __tablename__ = "teams"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    description = Column(Text, default="")
    color = Column(String, default="#6366f1")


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
    agent = Column(String, default="coordinator")  # coordinator, memory, critic
    target_people = Column(JSON, default=[])
    status = Column(String, default="pending")  # pending, executed, dismissed
    created_at = Column(DateTime, default=datetime.utcnow)


def init_db():
    Base.metadata.create_all(bind=engine)
