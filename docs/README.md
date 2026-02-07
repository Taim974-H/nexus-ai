# NexusAI Documentation

Comprehensive documentation for the NexusAI — AI Operating System for Organizational Communication.

## Contents

| Document | Description |
|----------|-------------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System architecture, tech stack, and how components connect |
| [API_ENDPOINTS.md](API_ENDPOINTS.md) | All backend API endpoints with request/response JSON schemas |
| [DATA_MODELS.md](DATA_MODELS.md) | Database models and Pydantic schemas |
| [FRONTEND_VIEWS.md](FRONTEND_VIEWS.md) | Frontend components and which API endpoints each view calls |
| [AI_AGENTS.md](AI_AGENTS.md) | How the multi-agent AI system works |
| [OPENAI_SETUP.md](OPENAI_SETUP.md) | How to configure OpenAI API key and what it powers |
| [DATA_FLOW.md](DATA_FLOW.md) | End-to-end data flow: how a message goes from input to visualization |

## Quick Links

- **Backend runs on:** `http://localhost:8000`
- **Frontend runs on:** `http://localhost:5173`
- **API Docs (Swagger):** `http://localhost:8000/docs`
- **Health Check:** `GET http://localhost:8000/api/health`
