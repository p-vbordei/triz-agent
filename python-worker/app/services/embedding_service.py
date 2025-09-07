"""
Embedding Service
Generates embeddings using Ollama with local models
"""

import os
import json
import logging
from typing import List, Optional
import numpy as np
import ollama
from ollama import Client

logger = logging.getLogger(__name__)

class EmbeddingService:
    """Generate embeddings using Ollama"""
    
    def __init__(self):
        """Initialize embedding service with Ollama"""
        self.ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434")
        self.embedding_model = os.getenv("EMBEDDING_MODEL", "nomic-embed-text")
        self.client = Client(host=self.ollama_url)
        
        # Check if model is available
        self._ensure_model_available()
    
    def _ensure_model_available(self):
        """Ensure the embedding model is available in Ollama"""
        try:
            # List available models
            models = self.client.list()
            model_names = [model['name'] for model in models.get('models', [])]
            
            if self.embedding_model not in model_names:
                logger.warning(f"Model {self.embedding_model} not found. Attempting to pull...")
                self.client.pull(self.embedding_model)
                logger.info(f"Successfully pulled {self.embedding_model}")
        except Exception as e:
            logger.error(f"Error checking/pulling model: {e}")
    
    async def generate_embedding(self, text: str) -> List[float]:
        """
        Generate embedding for text using Ollama
        
        Args:
            text: Text to embed
            
        Returns:
            Embedding vector
        """
        try:
            # Generate embedding using Ollama
            response = self.client.embeddings(
                model=self.embedding_model,
                prompt=text
            )
            
            # Extract embedding from response
            embedding = response['embedding']
            
            return embedding
        except Exception as e:
            logger.error(f"Embedding generation error: {e}")
            # Return zero vector as fallback
            return [0.0] * 768  # nomic-embed-text produces 768-dim embeddings
    
    async def generate_batch_embeddings(self, texts: List[str]) -> List[List[float]]:
        """
        Generate embeddings for multiple texts
        
        Args:
            texts: List of texts to embed
            
        Returns:
            List of embedding vectors
        """
        embeddings = []
        
        for text in texts:
            embedding = await self.generate_embedding(text)
            embeddings.append(embedding)
        
        return embeddings
    
    def cosine_similarity(self, embedding1: List[float], embedding2: List[float]) -> float:
        """
        Calculate cosine similarity between two embeddings
        
        Args:
            embedding1: First embedding vector
            embedding2: Second embedding vector
            
        Returns:
            Cosine similarity score
        """
        try:
            # Convert to numpy arrays
            vec1 = np.array(embedding1)
            vec2 = np.array(embedding2)
            
            # Calculate cosine similarity
            dot_product = np.dot(vec1, vec2)
            norm1 = np.linalg.norm(vec1)
            norm2 = np.linalg.norm(vec2)
            
            if norm1 == 0 or norm2 == 0:
                return 0.0
            
            similarity = dot_product / (norm1 * norm2)
            
            return float(similarity)
        except Exception as e:
            logger.error(f"Similarity calculation error: {e}")
            return 0.0
    
    def find_most_similar(self, query_embedding: List[float], embeddings: List[List[float]], top_k: int = 5) -> List[int]:
        """
        Find most similar embeddings to query
        
        Args:
            query_embedding: Query embedding vector
            embeddings: List of embeddings to search
            top_k: Number of top results to return
            
        Returns:
            Indices of most similar embeddings
        """
        similarities = []
        
        for i, embedding in enumerate(embeddings):
            similarity = self.cosine_similarity(query_embedding, embedding)
            similarities.append((i, similarity))
        
        # Sort by similarity (descending)
        similarities.sort(key=lambda x: x[1], reverse=True)
        
        # Return top-k indices
        return [idx for idx, _ in similarities[:top_k]]