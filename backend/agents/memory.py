"""
Memory Agent — Manages the organizational memory.
Responsible for:
  - Extracting knowledge from messages
  - Versioning knowledge entries
  - Maintaining the living source of truth

Uses OpenAI when OPENAI_API_KEY is set in .env, otherwise falls back to local NLP.
"""
import re
from datetime import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from database.db import KnowledgeEntry, KnowledgeVersion, Message, Person
from services.openai_service import (
    is_openai_available, extract_topics_ai, calculate_importance_ai,
    calculate_sentiment_ai, detect_decision_ai, summarize_text_ai
)


# ─── Simple NLP Helpers (no external LLM needed) ─────────

DECISION_KEYWORDS = [
    "decided", "agreed", "approved", "finalized", "confirmed",
    "we will", "going forward", "the plan is", "resolution",
    "action item", "conclusion", "verdict", "ruling"
]

TOPIC_KEYWORDS = {
    "engineering": ["code", "deploy", "api", "bug", "feature", "sprint", "release", "architecture", "database", "server"],
    "product": ["roadmap", "user", "feedback", "design", "prototype", "launch", "mvp", "requirement", "spec"],
    "sales": ["revenue", "pipeline", "deal", "client", "prospect", "quota", "contract", "pricing"],
    "marketing": ["campaign", "brand", "content", "social", "seo", "analytics", "conversion", "audience"],
    "operations": ["process", "efficiency", "logistics", "supply", "vendor", "compliance", "policy"],
    "hr": ["hiring", "onboarding", "culture", "benefits", "performance", "review", "candidate"],
    "finance": ["budget", "forecast", "expense", "profit", "funding", "investment", "runway"],
    "strategy": ["vision", "mission", "pivot", "growth", "expansion", "partnership", "competitive"],
}

IMPORTANCE_SIGNALS = {
    "high": ["urgent", "critical", "asap", "immediately", "blocker", "priority", "deadline", "cannot", "must"],
    "medium": ["important", "should", "needed", "update", "review", "schedule"],
    "low": ["fyi", "optional", "when you can", "no rush", "minor", "nice to have"]
}


def extract_topics(text: str) -> List[str]:
    """Extract topic tags from message content. Uses OpenAI if available."""
    if is_openai_available():
        result = extract_topics_ai(text)
        if result:
            return result
    # Fallback: local keyword matching
    text_lower = text.lower()
    topics = []
    for topic, keywords in TOPIC_KEYWORDS.items():
        if any(kw in text_lower for kw in keywords):
            topics.append(topic)
    return topics if topics else ["general"]


def calculate_importance(text: str) -> float:
    """Score message importance 0-1. Uses OpenAI if available."""
    if is_openai_available():
        result = calculate_importance_ai(text)
        if result is not None:
            return result
    # Fallback: local keyword matching
    text_lower = text.lower()
    for kw in IMPORTANCE_SIGNALS["high"]:
        if kw in text_lower:
            return 0.9
    for kw in IMPORTANCE_SIGNALS["medium"]:
        if kw in text_lower:
            return 0.6
    return 0.3


def calculate_sentiment(text: str) -> float:
    """Simple sentiment scoring -1 to 1. Uses OpenAI if available."""
    if is_openai_available():
        result = calculate_sentiment_ai(text)
        if result is not None:
            return result
    # Fallback: local keyword matching
    positive = ["great", "excellent", "happy", "success", "win", "good", "amazing", "fantastic", "love", "excited", "progress", "achieved"]
    negative = ["problem", "issue", "fail", "bad", "concern", "risk", "delay", "miss", "block", "frustrat", "disappoint", "wrong"]
    text_lower = text.lower()
    pos_count = sum(1 for w in positive if w in text_lower)
    neg_count = sum(1 for w in negative if w in text_lower)
    total = pos_count + neg_count
    if total == 0:
        return 0.0
    return round((pos_count - neg_count) / total, 2)


def is_decision(text: str) -> bool:
    """Check if message contains a decision. Uses OpenAI if available."""
    if is_openai_available():
        result = detect_decision_ai(text)
        if result is not None:
            return result
    # Fallback: local keyword matching
    text_lower = text.lower()
    return any(kw in text_lower for kw in DECISION_KEYWORDS)


def extract_summary(text: str, max_len: int = 120) -> str:
    """Extract a concise summary from text. Uses OpenAI if available."""
    if is_openai_available():
        result = summarize_text_ai(text, max_len)
        if result:
            return result
    # Fallback: local extraction
    sentences = re.split(r'[.!?]+', text)
    sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
    if not sentences:
        return text[:max_len]
    return sentences[0][:max_len]


# ─── Memory Agent Core ────────────────────────────────────

class MemoryAgent:
    """Manages organizational memory — the living source of truth."""

    def __init__(self, db: Session):
        self.db = db

    def process_message(self, message: Message) -> Dict[str, Any]:
        """
        Process a new message and extract knowledge.
        Returns actions taken by the memory agent.
        """
        actions = []
        content = message.content

        # Extract topics and update message
        topics = extract_topics(content)
        importance = calculate_importance(content)
        sentiment = calculate_sentiment(content)

        message.topics = topics
        message.importance = importance
        message.sentiment = sentiment
        self.db.commit()

        actions.append({
            "type": "analyze",
            "description": f"Analyzed message: topics={topics}, importance={importance:.1f}, sentiment={sentiment:.1f}"
        })

        # If this contains a decision, create a knowledge entry
        if is_decision(content):
            summary = extract_summary(content)
            sender = self.db.query(Person).filter(Person.id == message.sender_id).first()
            sender_name = sender.name if sender else "Unknown"

            entry = KnowledgeEntry(
                title=f"Decision: {summary}",
                content=content,
                category="decision",
                status="active",
                confidence=0.85,
                source_message_id=message.id,
                created_by=message.sender_id,
                tags=topics,
                version=1
            )
            self.db.add(entry)
            self.db.flush()

            # Create initial version
            version = KnowledgeVersion(
                entry_id=entry.id,
                version=1,
                content=content,
                changed_by=message.sender_id,
                change_reason="Auto-extracted from communication"
            )
            self.db.add(version)
            self.db.commit()

            actions.append({
                "type": "extract_decision",
                "description": f"Extracted decision from {sender_name}: '{summary}'",
                "entry_id": entry.id
            })

        return {
            "agent": "memory",
            "message_id": message.id,
            "topics": topics,
            "importance": importance,
            "sentiment": sentiment,
            "actions": actions
        }

    def update_knowledge(self, entry_id: int, new_content: str,
                         changed_by: Optional[int] = None,
                         change_reason: str = "") -> Dict[str, Any]:
        """Version and update a knowledge entry."""
        entry = self.db.query(KnowledgeEntry).filter(KnowledgeEntry.id == entry_id).first()
        if not entry:
            return {"error": "Entry not found"}

        entry.version += 1
        old_content = entry.content
        entry.content = new_content
        entry.updated_at = datetime.utcnow()

        version = KnowledgeVersion(
            entry_id=entry.id,
            version=entry.version,
            content=new_content,
            changed_by=changed_by,
            change_reason=change_reason
        )
        self.db.add(version)
        self.db.commit()

        return {
            "agent": "memory",
            "action": "version_update",
            "entry_id": entry.id,
            "new_version": entry.version,
            "description": f"Knowledge updated to v{entry.version}: {change_reason}"
        }

    def get_context_for_person(self, person_id: int) -> Dict[str, Any]:
        """Generate instant context view for a person."""
        person = self.db.query(Person).filter(Person.id == person_id).first()
        if not person:
            return {"error": "Person not found"}

        # Get team members
        team_members = self.db.query(Person).filter(
            Person.team == person.team,
            Person.id != person.id
        ).all()

        # Get recent knowledge relevant to their team
        knowledge = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.status == "active"
        ).order_by(KnowledgeEntry.updated_at.desc()).limit(10).all()

        # Get recent messages they're involved in
        from database.db import MessageRecipient
        recent_msgs = self.db.query(Message).filter(
            Message.sender_id == person_id
        ).order_by(Message.timestamp.desc()).limit(5).all()

        return {
            "person": {"name": person.name, "role": person.role, "team": person.team},
            "team_members": [{"name": m.name, "role": m.role} for m in team_members],
            "recent_knowledge": [
                {"title": k.title, "category": k.category, "version": k.version}
                for k in knowledge
            ],
            "recent_activity": len(recent_msgs),
            "summary": f"{person.name} ({person.role}) is part of {person.team} team with {len(team_members)} colleagues. "
                       f"There are {len(knowledge)} active knowledge items relevant to the organization."
        }
