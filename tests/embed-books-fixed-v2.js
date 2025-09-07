#!/usr/bin/env node

import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import pdf from 'pdf-parse/lib/pdf-parse.js';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';

// Load environment variables
config();

// BUG FIX #7: Use relative paths instead of hardcoded absolute paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BOOKS_DIR = process.env.BOOKS_DIR || path.join(process.cwd(), 'materials books');

// BUG FIX #10: Validate environment variables
function validateEnvironment() {
  const required = ['DATABASE_URL'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    console.error(`❌ Missing required environment variables: ${missing.join(', ')}`);
    console.error('Please check your .env file');
    process.exit(1);
  }
  
  console.log('✅ Environment variables validated');
}

const prisma = new PrismaClient({
  log: ['error', 'warn'],
  errorFormat: 'minimal'
});

const CHUNK_SIZE = parseInt(process.env.CHUNK_SIZE) || 1500;
const CHUNK_OVERLAP = parseInt(process.env.CHUNK_OVERLAP) || 200;
const RETRY_ATTEMPTS = 3;
const RETRY_DELAY = 1000; // 1 second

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

// BUG FIX #4: Add retry logic for embedding generation
async function generateEmbeddingWithRetry(text, attempts = RETRY_ATTEMPTS) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const cleanedText = cleanText(text);
      if (!cleanedText || cleanedText.length < 10) return null;
      
      const response = await fetch('http://localhost:11434/api/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: process.env.EMBEDDING_MODEL || 'nomic-embed-text',
          prompt: cleanedText.substring(0, 8192)
        }),
        signal: AbortSignal.timeout(30000) // 30 second timeout
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (!data.embedding || !Array.isArray(data.embedding)) {
        throw new Error('Invalid embedding format received');
      }
      
      return data.embedding;
      
    } catch (error) {
      console.error(`  Attempt ${attempt}/${attempts} failed: ${error.message}`);
      
      if (attempt < attempts) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * attempt));
      } else {
        console.error('  All retry attempts exhausted');
        return null;
      }
    }
  }
}

function createChunks(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const cleanedText = cleanText(text);
  const chunks = [];
  let start = 0;
  
  while (start < cleanedText.length) {
    const end = Math.min(start + chunkSize, cleanedText.length);
    const chunk = cleanedText.substring(start, end);
    
    // Try to break at sentence boundaries
    if (end < cleanedText.length) {
      const lastPeriod = chunk.lastIndexOf('. ');
      const lastNewline = chunk.lastIndexOf('\n');
      const breakPoint = Math.max(lastPeriod, lastNewline);
      
      if (breakPoint > chunkSize * 0.8) {
        chunks.push(cleanedText.substring(start, start + breakPoint + 1).trim());
        start = start + breakPoint + 1 - overlap;
        continue;
      }
    }
    
    chunks.push(chunk.trim());
    start = end - overlap;
  }
  
  return chunks.filter(chunk => chunk && chunk.length > 50);
}

async function extractPdfText(filePath) {
  try {
    const dataBuffer = await fs.readFile(filePath);
    
    // Add size check
    const stats = await fs.stat(filePath);
    if (stats.size > 50 * 1024 * 1024) { // 50MB limit
      console.warn(`  ⚠️  File too large (${(stats.size / 1024 / 1024).toFixed(2)}MB), may cause issues`);
    }
    
    const data = await pdf(dataBuffer, {
      max: 0, // No page limit
      version: 'v2.0.550'
    });
    
    return cleanText(data.text);
  } catch (error) {
    console.error(`Error reading PDF ${filePath}:`, error.message);
    return null;
  }
}

// BUG FIX #5: Implement batch processing for large datasets
async function getProcessedBooks(batchSize = 1000) {
  const processedSet = new Set();
  let skip = 0;
  let hasMore = true;
  
  while (hasMore) {
    const batch = await prisma.vectorIndex.findMany({
      where: { collection: 'books' },
      select: { metadata: true },
      distinct: ['metadata'],
      take: batchSize,
      skip: skip
    });
    
    if (batch.length < batchSize) {
      hasMore = false;
    }
    
    batch.forEach(item => {
      if (item.metadata?.fileName) {
        processedSet.add(item.metadata.fileName);
      }
    });
    
    skip += batchSize;
  }
  
  return processedSet;
}

async function processBook(filePath, processedBooks) {
  const fileName = path.basename(filePath);
  const category = path.basename(path.dirname(filePath));
  
  // Skip if already processed
  if (processedBooks.has(fileName)) {
    console.log(`⏭️  Skipping already processed: ${fileName}`);
    return { embedded: 0, errors: 0, skipped: true };
  }
  
  console.log(`\n📖 Processing: ${fileName}`);
  console.log(`   Category: ${category}`);
  
  const text = await extractPdfText(filePath);
  
  if (!text || text.length < 100) {
    console.log(`   ⚠️  Skipping - no readable text found`);
    return { embedded: 0, errors: 0, skipped: false, noText: true };
  }
  
  console.log(`   📄 Extracted ${text.length} characters`);
  
  const chunks = createChunks(text);
  console.log(`   ✂️  Created ${chunks.length} chunks`);
  
  let embedded = 0;
  let errors = 0;
  const maxConsecutiveErrors = 5;
  let consecutiveErrors = 0;
  
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const chunkId = createHash('md5').update(`${filePath}-chunk-${i}`).digest('hex');
    
    try {
      const existing = await prisma.vectorIndex.findUnique({
        where: { id: chunkId }
      });
      
      if (existing) {
        console.log(`   ⏭️  Chunk ${i + 1}/${chunks.length} already embedded`);
        embedded++;
        consecutiveErrors = 0;
        continue;
      }
      
      process.stdout.write(`   🔄 Embedding chunk ${i + 1}/${chunks.length}...`);
      
      const embedding = await generateEmbeddingWithRetry(chunk);
      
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
              filePath: filePath,
              timestamp: new Date().toISOString()
            }
          }
        });
        
        embedded++;
        consecutiveErrors = 0;
        process.stdout.write(' ✅\n');
      } else {
        process.stdout.write(' ⚠️ (no embedding)\n');
        errors++;
        consecutiveErrors++;
      }
    } catch (error) {
      process.stdout.write(` ❌ (${error.message})\n`);
      errors++;
      consecutiveErrors++;
      
      if (consecutiveErrors >= maxConsecutiveErrors) {
        console.log(`   ⚠️  Too many consecutive errors, skipping rest of book`);
        break;
      }
    }
    
    // BUG FIX #4: Adaptive delay based on success/failure
    const delay = consecutiveErrors > 0 ? 2000 : 500;
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  
  console.log(`   📊 Embedded: ${embedded}/${chunks.length} chunks, Errors: ${errors}`);
  return { embedded, errors, skipped: false };
}

async function getAllPdfFiles(dir) {
  const files = [];
  
  async function scanDirectory(currentDir) {
    try {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          await scanDirectory(fullPath);
        } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.pdf')) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.error(`Error scanning directory ${currentDir}:`, error.message);
    }
  }
  
  await scanDirectory(dir);
  return files;
}

// BUG FIX #6: Add proper error handling for uncaught rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

async function embedBooks() {
  console.log('🚀 Starting book embedding process (v2 with bug fixes)...\n');
  console.log(`📁 Books directory: ${BOOKS_DIR}`);
  
  // Validate environment first
  validateEnvironment();
  
  try {
    // Check if Ollama is running
    try {
      const ollamaCheck = await fetch('http://localhost:11434/api/version');
      if (!ollamaCheck.ok) {
        throw new Error('Ollama not responding');
      }
      console.log('✅ Ollama service is running\n');
    } catch (error) {
      console.error('❌ Ollama is not running. Please start it with: ollama serve');
      process.exit(1);
    }
    
    // Get already processed books
    console.log('Loading processed books from database...');
    const processedBooks = await getProcessedBooks();
    console.log(`✅ Already processed: ${processedBooks.size} books\n`);
    
    // Check if books directory exists
    try {
      await fs.access(BOOKS_DIR);
    } catch {
      console.error(`❌ Books directory not found: ${BOOKS_DIR}`);
      console.error('Please ensure the directory exists or set BOOKS_DIR in .env');
      process.exit(1);
    }
    
    // Get all PDF files
    const pdfFiles = await getAllPdfFiles(BOOKS_DIR);
    console.log(`📚 Found ${pdfFiles.length} PDF files total`);
    console.log(`📝 Remaining to process: ${pdfFiles.length - processedBooks.size} books\n`);
    
    if (pdfFiles.length === 0) {
      console.log('No PDF files found to process.');
      return;
    }
    
    let totalEmbedded = 0;
    let processedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    let noTextCount = 0;
    
    // Process each book
    for (const filePath of pdfFiles) {
      try {
        const result = await processBook(filePath, processedBooks);
        
        if (result.skipped) {
          skippedCount++;
        } else if (result.noText) {
          noTextCount++;
        } else if (result.embedded > 0) {
          totalEmbedded += result.embedded;
          processedCount++;
        }
        
        if (result.errors > 0) {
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
    console.log(`   - Books with no text: ${noTextCount}`);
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
    console.error('Fatal error in main process:', error);
    process.exit(1);
  } finally {
    // BUG FIX #1: Proper error handling for database disconnection
    try {
      await prisma.$disconnect();
      console.log('\n✅ Database connection closed');
    } catch (disconnectError) {
      console.error('Error disconnecting from database:', disconnectError);
    }
  }
}

// Check if running directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  embedBooks().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { embedBooks, processBook, generateEmbeddingWithRetry };