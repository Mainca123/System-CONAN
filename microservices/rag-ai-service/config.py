"""Runtime configuration. Read settings at startup so tests can isolate instances."""
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")
if ROOT.parent.name == "microservices":
    load_dotenv(ROOT.parent.parent / ".env")


def flag(name, default=False):
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def defaults():
    url = os.getenv("LLM_API_URL", "")
    ollama = os.getenv("OLLAMA_URL", "")
    return {
        "enabled": True, "apiUrl": url, "apiKey": os.getenv("LLM_API_KEY", ""),
        "model": os.getenv("LLM_MODEL", ""), "temperature": 0.2, "maxTokens": 500,
        "systemNote": "", "provider": os.getenv("LLM_PROVIDER", "ollama" if ollama and not url else "openai"),
        "ollamaUrl": ollama, "ollamaModel": os.getenv("OLLAMA_MODEL", ""),
    }
