from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from services.memory_service import save_memory, search_memory, get_recent_memories

router = APIRouter()


class SaveMemoryRequest(BaseModel):
    content: str
    metadata: dict = {}


class SearchMemoryRequest(BaseModel):
    query: str
    n_results: int = 5


@router.post("/memory/save")
async def save(req: SaveMemoryRequest):
    doc_id = save_memory(req.content, req.metadata)
    return JSONResponse({"id": doc_id, "status": "saved"})


@router.post("/memory/search")
async def search(req: SearchMemoryRequest):
    results = search_memory(req.query, req.n_results)
    return JSONResponse({"results": results, "count": len(results)})


@router.get("/memory/recent")
async def recent(limit: int = 10):
    results = get_recent_memories(limit)
    return JSONResponse({"results": results, "count": len(results)})
