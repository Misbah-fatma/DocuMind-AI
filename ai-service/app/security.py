import hmac
import logging

from fastapi import Header, HTTPException, status

from app.config import get_settings

logger = logging.getLogger(__name__)
_warned = False


def require_internal_key(x_internal_key: str | None = Header(default=None)) -> None:
    """Only the Express API may call the AI endpoints."""
    global _warned
    expected = get_settings().internal_api_key
    if not expected:
        if not _warned:
            logger.warning("AI_SERVICE_KEY is not set — internal endpoints are unprotected (dev only)")
            _warned = True
        return
    if not x_internal_key or not hmac.compare_digest(x_internal_key, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal API key")
