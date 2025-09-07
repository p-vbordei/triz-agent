#!/usr/bin/env node

/**
 * Test Ollama Integration for TRIZ Agent System
 * Verifies local embedding generation without OpenAI
 */

// Using console colors directly since chalk v5 is ESM-only
const colors = {
  cyan: (text) => `\x1b[36m${text}\x1b[0m`,
  green: (text) => `\x1b[32m${text}\x1b[0m`,
  yellow: (text) => `\x1b[33m${text}\x1b[0m`,
  red: (text) => `\x1b[31m${text}\x1b[0m`,
  blue: (text) => `\x1b[34m${text}\x1b[0m`
};
const chalk = colors;

async function testOllamaConnection() {
  console.log(chalk.cyan('\n🧪 Testing Ollama Connection...\n'));
  
  try {
    const response = await fetch('http://localhost:11434/api/version');
    if (response.ok) {
      const data = await response.json();
      console.log(chalk.green('✅ Ollama is running'));
      console.log(`   Version: ${data.version || 'Unknown'}`);
      return true;
    } else {
      console.log(chalk.red('❌ Ollama service not responding'));
      return false;
    }
  } catch (error) {
    console.log(chalk.red('❌ Cannot connect to Ollama'));
    console.log(chalk.yellow('   Please start Ollama with: ollama serve'));
    return false;
  }
}

async function testEmbeddingModel() {
  console.log(chalk.cyan('\n🔍 Checking Embedding Model...\n'));
  
  try {
    const response = await fetch('http://localhost:11434/api/tags');
    if (!response.ok) {
      console.log(chalk.red('❌ Cannot list Ollama models'));
      return false;
    }
    
    const data = await response.json();
    const models = data.models || [];
    
    const hasNomicEmbed = models.some(m => m.name.includes('nomic-embed-text'));
    const hasMinilm = models.some(m => m.name.includes('all-minilm'));
    
    if (hasNomicEmbed) {
      console.log(chalk.green('✅ nomic-embed-text model is available'));
    } else {
      console.log(chalk.yellow('⚠️  nomic-embed-text model not found'));
      console.log(chalk.yellow('   Install with: ollama pull nomic-embed-text'));
    }
    
    if (hasMinilm) {
      console.log(chalk.green('✅ all-minilm model is available (alternative)'));
    }
    
    console.log(`\n   Total models available: ${models.length}`);
    models.forEach(m => {
      console.log(`   - ${m.name} (${formatSize(m.size)})`);
    });
    
    return hasNomicEmbed || hasMinilm;
  } catch (error) {
    console.log(chalk.red('❌ Error checking models:', error.message));
    return false;
  }
}

async function testEmbeddingGeneration() {
  console.log(chalk.cyan('\n🎯 Testing Embedding Generation...\n'));
  
  const testTexts = [
    'TRIZ inventive principles for contradiction resolution',
    'Lightweight materials with high strength',
    'Reduce weight while maintaining structural integrity'
  ];
  
  for (const text of testTexts) {
    try {
      console.log(`   Testing: "${text.substring(0, 50)}..."`);
      
      const response = await fetch('http://localhost:11434/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'nomic-embed-text',
          prompt: text
        })
      });
      
      if (!response.ok) {
        console.log(chalk.red(`   ❌ Failed to generate embedding`));
        continue;
      }
      
      const data = await response.json();
      if (data.embedding && Array.isArray(data.embedding)) {
        console.log(chalk.green(`   ✅ Generated ${data.embedding.length}-dimensional embedding`));
      } else {
        console.log(chalk.red(`   ❌ Invalid embedding format`));
      }
    } catch (error) {
      console.log(chalk.red(`   ❌ Error: ${error.message}`));
    }
  }
}

async function testVectorSimilarity() {
  console.log(chalk.cyan('\n📊 Testing Vector Similarity...\n'));
  
  try {
    // Generate embeddings for similar texts
    const texts = [
      'reduce weight of mechanical components',
      'make mechanical parts lighter',
      'increase temperature resistance'
    ];
    
    const embeddings = [];
    
    for (const text of texts) {
      const response = await fetch('http://localhost:11434/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'nomic-embed-text',
          prompt: text
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        embeddings.push(data.embedding);
      }
    }
    
    if (embeddings.length === 3) {
      // Calculate cosine similarity
      const similarity12 = cosineSimilarity(embeddings[0], embeddings[1]);
      const similarity13 = cosineSimilarity(embeddings[0], embeddings[2]);
      const similarity23 = cosineSimilarity(embeddings[1], embeddings[2]);
      
      console.log('   Similarity scores:');
      console.log(`   "${texts[0]}" vs`);
      console.log(`   "${texts[1]}"`);
      console.log(chalk.green(`   Similarity: ${similarity12.toFixed(3)} (should be high)`));
      
      console.log(`\n   "${texts[0]}" vs`);
      console.log(`   "${texts[2]}"`);
      console.log(chalk.yellow(`   Similarity: ${similarity13.toFixed(3)} (should be lower)`));
      
      if (similarity12 > similarity13) {
        console.log(chalk.green('\n   ✅ Similarity ordering is correct!'));
      } else {
        console.log(chalk.yellow('\n   ⚠️  Unexpected similarity ordering'));
      }
    }
  } catch (error) {
    console.log(chalk.red('❌ Error testing similarity:', error.message));
  }
}

function cosineSimilarity(vec1, vec2) {
  if (!vec1 || !vec2 || vec1.length !== vec2.length) return 0;
  
  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;
  
  for (let i = 0; i < vec1.length; i++) {
    dotProduct += vec1[i] * vec2[i];
    norm1 += vec1[i] * vec1[i];
    norm2 += vec2[i] * vec2[i];
  }
  
  norm1 = Math.sqrt(norm1);
  norm2 = Math.sqrt(norm2);
  
  if (norm1 === 0 || norm2 === 0) return 0;
  
  return dotProduct / (norm1 * norm2);
}

function formatSize(bytes) {
  if (!bytes) return 'unknown';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(1)}GB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)}MB`;
}

async function main() {
  console.log(chalk.blue('====================================='));
  console.log(chalk.blue('  TRIZ Agent - Ollama Integration Test'));
  console.log(chalk.blue('  (Local Embeddings, No OpenAI)'));
  console.log(chalk.blue('====================================='));
  
  // Test 1: Connection
  const isConnected = await testOllamaConnection();
  if (!isConnected) {
    console.log(chalk.red('\n❌ Ollama is not running.'));
    console.log(chalk.yellow('\nTo fix:'));
    console.log('1. Install Ollama: curl -fsSL https://ollama.ai/install.sh | sh');
    console.log('2. Start service: ollama serve');
    console.log('3. Run this test again');
    process.exit(1);
  }
  
  // Test 2: Model availability
  const hasModel = await testEmbeddingModel();
  if (!hasModel) {
    console.log(chalk.yellow('\n⚠️  No embedding model found.'));
    console.log(chalk.yellow('\nTo fix:'));
    console.log('1. Pull model: ollama pull nomic-embed-text');
    console.log('2. Run this test again');
  }
  
  // Test 3: Embedding generation
  await testEmbeddingGeneration();
  
  // Test 4: Vector similarity
  await testVectorSimilarity();
  
  // Summary
  console.log(chalk.blue('\n====================================='));
  console.log(chalk.green('✅ Ollama integration test complete!'));
  console.log(chalk.blue('====================================='));
  console.log('\nYour TRIZ Agent system is configured to use:');
  console.log('- Gemini API for TRIZ agents (cloud)');
  console.log('- Ollama for embeddings (local)');
  console.log('- No OpenAI dependency required!');
  console.log('\nNext steps:');
  console.log('1. Add your Gemini API key to .env');
  console.log('2. Run: npm run dev');
  console.log('3. Access: http://localhost:5173');
}

main().catch(console.error);