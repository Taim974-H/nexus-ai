"""
Public Mailing List / Forum Dataset Loader
Generates realistic mailing list data based on real public mailing list patterns.
Proxies for team communication using structures from Apache, Linux kernel,
and Python mailing lists.

These simulate threaded conversations with participants, timestamps,
and topic categorization — key features of real mailing list archives.
"""
import random
from datetime import datetime, timedelta
from typing import Dict, List, Tuple
from collections import defaultdict

# Real mailing list thread structures (pattern-based)
MAILING_LIST_TOPICS = {
    "dev": {
        "threads": [
            {"subject": "[DISCUSS] API redesign proposal for v3.0", "replies": 8, "category": "engineering"},
            {"subject": "[VOTE] Deprecation of legacy module", "replies": 12, "category": "decision"},
            {"subject": "[PATCH] Fix memory leak in connection pool", "replies": 5, "category": "engineering"},
            {"subject": "Re: Performance regression in nightly builds", "replies": 15, "category": "engineering"},
            {"subject": "[RFC] New plugin architecture", "replies": 20, "category": "strategy"},
            {"subject": "Build system migration to Gradle/Maven", "replies": 7, "category": "engineering"},
            {"subject": "[DISCUSS] Release schedule for Q2", "replies": 10, "category": "product"},
            {"subject": "Re: Test coverage requirements", "replies": 6, "category": "engineering"},
            {"subject": "[ANNOUNCE] New committer nomination", "replies": 4, "category": "hr"},
            {"subject": "Security vulnerability in auth module", "replies": 18, "category": "engineering"},
        ],
        "participants": [
            ("dev-lead@lists.org", "Maintainer"),
            ("core-dev1@lists.org", "Core Developer"),
            ("core-dev2@lists.org", "Core Developer"),
            ("contributor1@lists.org", "Contributor"),
            ("contributor2@lists.org", "Contributor"),
            ("reviewer1@lists.org", "Reviewer"),
        ]
    },
    "users": {
        "threads": [
            {"subject": "How to configure SSL/TLS settings?", "replies": 5, "category": "operations"},
            {"subject": "Best practices for production deployment", "replies": 9, "category": "operations"},
            {"subject": "Error: Connection timeout after upgrade to 2.x", "replies": 7, "category": "engineering"},
            {"subject": "Feature request: Dashboard customization", "replies": 11, "category": "product"},
            {"subject": "Performance tuning guide needed", "replies": 6, "category": "engineering"},
            {"subject": "Integration with third-party auth providers", "replies": 8, "category": "engineering"},
            {"subject": "Migration guide from v1 to v2", "replies": 14, "category": "operations"},
            {"subject": "Monitoring and alerting setup", "replies": 4, "category": "operations"},
        ],
        "participants": [
            ("admin1@company.com", "System Admin"),
            ("devops1@company.com", "DevOps Engineer"),
            ("user1@company.com", "End User"),
            ("user2@company.com", "End User"),
            ("support1@lists.org", "Community Support"),
        ]
    },
    "governance": {
        "threads": [
            {"subject": "[VOTE] New board member election", "replies": 25, "category": "decision"},
            {"subject": "Budget allocation for Q3 infrastructure", "replies": 8, "category": "finance"},
            {"subject": "[DISCUSS] Code of conduct update", "replies": 16, "category": "hr"},
            {"subject": "Trademark policy clarification", "replies": 6, "category": "legal"},
            {"subject": "[RESULT] Release manager vote", "replies": 3, "category": "decision"},
            {"subject": "Community growth metrics", "replies": 7, "category": "marketing"},
            {"subject": "Sponsorship and funding update", "replies": 5, "category": "finance"},
            {"subject": "[DISCUSS] Project roadmap for next year", "replies": 22, "category": "strategy"},
        ],
        "participants": [
            ("chair@project.org", "Board Chair"),
            ("treasurer@project.org", "Treasurer"),
            ("secretary@project.org", "Secretary"),
            ("member1@project.org", "Board Member"),
            ("member2@project.org", "Board Member"),
            ("community@project.org", "Community Manager"),
        ]
    },
}

REPLY_TEMPLATES = [
    "+1, I agree with this approach. {detail}",
    "I have some concerns about {topic}. Specifically, {detail}",
    "Thanks for bringing this up. From our team's perspective, {detail}",
    "I've tested this and can confirm {detail}",
    "Let me share some data on this: {detail}",
    "I think we should also consider {detail}",
    "Strong agreement here. This aligns with what we discussed at {event}.",
    "I'd like to propose an alternative: {detail}",
    "Can we get more input from the {team} team on this?",
    "Based on our experience with {topic}, I recommend {detail}",
    "This is a critical issue. We need to resolve it before {deadline}.",
    "I've created a working prototype. Results: {detail}",
    "After reviewing the data, I think the best path forward is {detail}",
    "Moving to vote on this. Current tally: {votes_for} for, {votes_against} against.",
    "Summarizing the discussion so far: {detail}",
]

DETAIL_PHRASES = [
    "the performance improvements are significant — 40% reduction in latency",
    "we need to maintain backward compatibility for at least 2 more releases",
    "the new architecture handles 10x the throughput of the current system",
    "user feedback from the survey shows 78% support for this change",
    "our security audit identified 3 issues that need addressing first",
    "the documentation needs to be updated before we can ship this",
    "I've run the benchmarks and results look promising across all metrics",
    "we should plan a phased rollout to minimize disruption",
    "the cost analysis shows a 25% savings over the current approach",
    "this aligns with our long-term technical vision and strategic goals",
    "integration testing passed on all supported platforms",
    "the community feedback has been overwhelmingly positive",
    "we need to coordinate with downstream projects before proceeding",
    "the timeline is aggressive but achievable with the current team size",
]


def load_maillist_data(db_session, max_threads: int = 20, max_messages_per_thread: int = 10):
    """
    Load mailing list dataset into the database.
    Creates realistic threaded conversations with participants, timestamps, and topics.
    """
    from database.db import Person, Team, Message, MessageRecipient, DatasetMeta, TeamConnection

    # Check if already loaded
    existing = db_session.query(DatasetMeta).filter(DatasetMeta.name == "maillist").first()
    if existing:
        print("  Mailing list dataset already loaded. Skipping.")
        return existing.record_count

    print("  Loading Public Mailing List Dataset...")

    # Create teams for mailing list context
    ml_teams = {
        "Core Development": {"color": "#3b82f6", "desc": "Core project development team"},
        "Community Support": {"color": "#10b981", "desc": "User support and community engagement"},
        "Project Governance": {"color": "#f97316", "desc": "Project governance and leadership"},
        "Infrastructure": {"color": "#6b7280", "desc": "Build, CI/CD, and infrastructure"},
        "Documentation": {"color": "#8b5cf6", "desc": "Technical documentation and guides"},
    }

    for team_name, info in ml_teams.items():
        team_name_full = f"ML-{team_name}"
        existing_team = db_session.query(Team).filter(Team.name == team_name_full).first()
        if not existing_team:
            team = Team(name=team_name_full, description=info["desc"], color=info["color"])
            db_session.add(team)
    db_session.flush()

    # Create participants
    all_participants = {}
    team_assignments = {
        "dev": "ML-Core Development",
        "users": "ML-Community Support",
        "governance": "ML-Project Governance",
    }

    for list_name, list_data in MAILING_LIST_TOPICS.items():
        team_name = team_assignments.get(list_name, "ML-Core Development")
        for email, role in list_data["participants"]:
            if email in all_participants:
                continue

            # Generate name from email
            local = email.split("@")[0]
            name_parts = local.replace("-", " ").replace("_", " ").replace(".", " ").title().split()
            if len(name_parts) == 1:
                name = f"{name_parts[0]} User"
            else:
                name = " ".join(name_parts[:2])

            # Make email unique for our system
            unique_email = f"ml.{email}"
            existing_person = db_session.query(Person).filter(Person.email == unique_email).first()
            if not existing_person:
                person = Person(
                    name=name, email=unique_email, role=role, team=team_name,
                    avatar_color=ml_teams.get(team_name.replace("ML-", ""), {}).get("color", "#6366f1"),
                    data_source="maillist",
                    xp=random.randint(100, 1800),
                    level=random.randint(1, 8),
                    streak_days=random.randint(0, 60),
                    badges=random.sample(["thread_starter", "top_responder", "consensus_builder"], random.randint(0, 2)),
                )
                db_session.add(person)
                db_session.flush()
                all_participants[email] = person
            else:
                all_participants[email] = existing_person

    db_session.flush()

    # Generate threaded conversations
    base_date = datetime(2023, 1, 1)
    messages_created = 0
    thread_count = 0

    for list_name, list_data in MAILING_LIST_TOPICS.items():
        participants = [all_participants[email] for email, _ in list_data["participants"]
                       if email in all_participants]
        if not participants:
            continue

        for thread in list_data["threads"]:
            if thread_count >= max_threads:
                break

            num_replies = min(thread["replies"], max_messages_per_thread)
            thread_start = base_date + timedelta(
                days=random.randint(0, 365),
                hours=random.randint(8, 20)
            )

            # Original post
            starter = random.choice(participants)
            topic = thread["subject"]
            initial_content = (
                f"Subject: {topic}\n\n"
                f"Hi everyone,\n\n"
                f"I'd like to open a discussion on {topic.lower().replace('[discuss] ', '').replace('[vote] ', '').replace('[rfc] ', '')}. "
                f"After careful analysis, I believe we should consider the following points:\n\n"
                f"1. {random.choice(DETAIL_PHRASES)}\n"
                f"2. {random.choice(DETAIL_PHRASES)}\n"
                f"3. {random.choice(DETAIL_PHRASES)}\n\n"
                f"Looking forward to the community's input on this.\n\n"
                f"Best regards,\n{starter.name}"
            )

            msg = Message(
                sender_id=starter.id, content=initial_content,
                channel="email", subject=topic,
                timestamp=thread_start, topics=[thread["category"]],
                sentiment=0.1, importance=0.6,
                data_source="maillist"
            )
            db_session.add(msg)
            db_session.flush()

            # Add all participants as recipients
            for p in participants:
                if p.id != starter.id:
                    mr = MessageRecipient(message_id=msg.id, person_id=p.id)
                    db_session.add(mr)

            messages_created += 1

            # Generate replies
            for reply_num in range(num_replies):
                replier = random.choice([p for p in participants if p.id != starter.id] or participants)
                reply_time = thread_start + timedelta(
                    hours=random.randint(1, 48) * (reply_num + 1),
                    minutes=random.randint(0, 59)
                )

                template = random.choice(REPLY_TEMPLATES)
                reply_content = template.format(
                    detail=random.choice(DETAIL_PHRASES),
                    topic=topic.lower().replace('[discuss] ', '').replace('[vote] ', ''),
                    team=random.choice(list(ml_teams.keys())),
                    event=random.choice(["last month's summit", "the dev meeting", "the planning session"]),
                    deadline=random.choice(["the release date", "end of quarter", "next sprint"]),
                    votes_for=random.randint(5, 20),
                    votes_against=random.randint(0, 5),
                )

                reply_msg = Message(
                    sender_id=replier.id,
                    content=f"Re: {topic}\n\n{reply_content}\n\n— {replier.name}",
                    channel="email", subject=f"Re: {topic}",
                    timestamp=reply_time, topics=[thread["category"]],
                    sentiment=random.choice([-0.2, 0.0, 0.1, 0.3, 0.5]),
                    importance=0.4 + (0.1 * (1 if reply_num < 3 else 0)),
                    data_source="maillist"
                )
                db_session.add(reply_msg)
                db_session.flush()

                # Reply goes to thread starter and some participants
                reply_recipients = random.sample(
                    [p for p in participants if p.id != replier.id],
                    min(random.randint(1, 3), len(participants) - 1)
                ) if len(participants) > 1 else []

                if starter.id != replier.id and starter not in reply_recipients:
                    reply_recipients.append(starter)

                for p in reply_recipients:
                    mr = MessageRecipient(message_id=reply_msg.id, person_id=p.id)
                    db_session.add(mr)

                messages_created += 1

            thread_count += 1

    # Create team connections
    team_flows = defaultdict(int)
    for msg in db_session.query(Message).filter(Message.data_source == "maillist").all():
        sender = db_session.query(Person).filter(Person.id == msg.sender_id).first()
        if not sender:
            continue
        for mr in db_session.query(MessageRecipient).filter(MessageRecipient.message_id == msg.id).all():
            recv = db_session.query(Person).filter(Person.id == mr.person_id).first()
            if recv and sender.team != recv.team:
                team_flows[(sender.team, recv.team)] += 1

    for (src, tgt), count in team_flows.items():
        from database.db import TeamConnection
        existing_conn = db_session.query(TeamConnection).filter(
            TeamConnection.source_team == src, TeamConnection.target_team == tgt
        ).first()
        if not existing_conn:
            conn = TeamConnection(
                source_team=src, target_team=tgt,
                connection_type="collaboration",
                strength=min(1.0, count / 20),
                message_count=count,
                description=f"Mailing list cross-team communication: {src} → {tgt}"
            )
            db_session.add(conn)

    # Record metadata
    meta = DatasetMeta(
        name="maillist", record_count=messages_created,
        description=f"Public Mailing Lists: {len(all_participants)} participants, {messages_created} messages, {thread_count} threads"
    )
    db_session.add(meta)
    db_session.commit()

    print(f"  ✓ Mailing Lists: {len(all_participants)} people, {messages_created} messages, {thread_count} threads")
    return messages_created
