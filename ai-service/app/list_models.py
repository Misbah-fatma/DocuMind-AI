"""List the Gemini models your API key can use for text generation.

    python -m app.list_models
"""

from google import genai

from app.config import get_settings


def main() -> None:
    key = get_settings().gemini_api_key
    if not key:
        raise SystemExit("GEMINI_API_KEY is not set (add it to ai-service/.env).")
    client = genai.Client(api_key=key)
    print(f"Current GEMINI_MODEL: {get_settings().llm_model}\n")
    for model in client.models.list():
        actions = getattr(model, "supported_actions", None) or []
        if "generateContent" in actions:
            print(f"  {model.name.removeprefix('models/'):40} {model.display_name or ''}")


if __name__ == "__main__":
    main()
