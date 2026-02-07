"""
Seed data — Generates realistic demo data simulating a tech startup's communication.
"""
from datetime import datetime, timedelta
import random
from database.db import SessionLocal, Person, Team, Message, MessageRecipient, KnowledgeEntry, KnowledgeVersion, Conflict, AIAction


def seed_database():
    """Populate database with realistic organizational data."""
    db = SessionLocal()

    # Check if already seeded
    if db.query(Person).count() > 0:
        print("Database already seeded. Skipping.")
        db.close()
        return

    print("🌱 Seeding database...")

    # ─── Teams ────────────────────────────────────────────

    teams_data = [
        ("Engineering", "Core engineering team building the product", "#3b82f6"),
        ("Product", "Product management and strategy", "#8b5cf6"),
        ("Design", "UX/UI and design team", "#ec4899"),
        ("Sales", "Sales and business development", "#10b981"),
        ("Marketing", "Growth and marketing team", "#f59e0b"),
        ("Operations", "Operations and infrastructure", "#6b7280"),
        ("Executive", "Leadership and C-suite", "#f97316"),
    ]

    teams = []
    for name, desc, color in teams_data:
        t = Team(name=name, description=desc, color=color)
        db.add(t)
        teams.append(t)
    db.flush()

    # ─── People ───────────────────────────────────────────

    people_data = [
        ("Alex Chen", "alex@nexus.ai", "CEO", "Executive", "#f97316"),
        ("Sarah Kim", "sarah@nexus.ai", "CTO", "Executive", "#f97316"),
        ("Marcus Johnson", "marcus@nexus.ai", "VP Engineering", "Engineering", "#3b82f6"),
        ("Emma Wilson", "emma@nexus.ai", "Senior Engineer", "Engineering", "#3b82f6"),
        ("David Park", "david@nexus.ai", "Backend Engineer", "Engineering", "#3b82f6"),
        ("Lisa Zhang", "lisa@nexus.ai", "Frontend Engineer", "Engineering", "#3b82f6"),
        ("James Rivera", "james@nexus.ai", "Head of Product", "Product", "#8b5cf6"),
        ("Nina Patel", "nina@nexus.ai", "Product Manager", "Product", "#8b5cf6"),
        ("Tom Anderson", "tom@nexus.ai", "Lead Designer", "Design", "#ec4899"),
        ("Rachel Green", "rachel@nexus.ai", "UX Researcher", "Design", "#ec4899"),
        ("Mike Torres", "mike@nexus.ai", "Head of Sales", "Sales", "#10b981"),
        ("Amy Foster", "amy@nexus.ai", "Account Executive", "Sales", "#10b981"),
        ("Chris Lee", "chris@nexus.ai", "Marketing Director", "Marketing", "#f59e0b"),
        ("Diana Russo", "diana@nexus.ai", "Content Strategist", "Marketing", "#f59e0b"),
        ("Kevin O'Brien", "kevin@nexus.ai", "Head of Operations", "Operations", "#6b7280"),
    ]

    people = []
    for name, email, role, team, color in people_data:
        p = Person(name=name, email=email, role=role, team=team, avatar_color=color)
        db.add(p)
        people.append(p)
    db.flush()

    # ─── Messages (simulating ~2 days of communication) ──

    now = datetime.utcnow()
    messages_data = [
        # Engineering discussions
        (2, [3, 4, 5], "email", "Sprint Planning Update",
         "We've decided to prioritize the API refactoring for this sprint. The current architecture won't scale for the enterprise launch. Action items: David handles the database migration, Lisa updates the frontend SDK, and I'll work on the authentication layer. Deadline is end of week.",
         now - timedelta(hours=20)),

        (3, [1, 2], "email", "Architecture Decision",
         "After evaluating options, we've approved moving to a microservices architecture. This will increase our deployment complexity but give us much better scalability. We've finalized the design doc and it's ready for review.",
         now - timedelta(hours=18)),

        (4, [2, 3], "slack", "Database Performance",
         "Found a critical bug in the query optimizer. Current response times are 3x slower than expected. Working on a fix. This is urgent and needs immediate attention from the team.",
         now - timedelta(hours=16)),

        (5, [3, 4, 8], "slack", "Frontend SDK Progress",
         "Good progress on the frontend SDK. Completed the authentication module and started on the data visualization components. Should have a working prototype by Thursday.",
         now - timedelta(hours=14)),

        # Product discussions
        (6, [7, 0], "email", "Q2 Roadmap Proposal",
         "Here's the proposed Q2 roadmap. Key priorities: 1) Enterprise dashboard launch, 2) API v2 release, 3) Mobile app MVP. We need to align with engineering on timelines. I've scheduled a review meeting for tomorrow.",
         now - timedelta(hours=17)),

        (7, [6, 8, 0], "meeting", "Product Strategy Session",
         "We agreed on the following product strategy: focus on enterprise users first, then expand to mid-market. The MVP should include real-time analytics and team management features. This is our confirmed direction going forward.",
         now - timedelta(hours=15)),

        (7, [3, 5, 0], "email", "Feature Requirements",
         "Updated feature requirements for the enterprise dashboard. Key requirements: role-based access control, audit logging, SSO integration, and custom reporting. These specs should guide the sprint planning.",
         now - timedelta(hours=13)),

        # Sales/BD discussions
        (10, [0, 11], "email", "Q1 Pipeline Review",
         "Our Q1 pipeline is looking strong. Revenue target: $500K, current pipeline: $750K. Three deals in final stages. Key risk: the enterprise deal with Acme Corp depends on our SSO feature shipping on time.",
         now - timedelta(hours=19)),

        (11, [10, 0], "email", "Client Feedback - Acme Corp",
         "Met with Acme Corp today. They love the product but have concerns about scalability. They want to see 10,000 concurrent users supported before signing. We need engineering to confirm our capacity.",
         now - timedelta(hours=12)),

        # Marketing
        (12, [13, 0], "email", "Product Launch Campaign",
         "Planning the product launch campaign for Q2. Key channels: content marketing, developer relations, and targeted LinkedIn ads. Budget request: $50K. We need approval from leadership before proceeding.",
         now - timedelta(hours=11)),

        (13, [12, 6], "slack", "Content Strategy Update",
         "Completed the content calendar for next month. Publishing cadence: 2 blog posts per week, 1 case study, and bi-weekly newsletters. Focus topics: AI in enterprise, data analytics, and team collaboration.",
         now - timedelta(hours=10)),

        # Cross-team communication
        (0, [1, 6, 10, 12, 14], "email", "All-Hands Summary",
         "Team, here's the summary from today's all-hands meeting. We decided on three company priorities for this quarter: 1) Ship enterprise features, 2) Close 5 enterprise deals, 3) Grow the team by 30%. These are confirmed and final.",
         now - timedelta(hours=9)),

        (1, [0, 2, 6], "email", "Technical Vision Update",
         "I've updated our technical vision document. Key change: we will use AI-powered analytics as our core differentiator instead of manual reporting. This represents a pivot from our previous strategy of competing on features alone.",
         now - timedelta(hours=8)),

        # Operations
        (14, [0, 1], "email", "Operations Report",
         "Monthly ops report: infrastructure costs are up 20% due to scaling. We need to review our cloud spending. Current burn rate puts us at 14 months runway. Recommendation: optimize before hiring more.",
         now - timedelta(hours=7)),

        (14, [2, 3], "slack", "Server Capacity",
         "Good news: we've successfully scaled our infrastructure to handle 15,000 concurrent users. Load testing passed across all regions. This should address the client concerns that sales raised.",
         now - timedelta(hours=6)),

        # Design
        (8, [7, 5], "slack", "Dashboard Mockups",
         "New dashboard mockups are ready for review. I've incorporated the feedback from user research. Key changes: simplified navigation, added real-time notifications panel, and redesigned the analytics view.",
         now - timedelta(hours=5)),

        (9, [8, 7], "email", "User Research Findings",
         "Completed 12 user interviews this week. Key finding: users want less overwhelming dashboards with customizable views. Current design has too many features visible at once. Recommendation: progressive disclosure pattern.",
         now - timedelta(hours=4)),

        # Conflicting information (for critic agent to detect)
        (10, [0], "email", "Revenue Forecast Update",
         "Updated revenue forecast: we expect to increase Q2 revenue by 40% based on the current pipeline. Confidence is high given the enterprise deals in progress.",
         now - timedelta(hours=3)),

        (14, [0], "email", "Financial Review",
         "Looking at the numbers, I have concerns. Our expenses are growing faster than revenue. If we don't decrease spending, runway drops to 10 months. We should consider a budget decrease for non-essential programs.",
         now - timedelta(hours=2)),

        # Recent updates
        (0, [1, 2, 6, 10], "email", "Strategic Alignment",
         "After reviewing all team inputs, here's the confirmed strategic alignment: we will focus exclusively on enterprise features for the next two months. All other projects are on hold. This decision is final and approved by the board.",
         now - timedelta(hours=1)),

        (3, [4, 5], "voice", "Engineering Standup",
         "Quick standup update. Database migration is 80% complete. We should have the API refactoring done by Friday. One blocker: need design assets for the new dashboard from Tom's team. Escalating priority.",
         now - timedelta(minutes=30)),
    ]

    messages = []
    for sender_idx, recv_idxs, channel, subject, content, timestamp in messages_data:
        m = Message(
            sender_id=people[sender_idx].id,
            content=content,
            channel=channel,
            subject=subject,
            timestamp=timestamp,
            topics=[],
            sentiment=0.0,
            importance=0.5
        )
        db.add(m)
        db.flush()

        for recv_idx in recv_idxs:
            mr = MessageRecipient(message_id=m.id, person_id=people[recv_idx].id)
            db.add(mr)

        messages.append(m)

    db.flush()

    # ─── Knowledge Entries ────────────────────────────────

    knowledge_data = [
        ("Company Mission", "Build the world's most intelligent organizational communication platform using AI.",
         "fact", ["strategy"], people[0].id, 1),
        ("Q1 Revenue Target", "Q1 2026 revenue target is $500K with current pipeline at $750K.",
         "fact", ["sales", "finance"], people[10].id, 1),
        ("Architecture Decision: Microservices", "Approved migration to microservices architecture for better scalability. Decision made by CTO and VP Engineering.",
         "decision", ["engineering"], people[1].id, 2),
        ("Product Strategy: Enterprise First", "Confirmed strategy to focus on enterprise users before mid-market expansion. Enterprise dashboard and API v2 are top priorities.",
         "decision", ["product", "strategy"], people[6].id, 1),
        ("Hiring Plan Q2", "Plan to grow team by 30% in Q2. Priority hires: 2 senior engineers, 1 DevOps, 1 product designer.",
         "decision", ["hr", "strategy"], people[0].id, 1),
        ("Infrastructure Capacity", "Successfully scaled to handle 15,000 concurrent users across all regions.",
         "fact", ["engineering", "operations"], people[14].id, 1),
        ("Q2 Marketing Budget", "Requested $50K for product launch campaign. Pending leadership approval.",
         "fact", ["marketing", "finance"], people[12].id, 1),
        ("User Research: Dashboard UX", "12 user interviews indicate preference for simpler, customizable dashboards with progressive disclosure pattern.",
         "fact", ["product", "engineering"], people[9].id, 1),
        ("Technical Vision: AI-Powered Analytics", "Core differentiator pivoting from feature competition to AI-powered analytics. Approved by CTO.",
         "decision", ["engineering", "strategy"], people[1].id, 1),
        ("Sprint Goal: API Refactoring", "Current sprint focused on API refactoring. Database migration 80% complete. Target: end of week.",
         "fact", ["engineering"], people[2].id, 3),
    ]

    for title, content, category, tags, created_by, version in knowledge_data:
        entry = KnowledgeEntry(
            title=title,
            content=content,
            category=category,
            status="active",
            confidence=0.9,
            created_by=created_by,
            tags=tags,
            version=version,
            created_at=now - timedelta(hours=random.randint(1, 48)),
            updated_at=now - timedelta(hours=random.randint(0, 6))
        )
        db.add(entry)
        db.flush()

        # Add version history
        for v in range(1, version + 1):
            kv = KnowledgeVersion(
                entry_id=entry.id,
                version=v,
                content=content if v == version else f"[Previous version {v}] {content[:50]}...",
                changed_by=created_by,
                change_reason="Initial creation" if v == 1 else f"Updated to version {v}",
                timestamp=now - timedelta(hours=random.randint(1, 48))
            )
            db.add(kv)

    db.flush()

    # ─── Conflicts ────────────────────────────────────────

    conflicts = [
        (2, 4, "Revenue forecast suggests 40% growth while operations report warns about decreasing runway to 10 months — potential strategic misalignment between growth expectations and financial reality.",
         "high", "open"),
        (3, 9, "Enterprise-first strategy may conflict with AI-powered analytics pivot — resource allocation unclear for parallel execution.",
         "medium", "reviewing"),
    ]

    # Find actual entry IDs
    all_entries = db.query(KnowledgeEntry).all()
    if len(all_entries) >= 10:
        for a_idx, b_idx, desc, severity, status in conflicts:
            if a_idx < len(all_entries) and b_idx < len(all_entries):
                c = Conflict(
                    entry_a_id=all_entries[a_idx].id,
                    entry_b_id=all_entries[b_idx].id,
                    description=desc,
                    severity=severity,
                    status=status,
                    detected_at=now - timedelta(hours=random.randint(1, 12))
                )
                db.add(c)

    # ─── AI Actions ───────────────────────────────────────

    ai_actions = [
        ("route", "Routed architecture decision to Sales team — enterprise clients need to know about scalability improvements",
         "Detected topic overlap between engineering architecture decision and sales client concerns about scalability. Sales team should be aware of microservices migration.",
         "coordinator", ["Mike Torres", "Amy Foster"], "executed"),
        ("amplify", "Amplified all-hands decisions to all team leads",
         "Company-wide decisions from CEO need maximum visibility. Ensured all team leads received and acknowledged.",
         "coordinator", ["Marcus Johnson", "James Rivera", "Mike Torres", "Chris Lee", "Kevin O'Brien"], "executed"),
        ("flag", "Flagged potential conflict between revenue forecast and operations report",
         "Critic agent detected contradictory signals: sales projects growth while ops warns about cash runway. Requires leadership review.",
         "critic", ["Alex Chen", "Sarah Kim"], "pending"),
        ("summarize", "Generated end-of-day digest for executive team",
         "Compiled key decisions, blockers, and topic summaries from 21 messages across 7 teams.",
         "memory", ["Alex Chen", "Sarah Kim"], "executed"),
        ("restrict", "Restricted premature product details from client-facing channels",
         "Pre-release product features should not be shared externally until marketing launch. Flagged for review.",
         "coordinator", ["Amy Foster"], "pending"),
    ]

    for action_type, desc, reasoning, agent, targets, status in ai_actions:
        action = AIAction(
            action_type=action_type,
            description=desc,
            reasoning=reasoning,
            agent=agent,
            target_people=targets,
            status=status,
            created_at=now - timedelta(hours=random.randint(0, 12))
        )
        db.add(action)

    db.commit()
    db.close()

    print("✅ Database seeded with demo data!")
    print(f"   - {len(people_data)} people across {len(teams_data)} teams")
    print(f"   - {len(messages_data)} messages")
    print(f"   - {len(knowledge_data)} knowledge entries")
    print(f"   - {len(conflicts)} conflicts")
    print(f"   - {len(ai_actions)} AI actions")


if __name__ == "__main__":
    from database.db import init_db
    init_db()
    seed_database()
