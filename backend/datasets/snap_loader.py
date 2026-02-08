"""
SNAP Email Network Dataset Loader
Downloads and parses the Stanford email-Eu-core network dataset.
Source: https://snap.stanford.edu/data/email-Eu-core.html

This dataset is a directed network generated from email data of a large
European research institution. Nodes = members, edges = emails sent.
Also includes department labels for 42 departments.
"""
import os
import random
import urllib.request
import gzip
from datetime import datetime, timedelta
from typing import Dict, List, Tuple, Optional
from collections import defaultdict

# SNAP eu-email-core URLs
EDGE_LIST_URL = "https://snap.stanford.edu/data/email-Eu-core.txt.gz"
DEPT_LABELS_URL = "https://snap.stanford.edu/data/email-Eu-core-department-labels.txt.gz"

# Cache directory
CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache")

# Synthetic department names to map SNAP department IDs to readable names
DEPARTMENT_NAMES = [
    "Research Lab A", "Research Lab B", "Computer Science", "Physics",
    "Mathematics", "Biology", "Chemistry", "Engineering",
    "Data Science", "Machine Learning", "Networks Lab", "Security",
    "Systems", "Theory", "Applied Math", "Statistics",
    "Medical Informatics", "Robotics", "NLP Lab", "Vision Lab",
    "Administration", "IT Services", "Human Resources", "Finance",
    "Student Affairs", "Library Services", "Facilities", "Procurement",
    "Legal Office", "Communications", "International Office", "Quality Assurance",
    "Research Support", "Technology Transfer", "Ethics Board", "Graduate School",
    "Doctoral Program", "Executive Office", "Strategy", "Outreach",
    "Innovation Hub", "Partnerships",
]

DEPARTMENT_COLORS = [
    "#3b82f6", "#8b5cf6", "#ec4899", "#10b981", "#f59e0b",
    "#6b7280", "#f97316", "#14b8a6", "#ef4444", "#06b6d4",
    "#84cc16", "#7c3aed", "#db2777", "#059669", "#d97706",
    "#4b5563", "#ea580c", "#0d9488", "#dc2626", "#0891b2",
    "#65a30d", "#6d28d9", "#be185d", "#047857", "#b45309",
    "#374151", "#c2410c", "#0f766e", "#b91c1c", "#0e7490",
    "#4d7c0f", "#5b21b6", "#9d174d", "#065f46", "#92400e",
    "#1f2937", "#9a3412", "#115e59", "#991b1b", "#155e75",
    "#3f6212", "#4c1d95",
]

ROLES_BY_DEPT_TYPE = {
    "research": ["Professor", "Research Fellow", "Postdoc", "PhD Student", "Lab Manager"],
    "admin": ["Director", "Manager", "Coordinator", "Specialist", "Assistant"],
    "tech": ["Engineer", "Developer", "Analyst", "Architect", "Tech Lead"],
}

FIRST_NAMES = [
    "Alice", "Bob", "Charlie", "Diana", "Eva", "Frank", "Grace", "Henry",
    "Iris", "Jack", "Karen", "Leo", "Mia", "Noah", "Olivia", "Paul",
    "Quinn", "Rose", "Sam", "Tina", "Uma", "Victor", "Wendy", "Xavier",
    "Yara", "Zack", "Anna", "Ben", "Chloe", "Daniel", "Elena", "Felix",
    "Gina", "Hugo", "Isla", "James", "Kate", "Liam", "Maya", "Nora",
    "Oscar", "Petra", "Raj", "Sofia", "Tom", "Ursula", "Vera", "Will",
]

LAST_NAMES = [
    "Anderson", "Brown", "Chen", "Davis", "Evans", "Fischer", "Garcia",
    "Hansen", "Ibrahim", "Jensen", "Kim", "Lopez", "Mueller", "Nielsen",
    "O'Brien", "Petrov", "Quinn", "Rossi", "Schmidt", "Torres",
    "Ueda", "Vasiliev", "Wagner", "Xu", "Yamamoto", "Zhang",
    "Alvarez", "Bergman", "Costa", "Dubois", "Ellis", "Fernandez",
]


def _download_file(url: str, filename: str) -> Optional[str]:
    """Download a file and cache it locally."""
    os.makedirs(CACHE_DIR, exist_ok=True)
    filepath = os.path.join(CACHE_DIR, filename)

    if os.path.exists(filepath):
        return filepath

    try:
        print(f"    Downloading {url}...")
        urllib.request.urlretrieve(url, filepath)
        return filepath
    except Exception as e:
        print(f"    Warning: Could not download {url}: {e}")
        return None


def _parse_edge_list(filepath: str) -> List[Tuple[int, int]]:
    """Parse SNAP edge list (src dst per line)."""
    edges = []
    try:
        if filepath.endswith('.gz'):
            import gzip
            opener = gzip.open
        else:
            opener = open

        with opener(filepath, 'rt') as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith('#'):
                    continue
                parts = line.split()
                if len(parts) >= 2:
                    try:
                        src, dst = int(parts[0]), int(parts[1])
                        edges.append((src, dst))
                    except ValueError:
                        continue
    except Exception as e:
        print(f"    Warning: Error parsing edge list: {e}")
    return edges


def _parse_dept_labels(filepath: str) -> Dict[int, int]:
    """Parse SNAP department labels (node dept_id per line)."""
    labels = {}
    try:
        if filepath.endswith('.gz'):
            import gzip
            opener = gzip.open
        else:
            opener = open

        with opener(filepath, 'rt') as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith('#'):
                    continue
                parts = line.split()
                if len(parts) >= 2:
                    try:
                        node, dept = int(parts[0]), int(parts[1])
                        labels[node] = dept
                    except ValueError:
                        continue
    except Exception as e:
        print(f"    Warning: Error parsing department labels: {e}")
    return labels


def _generate_synthetic_snap_data(max_nodes: int = 100, max_edges: int = 600):
    """Generate synthetic SNAP-like network data as fallback."""
    num_depts = min(12, len(DEPARTMENT_NAMES))
    dept_labels = {}
    for i in range(max_nodes):
        dept_labels[i] = random.randint(0, num_depts - 1)

    edges = []
    for _ in range(max_edges):
        src = random.randint(0, max_nodes - 1)
        # 70% intra-department, 30% inter-department
        if random.random() < 0.7:
            same_dept = [n for n in range(max_nodes) if dept_labels[n] == dept_labels[src] and n != src]
            if same_dept:
                dst = random.choice(same_dept)
            else:
                dst = random.randint(0, max_nodes - 1)
        else:
            dst = random.randint(0, max_nodes - 1)
        if src != dst:
            edges.append((src, dst))

    return edges, dept_labels


def load_snap_data(db_session, max_nodes: int = 100, max_edges: int = 600):
    """
    Load SNAP eu-email-core network data into the database.
    Downloads real dataset from Stanford, falls back to synthetic if unavailable.
    """
    from database.db import Person, Team, Message, MessageRecipient, DatasetMeta, TeamConnection

    # Check if already loaded
    existing = db_session.query(DatasetMeta).filter(DatasetMeta.name == "snap").first()
    if existing:
        print("  SNAP dataset already loaded. Skipping.")
        return existing.record_count

    print("  Loading SNAP Email Network Dataset...")

    # Try to download real data
    edge_file = _download_file(EDGE_LIST_URL, "email-Eu-core.txt.gz")
    dept_file = _download_file(DEPT_LABELS_URL, "email-Eu-core-department-labels.txt.gz")

    if edge_file and dept_file:
        all_edges = _parse_edge_list(edge_file)
        all_labels = _parse_dept_labels(dept_file)
        print(f"    Downloaded: {len(all_edges)} edges, {len(all_labels)} node labels")

        # Subset to manageable size
        if len(all_labels) > max_nodes:
            # Take nodes from diverse departments
            selected_nodes = set()
            dept_nodes = defaultdict(list)
            for node, dept in all_labels.items():
                dept_nodes[dept].append(node)

            per_dept = max(1, max_nodes // len(dept_nodes))
            for dept, nodes in dept_nodes.items():
                selected = random.sample(nodes, min(per_dept, len(nodes)))
                selected_nodes.update(selected)

            # Trim to exact count
            selected_nodes = set(list(selected_nodes)[:max_nodes])
            all_labels = {n: d for n, d in all_labels.items() if n in selected_nodes}
            all_edges = [(s, d) for s, d in all_edges if s in selected_nodes and d in selected_nodes]
            all_edges = all_edges[:max_edges]
    else:
        print("    Using synthetic SNAP-like network data...")
        all_edges, all_labels = _generate_synthetic_snap_data(max_nodes, max_edges)

    # Determine unique departments
    unique_depts = sorted(set(all_labels.values()))
    dept_name_map = {}
    for i, dept_id in enumerate(unique_depts):
        name = DEPARTMENT_NAMES[i % len(DEPARTMENT_NAMES)]
        # Avoid name collisions with Enron departments
        name = f"SNAP-{name}"
        dept_name_map[dept_id] = name

    # Create teams
    for dept_id, dept_name in dept_name_map.items():
        existing_team = db_session.query(Team).filter(Team.name == dept_name).first()
        if not existing_team:
            color = DEPARTMENT_COLORS[dept_id % len(DEPARTMENT_COLORS)]
            team = Team(
                name=dept_name,
                description=f"Research institution department (SNAP dataset, ID: {dept_id})",
                color=color,
                department_id=dept_id
            )
            db_session.add(team)
    db_session.flush()

    # Create people for each node
    node_to_person = {}
    used_emails = set()
    for node_id, dept_id in all_labels.items():
        dept_name = dept_name_map.get(dept_id, "SNAP-Unknown")
        first = FIRST_NAMES[node_id % len(FIRST_NAMES)]
        last = LAST_NAMES[node_id % len(LAST_NAMES)]
        name = f"{first} {last}"
        email = f"{first.lower()}.{last.lower()}.{node_id}@research.eu"

        if email in used_emails:
            email = f"node{node_id}@research.eu"
        used_emails.add(email)

        # Determine role
        dept_type = "research" if dept_id < 20 else "admin" if dept_id < 30 else "tech"
        roles = ROLES_BY_DEPT_TYPE.get(dept_type, ROLES_BY_DEPT_TYPE["research"])
        role = random.choice(roles)

        existing_person = db_session.query(Person).filter(Person.email == email).first()
        if not existing_person:
            color = DEPARTMENT_COLORS[dept_id % len(DEPARTMENT_COLORS)]
            person = Person(
                name=name, email=email, role=role, team=dept_name,
                avatar_color=color, data_source="snap",
                xp=random.randint(50, 1500),
                level=random.randint(1, 8),
                streak_days=random.randint(0, 20),
            )
            db_session.add(person)
            db_session.flush()
            node_to_person[node_id] = person
        else:
            node_to_person[node_id] = existing_person

    db_session.flush()

    # Create messages from edges
    base_date = datetime(2015, 1, 1)
    messages_created = 0

    # Aggregate edges to reduce message count
    edge_counts = defaultdict(int)
    for src, dst in all_edges:
        edge_counts[(src, dst)] += 1

    for (src, dst), count in edge_counts.items():
        if src not in node_to_person or dst not in node_to_person:
            continue

        sender = node_to_person[src]
        receiver = node_to_person[dst]

        # Create a message for each unique edge (with weight = email count)
        for _ in range(min(count, 3)):  # Cap at 3 per edge
            timestamp = base_date + timedelta(
                days=random.randint(0, 365),
                hours=random.randint(8, 18),
                minutes=random.randint(0, 59)
            )

            subjects = [
                f"Re: {random.choice(['Analysis', 'Report', 'Update', 'Review', 'Question'])} - Project {random.randint(100, 999)}",
                f"Meeting: {random.choice(['Weekly sync', 'Review session', 'Planning', 'Status update'])}",
                f"{random.choice(['FYI', 'Action Required', 'Update'])} - {sender.team} items",
            ]

            contents = [
                f"Hi {receiver.name.split()[0]}, following up on our discussion about the project. "
                f"The latest results look promising. Can we schedule a meeting to review? "
                f"The {sender.team} team has made progress on the key deliverables.",

                f"Please find attached the analysis from our team. "
                f"Key findings: performance metrics are within expected range. "
                f"Recommend we proceed with phase 2. Let me know your thoughts.",

                f"Quick update on the {random.choice(['experiment', 'analysis', 'review', 'assessment'])}. "
                f"Results are {random.choice(['encouraging', 'preliminary', 'conclusive', 'mixed'])}. "
                f"Next steps: {random.choice(['present to committee', 'extend the study', 'prepare report', 'schedule review'])}.",
            ]

            msg = Message(
                sender_id=sender.id,
                content=random.choice(contents),
                channel="email",
                subject=random.choice(subjects),
                timestamp=timestamp,
                topics=[], sentiment=0.0, importance=0.5,
                data_source="snap"
            )
            db_session.add(msg)
            db_session.flush()

            mr = MessageRecipient(message_id=msg.id, person_id=receiver.id)
            db_session.add(mr)
            messages_created += 1

    # Create team connections from cross-dept communication
    dept_flows = defaultdict(int)
    for (src, dst), count in edge_counts.items():
        if src in node_to_person and dst in node_to_person:
            src_team = node_to_person[src].team
            dst_team = node_to_person[dst].team
            if src_team != dst_team:
                dept_flows[(src_team, dst_team)] += count

    for (src_team, tgt_team), count in dept_flows.items():
        existing_conn = db_session.query(TeamConnection).filter(
            TeamConnection.source_team == src_team,
            TeamConnection.target_team == tgt_team
        ).first()
        if not existing_conn:
            conn = TeamConnection(
                source_team=src_team, target_team=tgt_team,
                connection_type="collaboration",
                strength=min(1.0, count / 30),
                message_count=count,
                description=f"Email network flow: {src_team} → {tgt_team} ({count} emails)"
            )
            db_session.add(conn)

    # Record metadata
    meta = DatasetMeta(
        name="snap", record_count=messages_created,
        description=f"SNAP eu-email-core: {len(node_to_person)} nodes, {messages_created} messages, {len(dept_name_map)} departments"
    )
    db_session.add(meta)
    db_session.commit()

    print(f"  ✓ SNAP: {len(node_to_person)} people, {messages_created} messages loaded")
    return messages_created
