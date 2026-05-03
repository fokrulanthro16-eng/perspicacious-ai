import chromadb
from chromadb.config import Settings
from config import CHROMA_PATH
import uuid
from datetime import datetime

_client = None
_collection = None


def get_collection():
    global _client, _collection
    if _collection is None:
        _client = chromadb.PersistentClient(
            path=CHROMA_PATH,
            settings=Settings(anonymized_telemetry=False),
        )
        _collection = _client.get_or_create_collection(
            name="perspicacious_memory",
            metadata={"hnsw:space": "cosine"},
        )
    return _collection


def save_memory(content: str, metadata: dict = None) -> str:
    col = get_collection()
    doc_id = str(uuid.uuid4())
    meta = {"timestamp": datetime.utcnow().isoformat(), **(metadata or {})}
    col.add(documents=[content], metadatas=[meta], ids=[doc_id])
    return doc_id


def search_memory(query: str, n_results: int = 5) -> list[dict]:
    col = get_collection()
    count = col.count()
    if count == 0:
        return []
    n = min(n_results, count)
    results = col.query(query_texts=[query], n_results=n)
    output = []
    for i, doc in enumerate(results["documents"][0]):
        output.append({
            "content": doc,
            "metadata": results["metadatas"][0][i],
            "id": results["ids"][0][i],
        })
    return output


def get_recent_memories(limit: int = 10) -> list[dict]:
    col = get_collection()
    count = col.count()
    if count == 0:
        return []
    results = col.get(limit=min(limit, count), include=["documents", "metadatas"])
    output = []
    for i, doc in enumerate(results["documents"]):
        output.append({
            "content": doc,
            "metadata": results["metadatas"][i],
            "id": results["ids"][i],
        })
    return sorted(output, key=lambda x: x["metadata"].get("timestamp", ""), reverse=True)
