#!/usr/bin/env python3
"""
Knowledge Ingestion Pipeline for TRIZ Materials
Uses local embedding models and advanced document processing
"""

import os
import json
import hashlib
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional
from dataclasses import dataclass, asdict
from datetime import datetime

# Document processing
import PyPDF2
import docx
import markdown
from bs4 import BeautifulSoup
import tiktoken

# Embeddings
from sentence_transformers import SentenceTransformer
import numpy as np

# Database
import psycopg2
from psycopg2.extras import Json
import chromadb
from chromadb.config import Settings

# Progress bar
from tqdm import tqdm

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@dataclass
class DocumentChunk:
    """Represents a chunk of document text with metadata"""
    content: str
    source: str
    chunk_index: int
    total_chunks: int
    document_type: str
    metadata: Dict[str, Any]
    embedding: Optional[np.ndarray] = None
    hash: Optional[str] = None


class KnowledgeIngestionPipeline:
    """Pipeline for ingesting and processing TRIZ knowledge documents"""
    
    SUPPORTED_EXTENSIONS = {'.pdf', '.txt', '.md', '.docx', '.doc', '.html', '.rtf'}
    
    def __init__(
        self,
        embedding_model: str = "all-MiniLM-L6-v2",
        chunk_size: int = 1000,
        chunk_overlap: int = 200,
        use_gpu: bool = False
    ):
        """
        Initialize the ingestion pipeline
        
        Args:
            embedding_model: Name of the sentence transformer model
            chunk_size: Size of text chunks in tokens
            chunk_overlap: Overlap between chunks in tokens
            use_gpu: Whether to use GPU for embeddings
        """
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        
        # Initialize embedding model
        logger.info(f"Loading embedding model: {embedding_model}")
        device = 'cuda' if use_gpu else 'cpu'
        self.embedder = SentenceTransformer(embedding_model, device=device)
        
        # Initialize tokenizer for chunk size calculation
        self.tokenizer = tiktoken.get_encoding("cl100k_base")
        
        # Initialize vector stores
        self.chroma_client = None
        self.pg_conn = None
        
    def connect_databases(
        self,
        postgres_config: Optional[Dict[str, str]] = None,
        chroma_path: str = "./chroma_db"
    ):
        """Connect to PostgreSQL and ChromaDB"""
        
        # Connect to PostgreSQL if config provided
        if postgres_config:
            try:
                self.pg_conn = psycopg2.connect(**postgres_config)
                logger.info("Connected to PostgreSQL")
            except Exception as e:
                logger.error(f"Failed to connect to PostgreSQL: {e}")
        
        # Initialize ChromaDB
        self.chroma_client = chromadb.PersistentClient(
            path=chroma_path,
            settings=Settings(anonymized_telemetry=False)
        )
        logger.info(f"Initialized ChromaDB at {chroma_path}")
        
    def process_directory(
        self,
        directory_path: str,
        collection_name: str = "triz_materials",
        recursive: bool = True
    ) -> int:
        """
        Process all documents in a directory
        
        Args:
            directory_path: Path to directory containing documents
            collection_name: Name of the collection to store documents
            recursive: Whether to process subdirectories
            
        Returns:
            Number of documents processed
        """
        directory = Path(directory_path)
        if not directory.exists():
            raise ValueError(f"Directory not found: {directory_path}")
        
        # Get all files
        if recursive:
            files = [f for f in directory.rglob("*") if f.is_file()]
        else:
            files = [f for f in directory.iterdir() if f.is_file()]
        
        # Filter supported files
        documents = [
            f for f in files 
            if f.suffix.lower() in self.SUPPORTED_EXTENSIONS
        ]
        
        logger.info(f"Found {len(documents)} documents to process")
        
        # Create or get collection
        collection = self.chroma_client.get_or_create_collection(
            name=collection_name,
            metadata={"description": "TRIZ materials and knowledge base"}
        )
        
        # Process each document
        processed = 0
        for doc_path in tqdm(documents, desc="Processing documents"):
            try:
                chunks = self.process_document(doc_path)
                self.store_chunks(chunks, collection)
                processed += 1
            except Exception as e:
                logger.error(f"Error processing {doc_path}: {e}")
                
        logger.info(f"Successfully processed {processed}/{len(documents)} documents")
        return processed
    
    def process_document(self, file_path: Path) -> List[DocumentChunk]:
        """Process a single document and return chunks"""
        
        logger.debug(f"Processing: {file_path}")
        
        # Extract text based on file type
        text = self.extract_text(file_path)
        if not text:
            return []
        
        # Create chunks
        chunks = self.create_chunks(text, file_path)
        
        # Generate embeddings
        if chunks:
            self.generate_embeddings(chunks)
        
        return chunks
    
    def extract_text(self, file_path: Path) -> str:
        """Extract text from various document formats"""
        
        extension = file_path.suffix.lower()
        
        try:
            if extension == '.pdf':
                return self.extract_pdf(file_path)
            elif extension in ['.docx', '.doc']:
                return self.extract_docx(file_path)
            elif extension in ['.txt', '.md']:
                return file_path.read_text(encoding='utf-8')
            elif extension == '.html':
                return self.extract_html(file_path)
            else:
                logger.warning(f"Unsupported file type: {extension}")
                return ""
        except Exception as e:
            logger.error(f"Error extracting text from {file_path}: {e}")
            return ""
    
    def extract_pdf(self, file_path: Path) -> str:
        """Extract text from PDF file"""
        text = []
        
        with open(file_path, 'rb') as file:
            pdf_reader = PyPDF2.PdfReader(file)
            for page_num in range(len(pdf_reader.pages)):
                page = pdf_reader.pages[page_num]
                text.append(page.extract_text())
        
        return '\n'.join(text)
    
    def extract_docx(self, file_path: Path) -> str:
        """Extract text from DOCX file"""
        doc = docx.Document(file_path)
        return '\n'.join([para.text for para in doc.paragraphs])
    
    def extract_html(self, file_path: Path) -> str:
        """Extract text from HTML file"""
        html_content = file_path.read_text(encoding='utf-8')
        soup = BeautifulSoup(html_content, 'html.parser')
        return soup.get_text(separator=' ', strip=True)
    
    def create_chunks(self, text: str, file_path: Path) -> List[DocumentChunk]:
        """Split text into chunks with metadata"""
        
        # Tokenize text
        tokens = self.tokenizer.encode(text)
        
        chunks = []
        start_idx = 0
        chunk_index = 0
        
        while start_idx < len(tokens):
            # Calculate end index with overlap
            end_idx = min(start_idx + self.chunk_size, len(tokens))
            
            # Decode chunk
            chunk_tokens = tokens[start_idx:end_idx]
            chunk_text = self.tokenizer.decode(chunk_tokens)
            
            # Create chunk object
            chunk = DocumentChunk(
                content=chunk_text,
                source=str(file_path),
                chunk_index=chunk_index,
                total_chunks=0,  # Will be updated
                document_type=file_path.suffix.lower()[1:],
                metadata={
                    'file_name': file_path.name,
                    'file_size': file_path.stat().st_size,
                    'created_at': datetime.now().isoformat(),
                    'token_count': len(chunk_tokens)
                }
            )
            
            # Generate hash
            chunk.hash = hashlib.sha256(
                f"{file_path}_{chunk_index}".encode()
            ).hexdigest()
            
            chunks.append(chunk)
            
            # Move to next chunk with overlap
            start_idx += self.chunk_size - self.chunk_overlap
            chunk_index += 1
        
        # Update total chunks
        for chunk in chunks:
            chunk.total_chunks = len(chunks)
        
        return chunks
    
    def generate_embeddings(self, chunks: List[DocumentChunk]):
        """Generate embeddings for chunks"""
        
        texts = [chunk.content for chunk in chunks]
        embeddings = self.embedder.encode(
            texts,
            batch_size=32,
            show_progress_bar=False
        )
        
        for chunk, embedding in zip(chunks, embeddings):
            chunk.embedding = embedding
    
    def store_chunks(self, chunks: List[DocumentChunk], collection):
        """Store chunks in vector database"""
        
        if not chunks:
            return
        
        # Prepare data for ChromaDB
        ids = [chunk.hash for chunk in chunks]
        documents = [chunk.content for chunk in chunks]
        embeddings = [chunk.embedding.tolist() for chunk in chunks]
        metadatas = [
            {
                'source': chunk.source,
                'chunk_index': chunk.chunk_index,
                'total_chunks': chunk.total_chunks,
                'document_type': chunk.document_type,
                **chunk.metadata
            }
            for chunk in chunks
        ]
        
        # Add to ChromaDB
        collection.add(
            ids=ids,
            documents=documents,
            embeddings=embeddings,
            metadatas=metadatas
        )
        
        # Also store in PostgreSQL if connected
        if self.pg_conn:
            self.store_in_postgres(chunks)
    
    def store_in_postgres(self, chunks: List[DocumentChunk]):
        """Store chunks in PostgreSQL"""
        
        cursor = self.pg_conn.cursor()
        
        for chunk in chunks:
            try:
                cursor.execute("""
                    INSERT INTO vector_index 
                    (collection, document_id, embedding, metadata)
                    VALUES (%s, %s, %s, %s)
                    ON CONFLICT (document_id) DO UPDATE
                    SET embedding = EXCLUDED.embedding,
                        metadata = EXCLUDED.metadata
                """, (
                    'materials',
                    chunk.hash,
                    Json(chunk.embedding.tolist()),
                    Json({
                        'source': chunk.source,
                        'chunk_index': chunk.chunk_index,
                        'preview': chunk.content[:200],
                        **chunk.metadata
                    })
                ))
            except Exception as e:
                logger.error(f"Error storing chunk in PostgreSQL: {e}")
        
        self.pg_conn.commit()
        cursor.close()
    
    def search(
        self,
        query: str,
        collection_name: str = "triz_materials",
        n_results: int = 10
    ) -> List[Dict[str, Any]]:
        """Search for similar documents"""
        
        # Get collection
        collection = self.chroma_client.get_collection(collection_name)
        
        # Generate query embedding
        query_embedding = self.embedder.encode(query)
        
        # Search
        results = collection.query(
            query_embeddings=[query_embedding.tolist()],
            n_results=n_results
        )
        
        # Format results
        formatted_results = []
        for i in range(len(results['ids'][0])):
            formatted_results.append({
                'id': results['ids'][0][i],
                'content': results['documents'][0][i],
                'metadata': results['metadatas'][0][i],
                'distance': results['distances'][0][i] if 'distances' in results else None
            })
        
        return formatted_results


def main():
    """Main function for command-line usage"""
    
    import argparse
    
    parser = argparse.ArgumentParser(
        description='Ingest TRIZ knowledge documents into vector database'
    )
    
    parser.add_argument(
        'action',
        choices=['ingest', 'search', 'stats'],
        help='Action to perform'
    )
    
    parser.add_argument(
        '--directory',
        default='/Users/vladbordei/Documents/Development/triz/materials books',
        help='Directory containing documents'
    )
    
    parser.add_argument(
        '--collection',
        default='triz_materials',
        help='Collection name'
    )
    
    parser.add_argument(
        '--model',
        default='all-MiniLM-L6-v2',
        help='Embedding model name'
    )
    
    parser.add_argument(
        '--query',
        help='Search query'
    )
    
    parser.add_argument(
        '--limit',
        type=int,
        default=10,
        help='Number of search results'
    )
    
    args = parser.parse_args()
    
    # Initialize pipeline
    pipeline = KnowledgeIngestionPipeline(
        embedding_model=args.model
    )
    
    # Connect to databases
    pipeline.connect_databases(
        chroma_path="./chroma_triz_db"
    )
    
    if args.action == 'ingest':
        # Process documents
        processed = pipeline.process_directory(
            args.directory,
            args.collection
        )
        print(f"\n✅ Processed {processed} documents")
        
    elif args.action == 'search':
        if not args.query:
            print("Error: --query required for search")
            return
        
        # Search
        results = pipeline.search(
            args.query,
            args.collection,
            args.limit
        )
        
        print(f"\n🔍 Search results for: {args.query}\n")
        for i, result in enumerate(results, 1):
            print(f"{i}. Source: {result['metadata'].get('source', 'Unknown')}")
            print(f"   Preview: {result['content'][:200]}...")
            print(f"   Distance: {result.get('distance', 'N/A')}\n")
    
    elif args.action == 'stats':
        # Get collection stats
        collection = pipeline.chroma_client.get_collection(args.collection)
        count = collection.count()
        
        print(f"\n📊 Collection Statistics")
        print(f"Collection: {args.collection}")
        print(f"Total chunks: {count}")


if __name__ == "__main__":
    main()