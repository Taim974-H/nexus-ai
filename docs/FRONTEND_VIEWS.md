# Frontend Views & API Mapping

Each frontend view is a React component that fetches data from specific backend API endpoints.

---

## 1. Dashboard (`components/Dashboard.tsx`)

**Purpose:** High-level organizational overview with stats, charts, and AI digest.

**API Calls on Mount:**
| Endpoint | Method | What It Provides |
|----------|--------|------------------|
| `/api/analytics/overview` | GET | Stats cards (people, messages, knowledge, decisions, conflicts, AI actions), team activity bar chart data, channel distribution pie chart data |
| `/api/digest?hours=48` | GET | AI daily digest summary, key decisions list, top topics |
| `/api/ai-actions?limit=10` | GET | Recent AI agent activity feed |

**Data Displayed:**
- 6 stat cards (People, Messages, Knowledge Items, Decisions, Open Conflicts, AI Actions)
- AI Daily Digest panel with key decisions and top topics
- Team Activity bar chart (Recharts)
- Communication Channels pie chart (Recharts)
- AI Agent Activity feed with action type badges
- Quick navigation cards to other views

---

## 2. Knowledge Graph (`components/KnowledgeGraph.tsx`)

**Purpose:** Interactive force-directed graph visualization of organizational knowledge.

**API Calls on Mount:**
| Endpoint | Method | What It Provides |
|----------|--------|------------------|
| `/api/graph` | GET | Full graph with nodes (people, teams, topics, decisions) and edges (communication, membership, discussions) |

**Data Displayed:**
- D3.js force-directed graph with zoom/pan/drag
- Node shapes by type: circles (people), rectangles (teams), diamonds (decisions)
- Filter buttons by node type (All, People, Teams, Topics, Decisions)
- Selected node detail panel showing metadata
- Graph stats overlay (total nodes, edges)
- Legend showing node type colors

---

## 3. Stakeholder Map (`components/StakeholderMap.tsx`)

**Purpose:** Shows who influences whom, ranked by centrality scores.

**API Calls on Mount:**
| Endpoint | Method | What It Provides |
|----------|--------|------------------|
| `/api/graph/stakeholders` | GET | List of all people with influence scores, betweenness centrality, degree counts, key connectors |

**Data Displayed:**
- Summary cards (total people, total connections, key connectors)
- Influence score bar chart (horizontal bars, colored by team)
- Ranked stakeholder cards showing degree/in-degree/out-degree
- Betweenness centrality progress bar per person

---

## 4. Source of Truth (`components/SourceOfTruth.tsx`)

**Purpose:** Browse, search, create, and version knowledge entries.

**API Calls on Mount:**
| Endpoint | Method | What It Provides |
|----------|--------|------------------|
| `/api/knowledge` | GET | All active knowledge entries with version info |

**API Calls on User Action:**
| Endpoint | Method | Trigger | What It Does |
|----------|--------|---------|-------------|
| `/api/knowledge` | POST | Create form submit | Creates new knowledge entry |
| `/api/knowledge/{id}/versions` | GET | Click "Show History" | Fetches version history for an entry |

**Data Displayed:**
- Search bar and category filter (all, decision, fact, policy, update)
- Create new knowledge entry form (title, content, category, tags)
- Knowledge entry cards with category badges, version numbers, confidence scores
- Expandable version history timeline per entry

---

## 5. Communication Flow (`components/CommunicationFlow.tsx`)

**Purpose:** Visualize how information flows between teams.

**API Calls on Mount:**
| Endpoint | Method | What It Provides |
|----------|--------|------------------|
| `/api/graph/communication-flow` | GET | Cross-team flow data (source/target/volume), internal communication volumes per team, totals |

**Data Displayed:**
- Summary cards (total cross-team, total internal flows)
- Cross-team flow bars with gradient colors showing volume
- Internal communication bar chart per team
- SVG information flow map with teams positioned in circle, weighted flow lines

---

## 6. Conflict Detection (`components/ConflictDetection.tsx`)

**Purpose:** AI-detected contradictions, overloads, stale knowledge, and gaps.

**API Calls on Mount:**
| Endpoint | Method | What It Provides |
|----------|--------|------------------|
| `/api/conflicts` | GET | All conflicts with severity, status, and linked entries |
| `/api/conflicts/scan` | GET | Fresh scan results: new conflicts, overloaded people, stale knowledge, knowledge gaps |
| `/api/knowledge` | GET | Knowledge entries (for looking up conflict-referenced entries) |

**API Calls on User Action:**
| Endpoint | Method | Trigger | What It Does |
|----------|--------|---------|-------------|
| `/api/conflicts/{id}/resolve` | PUT | Click "Resolve" button | Marks conflict as resolved |

**Data Displayed:**
- Stats: open conflicts, resolved, overloaded people, knowledge gaps
- Severity-coded conflict cards (critical/high/medium/low with icons)
- Each card shows the two conflicting entries
- "Resolve" button per conflict
- Knowledge Gaps section with team coverage ratios
- Stale Knowledge section with days-since-update

---

## 7. AI Assistant (`components/AIAssistant.tsx`)

**Purpose:** Chat interface with multi-agent reasoning to answer organizational questions.

**API Calls on User Action:**
| Endpoint | Method | Trigger | What It Does |
|----------|--------|---------|-------------|
| `/api/ask` | POST | Send question (text or voice) | Returns AI answer with reasoning chain, sources, confidence |

**Data Displayed:**
- Chat message bubbles (user = blue, assistant = dark card)
- Multi-agent reasoning chain visualization (animated step-by-step)
- Source references linking to knowledge entries
- Confidence meter (color-coded bar)
- Voice input button (Web Speech API, Chrome only)
- Suggested starter questions
- Loading animation: "Agents are reasoning..."

---

## Frontend Type Definitions (`types/index.ts`)

All TypeScript interfaces matching the backend JSON schemas:

```typescript
Person, TeamInfo, Message, KnowledgeEntry, KnowledgeVersion,
Conflict, AIAction, GraphNode, GraphEdge, GraphData,
StakeholderInfo, DailyDigest, AskResponse, AnalyticsOverview,
CommunicationFlow, ViewType
```

## API Client (`api/client.ts`)

Single module exporting an `api` object with typed methods: 
`api.health()`, `api.getPeople()`, `api.getMessages()`, `api.getKnowledge()`, `api.getGraph()`, `api.getStakeholders()`, `api.getCommunicationFlow()`, `api.getConflicts()`, `api.scanConflicts()`, `api.getAIActions()`, `api.getDailyDigest()`, `api.ask()`, `api.getAnalytics()`, `api.processAll()`, etc.

All requests go through a shared `request<T>(path, options)` function that prepends `/api` and handles JSON serialization/error checking.
