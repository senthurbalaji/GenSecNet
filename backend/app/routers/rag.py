from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import List
import os
import uuid
import datetime
import io
from pypdf.errors import PdfReadError
from pypdf import PdfReader
from app.core.database import get_db
from app.models.all_models import KnowledgeDocument, KnowledgeChunk, User
from app.security.auth import get_current_user, require_role

router = APIRouter()

try:
    from sentence_transformers import SentenceTransformer
    import chromadb
    CHROMA_CLIENT = chromadb.PersistentClient(path="./chroma_db")
    CHROMA_COLLECTION = CHROMA_CLIENT.get_or_create_collection(name="gensecnet_knowledge")
    EMBEDDER = SentenceTransformer('all-MiniLM-L6-v2')
    RAG_ENABLED = True
except Exception as e:
    print(f"RAG dependencies not fully loaded. Operating in ML-only fallback. Error: {e}")
    RAG_ENABLED = False

class SearchQuery(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    top_k: int = Field(default=5, ge=1, le=20)

class SearchResult(BaseModel):
    chunk_id: str
    document_title: str
    content: str
    similarity_score: float


def retrieve_knowledge(query: str, top_k: int = 5) -> list[dict]:
    if not RAG_ENABLED or not query.strip():
        return []

    query_embedding = EMBEDDER.encode([query]).tolist()
    results = CHROMA_COLLECTION.query(
        query_embeddings=query_embedding,
        n_results=top_k,
    )
    if not results.get("ids") or not results["ids"][0]:
        return []

    distances = results.get("distances") or [[]]
    metadatas = results.get("metadatas") or [[]]
    documents = results.get("documents") or [[]]
    retrieved = []
    for index, chunk_id in enumerate(results["ids"][0]):
        metadata = metadatas[0][index] if metadatas and metadatas[0] else {}
        distance = distances[0][index] if distances and distances[0] else None
        retrieved.append({
            "chunk_id": chunk_id,
            "document_title": metadata.get("title", "Unknown"),
            "content": documents[0][index] if documents and documents[0] else "",
            "similarity_score": 1.0 - distance if distance is not None else 0.0,
        })
    return retrieved

@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "analyst"]))
):
    if not RAG_ENABLED:
        raise HTTPException(status_code=501, detail="RAG dependencies missing. Operating in ML-only fallback.")
    
    filename = file.filename or ""
    extension = os.path.splitext(filename)[1].lower()
    if extension not in {".txt", ".md", ".pdf"}:
        raise HTTPException(status_code=400, detail="Only .txt, .md, and .pdf knowledge files are supported.")

    raw_content = await file.read(10 * 1024 * 1024 + 1)
    if len(raw_content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Maximum size is 10 MiB.")
    try:
        if extension == ".pdf":
            content = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(raw_content)).pages)
        else:
            content = raw_content.decode("utf-8")
    except (PdfReadError, UnicodeDecodeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="The knowledge file could not be read as valid text.") from exc
    if not content.strip():
        raise HTTPException(status_code=400, detail="The knowledge file contains no extractable text.")
    
    doc = KnowledgeDocument(
        uploaded_by=current_user.id,
        title=os.path.basename(filename),
        file_type=extension.lstrip("."),
        is_indexed=False
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    
    chunks = [content[i:i+500] for i in range(0, len(content), 450)]
    embeddings = EMBEDDER.encode(chunks).tolist()
    
    doc.chunk_count = len(chunks)
    
    ids = []
    metadatas = []
    
    for idx, (chunk_text, emb) in enumerate(zip(chunks, embeddings)):
        chunk_id = str(uuid.uuid4())
        ids.append(chunk_id)
        metadatas.append({"document_id": doc.id, "title": doc.title})
        
        kc = KnowledgeChunk(
            id=chunk_id,
            document_id=doc.id,
            chunk_index=idx,
            content=chunk_text,
            chroma_id=chunk_id,
            embedding_model="all-MiniLM-L6-v2"
        )
        db.add(kc)
        
    if chunks:
        CHROMA_COLLECTION.add(
            ids=ids,
            embeddings=embeddings,
            documents=chunks,
            metadatas=metadatas
        )
        
    doc.is_indexed = True
    db.commit()
    
    return {"status": "success", "document_id": doc.id, "chunks_indexed": len(chunks)}

@router.post("/search", response_model=List[SearchResult])
def search_knowledge(query: SearchQuery, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    return [
        SearchResult(**result)
        for result in retrieve_knowledge(query.query, query.top_k)
    ]

@router.get("/")
def list_documents(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    docs = db.query(KnowledgeDocument).all()
    return docs

@router.get("/status")
def get_knowledge_status(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    document_count = db.query(KnowledgeDocument).count()
    chunk_count = db.query(KnowledgeChunk).count()
    return {
        "enabled": RAG_ENABLED,
        "vector_store": "ChromaDB" if RAG_ENABLED else None,
        "embedding_model": "all-MiniLM-L6-v2" if RAG_ENABLED else None,
        "indexed_documents": db.query(KnowledgeDocument).filter(KnowledgeDocument.is_indexed.is_(True)).count(),
        "chunks": chunk_count,
        "document_count": document_count,
    }
