import json
import logging
import urllib.request
import urllib.error
from typing import Optional
from backend.config import settings

logger = logging.getLogger("SDMERS_LLM")

def gemini_generate(prompt: str, json_mode: bool = False, timeout: float = 6.0) -> Optional[str]:
    """
    Invokes the Google Gemini REST API with the prompt.
    Returns the string text or parsed JSON string on success, or None on error or when no key is configured.
    """
    api_key = settings.GEMINI_API_KEY
    if not api_key or not api_key.strip():
        return None

    model = settings.GEMINI_MODEL or "gemini-1.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key.strip()}"

    generation_config = {
        "temperature": 0.2,
        "maxOutputTokens": 1024
    }
    if json_mode:
        generation_config["responseMimeType"] = "application/json"

    payload = {
        "contents": [
            {
                "parts": [{"text": prompt}]
            }
        ],
        "generationConfig": generation_config
    }

    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            if response.status != 200:
                logger.warning("Gemini API non-200 response: %s", response.status)
                return None
            body = response.read().decode("utf-8")
            result = json.loads(body)
            candidates = result.get("candidates", [])
            if not candidates:
                return None
            content_parts = candidates[0].get("content", {}).get("parts", [])
            if not content_parts:
                return None
            return content_parts[0].get("text", "").strip()
    except Exception as e:
        logger.info("Gemini API invocation skipped or failed (%s). Falling back to grounded rule engine.", e)
        return None

