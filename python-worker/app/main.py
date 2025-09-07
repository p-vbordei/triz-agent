"""
FastAPI Knowledge Processor for TRIZ Agent System
Handles document parsing, embedding generation, and knowledge extraction
"""

from fastapi import FastAPI, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import os
from dotenv import load_dotenv
import logging

from app.services.document_processor import DocumentProcessor
from app.services.embedding_service import EmbeddingService
from app.services.vector_store import VectorStore
from app.services.knowledge_extractor import KnowledgeExtractor
from app.services.patent_analyzer import PatentAnalyzer
from app.services.materials_analyzer import MaterialsAnalyzer

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="TRIZ Knowledge Processor",
    description="Processes documents, generates embeddings, and extracts TRIZ knowledge",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
document_processor = DocumentProcessor()
embedding_service = EmbeddingService()
vector_store = VectorStore()
knowledge_extractor = KnowledgeExtractor()
patent_analyzer = PatentAnalyzer()
materials_analyzer = MaterialsAnalyzer()

# Pydantic models
class ProcessDocumentRequest(BaseModel):
    content: str
    document_type: str  # "patent", "material", "solution", "paper"
    metadata: Optional[Dict[str, Any]] = {}

class EmbeddingRequest(BaseModel):
    text: str
    collection: str = "default"

class SearchRequest(BaseModel):
    query: str
    collection: str = "default"
    limit: int = 10
    filters: Optional[Dict[str, Any]] = {}

class ExtractKnowledgeRequest(BaseModel):
    text: str
    extraction_type: str  # "principles", "parameters", "contradictions", "materials"

class AnalyzePatentRequest(BaseModel):
    patent_text: str
    extract_principles: bool = True
    extract_materials: bool = True

class AnalyzeMaterialRequest(BaseModel):
    material_description: str
    extract_properties: bool = True
    find_applications: bool = True

# API Endpoints

@app.get("/")
async def root():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "TRIZ Knowledge Processor",
        "version": "1.0.0"
    }

@app.post("/api/process/document")
async def process_document(request: ProcessDocumentRequest):
    """Process a document and extract structured knowledge"""
    try:
        # Process the document
        processed = await document_processor.process(
            content=request.content,
            document_type=request.document_type,
            metadata=request.metadata
        )
        
        # Generate embedding
        embedding = await embedding_service.generate_embedding(processed["text"])
        
        # Store in vector database
        await vector_store.add_document(
            document_id=processed["id"],
            embedding=embedding,
            metadata=processed["metadata"],
            collection=request.document_type
        )
        
        return {
            "success": True,
            "document_id": processed["id"],
            "extracted_data": processed["extracted_data"],
            "metadata": processed["metadata"]
        }
    except Exception as e:
        logger.error(f"Document processing error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/process/file")
async def process_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    document_type: str = "general"
):
    """Process an uploaded file"""
    try:
        # Read file content
        content = await file.read()
        
        # Determine file type and process accordingly
        if file.filename.endswith('.pdf'):
            text = await document_processor.process_pdf(content)
        elif file.filename.endswith('.docx'):
            text = await document_processor.process_docx(content)
        elif file.filename.endswith('.txt'):
            text = content.decode('utf-8')
        else:
            raise HTTPException(status_code=400, detail="Unsupported file type")
        
        # Process in background
        background_tasks.add_task(
            process_document_background,
            text=text,
            document_type=document_type,
            filename=file.filename
        )
        
        return {
            "success": True,
            "message": "File processing started",
            "filename": file.filename
        }
    except Exception as e:
        logger.error(f"File processing error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/embeddings/generate")
async def generate_embedding(request: EmbeddingRequest):
    """Generate embedding for text"""
    try:
        embedding = await embedding_service.generate_embedding(request.text)
        
        # Optionally store in vector database
        if request.collection:
            await vector_store.add_embedding(
                embedding=embedding,
                text=request.text,
                collection=request.collection
            )
        
        return {
            "success": True,
            "embedding_size": len(embedding),
            "collection": request.collection
        }
    except Exception as e:
        logger.error(f"Embedding generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/search/vector")
async def vector_search(request: SearchRequest):
    """Perform vector similarity search"""
    try:
        # Generate query embedding
        query_embedding = await embedding_service.generate_embedding(request.query)
        
        # Search in vector store
        results = await vector_store.search(
            embedding=query_embedding,
            collection=request.collection,
            limit=request.limit,
            filters=request.filters
        )
        
        return {
            "success": True,
            "query": request.query,
            "results": results,
            "count": len(results)
        }
    except Exception as e:
        logger.error(f"Vector search error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/knowledge/extract")
async def extract_knowledge(request: ExtractKnowledgeRequest):
    """Extract TRIZ knowledge from text"""
    try:
        result = await knowledge_extractor.extract(
            text=request.text,
            extraction_type=request.extraction_type
        )
        
        return {
            "success": True,
            "extraction_type": request.extraction_type,
            "extracted_data": result
        }
    except Exception as e:
        logger.error(f"Knowledge extraction error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/patents/analyze")
async def analyze_patent(request: AnalyzePatentRequest):
    """Analyze a patent for TRIZ principles and innovations"""
    try:
        analysis = await patent_analyzer.analyze(
            patent_text=request.patent_text,
            extract_principles=request.extract_principles,
            extract_materials=request.extract_materials
        )
        
        return {
            "success": True,
            "analysis": analysis
        }
    except Exception as e:
        logger.error(f"Patent analysis error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/materials/analyze")
async def analyze_material(request: AnalyzeMaterialRequest):
    """Analyze material properties and applications"""
    try:
        analysis = await materials_analyzer.analyze(
            material_description=request.material_description,
            extract_properties=request.extract_properties,
            find_applications=request.find_applications
        )
        
        return {
            "success": True,
            "analysis": analysis
        }
    except Exception as e:
        logger.error(f"Material analysis error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/stats")
async def get_stats():
    """Get system statistics"""
    try:
        stats = await vector_store.get_statistics()
        
        return {
            "success": True,
            "statistics": stats
        }
    except Exception as e:
        logger.error(f"Stats retrieval error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Background task functions
async def process_document_background(text: str, document_type: str, filename: str):
    """Process document in background"""
    try:
        # Extract knowledge
        extracted = await knowledge_extractor.extract(text, "auto")
        
        # Generate embedding
        embedding = await embedding_service.generate_embedding(text)
        
        # Store in vector database
        await vector_store.add_document(
            document_id=filename,
            embedding=embedding,
            metadata={
                "type": document_type,
                "extracted": extracted
            },
            collection=document_type
        )
        
        logger.info(f"Successfully processed {filename}")
    except Exception as e:
        logger.error(f"Background processing error for {filename}: {e}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)