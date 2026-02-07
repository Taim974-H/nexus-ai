# AI Agents System

NexusAI uses a multi-agent architecture where each agent has a specific responsibility. When a new message arrives, agents run in a pipeline.

---

## Agent Pipeline

When a message is sent via `POST /api/messages`, the following pipeline executes:

```
New Message
    │
    ▼
┌──────────────────────────────────────────┐
│ Step 1: MEMORY AGENT                     │
│                                          │
│ • Extracts topics from message content   │
│ • Scores importance (0-1)                │
│ • Calculates sentiment (-1 to 1)         │
│ • Detects decisions → creates Knowledge  │
│ • Stores enriched data back to message   │
└──────────────┬───────────────────────────┘
               │
               ▼
┌──────────────────────────────────────────┐
│ Step 2: COORDINATOR AGENT                │
│                                          │
│ • Determines who else should see this    │
│ • Matches topics to relevant teams       │
│ • Identifies leadership for high-import  │
│ • Creates routing recommendations        │
│ • Logs AIAction records                  │
└──────────────┬───────────────────────────┘
               │
               ▼
┌──────────────────────────────────────────┐
│ Step 3: CRITIC AGENT                     │
│                                          │
│ • Scans for contradictions in knowledge  │
│ • Detects conflicting language           │
│ • Creates Conflict records if found      │
└──────────────┬───────────────────────────┘
               │
               ▼
         Pipeline Result
         (returned in API response)
```

---

## 1. Memory Agent (`agents/memory.py`)

**Role:** Manages the organizational memory — the living source of truth.

### Functions

| Function | Input | Output | Description |
|----------|-------|--------|-------------|
| `extract_topics(text)` | Message text | `["engineering", "product"]` | Classifies into 8 topic categories |
| `calculate_importance(text)` | Message text | `0.9` (float) | Scores urgency (0-1) |
| `calculate_sentiment(text)` | Message text | `0.5` (float) | Sentiment (-1 to 1) |
| `is_decision(text)` | Message text | `true/false` | Detects decisions/action items |
| `extract_summary(text)` | Message text | `"Short summary..."` | First meaningful sentence |

### OpenAI Integration

When `OPENAI_API_KEY` is configured:
- `extract_topics` → Sends text to GPT for accurate topic classification
- `calculate_importance` → GPT scores importance contextually  
- `calculate_sentiment` → GPT analyzes nuanced sentiment
- `is_decision` → GPT detects subtle decisions
- `extract_summary` → GPT generates concise summaries

**Fallback:** All functions have local keyword-based implementations that work without OpenAI.

### Topic Categories
```
engineering  → code, deploy, api, bug, feature, sprint, release...
product      → roadmap, user, feedback, design, prototype, launch...
sales        → revenue, pipeline, deal, client, prospect, quota...
marketing    → campaign, brand, content, social, seo, analytics...
operations   → process, efficiency, logistics, supply, vendor...
hr           → hiring, onboarding, culture, benefits, performance...
finance      → budget, forecast, expense, profit, funding...
strategy     → vision, mission, pivot, growth, expansion...
```

### Decision Auto-Extraction

When a message is detected as containing a decision, the Memory Agent:
1. Creates a new `KnowledgeEntry` with `category="decision"`
2. Creates an initial `KnowledgeVersion` 
3. Links it to the source message via `source_message_id`

---

## 2. Coordinator Agent (`agents/coordinator.py`)

**Role:** Routes information to the right people and answers questions.

### Methods

**`route_message(message)`**  
Determines who else should see a message beyond explicit recipients.
- Maps topics to relevant teams
- Checks if high-importance messages need leadership attention
- Creates AIAction records for routing recommendations

**`generate_daily_digest(hours=24)`**  
Compiles a daily organizational digest:
- Message count and topic distribution
- Key decisions made
- New conflicts detected
- Communication heatmap (which teams talk to which)
- Average sentiment
- When OpenAI is connected, produces a polished natural language summary

**`answer_question(question, person_id=None)`**  
The AI Chief of Staff answering system:

With OpenAI:
1. Gathers all knowledge entries as context
2. Sends question + context to OpenAI
3. Returns AI-generated answer with reasoning chain

Without OpenAI (falls back to):
1. Pattern matching for question type (what changed / who knows / status / general)
2. Keyword search across knowledge base
3. Returns structured answer with sources

**Reasoning Chain Categories:**
| Question Pattern | Approach |
|-----------------|----------|
| "What changed today?" | Generates daily digest |
| "Who knows about X?" | Searches knowledge by topic, finds creators |
| "What is the status/truth?" | Lists recent active knowledge entries |
| General questions | Keyword search across all entries |

---

## 3. Critic Agent (`agents/critic.py`)

**Role:** Detects contradictions, conflicts, and organizational health issues.

### Methods

**`scan_for_conflicts()`**  
Compares all active knowledge entries pairwise:
1. Checks topic overlap (must share at least one tag)
2. Measures keyword overlap (Jaccard similarity, stop words removed)
3. Checks for contradiction signal pairs (increase/decrease, approve/reject, etc.)
4. If overlap > 15% AND contradiction signals found → creates Conflict

Contradiction signal pairs:
```
increase ↔ decrease    approve ↔ reject     start ↔ stop
yes ↔ no               accept ↔ decline     expand ↔ reduce
hire ↔ fire            launch ↔ cancel      agree ↔ disagree
success ↔ failure      profit ↔ loss        grow ↔ shrink
```

**`check_overload(hours=24)`**  
Identifies people receiving too many messages:
- Counts sent + received messages in the time window
- Threshold: >15 messages = warning, >25 = critical

**`detect_stale_knowledge(days=30)`**  
Finds knowledge entries not updated in 30+ days.

**`detect_knowledge_gaps()`**  
Identifies teams with fewer knowledge entries than team members.

---

## 4. Summarizer Agent (`agents/summarizer.py`)

**Role:** Generates structured summaries.

### Methods

**`summarize_meeting(messages)`**  
Creates structured meeting summaries from message lists.

**`team_activity_summary(team_name, hours=24)`**  
Generates per-team activity reports including:
- Team members
- Recent messages from team members
- Activity summary text

---

## Knowledge Graph Service (`services/knowledge_graph.py`)

**Not an agent, but used by the graph endpoints.**

Builds a NetworkX DiGraph with 4 node types and 5 edge types:

### Node Types
| Type | ID Format | Size | Color |
|------|-----------|------|-------|
| person | `person_1` | 1.0 | Team color |
| team | `team_1` | 2.0 | Team color |
| topic | `topic_engineering` | 1.5 | Topic color |
| decision | `decision_3` | 1.2 | Red (#ef4444) |

### Edge Types
| Type | From | To | Weight |
|------|------|----|--------|
| `belongs_to` | person | team | 0.5 |
| `communicates` | person | person | Message count |
| `discusses` | person | topic | Discussion count |
| `created` | person | decision | 1 |
| `about` | decision | topic | 1 |

### Computations
- **Betweenness centrality** — identifies key connectors
- **Degree centrality** — measures communication volume
- **Influence score** — `betweenness × 0.6 + normalized_degree × 0.4`
- **Communication flow** — cross-team vs internal message volumes
