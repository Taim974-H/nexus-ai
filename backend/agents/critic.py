"""
Critic Agent — Detects contradictions, conflicts, and information overload.
Responsible for:
  - Detecting contradicting knowledge entries
  - Flagging information overload for individuals
  - Identifying stale or outdated information
"""
from datetime import datetime, timedelta
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from database.db import KnowledgeEntry, Conflict, Message, Person, MessageRecipient


# ─── Similarity heuristic (keyword overlap) ──────────────

def keyword_overlap(text_a: str, text_b: str) -> float:
    """Compute keyword overlap ratio between two texts."""
    words_a = set(text_a.lower().split())
    words_b = set(text_b.lower().split())
    # Remove common stop words
    stop = {"the", "a", "an", "is", "was", "are", "were", "be", "been",
            "to", "of", "in", "for", "on", "with", "at", "by", "from",
            "and", "or", "but", "not", "this", "that", "it", "we", "they",
            "will", "has", "have", "had", "do", "does", "did", "can"}
    words_a -= stop
    words_b -= stop
    if not words_a or not words_b:
        return 0.0
    intersection = words_a & words_b
    union = words_a | words_b
    return len(intersection) / len(union) if union else 0.0


CONTRADICTION_SIGNALS = [
    ("increase", "decrease"), ("approve", "reject"), ("start", "stop"),
    ("yes", "no"), ("accept", "decline"), ("expand", "reduce"),
    ("hire", "fire"), ("launch", "cancel"), ("agree", "disagree"),
    ("success", "failure"), ("profit", "loss"), ("grow", "shrink"),
]


def has_contradiction_signals(text_a: str, text_b: str) -> bool:
    """Check if two texts have contradictory language."""
    a_lower = text_a.lower()
    b_lower = text_b.lower()
    for word1, word2 in CONTRADICTION_SIGNALS:
        if (word1 in a_lower and word2 in b_lower) or \
           (word2 in a_lower and word1 in b_lower):
            return True
    return False


class CriticAgent:
    """Detects conflicts, contradictions, and overload in org communication."""

    def __init__(self, db: Session):
        self.db = db

    def scan_for_conflicts(self) -> List[Dict[str, Any]]:
        """
        Scan knowledge base for potential contradictions.
        Compares active entries that share topics.
        """
        active_entries = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.status == "active"
        ).all()

        new_conflicts = []

        for i, entry_a in enumerate(active_entries):
            for entry_b in active_entries[i + 1:]:
                # Check topic overlap
                tags_a = set(entry_a.tags or [])
                tags_b = set(entry_b.tags or [])
                if not tags_a & tags_b:
                    continue

                # Check for contradictions
                overlap = keyword_overlap(entry_a.content, entry_b.content)
                has_contra = has_contradiction_signals(entry_a.content, entry_b.content)

                if has_contra and overlap > 0.15:
                    # Check if conflict already exists
                    existing = self.db.query(Conflict).filter(
                        Conflict.entry_a_id == entry_a.id,
                        Conflict.entry_b_id == entry_b.id,
                        Conflict.status != "resolved"
                    ).first()

                    if not existing:
                        severity = "high" if overlap > 0.3 else "medium"
                        conflict = Conflict(
                            entry_a_id=entry_a.id,
                            entry_b_id=entry_b.id,
                            description=f"Potential contradiction between '{entry_a.title}' and '{entry_b.title}' "
                                        f"(topic overlap: {overlap:.0%}, contradictory language detected)",
                            severity=severity,
                            status="open"
                        )
                        self.db.add(conflict)
                        new_conflicts.append({
                            "entry_a": entry_a.title,
                            "entry_b": entry_b.title,
                            "severity": severity,
                            "overlap": overlap
                        })

        self.db.commit()
        return new_conflicts

    def check_overload(self, hours: int = 24) -> List[Dict[str, Any]]:
        """
        Check if any person is receiving too many messages relative to others.
        Returns list of overloaded people.
        """
        since = datetime.utcnow() - timedelta(hours=hours)

        people = self.db.query(Person).all()
        overloaded = []

        for person in people:
            # Count received messages
            recv_count = self.db.query(MessageRecipient).join(Message).filter(
                MessageRecipient.person_id == person.id,
                Message.timestamp >= since
            ).count()

            # Count sent messages  
            sent_count = self.db.query(Message).filter(
                Message.sender_id == person.id,
                Message.timestamp >= since
            ).count()

            total = recv_count + sent_count

            if total > 15:  # Threshold for overload
                overloaded.append({
                    "person_id": person.id,
                    "name": person.name,
                    "team": person.team,
                    "received": recv_count,
                    "sent": sent_count,
                    "total": total,
                    "status": "critical" if total > 25 else "warning"
                })

        return sorted(overloaded, key=lambda x: x["total"], reverse=True)

    def detect_stale_knowledge(self, days: int = 30) -> List[Dict[str, Any]]:
        """Find knowledge entries that haven't been updated recently."""
        cutoff = datetime.utcnow() - timedelta(days=days)

        stale = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.status == "active",
            KnowledgeEntry.updated_at < cutoff
        ).all()

        return [{
            "id": e.id,
            "title": e.title,
            "category": e.category,
            "last_updated": e.updated_at.isoformat(),
            "days_stale": (datetime.utcnow() - e.updated_at).days
        } for e in stale]

    def detect_knowledge_gaps(self) -> List[Dict[str, Any]]:
        """
        Find teams/topics with low knowledge coverage.
        """
        from database.db import Team

        teams = self.db.query(Team).all()
        gaps = []

        for team in teams:
            # Count people in team
            people_count = self.db.query(Person).filter(Person.team == team.name).count()

            # Count knowledge entries from team members
            team_people = self.db.query(Person.id).filter(Person.team == team.name).all()
            team_ids = [p.id for p in team_people]

            knowledge_count = self.db.query(KnowledgeEntry).filter(
                KnowledgeEntry.created_by.in_(team_ids) if team_ids else False
            ).count() if team_ids else 0

            if people_count > 0 and knowledge_count < people_count:
                gaps.append({
                    "team": team.name,
                    "people": people_count,
                    "knowledge_items": knowledge_count,
                    "ratio": round(knowledge_count / max(people_count, 1), 2),
                    "recommendation": f"Team '{team.name}' has low knowledge documentation. "
                                      f"Consider encouraging more knowledge sharing."
                })

        return gaps
