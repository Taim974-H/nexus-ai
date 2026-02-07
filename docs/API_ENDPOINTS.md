# API Endpoints

All endpoints are prefixed with `/api`. The backend runs on `http://localhost:8000`.  
Interactive Swagger docs: `http://localhost:8000/docs`

---

## Health Check

### `GET /api/health`

Returns server status and OpenAI connection info.

**Response:**
```json
{
  "status": "ok",
  "service": "NexusAI",
  "version": "1.0.0",
  "openai_connected": true,
  "openai_model": "gpt-4o-mini"
}
```

---

## People

### `GET /api/people`

List all people in the organization. Optionally filter by team.

**Query Parameters:**
| Param | Type   | Required | Description |
|-------|--------|----------|-------------|
| team  | string | No       | Filter by team name |

**Response:**
```json
[
  {
    "id": 1,
    "name": "Alex Chen",
    "email": "alex@nexus.ai",
    "role": "CEO",
    "team": "Executive",
    "avatar_color": "#f97316",
    "created_at": "2026-02-07T10:00:00"
  }
]
```

### `GET /api/people/{person_id}`

Get a single person by ID.

**Response:** Same schema as single item in list above.

### `POST /api/people`

Create a new person.

**Request Body:**
```json
{
  "name": "Jane Doe",
  "email": "jane@nexus.ai",
  "role": "Designer",
  "team": "Design"
}
```

**Response:** Created person object with `id` and `created_at`.

### `GET /api/people/{person_id}/context`

Get instant context view for a person (what they need to know).

**Response:**
```json
{
  "person": { "name": "Alex Chen", "role": "CEO", "team": "Executive" },
  "team_members": [
    { "name": "Sarah Kim", "role": "CTO" }
  ],
  "recent_knowledge": [
    { "title": "Company Mission", "category": "fact", "version": 1 }
  ],
  "recent_activity": 3,
  "summary": "Alex Chen (CEO) is part of Executive team with 1 colleagues..."
}
```

---

## Teams

### `GET /api/teams`

List all teams with member counts.

**Response:**
```json
[
  {
    "id": 1,
    "name": "Engineering",
    "description": "Core engineering team building the product",
    "color": "#3b82f6",
    "member_count": 4
  }
]
```

### `GET /api/teams/{team_name}/summary`

Get activity summary for a team.

**Query Parameters:**
| Param | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| hours | int  | No       | 24      | Lookback window in hours |

**Response:**
```json
{
  "summary": "Engineering team summary...",
  "members": [
    { "name": "Marcus Johnson", "role": "VP Engineering" }
  ]
}
```

---

## Messages

### `GET /api/messages`

List messages (most recent first).

**Query Parameters:**
| Param   | Type   | Required | Default | Description |
|---------|--------|----------|---------|-------------|
| limit   | int    | No       | 50      | Max messages to return |
| channel | string | No       | —       | Filter by channel (email/slack/meeting/voice) |

**Response:**
```json
[
  {
    "id": 1,
    "sender_id": 3,
    "sender_name": "Marcus Johnson",
    "content": "We've decided to prioritize the API refactoring...",
    "channel": "email",
    "subject": "Sprint Planning Update",
    "timestamp": "2026-02-06T14:00:00",
    "topics": ["engineering"],
    "sentiment": 0.5,
    "importance": 0.9,
    "recipient_names": ["Emma Wilson", "David Park", "Lisa Zhang"]
  }
]
```

### `POST /api/messages`

Send a new message. **This triggers the full AI agent pipeline:**
1. Memory Agent analyzes content (topics, importance, sentiment, decisions)
2. Coordinator Agent routes to relevant stakeholders
3. Critic Agent scans for new conflicts

**Request Body:**
```json
{
  "sender_id": 1,
  "recipient_ids": [2, 3],
  "content": "We've decided to move forward with the new architecture.",
  "channel": "email",
  "subject": "Architecture Decision"
}
```

**Response:**
```json
{
  "message_id": 22,
  "agent_pipeline": {
    "memory": {
      "agent": "memory",
      "message_id": 22,
      "topics": ["engineering", "strategy"],
      "importance": 0.9,
      "sentiment": 0.5,
      "actions": [
        {
          "type": "analyze",
          "description": "Analyzed message: topics=[engineering, strategy], importance=0.9, sentiment=0.5"
        },
        {
          "type": "extract_decision",
          "description": "Extracted decision from Alex Chen: 'We've decided to move forward...'",
          "entry_id": 11
        }
      ]
    },
    "routing": {
      "agent": "coordinator",
      "action": "route",
      "message_id": 22,
      "topics": ["engineering", "strategy"],
      "importance": 0.9,
      "current_recipients": 3,
      "recommended_recipients": [
        {
          "person_id": 6,
          "name": "James Rivera",
          "team": "Product",
          "relevance": 0.5,
          "reasons": ["Team 'Product' is relevant to topics [strategy]"]
        }
      ],
      "reasoning": "Analyzed message topics (engineering, strategy) and importance (0.9)..."
    },
    "new_conflicts": []
  }
}
```

---

## Knowledge Base

### `GET /api/knowledge`

List all active knowledge entries.

**Query Parameters:**
| Param    | Type   | Required | Default  | Description |
|----------|--------|----------|----------|-------------|
| category | string | No       | —        | Filter: decision, fact, policy, update |
| status   | string | No       | active   | Filter: active, superseded, archived |

**Response:**
```json
[
  {
    "id": 1,
    "title": "Company Mission",
    "content": "Build the world's most intelligent organizational communication platform.",
    "category": "fact",
    "status": "active",
    "confidence": 0.9,
    "version": 1,
    "tags": ["strategy"],
    "created_at": "2026-02-06T10:00:00",
    "updated_at": "2026-02-07T08:00:00"
  }
]
```

### `GET /api/knowledge/{entry_id}`

Get a single knowledge entry.

### `POST /api/knowledge`

Create a new knowledge entry.

**Request Body:**
```json
{
  "title": "New Policy",
  "content": "All deployments must be reviewed by senior engineer.",
  "category": "policy",
  "tags": ["engineering"],
  "created_by": 3
}
```

### `PUT /api/knowledge/{entry_id}`

Update a knowledge entry (creates new version).

**Request Body:**
```json
{
  "content": "Updated content here.",
  "change_reason": "Policy revised after security audit",
  "changed_by": 3
}
```

**Response:**
```json
{
  "agent": "memory",
  "action": "version_update",
  "entry_id": 1,
  "new_version": 2,
  "description": "Knowledge updated to v2: Policy revised after security audit"
}
```

### `GET /api/knowledge/{entry_id}/versions`

Get version history for a knowledge entry.

**Response:**
```json
[
  {
    "id": 2,
    "entry_id": 1,
    "version": 2,
    "content": "Updated content...",
    "change_reason": "Policy revised",
    "timestamp": "2026-02-07T12:00:00"
  },
  {
    "id": 1,
    "entry_id": 1,
    "version": 1,
    "content": "Original content...",
    "change_reason": "Initial creation",
    "timestamp": "2026-02-06T10:00:00"
  }
]
```

---

## Knowledge Graph

### `GET /api/graph`

Get the full organizational knowledge graph. Used by the D3.js visualization.

**Response:**
```json
{
  "nodes": [
    {
      "id": "person_1",
      "label": "Alex Chen",
      "type": "person",
      "group": "Executive",
      "size": 1.0,
      "color": "#f97316",
      "metadata": { "role": "CEO", "email": "alex@nexus.ai" }
    },
    {
      "id": "team_1",
      "label": "Engineering",
      "type": "team",
      "group": "Engineering",
      "size": 2.0,
      "color": "#3b82f6",
      "metadata": { "description": "Core engineering team" }
    },
    {
      "id": "topic_engineering",
      "label": "Engineering",
      "type": "topic",
      "group": "topics",
      "size": 1.5,
      "color": "#3b82f6",
      "metadata": {}
    },
    {
      "id": "decision_3",
      "label": "Architecture Decision: Microservi",
      "type": "decision",
      "group": "decisions",
      "size": 1.2,
      "color": "#ef4444",
      "metadata": { "content": "Approved migration to...", "version": 2 }
    }
  ],
  "edges": [
    {
      "source": "person_1",
      "target": "team_7",
      "weight": 0.5,
      "label": "member of",
      "type": "belongs_to"
    },
    {
      "source": "person_3",
      "target": "person_4",
      "weight": 3,
      "label": "3 msgs",
      "type": "communicates"
    }
  ]
}
```

**Node types:** `person`, `team`, `topic`, `decision`  
**Edge types:** `belongs_to`, `communicates`, `discusses`, `created`, `about`

### `GET /api/graph/stakeholders`

Get stakeholder influence map with centrality scores.

**Response:**
```json
{
  "stakeholders": [
    {
      "id": "person_1",
      "name": "Alex Chen",
      "role": "CEO",
      "team": "Executive",
      "betweenness": 0.2456,
      "degree": 8,
      "in_degree": 5,
      "out_degree": 3,
      "influence_score": 0.467
    }
  ],
  "total_people": 15,
  "total_connections": 32,
  "key_connectors": ["Alex Chen", "Marcus Johnson", "James Rivera"]
}
```

### `GET /api/graph/communication-flow`

Get team-level communication flow data.

**Response:**
```json
{
  "cross_team_flows": [
    { "source": "Engineering", "target": "Executive", "volume": 5 },
    { "source": "Product", "target": "Engineering", "volume": 3 }
  ],
  "internal_communication": [
    { "team": "Engineering", "volume": 4 },
    { "team": "Product", "volume": 2 }
  ],
  "total_cross_team": 25,
  "total_internal": 10
}
```

---

## Conflicts

### `GET /api/conflicts`

List all detected conflicts.

**Query Parameters:**
| Param  | Type   | Required | Description |
|--------|--------|----------|-------------|
| status | string | No       | Filter: open, reviewing, resolved |

**Response:**
```json
[
  {
    "id": 1,
    "entry_a_id": 3,
    "entry_b_id": 5,
    "description": "Revenue forecast suggests 40% growth while ops warns about decreasing runway...",
    "severity": "high",
    "status": "open",
    "detected_at": "2026-02-07T06:00:00",
    "resolved_at": null
  }
]
```

### `PUT /api/conflicts/{conflict_id}/resolve`

Mark a conflict as resolved.

**Response:**
```json
{ "status": "resolved", "id": 1 }
```

### `GET /api/conflicts/scan`

Manually trigger a full conflict scan. Returns new conflicts, overloaded people, stale knowledge, and gaps.

**Response:**
```json
{
  "new_conflicts": [
    {
      "entry_a": "Q1 Revenue Target",
      "entry_b": "Financial Review",
      "severity": "high",
      "overlap": 0.35
    }
  ],
  "overloaded_people": [
    {
      "person_id": 1,
      "name": "Alex Chen",
      "team": "Executive",
      "received": 12,
      "sent": 5,
      "total": 17,
      "status": "warning"
    }
  ],
  "stale_knowledge": [
    {
      "id": 2,
      "title": "Old Policy",
      "category": "policy",
      "last_updated": "2026-01-01T00:00:00",
      "days_stale": 37
    }
  ],
  "knowledge_gaps": [
    {
      "team": "Design",
      "people": 2,
      "knowledge_items": 1,
      "ratio": 0.5,
      "recommendation": "Team 'Design' has low knowledge documentation."
    }
  ]
}
```

---

## AI Actions

### `GET /api/ai-actions`

List recent AI agent actions/recommendations.

**Query Parameters:**
| Param | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| limit | int  | No       | 20      | Max actions to return |

**Response:**
```json
[
  {
    "id": 1,
    "action_type": "route",
    "description": "Routed architecture decision to Sales team",
    "reasoning": "Detected topic overlap between engineering...",
    "agent": "coordinator",
    "target_people": ["Mike Torres", "Amy Foster"],
    "status": "executed",
    "created_at": "2026-02-07T10:00:00"
  }
]
```

**Action types:** `route`, `amplify`, `restrict`, `summarize`, `flag`  
**Statuses:** `pending`, `executed`, `dismissed`

---

## Daily Digest

### `GET /api/digest`

Generate an AI daily digest of organizational activity.

**Query Parameters:**
| Param | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| hours | int  | No       | 48      | Lookback window |

**Response:**
```json
{
  "date": "2026-02-07",
  "summary": "In the last 48 hours: 21 messages were exchanged. 4 key decisions were made. 2 conflicts detected. Top topics: engineering, product, strategy. Overall sentiment: neutral.",
  "key_decisions": [
    "Architecture Decision: Microservices",
    "Product Strategy: Enterprise First"
  ],
  "new_knowledge": 10,
  "messages_processed": 21,
  "conflicts_detected": 2,
  "top_topics": [
    { "topic": "engineering", "count": 8 },
    { "topic": "product", "count": 5 }
  ],
  "communication_heatmap": [
    { "from_to": "Engineering→Executive", "count": 5 }
  ],
  "avg_sentiment": 0.15
}
```

---

## AI Assistant (Ask AI)

### `POST /api/ask`

Ask the AI Chief of Staff any organizational question. Uses OpenAI when configured.

**Request Body:**
```json
{
  "question": "Who knows about the product strategy?",
  "person_id": 1
}
```

**Response:**
```json
{
  "answer": "Based on the knowledge graph, the following people have relevant expertise: James Rivera, Nina Patel. Found 3 relevant knowledge entries.",
  "sources": [
    { "type": "knowledge", "title": "Product Strategy: Enterprise First" }
  ],
  "related_people": ["James Rivera", "Nina Patel"],
  "confidence": 0.7,
  "agent_reasoning": [
    {
      "step": 1,
      "agent": "coordinator",
      "action": "parse_question",
      "detail": "Understanding question intent: 'Who knows about the product strategy?'"
    },
    {
      "step": 2,
      "agent": "memory",
      "action": "search_expertise",
      "detail": "Searching organizational graph for topic experts"
    },
    {
      "step": 3,
      "agent": "coordinator",
      "action": "identify_experts",
      "detail": "Found 2 relevant experts from 3 knowledge items"
    }
  ]
}
```

---

## Analytics

### `GET /api/analytics/overview`

Get high-level organizational analytics.

**Response:**
```json
{
  "total_people": 15,
  "total_messages": 21,
  "total_knowledge": 10,
  "total_decisions": 4,
  "open_conflicts": 2,
  "total_ai_actions": 5,
  "channel_distribution": {
    "email": 12,
    "slack": 5,
    "meeting": 2,
    "voice": 2
  },
  "team_activity": [
    { "team": "Engineering", "messages": 6, "color": "#3b82f6" },
    { "team": "Product", "messages": 3, "color": "#8b5cf6" },
    { "team": "Executive", "messages": 4, "color": "#f97316" }
  ]
}
```

---

## Process All Messages

### `POST /api/process-all`

Re-process all existing messages through the AI agent pipeline. Useful after seeding data.

**Response:**
```json
{
  "processed": 21,
  "new_conflicts": []
}
```
