"""
Chief Agent — The autonomous AI Chief of Staff / CEO Agent.
Responsible for:
  - Making autonomous operational decisions
  - Escalating critical decisions to CEO via email
  - Responding to CEO email requests with structured stats
  - Handling missing information gracefully
  - Delegating tasks to other agents
  - Monitoring organizational health

Uses the Email Service for all communication with the human CEO.
"""
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from database.db import (
    Person, Team, Message, MessageRecipient, KnowledgeEntry,
    Conflict, AIAction, ChiefDecision, EmailLog, TeamConnection
)
from services.email_service import EmailService
from agents.memory import MemoryAgent, extract_topics, calculate_importance
from agents.critic import CriticAgent
from agents.coordinator import CoordinatorAgent


# Decision thresholds
SEVERITY_THRESHOLDS = {
    "auto_execute": ["low"],  # Chief can handle alone
    "notify_ceo": ["medium"],  # Execute and notify
    "require_approval": ["high", "critical"],  # Must get CEO approval
}


class ChiefAgent:
    """
    The AI Chief of Staff — autonomous organizational decision maker.
    Monitors the org, makes decisions, and communicates with the CEO.
    """

    def __init__(self, db: Session):
        self.db = db
        self.email_service = EmailService(db)
        self.memory_agent = MemoryAgent(db)
        self.critic_agent = CriticAgent(db)

    # ─── Autonomous Decision Making ─────────────────────────

    def assess_situation(self) -> Dict[str, Any]:
        """
        Scan the organizational landscape and identify items requiring decisions.
        Returns a situation report with recommended actions.
        """
        # Gather intelligence
        open_conflicts = self.db.query(Conflict).filter(
            Conflict.status.in_(["open", "reviewing"])
        ).all()

        recent_messages = self.db.query(Message).filter(
            Message.timestamp >= datetime.utcnow() - timedelta(hours=24)
        ).count()

        stale_knowledge = self.critic_agent.detect_stale_knowledge(days=14)
        knowledge_gaps = self.critic_agent.detect_knowledge_gaps()
        overloaded = self.critic_agent.check_overload(hours=24)

        # Pending decisions
        pending = self.db.query(ChiefDecision).filter(
            ChiefDecision.status == "pending"
        ).all()

        situation = {
            "timestamp": datetime.utcnow().isoformat(),
            "open_conflicts": len(open_conflicts),
            "critical_conflicts": sum(1 for c in open_conflicts if c.severity == "critical"),
            "high_conflicts": sum(1 for c in open_conflicts if c.severity == "high"),
            "recent_message_volume": recent_messages,
            "stale_knowledge_items": len(stale_knowledge),
            "knowledge_gaps": len(knowledge_gaps),
            "overloaded_people": len(overloaded),
            "pending_decisions": len(pending),
            "health_score": self._calculate_health_score(
                open_conflicts, recent_messages, stale_knowledge, knowledge_gaps, overloaded
            ),
            "recommended_actions": [],
        }

        # Generate recommended actions
        if situation["critical_conflicts"] > 0:
            situation["recommended_actions"].append({
                "type": "escalate",
                "priority": "critical",
                "description": f"Escalate {situation['critical_conflicts']} critical conflicts to CEO",
            })

        if situation["overloaded_people"] > 0:
            situation["recommended_actions"].append({
                "type": "rebalance",
                "priority": "high",
                "description": f"Rebalance workload for {situation['overloaded_people']} overloaded team members",
            })

        if situation["stale_knowledge_items"] > 3:
            situation["recommended_actions"].append({
                "type": "refresh",
                "priority": "medium",
                "description": f"Trigger knowledge refresh for {situation['stale_knowledge_items']} stale items",
            })

        if situation["knowledge_gaps"]:
            situation["recommended_actions"].append({
                "type": "fill_gaps",
                "priority": "medium",
                "description": f"Address knowledge gaps in {len(knowledge_gaps)} teams",
            })

        return situation

    def _calculate_health_score(self, conflicts, msg_volume, stale, gaps, overloaded) -> int:
        """Calculate organizational health score (0-100)."""
        score = 100
        score -= len(conflicts) * 5
        score -= sum(10 for c in conflicts if c.severity in ["high", "critical"])
        score -= len(stale) * 2
        score -= len(gaps) * 3
        score -= len(overloaded) * 4
        return max(0, min(100, score))

    def make_decision(self, title: str, description: str,
                      category: str = "operational",
                      severity: str = "medium",
                      related_knowledge: List[int] = None,
                      related_conflicts: List[int] = None) -> Dict[str, Any]:
        """
        Make an autonomous decision. Based on severity:
        - Low: auto-execute
        - Medium: execute and notify CEO
        - High/Critical: request CEO approval
        """
        requires_approval = severity in SEVERITY_THRESHOLDS["require_approval"]
        auto_execute = severity in SEVERITY_THRESHOLDS["auto_execute"]

        if auto_execute:
            status = "auto_executed"
        elif requires_approval:
            status = "pending"
        else:
            status = "auto_executed"

        decision = ChiefDecision(
            title=title,
            description=description,
            category=category,
            severity=severity,
            status=status,
            requires_ceo_approval=requires_approval,
            related_knowledge_ids=related_knowledge or [],
            related_conflict_ids=related_conflicts or [],
        )
        self.db.add(decision)
        self.db.flush()

        # Log as AI action
        action = AIAction(
            action_type="decision",
            description=f"Chief Agent Decision: {title}",
            reasoning=description,
            agent="chief",
            target_people=[],
            status="executed" if not requires_approval else "pending"
        )
        self.db.add(action)
        self.db.commit()

        result = {
            "id": decision.id,
            "title": title,
            "description": description,
            "category": category,
            "severity": severity,
            "status": status,
            "requires_ceo_approval": requires_approval,
            "email_sent": False,
        }

        # Send email notification
        if requires_approval or severity in SEVERITY_THRESHOLDS["notify_ceo"]:
            self.email_service.notify_ceo_decision(result)
            decision.ceo_notified = True
            self.db.commit()
            result["email_sent"] = True

        return result

    def handle_ceo_email(self, subject: str, body: str, from_addr: str = None) -> Dict[str, Any]:
        """
        Process an incoming email from the CEO.
        Determines what they want, checks for missing info, and responds.
        """
        email_content = f"Subject: {subject}\n\n{body}" if subject else body
        parsed = self.email_service.simulate_ceo_email(email_content, from_addr)

        # Handle approvals/rejections for pending decisions
        if parsed["request_type"] == "approval":
            return self._handle_approval(email_content, True)
        elif parsed["request_type"] == "rejection":
            return self._handle_approval(email_content, False)

        # Check for missing information
        if not parsed["has_all_info"]:
            self.email_service.send_missing_info_request(
                parsed["from"], parsed["missing_fields"], email_content
            )
            return {
                "status": "missing_info",
                "missing_fields": parsed["missing_fields"],
                "message": "Requested additional information from CEO",
                "email_sent": True,
            }

        # Generate and send the requested stats
        stats = self._gather_stats(parsed["request_type"], email_content)
        self.email_service.send_stat_report(
            parsed["from"], stats, parsed["request_type"]
        )

        return {
            "status": "report_sent",
            "request_type": parsed["request_type"],
            "stats": stats,
            "email_sent": True,
        }

    def _handle_approval(self, content: str, approved: bool) -> Dict[str, Any]:
        """Handle CEO approval/rejection of a pending decision."""
        # Find the most recent pending decision that was sent to CEO
        pending = self.db.query(ChiefDecision).filter(
            ChiefDecision.status == "pending",
            ChiefDecision.ceo_notified == True
        ).order_by(ChiefDecision.created_at.desc()).first()

        if not pending:
            return {
                "status": "no_pending_decisions",
                "message": "No pending decisions found requiring approval.",
            }

        if approved:
            pending.status = "approved"
            pending.ceo_response = content
            pending.resolved_at = datetime.utcnow()
            action_desc = f"CEO approved decision: {pending.title}"
        else:
            pending.status = "rejected"
            pending.ceo_response = content
            pending.resolved_at = datetime.utcnow()
            action_desc = f"CEO rejected decision: {pending.title}"

        # Log the action
        action = AIAction(
            action_type="ceo_response",
            description=action_desc,
            reasoning=content,
            agent="chief",
            status="executed"
        )
        self.db.add(action)
        self.db.commit()

        return {
            "status": "approved" if approved else "rejected",
            "decision_id": pending.id,
            "decision_title": pending.title,
            "message": action_desc,
        }

    def _gather_stats(self, request_type: str, raw_content: str = "") -> Dict[str, Any]:
        """Gather organizational statistics based on request type."""
        if request_type == "overview":
            total_people = self.db.query(Person).count()
            total_messages = self.db.query(Message).count()
            total_knowledge = self.db.query(KnowledgeEntry).filter(
                KnowledgeEntry.status == "active"
            ).count()
            total_decisions = self.db.query(KnowledgeEntry).filter(
                KnowledgeEntry.category == "decision",
                KnowledgeEntry.status == "active"
            ).count()
            open_conflicts = self.db.query(Conflict).filter(
                Conflict.status.in_(["open", "reviewing"])
            ).count()
            total_actions = self.db.query(AIAction).count()

            channels = {}
            for msg in self.db.query(Message).all():
                channels[msg.channel] = channels.get(msg.channel, 0) + 1

            teams = self.db.query(Team).all()
            team_activity = []
            for t in teams:
                people_ids = [p.id for p in self.db.query(Person).filter(Person.team == t.name).all()]
                msg_count = self.db.query(Message).filter(
                    Message.sender_id.in_(people_ids)
                ).count() if people_ids else 0
                team_activity.append({"team": t.name, "messages": msg_count, "color": t.color})

            return {
                "total_people": total_people,
                "total_messages": total_messages,
                "total_knowledge": total_knowledge,
                "total_decisions": total_decisions,
                "open_conflicts": open_conflicts,
                "total_ai_actions": total_actions,
                "channel_distribution": channels,
                "team_activity": sorted(team_activity, key=lambda x: x["messages"], reverse=True),
            }

        elif request_type == "team":
            # Find mentioned team
            content_lower = raw_content.lower()
            teams = self.db.query(Team).all()
            target_team = None
            for t in teams:
                if t.name.lower() in content_lower:
                    target_team = t
                    break

            if not target_team:
                target_team = teams[0] if teams else None

            if target_team:
                people = self.db.query(Person).filter(Person.team == target_team.name).all()
                people_ids = [p.id for p in people]
                msg_count = self.db.query(Message).filter(
                    Message.sender_id.in_(people_ids)
                ).count() if people_ids else 0
                knowledge_count = self.db.query(KnowledgeEntry).filter(
                    KnowledgeEntry.created_by.in_(people_ids),
                    KnowledgeEntry.status == "active"
                ).count() if people_ids else 0

                return {
                    "team_name": target_team.name,
                    "member_count": len(people),
                    "messages_sent": msg_count,
                    "knowledge_created": knowledge_count,
                    "active_conflicts": 0,
                    "members": [{"name": p.name, "role": p.role} for p in people],
                }

            return {"error": "Team not found"}

        return {"summary": "Custom report — data gathering in progress"}

    # ─── Proactive Monitoring ────────────────────────────────

    def run_health_check(self) -> Dict[str, Any]:
        """
        Run a full organizational health check.
        Auto-creates decisions for any issues found.
        """
        situation = self.assess_situation()
        decisions_made = []

        for action in situation["recommended_actions"]:
            decision = self.make_decision(
                title=f"Auto-{action['type']}: {action['description'][:80]}",
                description=action["description"],
                category="operational",
                severity=action["priority"],
            )
            decisions_made.append(decision)

        return {
            "situation": situation,
            "decisions_made": decisions_made,
            "health_score": situation["health_score"],
        }

    def get_dashboard_data(self) -> Dict[str, Any]:
        """Get data for the Chief's command panel."""
        situation = self.assess_situation()

        # Recent decisions
        recent_decisions = self.db.query(ChiefDecision).order_by(
            ChiefDecision.created_at.desc()
        ).limit(10).all()

        # Recent emails
        recent_emails = self.db.query(EmailLog).order_by(
            EmailLog.created_at.desc()
        ).limit(10).all()

        # Team connections
        connections = self.db.query(TeamConnection).all()

        return {
            "situation": situation,
            "recent_decisions": [{
                "id": d.id, "title": d.title, "category": d.category,
                "severity": d.severity, "status": d.status,
                "requires_ceo_approval": d.requires_ceo_approval,
                "created_at": d.created_at.isoformat(),
            } for d in recent_decisions],
            "recent_emails": [{
                "id": e.id, "direction": e.direction, "subject": e.subject,
                "status": e.status, "from_addr": e.from_addr, "to_addr": e.to_addr,
                "created_at": e.created_at.isoformat(),
            } for e in recent_emails],
            "team_connections": [{
                "source": c.source_team, "target": c.target_team,
                "type": c.connection_type, "strength": c.strength,
                "message_count": c.message_count,
            } for c in connections],
        }
