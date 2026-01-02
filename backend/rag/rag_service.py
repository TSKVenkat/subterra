"""
RAG Service for Policy Chat Agent
Uses ChromaDB for vector storage and retrieval
"""

import os
import uuid
import logging
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import chromadb
from chromadb.config import Settings
from pypdf import PdfReader

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI
app = FastAPI(title="Subterra RAG Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ChromaDB setup
CHROMA_PERSIST_DIR = os.environ.get("CHROMA_PERSIST_DIR", "./chroma_data")
COLLECTION_NAME = "groundwater_reports"

# Initialize ChromaDB client
chroma_client = chromadb.PersistentClient(path=CHROMA_PERSIST_DIR)

# Get or create collection
collection = chroma_client.get_or_create_collection(
    name=COLLECTION_NAME,
    metadata={"description": "Groundwater policy reports and documents"}
)

# Request/Response models
class QueryRequest(BaseModel):
    query: str
    top_k: int = 5
    filter_metadata: Optional[dict] = None

class QueryResult(BaseModel):
    content: str
    source: str
    page: int
    score: float

class QueryResponse(BaseModel):
    results: List[QueryResult]
    query: str

class IngestResponse(BaseModel):
    document_id: str
    filename: str
    chunks_created: int
    message: str

class DocumentInfo(BaseModel):
    id: str
    filename: str
    chunks: int
    ingested_at: str


def chunk_text(text: str, chunk_size: int = 1000, overlap: int = 200) -> List[str]:
    """Split text into overlapping chunks."""
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end]
        if chunk.strip():
            chunks.append(chunk.strip())
        start = end - overlap
    return chunks


def extract_text_from_pdf(file_path: str) -> List[tuple]:
    """Extract text from PDF, returning (page_num, text) tuples."""
    reader = PdfReader(file_path)
    pages = []
    for i, page in enumerate(reader.pages):
        text = page.extract_text()
        if text and text.strip():
            pages.append((i + 1, text.strip()))
    return pages


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "collection": COLLECTION_NAME}


@app.post("/ingest", response_model=IngestResponse)
async def ingest_document(file: UploadFile = File(...)):
    """
    Ingest a PDF document into the vector store.
    Extracts text, chunks it, and stores embeddings.
    """
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    
    # Save uploaded file temporarily
    temp_path = f"/tmp/{uuid.uuid4()}_{file.filename}"
    try:
        with open(temp_path, "wb") as f:
            content = await file.read()
            f.write(content)
        
        # Extract text from PDF
        pages = extract_text_from_pdf(temp_path)
        if not pages:
            raise HTTPException(status_code=400, detail="Could not extract text from PDF")
        
        # Generate document ID
        doc_id = str(uuid.uuid4())[:8]
        
        # Process each page
        all_chunks = []
        all_metadatas = []
        all_ids = []
        
        for page_num, page_text in pages:
            chunks = chunk_text(page_text)
            for i, chunk in enumerate(chunks):
                chunk_id = f"{doc_id}_p{page_num}_c{i}"
                all_chunks.append(chunk)
                all_metadatas.append({
                    "source": file.filename,
                    "page": page_num,
                    "doc_id": doc_id,
                    "chunk_index": i
                })
                all_ids.append(chunk_id)
        
        # Add to ChromaDB (it will auto-generate embeddings)
        if all_chunks:
            collection.add(
                documents=all_chunks,
                metadatas=all_metadatas,
                ids=all_ids
            )
        
        logger.info(f"Ingested {file.filename}: {len(all_chunks)} chunks")
        
        return IngestResponse(
            document_id=doc_id,
            filename=file.filename,
            chunks_created=len(all_chunks),
            message=f"Successfully ingested {file.filename}"
        )
    
    finally:
        # Cleanup temp file
        if os.path.exists(temp_path):
            os.remove(temp_path)


@app.post("/query", response_model=QueryResponse)
async def query_documents(request: QueryRequest):
    """
    Query the vector store for relevant document chunks.
    Returns top_k most relevant chunks.
    """
    try:
        # Query ChromaDB
        results = collection.query(
            query_texts=[request.query],
            n_results=request.top_k,
            where=request.filter_metadata
        )
        
        query_results = []
        if results and results['documents'] and results['documents'][0]:
            for i, doc in enumerate(results['documents'][0]):
                metadata = results['metadatas'][0][i] if results['metadatas'] else {}
                distance = results['distances'][0][i] if results['distances'] else 0
                
                # Convert distance to similarity score (ChromaDB uses L2 distance by default)
                score = 1 / (1 + distance)
                
                query_results.append(QueryResult(
                    content=doc,
                    source=metadata.get('source', 'Unknown'),
                    page=metadata.get('page', 0),
                    score=score
                ))
        
        return QueryResponse(results=query_results, query=request.query)
    
    except Exception as e:
        logger.error(f"Query error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/documents")
async def list_documents():
    """List all ingested documents."""
    try:
        # Get all unique documents
        all_data = collection.get()
        
        # Group by doc_id
        docs = {}
        for i, metadata in enumerate(all_data.get('metadatas', [])):
            doc_id = metadata.get('doc_id', 'unknown')
            if doc_id not in docs:
                docs[doc_id] = {
                    'id': doc_id,
                    'filename': metadata.get('source', 'Unknown'),
                    'chunks': 0
                }
            docs[doc_id]['chunks'] += 1
        
        return {"documents": list(docs.values()), "total": len(docs)}
    
    except Exception as e:
        logger.error(f"List documents error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/documents/{doc_id}")
async def delete_document(doc_id: str):
    """Delete a document and all its chunks."""
    try:
        # Find all chunks with this doc_id
        all_data = collection.get(where={"doc_id": doc_id})
        
        if all_data and all_data['ids']:
            collection.delete(ids=all_data['ids'])
            return {"message": f"Deleted {len(all_data['ids'])} chunks", "doc_id": doc_id}
        else:
            raise HTTPException(status_code=404, detail="Document not found")
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Delete error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("RAG_PORT", 8001))
    uvicorn.run(app, host="0.0.0.0", port=port)
