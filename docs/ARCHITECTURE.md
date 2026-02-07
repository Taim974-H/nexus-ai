# System Architecture

## Overview

NexusAI is a full-stack application with a **Python FastAPI backend** and a **React TypeScript frontend**. The backend serves data via REST API endpoints, and the frontend consumes them through a Vite dev server proxy.

```
┌─────────────────────────────────────────────────────────────┐
│                     FRONTEND (React + TS)                   │
│                     http://localhost:5173                    │
│                                                             │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐   │
│  │Dashboard │ │Knowledge │ │Stakeholder│ │AI Assistant  │   │
│  │          │ │Graph(D3) │ │Map       │ │(Chat + Voice)│   │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └──────┬───────┘   │
│       │             │            │               │           │
│  ┌────┴─────────────┴────────────┴───────────────┴───────┐  │
│  │              api/client.ts (API Client)                │  │
│  │         All requests go to /api/* via proxy            │  │
│  └───────────────────────┬───────────────────────────────┘  │
└──────────────────────────┼──────────────────────────────────┘
                           │  Vite proxy: /api → :8000
                           ▼
┌──────────────────────────────────────────────────────────────┐
│                    BACKEND (FastAPI + Python)                 │
│                    http://localhost:8000                      │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │                   main.py (FastAPI App)                  │ │
│  │              20+ REST API Endpoints                     │ │
│  │              WebSocket /ws for real-time                 │ │
│  └───────┬──────────┬───────────┬──────────┬───────────────┘ │
│          │          │           │          │                  │
│  ┌───────▼──┐ ┌─────▼────┐ ┌───▼────┐ ┌──▼───────────┐     │
│  │ Memory   │ │Coordinator│ │ Critic │ │ Summarizer  │     │
│  │ Agent    │ │  Agent    │ │ Agent  │ │ Agent       │     │
│  └───┬──────┘ └─────┬────┘ └───┬────┘ └──────┬──────┘     │
│      │              │          │              │             │
│  ┌───▼──────────────▼──────────▼──────────────▼──────┐     │
│  │           services/openai_service.py               │     │
│  │     (Uses OpenAI API when key configured,          │     │
│  │      falls back to local NLP otherwise)            │     │
│  └────────────────────┬──────────────────────────────┘     │
│                       │                                     │
│  ┌────────────────────▼──────────────────────────────┐     │
│  │              SQLite Database (nexus.db)             │     │
│  │   People │ Teams │ Messages │ Knowledge │ Conflicts│     │
│  └───────────────────────────────────────────────────┘     │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         services/knowledge_graph.py (NetworkX)       │   │
│  │    Builds in-memory graph for stakeholder analysis   │   │
│  └──────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

## Tech Stack

### Backend
| Technology | Purpose |
|-----------|---------|
| **Python 3.11+** | Runtime |
| **FastAPI** | Web framework with auto-generated Swagger docs |
| **SQLAlchemy** | ORM for database access |
| **SQLite** | Local database (zero setup) |
| **NetworkX** | Graph library for knowledge graph computations |
| **Pydantic** | Request/response validation and serialization |
| **OpenAI SDK** | AI-powered analysis (optional, with fallback) |
| **python-dotenv** | Environment variable loading from .env |
| **Uvicorn** | ASGI server |

### Frontend
| Technology | Purpose |
|-----------|---------|
| **React 18** | UI framework |
| **TypeScript** | Type safety |
| **Vite** | Build tool + dev server with API proxy |
| **D3.js** | Knowledge graph force-directed visualization |
| **Recharts** | Dashboard charts (bar, pie) |
| **Tailwind CSS** | Utility-first styling |
| **Lucide React** | Icon library |
| **Web Speech API** | Voice input in AI Assistant |

## How Frontend Connects to Backend

1. **Vite Dev Proxy**: The `vite.config.ts` configures a proxy that forwards all `/api/*` requests from the frontend (port 5173) to the backend (port 8000).

2. **API Client**: `frontend/src/api/client.ts` provides typed functions for every backend endpoint. All fetch calls go through a single `request<T>()` function.

3. **No CORS issues in dev**: The Vite proxy handles cross-origin. In production, the backend has CORS middleware allowing all origins.

4. **WebSocket**: `/ws` is proxied for real-time updates (message broadcasts).

## Startup Flow

```
1. Backend starts (python run.py)
   → Loads .env (OpenAI key, DB URL)
   → Initializes SQLite database
   → Seeds demo data (if empty)
   → Starts FastAPI on port 8000

2. Frontend starts (npm run dev in frontend/)
   → Vite starts on port 5173
   → Proxies /api/* → http://localhost:8000
   → React app loads in browser

3. User opens http://localhost:5173
   → Dashboard fetches /api/analytics/overview, /api/digest, /api/ai-actions
   → Data renders in charts and cards
```
