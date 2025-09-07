#!/usr/bin/env node

import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import pdf from 'pdf-parse/lib/pdf-parse.js';
import { createHash } from 'crypto';

// Load environment variables
config();

const prisma = new PrismaClient();
const BOOKS_DIR = '/Users/vladbordei/Documents/Development/triz/materials books';
const CHUNK_SIZE = 1500; // Characters per chunk
const CHUNK_OVERLAP = 200; // Overlap between chunks

async function generateEmbedding(text) {
  try {
    const response = await fetch('http://localhost:11434/api/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nomic-embed-text',
        prompt: text.substring(0, 8192) // Limit to model's max context
      })
    });
    
    const data = await response.json();
    return data.embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    return null;
  }
}

function createChunks(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const chunks = [];
  let start = 0;
  
  while (start < text.length) {
    const end = start + chunkSize;
    const chunk = text.substring(start, end);
    
    // Try to break at sentence boundary
    if (end < text.length) {
      const lastPeriod = chunk.lastIndexOf('. ');
      if (lastPeriod > chunkSize * 0.8) {
        chunks.push(text.substring(start, start + lastPeriod + 1));
        start = start + lastPeriod + 2 - overlap;
        continue;
      }
    }
    
    chunks.push(chunk);
    start = end - overlap;
  }
  
  return chunks;
}

async function extractPdfText(filePath) {
  try {
    const dataBuffer = await fs.readFile(filePath);
    const data = await pdf(dataBuffer);
    return data.text;
  } catch (error) {
    console.error(`Error reading PDF ${filePath}:`, error.message);
    return null;
  }
}

async function processBook(filePath) {
  const fileName = path.basename(filePath);
  const category = path.basename(path.dirname(filePath));
  
  console.log(`\n📖 Processing: ${fileName}`);
  console.log(`   Category: ${category}`);
  
  // Extract text from PDF
  const text = await extractPdfText(filePath);
  
  if (!text || text.length < 100) {
    console.log(`   ⚠️  Skipping - no readable text found`);
    return 0;
  }
  
  console.log(`   📄 Extracted ${text.length} characters`);
  
  // Create chunks
  const chunks = createChunks(text);
  console.log(`   ✂️  Created ${chunks.length} chunks`);
  
  let embedded = 0;
  
  // Generate embeddings for each chunk
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const chunkId = createHash('md5').update(`${filePath}-chunk-${i}`).digest('hex');
    
    // Check if already embedded
    const existing = await prisma.vectorIndex.findUnique({
      where: { id: chunkId }
    });
    
    if (existing) {
      console.log(`   ⏭️  Chunk ${i + 1}/${chunks.length} already embedded`);
      continue;
    }
    
    // Generate embedding
    process.stdout.write(`   🔄 Embedding chunk ${i + 1}/${chunks.length}...`);
    const embedding = await generateEmbedding(chunk);
    
    if (embedding) {
      await prisma.vectorIndex.create({
        data: {
          id: chunkId,
          collection: 'books',
          documentId: createHash('md5').update(filePath).digest('hex'),
          embedding: embedding,
          metadata: {
            type: 'book',
            fileName: fileName,
            category: category,
            chunkIndex: i,
            totalChunks: chunks.length,
            chunkText: chunk.substring(0, 200) + '...', // Store preview
            filePath: filePath
          }
        }
      });
      embedded++;
      process.stdout.write(' ✅\n');
    } else {
      process.stdout.write(' ❌\n');
    }
    
    // Small delay to avoid overwhelming Ollama
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  return embedded;
}

async function getAllPdfFiles(dir) {
  const files = [];
  
  async function scanDirectory(currentDir) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      
      if (entry.isDirectory() && !entry.name.startsWith('.')) {
        await scanDirectory(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.pdf')) {
        files.push(fullPath);
      }
    }
  }
  
  await scanDirectory(dir);
  return files;
}

async function embedBooks() {
  console.log('🚀 Starting book embedding process...\n');
  console.log(`📁 Books directory: ${BOOKS_DIR}`);
  
  try {
    // Get all PDF files
    const pdfFiles = await getAllPdfFiles(BOOKS_DIR);
    console.log(`\n📚 Found ${pdfFiles.length} PDF files to process`);
    
    let totalEmbedded = 0;
    let processedBooks = 0;
    
    // Process each book
    for (const filePath of pdfFiles) {
      const embedded = await processBook(filePath);
      if (embedded > 0) {
        totalEmbedded += embedded;
        processedBooks++;
      }
    }
    
    console.log('\n' + '='.repeat(50));
    console.log(`✅ Embedding complete!`);
    console.log(`📊 Statistics:`);
    console.log(`   - Books processed: ${processedBooks}/${pdfFiles.length}`);
    console.log(`   - Total chunks embedded: ${totalEmbedded}`);
    
    // Show sample of what's in the database
    const bookCount = await prisma.vectorIndex.count({
      where: { collection: 'books' }
    });
    
    const categories = await prisma.vectorIndex.findMany({
      where: { collection: 'books' },
      distinct: ['metadata'],
      take: 100
    });
    
    const uniqueCategories = [...new Set(categories.map(c => c.metadata.category))];
    
    console.log(`   - Total book embeddings in DB: ${bookCount}`);
    console.log(`   - Categories: ${uniqueCategories.join(', ')}`);
    
  } catch (error) {
    console.error('Error embedding books:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Check if running directly
if (process.argv[1] === new URL(import.meta.url).pathname) {
  embedBooks();
}

export { embedBooks, processBook };