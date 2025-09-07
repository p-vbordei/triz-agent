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
const CHUNK_SIZE = 1500;
const CHUNK_OVERLAP = 200;

// Clean text by removing null bytes and other problematic Unicode characters
function cleanText(text) {
  if (!text) return '';
  
  // Remove null bytes and other control characters
  return text
    .replace(/\u0000/g, '') // Remove null bytes
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove control characters
    .replace(/\uFFFD/g, '') // Remove replacement character
    .trim();
}

async function generateEmbedding(text) {
  try {
    const cleanedText = cleanText(text);
    if (!cleanedText || cleanedText.length < 10) return null;
    
    const response = await fetch('http://localhost:11434/api/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nomic-embed-text',
        prompt: cleanedText.substring(0, 8192)
      })
    });
    
    const data = await response.json();
    return data.embedding;
  } catch (error) {
    console.error('Error generating embedding:', error.message);
    return null;
  }
}

function createChunks(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const cleanedText = cleanText(text);
  const chunks = [];
  let start = 0;
  
  while (start < cleanedText.length) {
    const end = start + chunkSize;
    const chunk = cleanedText.substring(start, end);
    
    if (end < cleanedText.length) {
      const lastPeriod = chunk.lastIndexOf('. ');
      if (lastPeriod > chunkSize * 0.8) {
        chunks.push(cleanedText.substring(start, start + lastPeriod + 1));
        start = start + lastPeriod + 2 - overlap;
        continue;
      }
    }
    
    chunks.push(chunk);
    start = end - overlap;
  }
  
  return chunks.filter(chunk => chunk && chunk.length > 50);
}

async function extractPdfText(filePath) {
  try {
    const dataBuffer = await fs.readFile(filePath);
    const data = await pdf(dataBuffer);
    return cleanText(data.text);
  } catch (error) {
    console.error(`Error reading PDF ${filePath}:`, error.message);
    return null;
  }
}

async function getProcessedBooks() {
  const processed = await prisma.vectorIndex.findMany({
    where: { collection: 'books' },
    select: {
      metadata: true
    },
    distinct: ['metadata']
  });
  
  const bookSet = new Set();
  processed.forEach(item => {
    if (item.metadata?.fileName) {
      bookSet.add(item.metadata.fileName);
    }
  });
  
  return bookSet;
}

async function processBook(filePath, processedBooks) {
  const fileName = path.basename(filePath);
  const category = path.basename(path.dirname(filePath));
  
  // Skip if already processed
  if (processedBooks.has(fileName)) {
    console.log(`⏭️  Skipping already processed: ${fileName}`);
    return 0;
  }
  
  console.log(`\n📖 Processing: ${fileName}`);
  console.log(`   Category: ${category}`);
  
  const text = await extractPdfText(filePath);
  
  if (!text || text.length < 100) {
    console.log(`   ⚠️  Skipping - no readable text found`);
    return 0;
  }
  
  console.log(`   📄 Extracted ${text.length} characters`);
  
  const chunks = createChunks(text);
  console.log(`   ✂️  Created ${chunks.length} chunks`);
  
  let embedded = 0;
  let errors = 0;
  
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const chunkId = createHash('md5').update(`${filePath}-chunk-${i}`).digest('hex');
    
    const existing = await prisma.vectorIndex.findUnique({
      where: { id: chunkId }
    });
    
    if (existing) {
      console.log(`   ⏭️  Chunk ${i + 1}/${chunks.length} already embedded`);
      embedded++;
      continue;
    }
    
    process.stdout.write(`   🔄 Embedding chunk ${i + 1}/${chunks.length}...`);
    
    try {
      const embedding = await generateEmbedding(chunk);
      
      if (embedding) {
        const cleanedChunk = cleanText(chunk);
        const preview = cleanedChunk.substring(0, 200) + '...';
        
        await prisma.vectorIndex.create({
          data: {
            id: chunkId,
            collection: 'books',
            documentId: createHash('md5').update(filePath).digest('hex'),
            embedding: embedding,
            metadata: {
              type: 'book',
              fileName: cleanText(fileName),
              category: cleanText(category),
              chunkIndex: i,
              totalChunks: chunks.length,
              chunkText: cleanText(preview),
              filePath: filePath
            }
          }
        });
        embedded++;
        process.stdout.write(' ✅\n');
      } else {
        process.stdout.write(' ⚠️ (no embedding)\n');
        errors++;
      }
    } catch (error) {
      process.stdout.write(` ❌ (${error.message})\n`);
      errors++;
      
      // Continue with next chunk instead of stopping
      if (errors > 10) {
        console.log(`   ⚠️  Too many errors, skipping rest of book`);
        break;
      }
    }
    
    // Small delay to avoid overwhelming Ollama
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log(`   📊 Embedded: ${embedded}/${chunks.length} chunks`);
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
  console.log('🚀 Starting book embedding process (with Unicode fixes)...\n');
  console.log(`📁 Books directory: ${BOOKS_DIR}`);
  
  try {
    // Get already processed books
    const processedBooks = await getProcessedBooks();
    console.log(`✅ Already processed: ${processedBooks.size} books`);
    
    // Get all PDF files
    const pdfFiles = await getAllPdfFiles(BOOKS_DIR);
    console.log(`📚 Found ${pdfFiles.length} PDF files total`);
    console.log(`📝 Remaining to process: ${pdfFiles.length - processedBooks.size} books\n`);
    
    let totalEmbedded = 0;
    let processedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    
    // Process each book
    for (const filePath of pdfFiles) {
      try {
        const embedded = await processBook(filePath, processedBooks);
        if (embedded > 0) {
          totalEmbedded += embedded;
          processedCount++;
        } else if (processedBooks.has(path.basename(filePath))) {
          skippedCount++;
        } else {
          errorCount++;
        }
      } catch (error) {
        console.error(`\n❌ Error processing ${path.basename(filePath)}:`, error.message);
        errorCount++;
      }
    }
    
    console.log('\n' + '='.repeat(50));
    console.log(`✅ Embedding complete!`);
    console.log(`📊 Statistics:`);
    console.log(`   - Books processed this run: ${processedCount}`);
    console.log(`   - Books skipped (already done): ${skippedCount}`);
    console.log(`   - Books with errors: ${errorCount}`);
    console.log(`   - Total chunks embedded this run: ${totalEmbedded}`);
    
    // Final database stats
    const bookCount = await prisma.vectorIndex.count({
      where: { collection: 'books' }
    });
    
    const finalProcessedBooks = await getProcessedBooks();
    
    console.log(`\n📚 Final Database Stats:`);
    console.log(`   - Total unique books in DB: ${finalProcessedBooks.size}`);
    console.log(`   - Total book chunks in DB: ${bookCount}`);
    
  } catch (error) {
    console.error('Error in main process:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Check if running directly
if (process.argv[1] === new URL(import.meta.url).pathname) {
  embedBooks();
}

export { embedBooks, processBook };