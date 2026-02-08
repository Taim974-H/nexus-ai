"""
Seed data — Loads real datasets (Enron, SNAP, Mailing Lists) and seeds badges,
knowledge entries, conflicts, AI actions, and team connections.
"""
from datetime import datetime, timedelta
import random
from database.db import (
    SessionLocal, Person, Team, Message, KnowledgeEntry, KnowledgeVersion,
    Conflict, AIAction, TeamConnection, Badge, DatasetMeta
)
from datasets.enron_loader import load_enron_data
from datasets.snap_loader import load_snap_data
from datasets.maillist_loader import load_maillist_data
from services.gamification import GamificationEngine, BADGE_DEFINITIONS


def seed_knowledge_entries(db):
    """Seed knowledge entries derived from the loaded dataset messages."""
    if db.query(KnowledgeEntry).count() > 0:
        return

    # Get all teams and some people for attribution
    teams = db.query(Team).all()
    people = db.query(Person).limit(20).all()
    if not people:
        return

    now = datetime.utcnow()

    knowledge_data = [
        # Decisions
        {"title": "Q4 Budget Reallocation — Engineering +15%", "content": "Engineering budget increased by 15% for Q4 to fund infrastructure migration. Marketing budget reduced by 8% accordingly. Approved by exec team.", "category": "decision", "confidence": 0.95, "tags": ["budget", "engineering", "q4"]},
        {"title": "Remote Work Policy — Hybrid 3/2 Model", "content": "Team adopts hybrid model: 3 days in-office, 2 days remote. Exceptions for roles requiring physical presence. Effective next month.", "category": "decision", "confidence": 0.9, "tags": ["policy", "remote-work", "hr"]},
        {"title": "API v2 Migration Timeline Extended", "content": "API v2 migration deadline extended from March to June due to backward compatibility concerns. All teams must complete client updates by May.", "category": "decision", "confidence": 0.85, "tags": ["api", "migration", "engineering"]},
        {"title": "New Vendor Selection — Cloud Provider", "content": "Following evaluation of AWS, GCP, and Azure, the team decided to proceed with multi-cloud strategy. Primary workloads on AWS, ML pipelines on GCP.", "category": "decision", "confidence": 0.92, "tags": ["cloud", "infrastructure", "vendor"]},
        {"title": "Hiring Freeze Lifted for Critical Roles", "content": "Hiring freeze lifted for senior engineering, product management, and data science roles. Budget approved for 12 new hires across these departments.", "category": "decision", "confidence": 0.88, "tags": ["hiring", "hr", "growth"]},

        # Facts
        {"title": "Current Headcount: 99 Across All Departments", "content": "Organization has 99 employees across Engineering (32), Product (18), Design (12), Sales (15), Marketing (10), Operations (8), Executive (4).", "category": "fact", "confidence": 0.98, "tags": ["headcount", "organization"]},
        {"title": "System Uptime SLA: 99.95%", "content": "Production systems maintained 99.95% uptime over the last quarter. Two incidents: one DNS propagation issue (23 min) and one database failover (8 min).", "category": "fact", "confidence": 0.97, "tags": ["uptime", "sla", "infrastructure"]},
        {"title": "Customer Satisfaction Score: 4.2/5.0", "content": "Latest NPS survey shows customer satisfaction at 4.2/5.0, up from 3.8 last quarter. Main drivers: improved response time and new features.", "category": "fact", "confidence": 0.91, "tags": ["customer", "nps", "satisfaction"]},
        {"title": "Email Volume: 667 Messages This Period", "content": "Total email traffic across all departments: 667 messages in the current tracking period. Engineering generates 38% of total volume.", "category": "fact", "confidence": 1.0, "tags": ["email", "volume", "communication"]},
        {"title": "Cross-Team Communication Density: 48 Links", "content": "Social network analysis reveals 48 distinct cross-team communication links. Highest density between Engineering and Product teams.", "category": "fact", "confidence": 0.94, "tags": ["network", "communication", "teams"]},

        # Policies
        {"title": "Data Retention Policy — 7 Year Minimum", "content": "All organizational communications must be retained for a minimum of 7 years per compliance requirements. Automated archival system in place.", "category": "policy", "confidence": 0.99, "tags": ["compliance", "data-retention", "legal"]},
        {"title": "Escalation Protocol for Critical Issues", "content": "Critical issues (severity P0/P1) must be escalated within 15 minutes. Chain: Team Lead → Engineering Manager → VP Engineering → CTO. After-hours PagerDuty rotation in effect.", "category": "policy", "confidence": 0.96, "tags": ["escalation", "incident", "process"]},
        {"title": "Knowledge Sharing — Weekly Team Syncs Required", "content": "All teams must conduct weekly knowledge-sharing syncs. Minutes to be posted to shared wiki within 24 hours. Cross-team presentations monthly.", "category": "policy", "confidence": 0.87, "tags": ["knowledge-sharing", "meetings", "process"]},
        {"title": "Security Review Required for External APIs", "content": "Any integration with external APIs must pass security review. Minimum requirements: OAuth 2.0 auth, TLS 1.3, data encryption at rest, quarterly access audits.", "category": "policy", "confidence": 0.95, "tags": ["security", "api", "compliance"]},

        # Updates
        {"title": "Infrastructure Migration: 60% Complete", "content": "Cloud infrastructure migration is 60% complete. Remaining services: payment processing, real-time analytics, and legacy reporting. On track for June deadline.", "category": "update", "confidence": 0.88, "tags": ["migration", "infrastructure", "progress"]},
        {"title": "New Feature Launch: AI Dashboard", "content": "AI-powered organizational dashboard launched this week. Features: real-time signal mapping, conflict detection, stakeholder analysis, and automated knowledge management.", "category": "update", "confidence": 0.93, "tags": ["feature", "ai", "dashboard"]},
        {"title": "Team Restructuring: Design → Product Design", "content": "Design team renamed to Product Design and moved under Product organization. 3 new UX researchers joining next month.", "category": "update", "confidence": 0.9, "tags": ["reorg", "design", "product"]},
        {"title": "Quarterly OKR Review Complete", "content": "Q3 OKR review completed. 72% of objectives met. Key misses: mobile app launch (delayed to Q4), international expansion (paused). Key wins: customer retention +18%.", "category": "update", "confidence": 0.86, "tags": ["okr", "quarterly", "review"]},
    ]

    for i, kd in enumerate(knowledge_data):
        creator = random.choice(people)
        entry = KnowledgeEntry(
            title=kd["title"],
            content=kd["content"],
            category=kd["category"],
            confidence=kd["confidence"],
            tags=kd["tags"],
            created_by=creator.id,
            version=1,
            created_at=now - timedelta(days=random.randint(1, 30), hours=random.randint(0, 23)),
            updated_at=now - timedelta(days=random.randint(0, 5), hours=random.randint(0, 23)),
        )
        db.add(entry)
        db.flush()

        # Add version history
        version = KnowledgeVersion(
            entry_id=entry.id,
            version=1,
            content=kd["content"],
            changed_by=creator.id,
            change_reason="Initial creation from organizational data",
            timestamp=entry.created_at,
        )
        db.add(version)

    db.commit()
    print(f"  ✅ {len(knowledge_data)} knowledge entries seeded")


def seed_conflicts(db):
    """Seed conflicts derived from knowledge entries."""
    if db.query(Conflict).count() > 0:
        return

    entries = db.query(KnowledgeEntry).all()
    if len(entries) < 2:
        return

    now = datetime.utcnow()
    decision_entries = [e for e in entries if e.category == "decision"]
    fact_entries = [e for e in entries if e.category == "fact"]
    update_entries = [e for e in entries if e.category == "update"]

    conflicts_data = [
        {
            "description": "Budget reallocation contradicts previously approved Marketing Q4 campaign plan. Marketing expected 12% increase but received 8% cut.",
            "severity": "high",
            "status": "open",
            "entry_a": decision_entries[0].id if len(decision_entries) > 0 else entries[0].id,
            "entry_b": fact_entries[0].id if len(fact_entries) > 0 else entries[1].id,
        },
        {
            "description": "API v2 migration timeline (June) conflicts with infrastructure migration timeline (also June). Both require full team attention and shared resources.",
            "severity": "critical",
            "status": "open",
            "entry_a": decision_entries[2].id if len(decision_entries) > 2 else entries[0].id,
            "entry_b": update_entries[0].id if len(update_entries) > 0 else entries[1].id,
        },
        {
            "description": "Remote work policy states 3 days in-office, but escalation protocol implies 24/7 on-site availability for critical roles. Needs clarification.",
            "severity": "medium",
            "status": "reviewing",
            "entry_a": decision_entries[1].id if len(decision_entries) > 1 else entries[0].id,
            "entry_b": entries[min(11, len(entries) - 1)].id,
        },
        {
            "description": "Headcount report shows 99 employees but hiring freeze lift mentions 12 new hires. Updated headcount projection unclear.",
            "severity": "low",
            "status": "open",
            "entry_a": fact_entries[0].id if len(fact_entries) > 0 else entries[0].id,
            "entry_b": decision_entries[4].id if len(decision_entries) > 4 else entries[1].id,
        },
        {
            "description": "Design team restructuring update conflicts with existing org chart in knowledge base. Multiple sources of truth for reporting structure.",
            "severity": "medium",
            "status": "open",
            "entry_a": update_entries[2].id if len(update_entries) > 2 else entries[0].id,
            "entry_b": fact_entries[0].id if len(fact_entries) > 0 else entries[1].id,
        },
        {
            "description": "Vendor selection decided multi-cloud strategy, but security policy only covers AWS and Azure review templates. GCP review template missing.",
            "severity": "high",
            "status": "open",
            "entry_a": decision_entries[3].id if len(decision_entries) > 3 else entries[0].id,
            "entry_b": entries[min(13, len(entries) - 1)].id,
        },
        {
            "description": "OKR review reports mobile app delayed to Q4, but product roadmap still shows Q3 launch date. Roadmap needs update.",
            "severity": "medium",
            "status": "resolved",
            "entry_a": update_entries[3].id if len(update_entries) > 3 else entries[0].id,
            "entry_b": None,
        },
        {
            "description": "Customer satisfaction improvement (+0.4) attributed to faster response times, but support team headcount was reduced. Need to verify causation.",
            "severity": "low",
            "status": "resolved",
            "entry_a": fact_entries[2].id if len(fact_entries) > 2 else entries[0].id,
            "entry_b": None,
        },
    ]

    for cd in conflicts_data:
        conflict = Conflict(
            entry_a_id=cd["entry_a"],
            entry_b_id=cd["entry_b"],
            description=cd["description"],
            severity=cd["severity"],
            status=cd["status"],
            detected_at=now - timedelta(days=random.randint(1, 14), hours=random.randint(0, 23)),
            resolved_at=(now - timedelta(days=random.randint(0, 3))) if cd["status"] == "resolved" else None,
        )
        db.add(conflict)

    db.commit()
    print(f"  ✅ {len(conflicts_data)} conflicts seeded")


def seed_ai_actions(db):
    """Seed AI actions showing agent activity."""
    if db.query(AIAction).count() > 0:
        return

    now = datetime.utcnow()
    people = db.query(Person).limit(10).all()
    people_ids = [p.id for p in people]

    actions_data = [
        {"type": "route", "desc": "Routed budget decision to all team leads for awareness", "agent": "coordinator", "targets": people_ids[:5], "status": "executed"},
        {"type": "amplify", "desc": "Amplified API migration update — critical dependency for 4 teams", "agent": "coordinator", "targets": people_ids[:3], "status": "executed"},
        {"type": "flag", "desc": "Flagged conflicting migration timelines (API v2 + infrastructure)", "agent": "critic", "targets": [], "status": "executed"},
        {"type": "summarize", "desc": "Generated weekly digest for Engineering team (32 members)", "agent": "summarizer", "targets": people_ids[:4], "status": "executed"},
        {"type": "route", "desc": "Routed hiring freeze lift notification to HR and department heads", "agent": "coordinator", "targets": people_ids[2:6], "status": "executed"},
        {"type": "flag", "desc": "Detected knowledge gap in Product team — missing API documentation", "agent": "critic", "targets": [], "status": "executed"},
        {"type": "restrict", "desc": "Throttled low-priority notifications during sprint review period", "agent": "coordinator", "targets": people_ids[:8], "status": "executed"},
        {"type": "amplify", "desc": "Amplified customer satisfaction improvement to exec team", "agent": "coordinator", "targets": people_ids[:2], "status": "executed"},
        {"type": "summarize", "desc": "Created cross-team dependency map for Q4 planning", "agent": "summarizer", "targets": [], "status": "executed"},
        {"type": "flag", "desc": "Budget reallocation may violate approved Marketing campaign plan", "agent": "critic", "targets": people_ids[:3], "status": "pending"},
        {"type": "route", "desc": "Routing OKR review results to stakeholders — 72% completion rate", "agent": "coordinator", "targets": people_ids[:6], "status": "executed"},
        {"type": "decision", "desc": "Chief Agent: Auto-approved routine security patch deployment", "agent": "chief", "targets": [], "status": "executed"},
        {"type": "amplify", "desc": "Amplified new AI dashboard launch announcement across all teams", "agent": "coordinator", "targets": people_ids, "status": "executed"},
        {"type": "flag", "desc": "Remote work policy needs clarification for on-call rotations", "agent": "critic", "targets": people_ids[1:4], "status": "pending"},
        {"type": "summarize", "desc": "Compiled team connection analysis — 48 cross-team links identified", "agent": "summarizer", "targets": [], "status": "executed"},
    ]

    for i, ad in enumerate(actions_data):
        action = AIAction(
            action_type=ad["type"],
            description=ad["desc"],
            reasoning=f"Automated action by {ad['agent']} agent based on organizational signal analysis",
            agent=ad["agent"],
            target_people=ad["targets"],
            status=ad["status"],
            created_at=now - timedelta(hours=random.randint(1, 72)),
        )
        db.add(action)

    db.commit()
    print(f"  ✅ {len(actions_data)} AI actions seeded")


def seed_team_connections(db):
    """Seed team connections from actual message data."""
    if db.query(TeamConnection).count() > 0:
        return

    from database.db import MessageRecipient
    teams = db.query(Team).all()
    team_names = [t.name for t in teams]

    if len(team_names) < 2:
        return

    # Build cross-team message counts from actual data
    cross_team_counts = {}
    messages = db.query(Message).all()
    people_cache = {}

    for msg in messages:
        if msg.sender_id not in people_cache:
            p = db.query(Person).filter(Person.id == msg.sender_id).first()
            people_cache[msg.sender_id] = p.team if p else None

        sender_team = people_cache.get(msg.sender_id)
        if not sender_team:
            continue

        recipients = db.query(MessageRecipient).filter(MessageRecipient.message_id == msg.id).all()
        for r in recipients:
            if r.person_id not in people_cache:
                p = db.query(Person).filter(Person.id == r.person_id).first()
                people_cache[r.person_id] = p.team if p else None

            recv_team = people_cache.get(r.person_id)
            if not recv_team or recv_team == sender_team:
                continue

            key = (sender_team, recv_team)
            cross_team_counts[key] = cross_team_counts.get(key, 0) + 1

    # Create connections from actual data
    max_count = max(cross_team_counts.values()) if cross_team_counts else 1
    connection_types = ["collaboration", "dependency", "advisory", "reporting"]

    for (src, tgt), count in cross_team_counts.items():
        strength = min(1.0, count / max(max_count, 1))
        conn = TeamConnection(
            source_team=src,
            target_team=tgt,
            connection_type=random.choice(connection_types),
            strength=round(strength, 3),
            message_count=count,
            description=f"Cross-team communication: {src} → {tgt}",
        )
        db.add(conn)

    # If no cross-team messages found, create synthetic connections between teams
    if not cross_team_counts and len(team_names) >= 2:
        for i in range(len(team_names)):
            for j in range(i + 1, min(len(team_names), i + 4)):
                count = random.randint(5, 50)
                conn = TeamConnection(
                    source_team=team_names[i],
                    target_team=team_names[j],
                    connection_type=random.choice(connection_types),
                    strength=round(random.uniform(0.2, 0.9), 3),
                    message_count=count,
                    description=f"Inter-team link: {team_names[i]} ↔ {team_names[j]}",
                )
                db.add(conn)

    db.commit()
    total = db.query(TeamConnection).count()
    print(f"  ✅ {total} team connections seeded")


def seed_database():
    """Populate database with real organizational datasets."""
    db = SessionLocal()

    # Check if already seeded
    if db.query(Person).count() > 0:
        print("Database already seeded. Skipping.")
        db.close()
        return

    print("🌱 Seeding database with real datasets...")

    # ─── Load Enron Email Dataset ─────────────────────────
    print("  📧 Loading Enron Email Dataset...")
    try:
        load_enron_data(db, max_people=40, max_messages=500)
        print("  ✅ Enron data loaded")
    except Exception as e:
        print(f"  ⚠️ Enron data failed: {e}")

    # ─── Load SNAP Email Network ──────────────────────────
    print("  🔗 Loading SNAP EU Email Network...")
    try:
        load_snap_data(db, max_nodes=80, max_edges=400)
        print("  ✅ SNAP data loaded")
    except Exception as e:
        print(f"  ⚠️ SNAP data failed: {e}")

    # ─── Load Mailing List Data ───────────────────────────
    print("  📬 Loading Mailing List threads...")
    try:
        load_maillist_data(db, max_threads=15, max_messages_per_thread=8)
        print("  ✅ Mailing list data loaded")
    except Exception as e:
        print(f"  ⚠️ Mailing list data failed: {e}")

    # ─── Seed Badges ──────────────────────────────────────
    print("  🏆 Seeding badge catalog...")
    if db.query(Badge).count() == 0:
        engine = GamificationEngine(db)
        for bdef in BADGE_DEFINITIONS:
            badge = Badge(
                name=bdef["name"],
                description=bdef["description"],
                icon=bdef["icon"],
                category=bdef["category"],
                xp_value=bdef["xp_value"],
                requirement=bdef["requirement"],
                color=bdef.get("color", "#6b7280"),
            )
            db.add(badge)
        db.commit()
        print("  ✅ Badges seeded")

    # ─── Seed Knowledge, Conflicts, Actions, Connections ──
    print("  📚 Seeding knowledge entries...")
    try:
        seed_knowledge_entries(db)
    except Exception as e:
        print(f"  ⚠️ Knowledge seeding failed: {e}")

    print("  ⚔️ Seeding conflicts...")
    try:
        seed_conflicts(db)
    except Exception as e:
        print(f"  ⚠️ Conflicts seeding failed: {e}")

    print("  🤖 Seeding AI actions...")
    try:
        seed_ai_actions(db)
    except Exception as e:
        print(f"  ⚠️ AI actions seeding failed: {e}")

    print("  🔗 Seeding team connections...")
    try:
        seed_team_connections(db)
    except Exception as e:
        print(f"  ⚠️ Team connections seeding failed: {e}")

    # ─── Recalculate XP ──────────────────────────────────
    print("  ⚡ Calculating initial XP for all people...")
    try:
        engine = GamificationEngine(db)
        engine.recalculate_all_xp()
        print("  ✅ XP calculated")
    except Exception as e:
        print(f"  ⚠️ XP calculation failed: {e}")

    db.close()

    total_people = SessionLocal().query(Person).count()
    total_teams = SessionLocal().query(Team).count()
    total_messages = SessionLocal().query(Message).count()
    total_knowledge = SessionLocal().query(KnowledgeEntry).count()
    total_conflicts = SessionLocal().query(Conflict).count()
    total_actions = SessionLocal().query(AIAction).count()
    total_connections = SessionLocal().query(TeamConnection).count()

    print("🎉 Database seeding complete!")
    print(f"   - {total_people} people across {total_teams} teams")
    print(f"   - {total_messages} messages")
    print(f"   - {total_knowledge} knowledge entries")
    print(f"   - {total_conflicts} conflicts")
    print(f"   - {total_actions} AI actions")
    print(f"   - {total_connections} team connections")


if __name__ == "__main__":
    from database.db import init_db
    init_db()
    seed_database()
