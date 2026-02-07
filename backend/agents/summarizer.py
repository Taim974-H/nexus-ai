"""
Summarizer Agent — Generates summaries and visual maps of organizational updates.
"""
from datetime import datetime, timedelta
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from database.db import Message, Person, KnowledgeEntry, MessageRecipient
from agents.memory import extract_topics


class SummarizerAgent:
    """Generates summaries, digests, and narrative views of org activity."""

    def __init__(self, db: Session):
        self.db = db

    def summarize_meeting(self, message_ids: List[int]) -> Dict[str, Any]:
        """Summarize a set of messages (meeting notes / thread)."""
        messages = self.db.query(Message).filter(Message.id.in_(message_ids)).order_by(Message.timestamp).all()

        if not messages:
            return {"summary": "No messages found.", "actions": [], "decisions": []}

        all_topics = set()
        participants = set()
        decisions = []
        key_points = []

        for msg in messages:
            sender = self.db.query(Person).filter(Person.id == msg.sender_id).first()
            if sender:
                participants.add(sender.name)
            topics = msg.topics or extract_topics(msg.content)
            all_topics.update(topics)

            # Check for decisions
            from agents.memory import is_decision, extract_summary
            if is_decision(msg.content):
                decisions.append(extract_summary(msg.content, 100))
            else:
                key_points.append(extract_summary(msg.content, 80))

        summary = (
            f"Meeting summary ({len(messages)} messages, {len(participants)} participants):\n"
            f"Participants: {', '.join(participants)}\n"
            f"Topics discussed: {', '.join(all_topics)}\n"
        )

        if decisions:
            summary += f"\nKey decisions ({len(decisions)}):\n"
            for d in decisions:
                summary += f"  • {d}\n"

        if key_points:
            summary += f"\nKey points ({len(key_points)}):\n"
            for p in key_points[:5]:
                summary += f"  • {p}\n"

        return {
            "summary": summary,
            "participants": list(participants),
            "topics": list(all_topics),
            "decisions": decisions,
            "key_points": key_points[:5],
            "message_count": len(messages)
        }

    def team_activity_summary(self, team_name: str, hours: int = 24) -> Dict[str, Any]:
        """Generate activity summary for a specific team."""
        since = datetime.utcnow() - timedelta(hours=hours)

        team_people = self.db.query(Person).filter(Person.team == team_name).all()
        team_ids = [p.id for p in team_people]

        if not team_ids:
            return {"team": team_name, "summary": "Team not found."}

        # Messages sent
        sent = self.db.query(Message).filter(
            Message.sender_id.in_(team_ids),
            Message.timestamp >= since
        ).all()

        # Messages received
        received_count = self.db.query(MessageRecipient).join(Message).filter(
            MessageRecipient.person_id.in_(team_ids),
            Message.timestamp >= since
        ).count()

        # Knowledge created
        knowledge = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.created_by.in_(team_ids),
            KnowledgeEntry.created_at >= since
        ).all()

        # Topics
        all_topics = set()
        for msg in sent:
            for t in (msg.topics or []):
                all_topics.add(t)

        return {
            "team": team_name,
            "members": [{"name": p.name, "role": p.role} for p in team_people],
            "messages_sent": len(sent),
            "messages_received": received_count,
            "knowledge_created": len(knowledge),
            "topics": list(all_topics),
            "summary": f"Team '{team_name}' ({len(team_people)} members) "
                       f"sent {len(sent)} messages and received ~{received_count} messages "
                       f"in the last {hours} hours. "
                       f"Created {len(knowledge)} new knowledge entries."
        }
