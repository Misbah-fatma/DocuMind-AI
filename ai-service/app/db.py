from functools import lru_cache

from pymongo import MongoClient
from pymongo.collection import Collection
from pymongo.uri_parser import parse_uri

from app.config import get_settings


@lru_cache
def get_client() -> MongoClient:
    return MongoClient(get_settings().mongo_uri, appname="documind-ai-service")


def get_chunks_collection() -> Collection:
    settings = get_settings()
    db_name = settings.mongo_db or parse_uri(settings.mongo_uri).get("database") or "documind"
    return get_client()[db_name][settings.chunks_collection]
