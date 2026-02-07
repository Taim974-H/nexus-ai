# End-to-End Data Flow

This document traces how data flows through the system — from user action to database to UI.

---

## Flow 1: Sending a New Message

The most important flow — demonstrates the full agent pipeline.

```
USER ACTION: Sends message via POST /api/messages
─────────────────────────────────────────────────

Request Body:
{
  "sender_id": 1,
  "recipient_ids": [2, 3],
  "content": "We've decided to prioritize the API refactoring.",
  "channel": "email",
  "subject": "Sprint Planning"
}

         │
         ▼

STEP 1: Create Message Record
─────────────────────────────
→ INSERT into messages table
→ INSERT into message_recipients (one per recipient)
→ message.id = 22

         │
         ▼

STEP 2: Memory Agent processes message
───────────────────────────────────────
→ extract_topics("We've decided to prioritize the API refactoring")
  Result: ["engineering"]                    (via OpenAI or keyword match)
→ calculate_importance(...)
  Result: 0.9                                ("prioritize" triggers high)
→ calculate_sentiment(...)
  Result: 0.5                                (neutral-positive)
→ UPDATE messages SET topics=["engineering"], importance=0.9, sentiment=0.5

→ is_decision("We've decided to...")
  Result: true                               ("decided" is a decision keyword)
→ INSERT into knowledge_entries:
  title="Decision: We've decided to prioritize the API refactoring"
  category="decision", confidence=0.85, version=1
→ INSERT into knowledge_versions:
  version=1, content=..., change_reason="Auto-extracted from communication"

         │
         ▼

STEP 3: Coordinator Agent routes message
─────────────────────────────────────────
→ Topics: ["engineering"] → relevant teams: ["Engineering"]
→ importance: 0.9 → check leadership roles
→ Find people not already recipients but in relevant teams/roles
→ Recommended recipients:
  [{"name": "James Rivera", "team": "Product", "relevance": 0.4}]
→ INSERT into ai_actions:
  action_type="route",
  description="Recommended routing to 1 additional people"

         │
         ▼

STEP 4: Critic Agent scans for conflicts
──────────────────────────────────────────
→ Compare new knowledge entry against all existing entries
→ Check for topic overlap + contradiction signals
→ If conflict found → INSERT into conflicts table
→ Result: [] (no conflicts this time)

         │
         ▼

STEP 5: WebSocket Broadcast
────────────────────────────
→ Send event to all connected WebSocket clients:
  { "type": "new_message", "message_id": 22, "agent_results": {...} }

         │
         ▼

RESPONSE (HTTP 200):
{
  "message_id": 22,
  "agent_pipeline": {
    "memory": { topics, importance, sentiment, actions },
    "routing": { recommended_recipients, reasoning },
    "new_conflicts": []
  }
}
```

---

## Flow 2: Dashboard Loading

```
USER ACTION: Opens Dashboard (or navigates to it)
─────────────────────────────────────────────────

Frontend fetches 3 endpoints in parallel:

GET /api/analytics/overview
GET /api/digest?hours=48
GET /api/ai-actions?limit=10

         │
         ▼

BACKEND: /api/analytics/overview
─────────────────────────────────
→ COUNT people → 15
→ COUNT messages → 21
→ COUNT knowledge_entries (active) → 10
→ COUNT knowledge_entries (category=decision) → 4
→ COUNT conflicts (status IN open, reviewing) → 2
→ COUNT ai_actions → 5
→ GROUP messages BY channel → { email: 12, slack: 5, meeting: 2, voice: 2 }
→ For each team: COUNT messages by team members → team_activity array

BACKEND: /api/digest?hours=48
──────────────────────────────
→ Query messages from last 48 hours
→ Count topics across all messages
→ Query recent decisions
→ Count recent conflicts
→ Calculate avg sentiment
→ If OpenAI: generate polished summary
→ Else: template summary

BACKEND: /api/ai-actions?limit=10
───────────────────────────────────
→ SELECT * FROM ai_actions ORDER BY created_at DESC LIMIT 10

         │
         ▼

FRONTEND RENDERS:
├── Stat cards with counts
├── AI Daily Digest panel
├── Team Activity bar chart (Recharts)
├── Communication Channels pie chart (Recharts)
├── AI Agent Activity feed
└── Quick navigation cards
```

---

## Flow 3: Knowledge Graph Visualization

```
USER ACTION: Clicks "Knowledge Graph" in sidebar
─────────────────────────────────────────────────

GET /api/graph

         │
         ▼

BACKEND: KnowledgeGraphService.to_json()
────────────────────────────────────────
→ build_full_graph():
  1. Add team nodes (7 teams)
  2. Add person nodes (15 people)
  3. Add person→team edges (belongs_to)
  4. Count messages between each pair of people
  5. Add person→person edges (communicates, weighted by msg count)
  6. Extract all unique topics from messages
  7. Add topic nodes
  8. Add person→topic edges (discusses, weighted by discussion count)
  9. Add decision nodes (from knowledge_entries where category=decision)
  10. Add person→decision edges (created)
  11. Add decision→topic edges (about)

→ to_json():
  Export all nodes and edges as JSON arrays

         │
         ▼

RESPONSE:
{
  "nodes": [40+ nodes of type person/team/topic/decision],
  "edges": [60+ edges of type belongs_to/communicates/discusses/created/about]
}

         │
         ▼

FRONTEND: D3.js Force Simulation
──────────────────────────────────
→ Create force simulation (charge, link, center, collision)
→ Render SVG with zoom/pan/drag
→ Color-code nodes by type
→ Size nodes by importance
→ Weight edges by communication volume
→ Add click handlers for node selection
```

---

## Flow 4: AI Assistant Question

```
USER ACTION: Types "Who knows about the product strategy?" and hits Enter
───────────────────────────────────────────────────────────────────────────

POST /api/ask
Body: { "question": "Who knows about the product strategy?" }

         │
         ▼

BACKEND: CoordinatorAgent.answer_question()
────────────────────────────────────────────

Step 1: Parse question intent
→ reasoning_chain: [{ step:1, agent:"coordinator", action:"parse_question" }]

IF OpenAI available:
  Step 2: Gather all knowledge entries (20 most recent)
  Step 3: Send question + all knowledge + org context to OpenAI
  Step 4: Return AI-generated answer
  → confidence: 0.9
ELSE:
  Step 2: Pattern match "who knows" → search expertise
  Step 3: Search knowledge entries for matching words
  Step 4: Find people who created matching entries
  → Find "James Rivera" and "Nina Patel" via knowledge_entries.created_by
  → confidence: 0.7

         │
         ▼

RESPONSE:
{
  "answer": "Based on the knowledge graph, James Rivera and Nina Patel...",
  "sources": [{ "type": "knowledge", "title": "Product Strategy: Enterprise First" }],
  "related_people": ["James Rivera", "Nina Patel"],
  "confidence": 0.7,
  "agent_reasoning": [
    { step: 1, agent: "coordinator", action: "parse_question", detail: "..." },
    { step: 2, agent: "memory", action: "search_expertise", detail: "..." },
    { step: 3, agent: "coordinator", action: "identify_experts", detail: "..." }
  ]
}

         │
         ▼

FRONTEND RENDERS:
├── Answer text in chat bubble
├── Agent reasoning chain (animated steps)
├── Source references (expandable)
└── Confidence meter (color-coded bar)
```

---

## Flow 5: Conflict Detection Scan

```
USER ACTION: Opens Conflicts tab or clicks "Re-scan"
─────────────────────────────────────────────────────

Frontend fetches 3 endpoints in parallel:

GET /api/conflicts
GET /api/conflicts/scan
GET /api/knowledge

         │
         ▼

BACKEND: /api/conflicts/scan → CriticAgent
────────────────────────────────────────────

1. scan_for_conflicts():
   → Get all active knowledge entries
   → For each pair with shared topics:
     → Calculate keyword overlap (Jaccard similarity)
     → Check contradiction signals (increase↔decrease, etc.)
     → If overlap > 15% AND contradictions found:
       → INSERT into conflicts table
       → severity = "high" if overlap > 30%, else "medium"

2. check_overload(hours=24):
   → For each person, count sent + received messages
   → If total > 15 → flag as overloaded

3. detect_stale_knowledge(days=30):
   → Find entries with updated_at > 30 days ago

4. detect_knowledge_gaps():
   → For each team, compare number of people vs knowledge entries
   → Flag teams with ratio < 1.0

         │
         ▼

FRONTEND RENDERS:
├── Stats cards (open, resolved, overloaded, gaps)
├── Conflict cards (severity-coded)
│   └── Shows both conflicting entries + resolve button
├── Knowledge Gaps section
└── Stale Knowledge section
```

---

## Seed Data Flow

On first startup:

```
Backend starts → init_db() → seed_database()
                                    │
                                    ▼
                    Creates 7 teams
                    Creates 15 people across teams
                    Creates 21 messages (realistic conversations)
                    Creates 10 knowledge entries
                    Creates version history for entries
                    Creates 2 conflicts
                    Creates 5 AI actions

After seeding, call POST /api/process-all:
→ Memory Agent processes all 21 messages
→ Enriches each with topics, importance, sentiment
→ Auto-extracts decisions as knowledge entries
→ Critic Agent scans for conflicts
```
