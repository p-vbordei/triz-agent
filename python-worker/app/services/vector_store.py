"""
Vector Store Service
Manages vector database operations using ChromaDB
"""

import os
import uuid
import logging
from typing import List, Dict, Any, Optional
import chromadb
from chromadb.config import Settings
import json

logger = logging.getLogger(__name__)

class VectorStore:
    """Manage vector database operations"""
    
    def __init__(self):
        """Initialize ChromaDB client"""
        # Use persistent storage
        self.client = chromadb.PersistentClient(
            path="./chroma_db",
            settings=Settings(
                anonymized_telemetry=False,
                allow_reset=True
            )
        )
        
        # Initialize collections
        self._initialize_collections()
    
    def _initialize_collections(self):
        """Initialize vector collections"""
        collections = [
            "materials",
            "solutions",
            "principles",
            "patents",
            "problems",
            "default"
        ]
        
        for collection_name in collections:
            try:
                self.client.get_or_create_collection(
                    name=collection_name,
                    metadata={"hnsw:space": "cosine"}
                )
                logger.info(f"Initialized collection: {collection_name}")
            except Exception as e:
                logger.error(f"Error initializing collection {collection_name}: {e}")
    
    async def add_document(
        self,
        document_id: str,
        embedding: List[float],
        metadata: Dict[str, Any],
        collection: str = "default"
    ) -> bool:
        """
        Add document to vector store
        
        Args:
            document_id: Unique document identifier
            embedding: Document embedding vector
            metadata: Document metadata
            collection: Collection name
            
        Returns:
            Success status
        """
        try:
            coll = self.client.get_collection(collection)
            
            # Ensure metadata is JSON serializable
            clean_metadata = self._clean_metadata(metadata)
            
            coll.add(
                ids=[document_id],
                embeddings=[embedding],
                metadatas=[clean_metadata]
            )
            
            logger.info(f"Added document {document_id} to {collection}")
            return True
        except Exception as e:
            logger.error(f"Error adding document: {e}")
            return False
    
    async def add_embedding(
        self,
        embedding: List[float],
        text: str,
        collection: str = "default"
    ) -> str:
        """
        Add embedding with text to vector store
        
        Args:
            embedding: Embedding vector
            text: Original text
            collection: Collection name
            
        Returns:
            Document ID
        """
        try:
            doc_id = str(uuid.uuid4())
            coll = self.client.get_collection(collection)
            
            coll.add(
                ids=[doc_id],
                embeddings=[embedding],
                documents=[text],
                metadatas=[{"text_length": len(text)}]
            )
            
            return doc_id
        except Exception as e:
            logger.error(f"Error adding embedding: {e}")
            return ""
    
    async def search(
        self,
        embedding: List[float],
        collection: str = "default",
        limit: int = 10,
        filters: Optional[Dict[str, Any]] = None
    ) -> List[Dict[str, Any]]:
        """
        Search for similar documents
        
        Args:
            embedding: Query embedding vector
            collection: Collection to search
            limit: Maximum number of results
            filters: Optional metadata filters
            
        Returns:
            List of search results
        """
        try:
            coll = self.client.get_collection(collection)
            
            # Perform search
            results = coll.query(
                query_embeddings=[embedding],
                n_results=limit,
                where=filters if filters else None
            )
            
            # Format results
            formatted_results = []
            if results['ids'] and len(results['ids'][0]) > 0:
                for i in range(len(results['ids'][0])):
                    result = {
                        "id": results['ids'][0][i],
                        "distance": results['distances'][0][i] if 'distances' in results else None,
                        "metadata": results['metadatas'][0][i] if 'metadatas' in results else {},
                        "document": results['documents'][0][i] if 'documents' in results and results['documents'] else None
                    }
                    formatted_results.append(result)
            
            return formatted_results
        except Exception as e:
            logger.error(f"Search error: {e}")
            return []
    
    async def update_document(
        self,
        document_id: str,
        embedding: Optional[List[float]] = None,
        metadata: Optional[Dict[str, Any]] = None,
        collection: str = "default"
    ) -> bool:
        """
        Update document in vector store
        
        Args:
            document_id: Document identifier
            embedding: New embedding (optional)
            metadata: New metadata (optional)
            collection: Collection name
            
        Returns:
            Success status
        """
        try:
            coll = self.client.get_collection(collection)
            
            update_args = {"ids": [document_id]}
            
            if embedding:
                update_args["embeddings"] = [embedding]
            
            if metadata:
                clean_metadata = self._clean_metadata(metadata)
                update_args["metadatas"] = [clean_metadata]
            
            coll.update(**update_args)
            
            logger.info(f"Updated document {document_id} in {collection}")
            return True
        except Exception as e:
            logger.error(f"Update error: {e}")
            return False
    
    async def delete_document(
        self,
        document_id: str,
        collection: str = "default"
    ) -> bool:
        """
        Delete document from vector store
        
        Args:
            document_id: Document identifier
            collection: Collection name
            
        Returns:
            Success status
        """
        try:
            coll = self.client.get_collection(collection)
            coll.delete(ids=[document_id])
            
            logger.info(f"Deleted document {document_id} from {collection}")
            return True
        except Exception as e:
            logger.error(f"Delete error: {e}")
            return False
    
    async def get_statistics(self) -> Dict[str, Any]:
        """
        Get vector store statistics
        
        Returns:
            Statistics dictionary
        """
        try:
            stats = {}
            
            # Get all collections
            collections = self.client.list_collections()
            
            for collection in collections:
                coll = self.client.get_collection(collection.name)
                count = coll.count()
                
                stats[collection.name] = {
                    "count": count,
                    "metadata": collection.metadata
                }
            
            return stats
        except Exception as e:
            logger.error(f"Statistics error: {e}")
            return {}
    
    def _clean_metadata(self, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """
        Clean metadata to ensure JSON serializability
        
        Args:
            metadata: Raw metadata
            
        Returns:
            Cleaned metadata
        """
        clean = {}
        
        for key, value in metadata.items():
            # Convert complex types to strings
            if isinstance(value, (dict, list)):
                clean[key] = json.dumps(value)
            elif isinstance(value, (str, int, float, bool)):
                clean[key] = value
            else:
                clean[key] = str(value)
        
        return clean