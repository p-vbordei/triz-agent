#!/usr/bin/env node

import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

config();
const prisma = new PrismaClient();

async function monitorProgress() {
  console.clear();
  console.log('📊 Book Embedding Progress Monitor\n');
  console.log('='.repeat(50));
  
  try {
    // Get overall stats
    const totalBooks = await prisma.vectorIndex.findMany({
      where: { collection: 'books' },
      distinct: ['metadata']
    });
    
    const uniqueBooks = new Set();
    const categoryCount = {};
    
    totalBooks.forEach(book => {
      const fileName = book.metadata.fileName;
      const category = book.metadata.category;
      
      uniqueBooks.add(fileName);
      categoryCount[category] = (categoryCount[category] || 0) + 1;
    });
    
    const totalChunks = await prisma.vectorIndex.count({
      where: { collection: 'books' }
    });
    
    console.log(`📚 Books Processed: ${uniqueBooks.size}/49`);
    console.log(`📄 Total Chunks: ${totalChunks}`);
    console.log(`📊 Average Chunks per Book: ${uniqueBooks.size > 0 ? Math.round(totalChunks / uniqueBooks.size) : 0}`);
    
    console.log('\n📁 Categories Processed:');
    Object.entries(categoryCount).forEach(([category, count]) => {
      console.log(`   - ${category}: ${count} chunks`);
    });
    
    // Show recent books
    const recentBooks = await prisma.vectorIndex.findMany({
      where: { collection: 'books' },
      orderBy: { createdAt: 'desc' },
      take: 5,
      distinct: ['metadata']
    });
    
    console.log('\n📖 Recently Processed Books:');
    const seenBooks = new Set();
    recentBooks.forEach(book => {
      const fileName = book.metadata.fileName;
      if (!seenBooks.has(fileName)) {
        console.log(`   - ${fileName}`);
        seenBooks.add(fileName);
      }
    });
    
    // Calculate progress
    const progress = (uniqueBooks.size / 49) * 100;
    const progressBar = '█'.repeat(Math.floor(progress / 2)) + '░'.repeat(50 - Math.floor(progress / 2));
    
    console.log('\n📈 Overall Progress:');
    console.log(`   [${progressBar}] ${progress.toFixed(1)}%`);
    
    // Estimate time remaining (rough estimate)
    if (uniqueBooks.size > 0 && uniqueBooks.size < 49) {
      const estimatedChunksPerBook = totalChunks / uniqueBooks.size;
      const remainingBooks = 49 - uniqueBooks.size;
      const estimatedRemainingChunks = remainingBooks * estimatedChunksPerBook;
      const estimatedMinutes = Math.ceil(estimatedRemainingChunks * 0.15 / 60); // ~0.15 seconds per chunk
      
      console.log(`\n⏱️  Estimated Time Remaining: ~${estimatedMinutes} minutes`);
    }
    
  } catch (error) {
    console.error('Error monitoring progress:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run monitoring
monitorProgress();