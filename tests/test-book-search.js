#!/usr/bin/env node

import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

config();
const prisma = new PrismaClient();

async function generateEmbedding(text) {
  try {
    const response = await fetch('http://localhost:11434/api/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nomic-embed-text',
        prompt: text
      })
    });
    
    const data = await response.json();
    return data.embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    return null;
  }
}

function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function searchBooks(query, limit = 5) {
  console.log(`\n🔍 Searching books for: "${query}"\n`);
  
  try {
    // Generate embedding for query
    console.log('Generating query embedding...');
    const queryEmbedding = await generateEmbedding(query);
    
    if (!queryEmbedding) {
      console.error('Failed to generate query embedding');
      return;
    }
    
    // Get all book vectors
    const vectors = await prisma.vectorIndex.findMany({
      where: { collection: 'books' },
      take: 1000 // Limit for performance
    });
    
    console.log(`Searching through ${vectors.length} book chunks...\n`);
    
    // Calculate similarities
    const results = vectors.map(vec => {
      const similarity = cosineSimilarity(queryEmbedding, vec.embedding);
      return {
        metadata: vec.metadata,
        similarity
      };
    });
    
    // Sort by similarity and take top results
    results.sort((a, b) => b.similarity - a.similarity);
    const topResults = results.slice(0, limit);
    
    console.log('📚 Top Results:');
    console.log('='.repeat(50));
    
    for (let i = 0; i < topResults.length; i++) {
      const result = topResults[i];
      console.log(`\n${i + 1}. Book: ${result.metadata.fileName}`);
      console.log(`   Category: ${result.metadata.category}`);
      console.log(`   Similarity: ${(result.similarity * 100).toFixed(2)}%`);
      console.log(`   Chunk ${result.metadata.chunkIndex + 1}/${result.metadata.totalChunks}`);
      console.log(`   Preview: ${result.metadata.chunkText.substring(0, 150)}`);
    }
    
    return topResults;
    
  } catch (error) {
    console.error('Error searching books:', error);
  }
}

// Test searches
async function runTests() {
  console.log('📖 Testing Book Vector Search\n');
  console.log('='.repeat(50));
  
  // Test 1: Search for automotive materials
  await searchBooks('aluminum body panels corrosion resistance', 5);
  
  // Test 2: Search for composite materials
  await searchBooks('carbon fiber composite manufacturing process', 5);
  
  // Test 3: Search for safety standards
  await searchBooks('crash test safety standards automotive', 5);
  
  await prisma.$disconnect();
}

runTests();