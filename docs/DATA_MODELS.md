# Database Models & Schemas

## SQLAlchemy Models (database/db.py)

These are the database tables stored in `nexus.db` (SQLite).

### Person
| Column       | Type     | Description |
|-------------|----------|-------------|
| id          | Integer  | Primary key |
| name        | String   | Full name |
| email       | String   | Email (unique) |
| role        | String   | Job title (e.g., "CEO", "Senior Engineer") |
| team        | String   | Team name (e.g., "Engineering", "Product") |
| avatar_color| String   | Hex color for UI display |
| created_at  | DateTime | When person was added |

### Team
| Column      | Type     | Description |
|------------|----------|-------------|
| id         | Integer  | Primary key |
| name       | String   | Team name (unique, e.g., "Engineering") |
| description| Text     | Team description |
| color      | String   | Hex color for UI charts |

### Message
| Column     | Type     | Description |
|-----------|----------|-------------|
| id        | Integer  | Primary key |
| sender_id | Integer  | FK → Person.id |
| content   | Text     | Message body |
| channel   | String   | "email", "slack", "meeting", or "voice" |
| subject   | String   | Email subject or meeting title |
| timestamp | DateTime | When message was sent |
| topics    | JSON     | Array of extracted topics (e.g., ["engineering", "strategy"]) |
| sentiment | Float    | -1.0 (negative) to 1.0 (positive) |
| importance| Float    | 0.0 (trivial) to 1.0 (critical) |

### MessageRecipient
| Column     | Type    | Description |
|-----------|---------|-------------|
| id        | Integer | Primary key |
| message_id| Integer | FK → Message.id |
| person_id | Integer | FK → Person.id |

### KnowledgeEntry
| Column           | Type     | Description |
|-----------------|----------|-------------|
| id              | Integer  | Primary key |
| title           | String   | Entry title |
| content         | Text     | Entry content |
| category        | String   | "decision", "fact", "policy", "update" |
| status          | String   | "active", "superseded", "archived" |
| confidence      | Float    | 0.0 to 1.0 confidence score |
| source_message_id| Integer | FK → Message.id (nullable, auto-extracted) |
| created_by      | Integer  | FK → Person.id (nullable) |
| created_at      | DateTime | Creation timestamp |
| updated_at      | DateTime | Last update timestamp |
| version         | Integer  | Current version number |
| tags            | JSON     | Array of topic tags |

### KnowledgeVersion
| Column       | Type     | Description |
|-------------|----------|-------------|
| id          | Integer  | Primary key |
| entry_id    | Integer  | FK → KnowledgeEntry.id |
| version     | Integer  | Version number |
| content     | Text     | Content at this version |
| changed_by  | Integer  | FK → Person.id (nullable) |
| change_reason| String  | Why this version was created |
| timestamp   | DateTime | When this version was created |

### Conflict
| Column      | Type     | Description |
|------------|----------|-------------|
| id         | Integer  | Primary key |
| entry_a_id | Integer  | FK → KnowledgeEntry.id |
| entry_b_id | Integer  | FK → KnowledgeEntry.id (nullable) |
| description| Text     | What the conflict is about |
| severity   | String   | "low", "medium", "high", "critical" |
| status     | String   | "open", "reviewing", "resolved" |
| detected_at| DateTime | When conflict was detected |
| resolved_at| DateTime | When conflict was resolved (nullable) |

### AIAction
| Column       | Type     | Description |
|-------------|----------|-------------|
| id          | Integer  | Primary key |
| action_type | String   | "route", "amplify", "restrict", "summarize", "flag" |
| description | Text     | What the AI did |
| reasoning   | Text     | Why the AI took this action |
| agent       | String   | Which agent: "coordinator", "memory", "critic" |
| target_people| JSON    | Array of person names affected |
| status      | String   | "pending", "executed", "dismissed" |
| created_at  | DateTime | When action was created |

---

## Pydantic Schemas (models/schemas.py)

These are the request/response validation schemas used by FastAPI.

### Request Schemas

**PersonCreate** — `POST /api/people`
```python
{
    "name": str,       # Required
    "email": str,      # Required
    "role": str,       # Required
    "team": str        # Required
}
```

**MessageCreate** — `POST /api/messages`
```python
{
    "sender_id": int,           # Required – person ID
    "recipient_ids": List[int], # Required – list of person IDs
    "content": str,             # Required – message body
    "channel": str = "email",   # Optional – email/slack/meeting/voice
    "subject": str = ""         # Optional – subject line
}
```

**KnowledgeCreate** — `POST /api/knowledge`
```python
{
    "title": str,               # Required
    "content": str,             # Required
    "category": str = "fact",   # Optional – decision/fact/policy/update
    "tags": List[str] = [],     # Optional – topic tags
    "created_by": int | None    # Optional – person ID
}
```

**KnowledgeUpdate** — `PUT /api/knowledge/{id}`
```python
{
    "content": str,                # Required – new content
    "change_reason": str = "",     # Optional – why changed
    "changed_by": int | None       # Optional – who changed it
}
```

**AskQuestion** — `POST /api/ask`
```python
{
    "question": str,            # Required – the question to ask
    "person_id": int | None     # Optional – asking from whose perspective
}
```

### Response Schemas

**PersonOut**
```python
{
    "id": int,
    "name": str,
    "email": str,
    "role": str,
    "team": str,
    "avatar_color": str,
    "created_at": datetime
}
```

**KnowledgeOut**
```python
{
    "id": int,
    "title": str,
    "content": str,
    "category": str,
    "status": str,
    "confidence": float,
    "version": int,
    "tags": list,
    "created_at": datetime,
    "updated_at": datetime
}
```

**ConflictOut**
```python
{
    "id": int,
    "entry_a_id": int,
    "entry_b_id": int | None,
    "description": str,
    "severity": str,
    "status": str,
    "detected_at": datetime,
    "resolved_at": datetime | None
}
```

**AIActionOut**
```python
{
    "id": int,
    "action_type": str,
    "description": str,
    "reasoning": str,
    "agent": str,
    "target_people": list,
    "status": str,
    "created_at": datetime
}
```
