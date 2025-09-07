#!/usr/bin/env node

import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

// Load environment variables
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

async function searchVectors(query, collection = 'principles', limit = 5) {
  console.log(`\n🔍 Searching for: "${query}" in ${collection}\n`);
  
  try {
    // Generate embedding for query
    console.log('Generating query embedding...');
    const queryEmbedding = await generateEmbedding(query);
    
    if (!queryEmbedding) {
      console.error('Failed to generate query embedding');
      return;
    }
    
    // Get all vectors from the collection
    const vectors = await prisma.vectorIndex.findMany({
      where: { collection }
    });
    
    console.log(`Found ${vectors.length} vectors in collection`);
    
    // Calculate similarities
    const results = vectors.map(vec => {
      const similarity = cosineSimilarity(queryEmbedding, vec.embedding);
      return {
        id: vec.documentId,
        metadata: vec.metadata,
        similarity
      };
    });
    
    // Sort by similarity and take top results
    results.sort((a, b) => b.similarity - a.similarity);
    const topResults = results.slice(0, limit);
    
    console.log('\n📊 Top Results:');
    console.log('==============\n');
    
    for (const result of topResults) {
      console.log(`📌 ${result.metadata.name}`);
      console.log(`   Similarity: ${(result.similarity * 100).toFixed(2)}%`);
      console.log(`   Type: ${result.metadata.type}`);
      console.log(`   Category: ${result.metadata.category || 'N/A'}`);
      console.log('');
    }
    
    return topResults;
    
  } catch (error) {
    console.error('Error searching vectors:', error);
  }
}

// Test searches
async function runTests() {
  // Test 1: Search for weight reduction principles
  await searchVectors('reduce weight', 'principles', 5);
  
  // Test 2: Search for strength-related parameters
  await searchVectors('increase strength', 'parameters', 5);
  
  // Test 3: Search for lightweight materials
  await searchVectors('lightweight strong material', 'materials', 3);
  
  await prisma.$disconnect();
}

runTests();