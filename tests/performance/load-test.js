#!/usr/bin/env node

/**
 * Performance and Load Testing for TRIZ Agent System
 * Tests system behavior under various load conditions
 */

import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { performance } from 'perf_hooks';

config();

const prisma = new PrismaClient();

class PerformanceTests {
  constructor() {
    this.results = {
      tests: [],
      summary: {}
    };
  }

  // Measure execution time
  async measureTime(name, fn) {
    const start = performance.now();
    try {
      const result = await fn();
      const duration = performance.now() - start;
      
      this.results.tests.push({
        name,
        duration,
        status: 'success',
        result
      });
      
      return { duration, result };
    } catch (error) {
      const duration = performance.now() - start;
      
      this.results.tests.push({
        name,
        duration,
        status: 'error',
        error: error.message
      });
      
      throw error;
    }
  }

  // Test 1: Database Query Performance
  async testDatabasePerformance() {
    console.log('\n📊 Testing Database Performance...\n');
    
    // Single query
    const singleQuery = await this.measureTime(
      'Single record fetch',
      async () => {
        return await prisma.trizPrinciple.findFirst();
      }
    );
    console.log(`  Single query: ${singleQuery.duration.toFixed(2)}ms`);
    
    // Bulk query
    const bulkQuery = await this.measureTime(
      'Fetch 100 records',
      async () => {
        return await prisma.vectorIndex.findMany({
          take: 100
        });
      }
    );
    console.log(`  Bulk query (100): ${bulkQuery.duration.toFixed(2)}ms`);
    
    // Complex join
    const complexQuery = await this.measureTime(
      'Complex join query',
      async () => {
        return await prisma.problem.findMany({
          include: {
            solutions: true,
            workflow: true
          },
          take: 10
        });
      }
    );
    console.log(`  Complex join: ${complexQuery.duration.toFixed(2)}ms`);
    
    // Aggregation
    const aggregation = await this.measureTime(
      'Aggregation query',
      async () => {
        return await prisma.vectorIndex.count();
      }
    );
    console.log(`  Aggregation: ${aggregation.duration.toFixed(2)}ms`);
    
    return {
      singleQuery: singleQuery.duration,
      bulkQuery: bulkQuery.duration,
      complexQuery: complexQuery.duration,
      aggregation: aggregation.duration
    };
  }

  // Test 2: Vector Operations Performance
  async testVectorPerformance() {
    console.log('\n🔢 Testing Vector Operations...\n');
    
    // Generate embeddings
    const generateEmbedding = () => {
      return Array(768).fill(0).map(() => Math.random());
    };
    
    // Cosine similarity calculation
    const cosineSimilarity = (vec1, vec2) => {
      let dotProduct = 0;
      let norm1 = 0;
      let norm2 = 0;
      
      for (let i = 0; i < vec1.length; i++) {
        dotProduct += vec1[i] * vec2[i];
        norm1 += vec1[i] * vec1[i];
        norm2 += vec2[i] * vec2[i];
      }
      
      return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
    };
    
    // Test embedding generation
    const embeddingGen = await this.measureTime(
      'Generate 1000 embeddings',
      async () => {
        const embeddings = [];
        for (let i = 0; i < 1000; i++) {
          embeddings.push(generateEmbedding());
        }
        return embeddings.length;
      }
    );
    console.log(`  Generate 1000 embeddings: ${embeddingGen.duration.toFixed(2)}ms`);
    
    // Test similarity calculations
    const vec1 = generateEmbedding();
    const vec2 = generateEmbedding();
    
    const singleSimilarity = await this.measureTime(
      'Single similarity calculation',
      async () => {
        return cosineSimilarity(vec1, vec2);
      }
    );
    console.log(`  Single similarity: ${singleSimilarity.duration.toFixed(2)}ms`);
    
    // Batch similarity
    const batchSimilarity = await this.measureTime(
      '1000 similarity calculations',
      async () => {
        const results = [];
        for (let i = 0; i < 1000; i++) {
          results.push(cosineSimilarity(vec1, vec2));
        }
        return results.length;
      }
    );
    console.log(`  1000 similarities: ${batchSimilarity.duration.toFixed(2)}ms`);
    
    return {
      embeddingGeneration: embeddingGen.duration,
      singleSimilarity: singleSimilarity.duration,
      batchSimilarity: batchSimilarity.duration
    };
  }

  // Test 3: Concurrent Operations
  async testConcurrency() {
    console.log('\n🔄 Testing Concurrent Operations...\n');
    
    // Concurrent database reads
    const concurrentReads = await this.measureTime(
      '50 concurrent DB reads',
      async () => {
        const promises = [];
        for (let i = 0; i < 50; i++) {
          promises.push(prisma.trizPrinciple.findMany({ take: 5 }));
        }
        return await Promise.all(promises);
      }
    );
    console.log(`  50 concurrent reads: ${concurrentReads.duration.toFixed(2)}ms`);
    
    // Concurrent writes (using test data)
    const testIds = [];
    for (let i = 0; i < 20; i++) {
      testIds.push(`perf-test-${Date.now()}-${i}`);
    }
    
    const concurrentWrites = await this.measureTime(
      '20 concurrent DB writes',
      async () => {
        const promises = testIds.map(id => 
          prisma.vectorIndex.create({
            data: {
              id,
              collection: 'performance-test',
              documentId: `doc-${id}`,
              embedding: Array(768).fill(0.5),
              metadata: { test: true }
            }
          })
        );
        return await Promise.all(promises);
      }
    );
    console.log(`  20 concurrent writes: ${concurrentWrites.duration.toFixed(2)}ms`);
    
    // Clean up test data
    await prisma.vectorIndex.deleteMany({
      where: { collection: 'performance-test' }
    });
    
    return {
      concurrentReads: concurrentReads.duration,
      concurrentWrites: concurrentWrites.duration
    };
  }

  // Test 4: Memory Usage
  async testMemoryUsage() {
    console.log('\n💾 Testing Memory Usage...\n');
    
    const formatMemory = (bytes) => {
      return (bytes / 1024 / 1024).toFixed(2) + ' MB';
    };
    
    // Initial memory
    if (global.gc) global.gc();
    const initialMemory = process.memoryUsage();
    console.log(`  Initial heap: ${formatMemory(initialMemory.heapUsed)}`);
    
    // After loading large dataset
    const largeDataset = await this.measureTime(
      'Load large dataset',
      async () => {
        const data = [];
        for (let i = 0; i < 10000; i++) {
          data.push({
            id: i,
            embedding: Array(768).fill(Math.random()),
            metadata: { index: i }
          });
        }
        return data;
      }
    );
    
    const afterLoad = process.memoryUsage();
    console.log(`  After loading: ${formatMemory(afterLoad.heapUsed)}`);
    console.log(`  Memory increase: ${formatMemory(afterLoad.heapUsed - initialMemory.heapUsed)}`);
    
    // Force garbage collection
    if (global.gc) {
      global.gc();
      const afterGC = process.memoryUsage();
      console.log(`  After GC: ${formatMemory(afterGC.heapUsed)}`);
    }
    
    return {
      initial: initialMemory.heapUsed,
      afterLoad: afterLoad.heapUsed,
      increase: afterLoad.heapUsed - initialMemory.heapUsed
    };
  }

  // Test 5: API Response Times (simulated)
  async testApiPerformance() {
    console.log('\n🌐 Testing API Performance (simulated)...\n');
    
    // Simulate API endpoint processing
    const simulateEndpoint = async (complexity) => {
      // Simulate database query
      await prisma.trizPrinciple.findMany({ take: complexity });
      
      // Simulate processing
      const data = Array(complexity * 10).fill(0).map(() => Math.random());
      const result = data.reduce((a, b) => a + b, 0);
      
      return { result, count: data.length };
    };
    
    // Light endpoint
    const lightEndpoint = await this.measureTime(
      'Light API endpoint',
      () => simulateEndpoint(1)
    );
    console.log(`  Light endpoint: ${lightEndpoint.duration.toFixed(2)}ms`);
    
    // Medium endpoint
    const mediumEndpoint = await this.measureTime(
      'Medium API endpoint',
      () => simulateEndpoint(10)
    );
    console.log(`  Medium endpoint: ${mediumEndpoint.duration.toFixed(2)}ms`);
    
    // Heavy endpoint
    const heavyEndpoint = await this.measureTime(
      'Heavy API endpoint',
      () => simulateEndpoint(50)
    );
    console.log(`  Heavy endpoint: ${heavyEndpoint.duration.toFixed(2)}ms`);
    
    return {
      light: lightEndpoint.duration,
      medium: mediumEndpoint.duration,
      heavy: heavyEndpoint.duration
    };
  }

  // Generate performance report
  generateReport() {
    console.log('\n' + '='.repeat(60));
    console.log('📈 PERFORMANCE TEST REPORT');
    console.log('='.repeat(60));
    
    // Calculate statistics
    const durations = this.results.tests.map(t => t.duration);
    const totalDuration = durations.reduce((a, b) => a + b, 0);
    const avgDuration = totalDuration / durations.length;
    const maxDuration = Math.max(...durations);
    const minDuration = Math.min(...durations);
    
    console.log('\n📊 Overall Statistics:');
    console.log(`  Total tests: ${this.results.tests.length}`);
    console.log(`  Total time: ${totalDuration.toFixed(2)}ms`);
    console.log(`  Average time: ${avgDuration.toFixed(2)}ms`);
    console.log(`  Fastest: ${minDuration.toFixed(2)}ms`);
    console.log(`  Slowest: ${maxDuration.toFixed(2)}ms`);
    
    // Performance thresholds
    console.log('\n⚡ Performance Analysis:');
    const slow = this.results.tests.filter(t => t.duration > 1000);
    const medium = this.results.tests.filter(t => t.duration > 100 && t.duration <= 1000);
    const fast = this.results.tests.filter(t => t.duration <= 100);
    
    console.log(`  Fast (<100ms): ${fast.length} tests`);
    console.log(`  Medium (100-1000ms): ${medium.length} tests`);
    console.log(`  Slow (>1000ms): ${slow.length} tests`);
    
    if (slow.length > 0) {
      console.log('\n⚠️  Slow Operations:');
      slow.forEach(test => {
        console.log(`  - ${test.name}: ${test.duration.toFixed(2)}ms`);
      });
    }
    
    // Recommendations
    console.log('\n💡 Recommendations:');
    if (slow.length > 0) {
      console.log('  - Consider optimizing slow operations');
      console.log('  - Implement caching for frequently accessed data');
      console.log('  - Use pagination for large datasets');
    }
    
    if (this.results.summary.memoryIncrease > 100 * 1024 * 1024) {
      console.log('  - High memory usage detected, consider streaming large datasets');
    }
    
    console.log('\n✅ Performance tests completed successfully!');
  }

  // Run all tests
  async runAll() {
    console.log('🚀 Starting Performance Tests...');
    console.log('='.repeat(60));
    
    try {
      // Connect to database
      await prisma.$connect();
      console.log('✅ Database connected\n');
      
      // Run tests
      const dbPerf = await this.testDatabasePerformance();
      const vectorPerf = await this.testVectorPerformance();
      const concurrency = await this.testConcurrency();
      const memory = await this.testMemoryUsage();
      const apiPerf = await this.testApiPerformance();
      
      // Store summary
      this.results.summary = {
        database: dbPerf,
        vectors: vectorPerf,
        concurrency: concurrency,
        memory: memory,
        api: apiPerf,
        memoryIncrease: memory.increase
      };
      
      // Generate report
      this.generateReport();
      
    } catch (error) {
      console.error('❌ Performance test failed:', error);
    } finally {
      await prisma.$disconnect();
    }
  }
}

// Main execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const tests = new PerformanceTests();
  tests.runAll().catch(console.error);
}

export { PerformanceTests };