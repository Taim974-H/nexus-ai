"""
OpenAI Service — Handles all OpenAI API calls.
Provides a centralized interface for AI-powered features.
Falls back to local NLP when OPENAI_API_KEY is not configured.
"""
import os
import json
from typing import Dict, Any, List, Optional


def _get_client():
    """Lazy-load the OpenAI client so the app works without the package installed."""
    try:
        from openai import OpenAI
        api_key = os.getenv("OPENAI_API_KEY", "")
        if not api_key or api_key == "your-openai-api-key-here":
            return None
        return OpenAI(api_key=api_key)
    except ImportError:
        return None


def is_openai_available() -> bool:
    """Check if OpenAI API is configured and available."""
    return _get_client() is not None


def get_model() -> str:
    """Get the configured OpenAI model."""
    return os.getenv("OPENAI_MODEL", "gpt-4o-mini")


def chat_completion(
    system_prompt: str,
    user_message: str,
    temperature: float = 0.7,
    max_tokens: int = 1000,
) -> Optional[str]:
    """
    Send a chat completion request to OpenAI.
    Returns the response text, or None if OpenAI is not available.
    """
    client = _get_client()
    if not client:
        return None

    try:
        response = client.chat.completions.create(
            model=get_model(),
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return response.choices[0].message.content
    except Exception as e:
        print(f"[OpenAI Error] {e}")
        return None


def extract_topics_ai(text: str) -> Optional[List[str]]:
    """Use OpenAI to extract topics from message text."""
    result = chat_completion(
        system_prompt=(
            "You are an organizational communication analyst. "
            "Extract topic categories from the message. "
            "Return ONLY a JSON array of topic strings from this list: "
            '["engineering", "product", "sales", "marketing", "operations", "hr", "finance", "strategy"]. '
            "If none match, return [\"general\"]. No explanation."
        ),
        user_message=text,
        temperature=0.3,
        max_tokens=100,
    )
    if result:
        try:
            topics = json.loads(result.strip())
            if isinstance(topics, list):
                return topics
        except json.JSONDecodeError:
            pass
    return None


def calculate_importance_ai(text: str) -> Optional[float]:
    """Use OpenAI to score message importance."""
    result = chat_completion(
        system_prompt=(
            "You are an organizational communication analyst. "
            "Score the importance of the following message on a scale of 0.0 to 1.0. "
            "0.0 = trivial/FYI, 0.5 = normal, 1.0 = urgent/critical. "
            "Return ONLY a single decimal number, nothing else."
        ),
        user_message=text,
        temperature=0.2,
        max_tokens=10,
    )
    if result:
        try:
            return round(float(result.strip()), 2)
        except ValueError:
            pass
    return None


def calculate_sentiment_ai(text: str) -> Optional[float]:
    """Use OpenAI to score message sentiment."""
    result = chat_completion(
        system_prompt=(
            "You are a sentiment analyst. "
            "Score the sentiment of the following message on a scale of -1.0 to 1.0. "
            "-1.0 = very negative, 0.0 = neutral, 1.0 = very positive. "
            "Return ONLY a single decimal number, nothing else."
        ),
        user_message=text,
        temperature=0.2,
        max_tokens=10,
    )
    if result:
        try:
            return round(float(result.strip()), 2)
        except ValueError:
            pass
    return None


def detect_decision_ai(text: str) -> Optional[bool]:
    """Use OpenAI to detect if a message contains a decision."""
    result = chat_completion(
        system_prompt=(
            "You are an organizational communication analyst. "
            "Determine whether the following message contains a decision, action item, or resolution. "
            "Return ONLY 'true' or 'false', nothing else."
        ),
        user_message=text,
        temperature=0.2,
        max_tokens=10,
    )
    if result:
        return result.strip().lower() == "true"
    return None


def summarize_text_ai(text: str, max_length: int = 120) -> Optional[str]:
    """Use OpenAI to generate a concise summary."""
    result = chat_completion(
        system_prompt=(
            f"Summarize the following text in {max_length} characters or fewer. "
            "Be concise and capture the key point. Return ONLY the summary."
        ),
        user_message=text,
        temperature=0.5,
        max_tokens=100,
    )
    return result.strip() if result else None


def answer_question_ai(
    question: str,
    context: str,
    knowledge_entries: List[Dict[str, str]],
) -> Optional[Dict[str, Any]]:
    """
    Use OpenAI to answer an organizational question with context.
    Returns structured answer with reasoning.
    """
    knowledge_text = "\n".join(
        f"- [{e.get('category', 'fact')}] {e['title']}: {e['content']}"
        for e in knowledge_entries
    )

    result = chat_completion(
        system_prompt=(
            "You are the AI Chief of Staff for a tech organization. "
            "You have access to the organizational knowledge base below. "
            "Answer the user's question based on this data. "
            "Be specific, cite relevant knowledge entries, and provide actionable insight.\n\n"
            f"ORGANIZATIONAL CONTEXT:\n{context}\n\n"
            f"KNOWLEDGE BASE:\n{knowledge_text}"
        ),
        user_message=question,
        temperature=0.7,
        max_tokens=600,
    )
    if result:
        return {"answer": result.strip(), "used_openai": True}
    return None


def detect_conflicts_ai(entry_a: str, entry_b: str) -> Optional[Dict[str, Any]]:
    """Use OpenAI to analyze if two knowledge entries conflict."""
    result = chat_completion(
        system_prompt=(
            "You are a conflict detection system. Analyze whether these two organizational "
            "knowledge entries contradict each other. Return ONLY valid JSON with keys: "
            '"conflicts" (boolean), "severity" ("low"/"medium"/"high"/"critical"), '
            '"explanation" (string). No markdown, just JSON.'
        ),
        user_message=f"Entry A: {entry_a}\n\nEntry B: {entry_b}",
        temperature=0.3,
        max_tokens=200,
    )
    if result:
        try:
            return json.loads(result.strip())
        except json.JSONDecodeError:
            pass
    return None


def generate_digest_ai(
    messages_summary: str,
    decisions: List[str],
    conflicts_count: int,
    top_topics: List[str],
) -> Optional[str]:
    """Use OpenAI to generate a polished daily digest."""
    result = chat_completion(
        system_prompt=(
            "You are the AI Chief of Staff. Generate a clear, concise daily digest "
            "for the leadership team. Use bullet points where helpful. Be practical."
        ),
        user_message=(
            f"Today's activity summary:\n{messages_summary}\n\n"
            f"Key decisions: {', '.join(decisions) if decisions else 'None'}\n"
            f"Conflicts detected: {conflicts_count}\n"
            f"Top topics: {', '.join(top_topics)}"
        ),
        temperature=0.7,
        max_tokens=500,
    )
    return result.strip() if result else None
