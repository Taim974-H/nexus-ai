# OpenAI Setup Guide

## Overview

NexusAI works in two modes:
1. **With OpenAI** — More accurate topic extraction, sentiment analysis, natural language answers, and polished digests
2. **Without OpenAI** — Falls back to local keyword-based NLP (works offline, no API costs)

The system gracefully falls back to local NLP if OpenAI is not configured or the API call fails.

---

## Setup Steps

### 1. Get an OpenAI API Key

1. Go to [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. Sign in or create an account
3. Click "Create new secret key"
4. Copy the key (starts with `sk-`)

### 2. Configure the .env File

Edit `backend/.env`:

```env
# Replace with your actual key
OPENAI_API_KEY=sk-your-actual-api-key-here

# Choose your model (gpt-4o-mini is recommended for cost efficiency)
OPENAI_MODEL=gpt-4o-mini
```

### 3. Install the OpenAI Package

```bash
cd backend
pip install openai python-dotenv
```

### 4. Restart the Backend

```bash
python run.py
```

### 5. Verify Connection

Check the health endpoint:
```
GET http://localhost:8000/api/health
```

Response should show:
```json
{
  "openai_connected": true,
  "openai_model": "gpt-4o-mini"
}
```

The frontend sidebar will also show "OpenAI Connected" in green.

---

## What OpenAI Powers

| Feature | With OpenAI | Without OpenAI |
|---------|-------------|----------------|
| **Topic Extraction** | GPT classifies topics with context understanding | Keyword matching against word lists |
| **Importance Scoring** | GPT scores based on organizational context | Keyword matching (urgent=0.9, important=0.6) |
| **Sentiment Analysis** | GPT detects nuanced sentiment | Positive/negative word counting |
| **Decision Detection** | GPT identifies subtle decisions | Keyword matching ("decided", "approved", etc.) |
| **Text Summarization** | GPT generates natural summaries | First meaningful sentence extraction |
| **AI Assistant Answers** | GPT answers with full knowledge base context | Keyword search + pattern matching |
| **Daily Digest** | GPT writes polished executive summary | Template-based summary |
| **Conflict Detection** | Not yet (keyword-based) | Keyword overlap + contradiction signals |

---

## Model Options

| Model | Cost | Speed | Quality | Recommended For |
|-------|------|-------|---------|-----------------|
| `gpt-4o-mini` | Very Low | Fast | Good | **Default — best for hackathon demos** |
| `gpt-4o` | Medium | Fast | Excellent | Production use |
| `gpt-4-turbo` | High | Medium | Excellent | Complex analysis |
| `gpt-3.5-turbo` | Very Low | Very Fast | Adequate | Budget-conscious |

---

## Cost Estimation

With `gpt-4o-mini` and the demo data (21 messages):
- Processing all messages: ~$0.01
- Each AI Assistant question: ~$0.002
- Daily digest generation: ~$0.003
- Estimated demo session: **< $0.05 total**

---

## Architecture

```
┌─────────────────────────────────────────────┐
│          services/openai_service.py          │
│                                             │
│  Centralized OpenAI interface with:         │
│  • chat_completion(system, user, temp)      │
│  • extract_topics_ai(text)                  │
│  • calculate_importance_ai(text)            │
│  • calculate_sentiment_ai(text)             │
│  • detect_decision_ai(text)                 │
│  • summarize_text_ai(text)                  │
│  • answer_question_ai(q, context, entries)  │
│  • detect_conflicts_ai(entry_a, entry_b)    │
│  • generate_digest_ai(summary, decisions)   │
│                                             │
│  Each function returns None if OpenAI       │
│  is not available → agent falls back        │
│  to local NLP.                              │
└─────────────────────────────────────────────┘
         ▲           ▲           ▲
         │           │           │
    ┌────┘     ┌─────┘     ┌─────┘
    │          │           │
┌───┴───┐ ┌───┴──────┐ ┌──┴────────┐
│Memory │ │Coordinator│ │  Critic   │
│Agent  │ │  Agent    │ │  Agent    │
└───────┘ └──────────┘ └───────────┘
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `openai_connected: false` | Check that `OPENAI_API_KEY` in `.env` is not the placeholder value |
| `ImportError: openai` | Run `pip install openai` |
| `openai.AuthenticationError` | API key is invalid — regenerate at platform.openai.com |
| `openai.RateLimitError` | You've exceeded your usage limit — check billing |
| Slow responses | Switch to `gpt-4o-mini` or `gpt-3.5-turbo` |
| AI answers are generic | Ensure messages have been processed (`POST /api/process-all`) |
