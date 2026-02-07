# 🧠 NexusAI — Superhuman AI Chief of Staff

> **AI Operating System for Organizational Communication**  
> Making information inside a company 100× more targeted, transparent, and actionable.

---

## 🚀 The Vision

NexusAI is an **agentic AI system** that becomes the brain of a company. It maps how information flows across teams, builds a stakeholder map and company knowledge graph, creates a living source of truth, and decides what to amplify, restrict, and route.

Not a chatbot. Not a feed. A new **intelligence layer** for how organizations think and coordinate.

---

## ✨ Core Features

| Feature | Description |
|---------|-------------|
| **Knowledge Graph** | Interactive D3.js visualization of people, teams, topics, and decisions |
| **Stakeholder Map** | Influence scoring using graph centrality — who connects whom |
| **Living Source of Truth** | Versioned knowledge entries with full history |
| **Communication Flow** | Team-to-team information flow visualization |
| **Conflict Detection** | AI critic agent detects contradictions and stale knowledge |
| **AI Assistant** | Ask anything about your organization with multi-agent reasoning |
| **Voice Input** | Web Speech API for low-friction voice interaction |
| **Daily Digest** | Auto-generated organizational summary |
| **Multi-Agent System** | Memory Agent + Coordinator Agent + Critic Agent + Summarizer Agent |

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────┐
│                    Frontend (React + TypeScript)       │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│  │Dashboard │ │Knowledge │ │Stakeholder│ │   AI     │ │
│  │          │ │  Graph   │ │   Map    │ │Assistant │ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ │
├──────────────────────────────────────────────────────┤
│                    FastAPI Backend (Python)            │
│  ┌──────────────────────────────────────────────────┐ │
│  │              Agent Pipeline                       │ │
│  │  ┌────────┐ ┌───────────┐ ┌────────┐ ┌────────┐ │ │
│  │  │Memory  │→│Coordinator│→│ Critic │→│Summarize│ │ │
│  │  │ Agent  │ │  Agent    │ │ Agent  │ │  Agent  │ │ │
│  │  └────────┘ └───────────┘ └────────┘ └────────┘ │ │
│  ├──────────────────────────────────────────────────┤ │
│  │  Knowledge Graph (NetworkX)  │  SQLite Database  │ │
│  └──────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────┘
```

---

## 📦 Tech Stack

**Backend:**
- Python 3.10+
- FastAPI (REST API + WebSocket)
- SQLAlchemy + SQLite
- NetworkX (graph algorithms)
- Multi-agent system (custom agents)

**Frontend:**
- React 18 + TypeScript
- Vite (build tool)
- D3.js (graph visualization)
- Recharts (analytics charts)
- Tailwind CSS (styling)
- Lucide React (icons)
- Web Speech API (voice input)

---

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- npm or yarn

### 1. Backend Setup

```bash
cd backend
pip install -r requirements.txt
python main.py
```

The backend starts at **http://localhost:8000** and auto-seeds demo data on first run.

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend starts at **http://localhost:5173** with API proxy to backend.

### 3. Open the App

Navigate to **http://localhost:5173** in your browser.

---

## 🧪 Demo Data

The app ships with realistic demo data simulating a tech startup:
- **15 people** across 7 teams (Engineering, Product, Design, Sales, Marketing, Operations, Executive)
- **21 messages** across email, Slack, meetings, and voice
- **10 knowledge entries** (decisions, facts, policies)
- **2 detected conflicts** (revenue vs. spending, strategy alignment)
- **5 AI actions** (routing, amplifying, flagging, summarizing, restricting)

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/people` | List all people |
| GET | `/api/teams` | List all teams |
| GET | `/api/messages` | List messages |
| POST | `/api/messages` | Send message (triggers agent pipeline) |
| GET | `/api/knowledge` | List knowledge entries |
| POST | `/api/knowledge` | Create knowledge entry |
| GET | `/api/knowledge/{id}/versions` | Version history |
| GET | `/api/graph` | Full knowledge graph |
| GET | `/api/graph/stakeholders` | Stakeholder influence map |
| GET | `/api/graph/communication-flow` | Team communication flow |
| GET | `/api/conflicts` | List conflicts |
| POST | `/api/ask` | Ask the AI assistant |
| GET | `/api/digest` | Daily organizational digest |
| GET | `/api/analytics/overview` | Analytics dashboard data |

---

## 🤖 Agent System

### Memory Agent
- Extracts topics, importance, and sentiment from messages
- Auto-detects decisions and creates knowledge entries
- Manages version history for organizational truth

### Coordinator Agent
- Routes information to relevant stakeholders
- Generates daily organizational digests
- Answers questions using multi-step reasoning chain

### Critic Agent
- Detects contradictions between knowledge entries
- Identifies information overload per person
- Flags stale knowledge and knowledge gaps

### Summarizer Agent
- Generates meeting summaries
- Creates team activity reports
- Compiles cross-team insights

---

## 🎯 Example Scenarios

1. **A meeting ends** → Memory agent extracts decisions, updates knowledge graph, coordinator notifies stakeholders
2. **A decision is made** → Version-stamped and routed to affected teams
3. **"What changed today?"** → AI generates visual map of organizational updates
4. **A new stakeholder joins** → Instant context view with team, knowledge, and activity summary
5. **Conflicting information detected** → Critic agent flags it for human review

---

## 📁 Project Structure

```
hackNation2026/
├── backend/
│   ├── main.py                    # FastAPI application
│   ├── requirements.txt
│   ├── seed_data.py               # Demo data generation
│   ├── agents/
│   │   ├── memory.py              # Memory Agent
│   │   ├── coordinator.py         # Coordinator Agent
│   │   ├── critic.py              # Critic Agent
│   │   └── summarizer.py          # Summarizer Agent
│   ├── database/
│   │   └── db.py                  # SQLAlchemy models + SQLite
│   ├── models/
│   │   └── schemas.py             # Pydantic schemas
│   └── services/
│       └── knowledge_graph.py     # NetworkX graph service
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── src/
│       ├── App.tsx                # Main app w/ routing
│       ├── api/client.ts          # API client
│       ├── types/index.ts         # TypeScript types
│       └── components/
│           ├── Layout.tsx         # App layout + navigation
│           ├── Dashboard.tsx      # Main dashboard
│           ├── KnowledgeGraph.tsx  # D3.js graph visualization
│           ├── StakeholderMap.tsx  # Influence scoring view
│           ├── SourceOfTruth.tsx   # Versioned knowledge
│           ├── CommunicationFlow.tsx # Team flow visualization
│           ├── ConflictDetection.tsx  # Conflict/deconfliction view
│           └── AIAssistant.tsx    # Chat + voice assistant
└── README.md
```

---

Built for **hackNation 2026** 🏆
