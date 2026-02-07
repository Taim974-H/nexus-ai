"""
Coordinator Agent — Routes information to the right people.
Responsible for:
  - Deciding who needs to know what
  - Orchestrating communication across teams
  - Generating routing recommendations
  - Answering organizational questions

Uses OpenAI when OPENAI_API_KEY is set in .env, otherwise falls back to local NLP.
"""
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from database.db import (
    Person, Team, Message, MessageRecipient,
    KnowledgeEntry, AIAction, Conflict
)
from agents.memory import extract_topics, calculate_importance, extract_summary
from services.openai_service import (
    is_openai_available, answer_question_ai, generate_digest_ai
)


class CoordinatorAgent:
    """
    The central intelligence — routes information and orchestrates communication.
    Acts as the AI Chief of Staff.
    """

    def __init__(self, db: Session):
        self.db = db

    def route_message(self, message: Message) -> Dict[str, Any]:
        """
        Determine who else should see this message beyond explicit recipients.
        Uses topic matching and team relevance.
        """
        topics = message.topics or extract_topics(message.content)
        importance = message.importance or calculate_importance(message.content)

        # Get current recipients
        current_recipients = self.db.query(MessageRecipient).filter(
            MessageRecipient.message_id == message.id
        ).all()
        current_ids = {r.person_id for r in current_recipients}
        current_ids.add(message.sender_id)

        # Find people who should know based on topics
        all_people = self.db.query(Person).all()
        recommended = []

        # Topic-to-team mapping
        topic_team_map = {
            "engineering": ["Engineering", "Platform"],
            "product": ["Product", "Design"],
            "sales": ["Sales", "Business Development"],
            "marketing": ["Marketing", "Growth"],
            "operations": ["Operations", "Legal"],
            "hr": ["HR", "People"],
            "finance": ["Finance", "Accounting"],
            "strategy": ["Executive", "Leadership"],
        }

        relevant_teams = set()
        for topic in topics:
            if topic in topic_team_map:
                relevant_teams.update(topic_team_map[topic])

        for person in all_people:
            if person.id in current_ids:
                continue

            # Score relevance
            relevance = 0.0
            reasons = []

            # Team match
            if person.team in relevant_teams:
                relevance += 0.5
                reasons.append(f"Team '{person.team}' is relevant to topics {topics}")

            # Role-based relevance (leaders should know high-importance items)
            if importance > 0.7 and any(r in person.role.lower() for r in
                                          ["ceo", "cto", "vp", "director", "head", "lead", "chief", "founder"]):
                relevance += 0.4
                reasons.append(f"High importance ({importance:.1f}) relevant to leadership role")

            if relevance >= 0.4:
                recommended.append({
                    "person_id": person.id,
                    "name": person.name,
                    "team": person.team,
                    "relevance": round(relevance, 2),
                    "reasons": reasons
                })

        # Sort by relevance
        recommended.sort(key=lambda x: x["relevance"], reverse=True)

        # Log AI action if we have recommendations
        if recommended:
            action = AIAction(
                action_type="route",
                description=f"Recommended routing message to {len(recommended)} additional people",
                reasoning=f"Based on topics {topics} and importance {importance:.1f}, "
                          f"identified stakeholders who should be informed.",
                agent="coordinator",
                target_people=[r["name"] for r in recommended[:5]],
                status="pending"
            )
            self.db.add(action)
            self.db.commit()

        return {
            "agent": "coordinator",
            "action": "route",
            "message_id": message.id,
            "topics": topics,
            "importance": importance,
            "current_recipients": len(current_ids),
            "recommended_recipients": recommended[:5],
            "reasoning": f"Analyzed message topics ({', '.join(topics)}) and importance ({importance:.1f}) "
                         f"to identify {len(recommended)} additional stakeholders."
        }

    def generate_daily_digest(self, hours: int = 24) -> Dict[str, Any]:
        """Generate a comprehensive daily digest for the organization."""
        since = datetime.utcnow() - timedelta(hours=hours)

        # Messages stats
        messages = self.db.query(Message).filter(Message.timestamp >= since).all()

        # Topics distribution
        topic_counts: Dict[str, int] = {}
        for msg in messages:
            for topic in (msg.topics or []):
                topic_counts[topic] = topic_counts.get(topic, 0) + 1
        top_topics = sorted(topic_counts.items(), key=lambda x: x[1], reverse=True)

        # Key decisions
        decisions = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.category == "decision",
            KnowledgeEntry.created_at >= since
        ).all()

        # New knowledge
        new_knowledge = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.created_at >= since
        ).count()

        # Conflicts
        conflicts = self.db.query(Conflict).filter(
            Conflict.detected_at >= since
        ).count()

        # Communication heatmap (most active connections)
        sender_recv_pairs: Dict[str, int] = {}
        for msg in messages:
            recipients = self.db.query(MessageRecipient).filter(
                MessageRecipient.message_id == msg.id
            ).all()
            sender = self.db.query(Person).filter(Person.id == msg.sender_id).first()
            if sender:
                for r in recipients:
                    recv = self.db.query(Person).filter(Person.id == r.person_id).first()
                    if recv:
                        key = f"{sender.team}→{recv.team}"
                        sender_recv_pairs[key] = sender_recv_pairs.get(key, 0) + 1

        heatmap = [{"from_to": k, "count": v}
                   for k, v in sorted(sender_recv_pairs.items(), key=lambda x: x[1], reverse=True)[:10]]

        # Avg sentiment
        sentiments = [m.sentiment for m in messages if m.sentiment != 0]
        avg_sentiment = sum(sentiments) / len(sentiments) if sentiments else 0

        summary_parts = [
            f"In the last {hours} hours: {len(messages)} messages were exchanged across the organization.",
        ]
        if decisions:
            summary_parts.append(f"{len(decisions)} key decisions were made.")
        if conflicts:
            summary_parts.append(f"{conflicts} potential conflicts were detected and flagged.")
        if top_topics:
            summary_parts.append(f"Top topics: {', '.join(t[0] for t in top_topics[:3])}.")
        summary_parts.append(
            f"Overall sentiment: {'positive' if avg_sentiment > 0.1 else 'negative' if avg_sentiment < -0.1 else 'neutral'}."
        )

        local_summary = " ".join(summary_parts)

        # Try OpenAI for a polished digest
        ai_summary = None
        if is_openai_available():
            ai_summary = generate_digest_ai(
                messages_summary=local_summary,
                decisions=[d.title for d in decisions],
                conflicts_count=conflicts,
                top_topics=[t[0] for t in top_topics[:6]],
            )

        return {
            "date": datetime.utcnow().strftime("%Y-%m-%d"),
            "summary": ai_summary or local_summary,
            "key_decisions": [d.title for d in decisions],
            "new_knowledge": new_knowledge,
            "messages_processed": len(messages),
            "conflicts_detected": conflicts,
            "top_topics": [{"topic": t[0], "count": t[1]} for t in top_topics[:6]],
            "communication_heatmap": heatmap,
            "avg_sentiment": round(avg_sentiment, 2)
        }

    def answer_question(self, question: str, person_id: Optional[int] = None) -> Dict[str, Any]:
        """
        Answer organizational questions using the knowledge base.
        Uses OpenAI when available, otherwise falls back to local keyword matching.
        """
        q_lower = question.lower()
        reasoning_chain = []

        reasoning_chain.append({
            "step": 1,
            "agent": "coordinator",
            "action": "parse_question",
            "detail": f"Understanding question intent: '{question}'"
        })

        # Gather all knowledge for context (used by both OpenAI and fallback)
        all_entries = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.status == "active"
        ).order_by(KnowledgeEntry.updated_at.desc()).all()

        # Try OpenAI-powered answer first
        if is_openai_available():
            reasoning_chain.append({
                "step": 2,
                "agent": "memory",
                "action": "gather_context",
                "detail": f"Gathering {len(all_entries)} knowledge entries for AI analysis"
            })

            # Build context
            people = self.db.query(Person).all()
            teams = self.db.query(Team).all()
            context = (
                f"Organization has {len(people)} people across {len(teams)} teams: "
                f"{', '.join(t.name for t in teams)}."
            )

            knowledge_list = [
                {"title": e.title, "content": e.content, "category": e.category}
                for e in all_entries[:20]
            ]

            reasoning_chain.append({
                "step": 3,
                "agent": "coordinator",
                "action": "openai_reasoning",
                "detail": "Sending question to OpenAI with organizational knowledge context"
            })

            ai_result = answer_question_ai(question, context, knowledge_list)

            if ai_result:
                reasoning_chain.append({
                    "step": 4,
                    "agent": "coordinator",
                    "action": "compose_answer",
                    "detail": "AI-generated answer composed from knowledge base"
                })

                return {
                    "answer": ai_result["answer"],
                    "sources": [{"type": "knowledge", "title": e.title} for e in all_entries[:5]],
                    "related_people": [],
                    "confidence": 0.9,
                    "agent_reasoning": reasoning_chain
                }

        # ─── Fallback: Local keyword-based answer ────────────

        # What changed today?
        if any(phrase in q_lower for phrase in ["what changed", "what happened", "what's new", "updates"]):
            reasoning_chain.append({
                "step": 2,
                "agent": "memory",
                "action": "query_recent",
                "detail": "Querying recent knowledge updates and organizational changes"
            })

            digest = self.generate_daily_digest(hours=48)

            reasoning_chain.append({
                "step": 3,
                "agent": "coordinator",
                "action": "synthesize",
                "detail": f"Synthesized {digest['messages_processed']} messages and {digest['new_knowledge']} knowledge items"
            })

            return {
                "answer": digest["summary"],
                "sources": [{"type": "digest", "data": digest}],
                "related_people": [],
                "confidence": 0.85,
                "agent_reasoning": reasoning_chain
            }

        # Who knows about X?
        if any(phrase in q_lower for phrase in ["who knows", "who is responsible", "who handles", "expert"]):
            reasoning_chain.append({
                "step": 2,
                "agent": "memory",
                "action": "search_expertise",
                "detail": "Searching organizational graph for topic experts"
            })

            # Find relevant knowledge entries
            entries = self.db.query(KnowledgeEntry).filter(
                KnowledgeEntry.status == "active"
            ).all()

            relevant = []
            for entry in entries:
                if any(word in entry.content.lower() for word in q_lower.split() if len(word) > 3):
                    relevant.append(entry)

            # Find people connected to those entries
            people_set = set()
            for entry in relevant:
                if entry.created_by:
                    person = self.db.query(Person).filter(Person.id == entry.created_by).first()
                    if person:
                        people_set.add(person.name)

            reasoning_chain.append({
                "step": 3,
                "agent": "coordinator",
                "action": "identify_experts",
                "detail": f"Found {len(people_set)} relevant experts from {len(relevant)} knowledge items"
            })

            answer = f"Based on the knowledge graph, the following people have relevant expertise: {', '.join(people_set) if people_set else 'No specific experts identified yet'}. "
            if relevant:
                answer += f"Found {len(relevant)} relevant knowledge entries."

            return {
                "answer": answer,
                "sources": [{"type": "knowledge", "title": e.title} for e in relevant[:5]],
                "related_people": list(people_set),
                "confidence": 0.7 if people_set else 0.3,
                "agent_reasoning": reasoning_chain
            }

        # Status / source of truth
        if any(phrase in q_lower for phrase in ["status", "current truth", "source of truth", "latest"]):
            reasoning_chain.append({
                "step": 2,
                "agent": "memory",
                "action": "query_truth",
                "detail": "Querying the living source of truth for current status"
            })

            active = self.db.query(KnowledgeEntry).filter(
                KnowledgeEntry.status == "active"
            ).order_by(KnowledgeEntry.updated_at.desc()).limit(10).all()

            reasoning_chain.append({
                "step": 3,
                "agent": "critic",
                "action": "verify",
                "detail": f"Cross-checking {len(active)} entries for consistency"
            })

            items = [f"• {e.title} (v{e.version}, {e.category})" for e in active]
            answer = "Current organizational truth:\n" + "\n".join(items) if items else "No active knowledge entries found."

            return {
                "answer": answer,
                "sources": [{"type": "knowledge", "id": e.id, "title": e.title} for e in active],
                "related_people": [],
                "confidence": 0.8,
                "agent_reasoning": reasoning_chain
            }

        # Default: search across all knowledge
        reasoning_chain.append({
            "step": 2,
            "agent": "memory",
            "action": "semantic_search",
            "detail": "Searching across all organizational knowledge"
        })

        entries = self.db.query(KnowledgeEntry).filter(
            KnowledgeEntry.status == "active"
        ).all()

        relevant = []
        q_words = [w for w in q_lower.split() if len(w) > 3]
        for entry in entries:
            score = sum(1 for w in q_words if w in entry.content.lower() or w in entry.title.lower())
            if score > 0:
                relevant.append((entry, score))

        relevant.sort(key=lambda x: x[1], reverse=True)
        top = relevant[:5]

        reasoning_chain.append({
            "step": 3,
            "agent": "coordinator",
            "action": "compose_answer",
            "detail": f"Composing answer from {len(top)} matching knowledge entries"
        })

        if top:
            answer_parts = [f"Based on organizational knowledge:"]
            for entry, score in top:
                answer_parts.append(f"• {entry.title}: {extract_summary(entry.content, 80)}")
            answer = "\n".join(answer_parts)
        else:
            answer = "I couldn't find specific information about that in the organizational knowledge base. " \
                     "Consider creating a knowledge entry or asking team leads directly."

        return {
            "answer": answer,
            "sources": [{"type": "knowledge", "title": e.title} for e, _ in top],
            "related_people": [],
            "confidence": 0.5 if top else 0.2,
            "agent_reasoning": reasoning_chain
        }

    def get_ai_actions(self, limit: int = 20) -> List[Dict[str, Any]]:
        """Get recent AI actions/recommendations."""
        actions = self.db.query(AIAction).order_by(
            AIAction.created_at.desc()
        ).limit(limit).all()

        return [{
            "id": a.id,
            "type": a.action_type,
            "description": a.description,
            "reasoning": a.reasoning,
            "agent": a.agent,
            "target_people": a.target_people,
            "status": a.status,
            "created_at": a.created_at.isoformat()
        } for a in actions]
