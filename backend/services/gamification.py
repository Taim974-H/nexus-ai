"""
Gamification Engine — XP, badges, streaks, and leaderboards.
Adds game-like engagement mechanics to organizational communication.
"""
from datetime import datetime, timedelta
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from database.db import Person, Message, KnowledgeEntry, Conflict, Badge, Leaderboard, AIAction


# ─── XP Values ────────────────────────────────────────────

XP_REWARDS = {
    "send_message": 3,
    "receive_message": 1,
    "create_knowledge": 42,
    "update_knowledge": 20,
    "make_decision": 60,
    "resolve_conflict": 80,
    "daily_login": 10,
    "streak_bonus_7": 50,
    "streak_bonus_14": 120,
    "streak_bonus_30": 300,
    "badge_earned": 25,
    "cross_team_message": 8,
    "high_importance_message": 15,
}

# ─── Badge Definitions ───────────────────────────────────

BADGE_DEFINITIONS = [
    {
        "name": "First Signal",
        "description": "Sent your first message in the system",
        "icon": "send",
        "category": "communication",
        "xp_value": 25,
        "requirement": "Send 1 message",
        "color": "#10b981",
        "check": lambda stats: stats.get("messages_sent", 0) >= 1,
    },
    {
        "name": "Chatterbox",
        "description": "Sent 50+ messages across the organization",
        "icon": "message-circle",
        "category": "communication",
        "xp_value": 100,
        "requirement": "Send 50 messages",
        "color": "#3b82f6",
        "check": lambda stats: stats.get("messages_sent", 0) >= 50,
    },
    {
        "name": "Signal Tower",
        "description": "Sent 200+ messages — a central communication hub",
        "icon": "radio-tower",
        "category": "communication",
        "xp_value": 250,
        "requirement": "Send 200 messages",
        "color": "#8b5cf6",
        "check": lambda stats: stats.get("messages_sent", 0) >= 200,
    },
    {
        "name": "Knowledge Keeper",
        "description": "Created 5+ knowledge entries",
        "icon": "book-open",
        "category": "knowledge",
        "xp_value": 75,
        "requirement": "Create 5 knowledge entries",
        "color": "#f59e0b",
        "check": lambda stats: stats.get("knowledge_created", 0) >= 5,
    },
    {
        "name": "Oracle",
        "description": "Created 20+ knowledge entries — the organization's memory bank",
        "icon": "brain",
        "category": "knowledge",
        "xp_value": 200,
        "requirement": "Create 20 knowledge entries",
        "color": "#f97316",
        "check": lambda stats: stats.get("knowledge_created", 0) >= 20,
    },
    {
        "name": "Decision Maker",
        "description": "Authored 3+ key decisions",
        "icon": "target",
        "category": "leadership",
        "xp_value": 100,
        "requirement": "Make 3 decisions",
        "color": "#ef4444",
        "check": lambda stats: stats.get("decisions_made", 0) >= 3,
    },
    {
        "name": "Peacemaker",
        "description": "Involved in resolving 3+ conflicts",
        "icon": "shield-check",
        "category": "leadership",
        "xp_value": 150,
        "requirement": "Resolve 3 conflicts",
        "color": "#14b8a6",
        "check": lambda stats: stats.get("conflicts_resolved", 0) >= 3,
    },
    {
        "name": "Bridge Builder",
        "description": "Communicated with 5+ different teams",
        "icon": "git-branch",
        "category": "communication",
        "xp_value": 100,
        "requirement": "Message 5+ teams",
        "color": "#06b6d4",
        "check": lambda stats: stats.get("teams_reached", 0) >= 5,
    },
    {
        "name": "Streak Master",
        "description": "Maintained a 7-day activity streak",
        "icon": "flame",
        "category": "streak",
        "xp_value": 50,
        "requirement": "7-day streak",
        "color": "#f97316",
        "check": lambda stats: stats.get("streak_days", 0) >= 7,
    },
    {
        "name": "Iron Streak",
        "description": "Maintained a 30-day activity streak",
        "icon": "zap",
        "category": "streak",
        "xp_value": 300,
        "requirement": "30-day streak",
        "color": "#ef4444",
        "check": lambda stats: stats.get("streak_days", 0) >= 30,
    },
    {
        "name": "Early Adopter",
        "description": "Among the first to use the NexusAI system",
        "icon": "rocket",
        "category": "general",
        "xp_value": 50,
        "requirement": "Join the system",
        "color": "#8b5cf6",
        "check": lambda stats: True,  # Everyone gets this
    },
    {
        "name": "Cross-Pollinator",
        "description": "Shared knowledge that reached 3+ different teams",
        "icon": "network",
        "category": "knowledge",
        "xp_value": 120,
        "requirement": "Cross-team knowledge sharing",
        "color": "#10b981",
        "check": lambda stats: stats.get("cross_team_shares", 0) >= 3,
    },
]


class GamificationEngine:
    """Manages XP, badges, streaks, and leaderboards."""

    def __init__(self, db: Session):
        self.db = db

    def seed_badges(self):
        """Create badge definitions in the database."""
        for badge_def in BADGE_DEFINITIONS:
            existing = self.db.query(Badge).filter(Badge.name == badge_def["name"]).first()
            if not existing:
                badge = Badge(
                    name=badge_def["name"],
                    description=badge_def["description"],
                    icon=badge_def["icon"],
                    category=badge_def["category"],
                    xp_value=badge_def["xp_value"],
                    requirement=badge_def["requirement"],
                    color=badge_def["color"],
                )
                self.db.add(badge)
        self.db.commit()

    def get_person_stats(self, person_id: int) -> Dict[str, Any]:
        """Get gamification stats for a person."""
        from database.db import MessageRecipient

        person = self.db.query(Person).filter(Person.id == person_id).first()
        if not person:
            return {}

        messages_sent = self.db.query(Message).filter(Message.sender_id == person_id).count()
        messages_received = self.db.query(MessageRecipient).filter(
            MessageRecipient.person_id == person_id
        ).count()
        knowledge_created = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.created_by == person_id
        ).count()
        decisions_made = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.created_by == person_id,
            KnowledgeEntry.category == "decision"
        ).count()

        # Count teams reached
        sent_msgs = self.db.query(Message).filter(Message.sender_id == person_id).all()
        teams_reached = set()
        for msg in sent_msgs:
            for mr in self.db.query(MessageRecipient).filter(MessageRecipient.message_id == msg.id).all():
                recv = self.db.query(Person).filter(Person.id == mr.person_id).first()
                if recv and recv.team != person.team:
                    teams_reached.add(recv.team)

        return {
            "person_id": person_id,
            "name": person.name,
            "team": person.team,
            "xp": person.xp,
            "level": person.level,
            "streak_days": person.streak_days,
            "badges": person.badges or [],
            "messages_sent": messages_sent,
            "messages_received": messages_received,
            "knowledge_created": knowledge_created,
            "decisions_made": decisions_made,
            "teams_reached": len(teams_reached),
            "conflicts_resolved": 0,  # Could track this per person
            "cross_team_shares": len(teams_reached),
        }

    def award_xp(self, person_id: int, action: str, amount: int = None) -> Dict[str, Any]:
        """Award XP to a person for an action."""
        person = self.db.query(Person).filter(Person.id == person_id).first()
        if not person:
            return {"error": "Person not found"}

        xp_amount = amount or XP_REWARDS.get(action, 5)
        person.xp = (person.xp or 0) + xp_amount

        # Level up check
        old_level = person.level or 1
        person.level = max(1, (person.xp // 300) + 1)
        leveled_up = person.level > old_level

        self.db.commit()

        result = {
            "person_id": person_id,
            "action": action,
            "xp_awarded": xp_amount,
            "total_xp": person.xp,
            "level": person.level,
            "leveled_up": leveled_up,
        }

        if leveled_up:
            result["new_level"] = person.level
            result["message"] = f"🎉 {person.name} reached Level {person.level}!"

        return result

    def check_badges(self, person_id: int) -> List[Dict[str, Any]]:
        """Check if a person has earned any new badges."""
        stats = self.get_person_stats(person_id)
        person = self.db.query(Person).filter(Person.id == person_id).first()
        if not person:
            return []

        current_badges = set(person.badges or [])
        new_badges = []

        for badge_def in BADGE_DEFINITIONS:
            badge_name = badge_def["name"]
            if badge_name in current_badges:
                continue

            if badge_def["check"](stats):
                current_badges.add(badge_name)
                new_badges.append({
                    "name": badge_name,
                    "description": badge_def["description"],
                    "icon": badge_def["icon"],
                    "xp_value": badge_def["xp_value"],
                    "color": badge_def["color"],
                })

                # Award badge XP
                person.xp = (person.xp or 0) + badge_def["xp_value"]

        if new_badges:
            person.badges = list(current_badges)
            person.level = max(1, (person.xp // 300) + 1)
            self.db.commit()

        return new_badges

    def get_leaderboard(self, period: str = "all_time", limit: int = 20) -> List[Dict[str, Any]]:
        """Get the gamification leaderboard."""
        people = self.db.query(Person).order_by(Person.xp.desc()).limit(limit).all()

        leaderboard = []
        for rank, person in enumerate(people, 1):
            stats = self.get_person_stats(person.id)
            leaderboard.append({
                "rank": rank,
                "person_id": person.id,
                "name": person.name,
                "team": person.team,
                "role": person.role,
                "xp": person.xp or 0,
                "level": person.level or 1,
                "streak_days": person.streak_days or 0,
                "badges": person.badges or [],
                "badge_count": len(person.badges or []),
                "messages_sent": stats.get("messages_sent", 0),
                "knowledge_created": stats.get("knowledge_created", 0),
                "avatar_color": person.avatar_color,
            })

        return leaderboard

    def get_badges_catalog(self) -> List[Dict[str, Any]]:
        """Get all available badges."""
        badges = self.db.query(Badge).all()
        if not badges:
            self.seed_badges()
            badges = self.db.query(Badge).all()

        return [{
            "id": b.id,
            "name": b.name,
            "description": b.description,
            "icon": b.icon,
            "category": b.category,
            "xp_value": b.xp_value,
            "requirement": b.requirement,
            "color": b.color,
        } for b in badges]

    def recalculate_all_xp(self):
        """Recalculate XP for all people based on their actual activity."""
        people = self.db.query(Person).all()
        for person in people:
            stats = self.get_person_stats(person.id)

            xp = 0
            xp += stats.get("messages_sent", 0) * XP_REWARDS["send_message"]
            xp += stats.get("messages_received", 0) * XP_REWARDS["receive_message"]
            xp += stats.get("knowledge_created", 0) * XP_REWARDS["create_knowledge"]
            xp += stats.get("decisions_made", 0) * XP_REWARDS["make_decision"]

            person.xp = xp
            person.level = max(1, (xp // 300) + 1)

            # Check badges
            self.check_badges(person.id)

        self.db.commit()

    def get_team_leaderboard(self) -> List[Dict[str, Any]]:
        """Get team-level gamification stats."""
        from database.db import Team

        teams = self.db.query(Team).all()
        team_stats = []

        for team in teams:
            members = self.db.query(Person).filter(Person.team == team.name).all()
            total_xp = sum(p.xp or 0 for p in members)
            avg_level = sum(p.level or 1 for p in members) / max(1, len(members))
            total_badges = sum(len(p.badges or []) for p in members)

            team_stats.append({
                "team": team.name,
                "color": team.color,
                "member_count": len(members),
                "total_xp": total_xp,
                "avg_level": round(avg_level, 1),
                "total_badges": total_badges,
                "avg_xp": round(total_xp / max(1, len(members))),
            })

        team_stats.sort(key=lambda x: x["total_xp"], reverse=True)
        for i, t in enumerate(team_stats, 1):
            t["rank"] = i

        return team_stats
