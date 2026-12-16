from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

ObjectIdStr = Annotated[str, StringConstraints(pattern=r"^[a-fA-F0-9]{24}$")]


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=20_000)


class QueryRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    workspaceId: ObjectIdStr
    documentIds: list[ObjectIdStr] = Field(min_length=1, max_length=500)
    history: list[HistoryMessage] = Field(default_factory=list, max_length=20)


class SourceOut(BaseModel):
    sourceId: str
    documentId: str
    chunkId: str
    pageNumber: int
    excerpt: str
    score: float


class QueryResponse(BaseModel):
    answer: str
    sources: list[SourceOut]
