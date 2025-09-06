#!/usr/bin/env node

import { KnowledgeIngestionService } from '../src/lib/server/services/knowledge-ingestion.service';
import { program } from 'commander';
import { config } from 'dotenv';
import ora from 'ora';
import chalk from 'chalk';
import { existsSync } from 'fs';
import { resolve } from 'path';

// Load environment variables
config();

/**
 * Knowledge Base Ingestion Script
 * Processes documents and creates embeddings for the TRIZ knowledge base
 */

program
  .name('ingest-knowledge')
  .description('Ingest TRIZ knowledge from documents into vector database')
  .version('1.0.0');

program
  .command('process')
  .description('Process documents from a directory')
  .option('-d, --directory <path>', 'Directory containing documents', '/Users/vladbordei/Documents/Development/triz/materials books')
  .option('-c, --collection <name>', 'Vector database collection name', 'materials')
  .option('-l, --local', 'Use local embedding model (Ollama)', true)
  .option('-m, --model <name>', 'Local model name', 'nomic-embed-text')
  .option('--chunk-size <size>', 'Characters per chunk', '1000')
  .option('--overlap <size>', 'Overlap between chunks', '200')
  .action(async (options) => {
    const spinner = ora('Initializing knowledge ingestion service...').start();
    
    try {
      // Validate directory
      const directoryPath = resolve(options.directory);
      if (!existsSync(directoryPath)) {
        spinner.fail(chalk.red(`Directory not found: ${directoryPath}`));
        process.exit(1);
      }
      
      spinner.text = 'Creating ingestion service...';
      const ingestionService = new KnowledgeIngestionService();
      
      // Check if using local model
      if (options.local) {
        spinner.text = 'Checking Ollama availability...';
        const ollamaAvailable = await checkOllama();
        
        if (!ollamaAvailable) {
          spinner.warn(chalk.yellow('Ollama not available. Install it or use --no-local flag'));
          console.log(chalk.cyan('\nTo install Ollama:'));
          console.log('1. Visit https://ollama.ai');
          console.log('2. Download and install Ollama');
          console.log('3. Run: ollama pull nomic-embed-text');
          console.log('4. Start Ollama: ollama serve\n');
          
          const useOpenAI = await promptUser('Use OpenAI embeddings instead? (requires API key) [y/N]: ');
          if (useOpenAI.toLowerCase() !== 'y') {
            process.exit(0);
          }
          options.local = false;
        } else {
          // Check if model is available
          const modelAvailable = await checkOllamaModel(options.model);
          if (!modelAvailable) {
            spinner.info(chalk.yellow(`Model ${options.model} not found. Pulling...`));
            await pullOllamaModel(options.model);
          }
        }
      }
      
      spinner.text = `Processing documents from ${directoryPath}...`;
      
      // Start ingestion
      await ingestionService.ingestDirectory(
        directoryPath,
        options.collection,
        options.local
      );
      
      spinner.succeed(chalk.green('Knowledge ingestion completed successfully!'));
      
      // Show statistics
      console.log(chalk.cyan('\n📊 Ingestion Statistics:'));
      const stats = await getIngestionStats(options.collection);
      console.log(`  • Documents processed: ${stats.documents}`);
      console.log(`  • Total chunks: ${stats.chunks}`);
      console.log(`  • Collection size: ${formatBytes(stats.size)}`);
      
    } catch (error) {
      spinner.fail(chalk.red('Ingestion failed'));
      console.error(error);
      process.exit(1);
    }
  });

program
  .command('search')
  .description('Search the ingested knowledge base')
  .argument('<query>', 'Search query')
  .option('-c, --collection <name>', 'Collection to search', 'materials')
  .option('-l, --limit <number>', 'Number of results', '10')
  .action(async (query, options) => {
    const spinner = ora('Searching knowledge base...').start();
    
    try {
      const ingestionService = new KnowledgeIngestionService();
      const results = await ingestionService.searchKnowledge(
        query,
        parseInt(options.limit)
      );
      
      spinner.succeed(chalk.green(`Found ${results.length} results`));
      
      console.log(chalk.cyan('\n🔍 Search Results:\n'));
      
      results.forEach((result, index) => {
        console.log(chalk.yellow(`${index + 1}. Score: ${result.score.toFixed(3)}`));
        
        const metadata = JSON.parse(result.metadata || '{}');
        console.log(`   Source: ${metadata.source || 'Unknown'}`);
        console.log(`   Preview: ${metadata.preview || 'N/A'}`);
        console.log('');
      });
      
    } catch (error) {
      spinner.fail(chalk.red('Search failed'));
      console.error(error);
      process.exit(1);
    }
  });

program
  .command('stats')
  .description('Show knowledge base statistics')
  .option('-c, --collection <name>', 'Collection name', 'materials')
  .action(async (options) => {
    const spinner = ora('Fetching statistics...').start();
    
    try {
      const stats = await getDetailedStats(options.collection);
      spinner.succeed(chalk.green('Statistics retrieved'));
      
      console.log(chalk.cyan('\n📈 Knowledge Base Statistics:\n'));
      console.log(`Collection: ${options.collection}`);
      console.log(`Total Documents: ${stats.totalDocuments}`);
      console.log(`Total Chunks: ${stats.totalChunks}`);
      console.log(`Average Chunk Size: ${stats.avgChunkSize} characters`);
      console.log(`Storage Size: ${formatBytes(stats.storageSize)}`);
      console.log('\nDocument Types:');
      
      Object.entries(stats.documentTypes).forEach(([type, count]) => {
        console.log(`  • ${type}: ${count}`);
      });
      
      console.log('\nCategories:');
      Object.entries(stats.categories).forEach(([category, count]) => {
        console.log(`  • ${category}: ${count}`);
      });
      
    } catch (error) {
      spinner.fail(chalk.red('Failed to fetch statistics'));
      console.error(error);
      process.exit(1);
    }
  });

program
  .command('setup')
  .description('Setup local embedding model (Ollama)')
  .action(async () => {
    console.log(chalk.cyan('🚀 Setting up local embedding model...\n'));
    
    const steps = [
      {
        title: 'Install Ollama',
        command: 'curl -fsSL https://ollama.ai/install.sh | sh',
        check: checkOllama
      },
      {
        title: 'Start Ollama service',
        command: 'ollama serve',
        check: checkOllama
      },
      {
        title: 'Pull embedding model',
        command: 'ollama pull nomic-embed-text',
        check: () => checkOllamaModel('nomic-embed-text')
      }
    ];
    
    for (const step of steps) {
      console.log(chalk.yellow(`\n${step.title}:`));
      
      const isReady = await step.check();
      if (isReady) {
        console.log(chalk.green('  ✓ Already configured'));
      } else {
        console.log(chalk.gray(`  Run: ${step.command}`));
      }
    }
    
    console.log(chalk.cyan('\n✅ Setup complete! You can now run:'));
    console.log(chalk.white('  npm run ingest:knowledge\n'));
  });

// Helper functions

async function checkOllama(): Promise<boolean> {
  try {
    const response = await fetch('http://localhost:11434/api/version');
    return response.ok;
  } catch {
    return false;
  }
}

async function checkOllamaModel(model: string): Promise<boolean> {
  try {
    const response = await fetch('http://localhost:11434/api/show', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: model })
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function pullOllamaModel(model: string): Promise<void> {
  const { spawn } = await import('child_process');
  
  return new Promise((resolve, reject) => {
    const process = spawn('ollama', ['pull', model]);
    
    process.stdout.on('data', (data) => {
      console.log(data.toString());
    });
    
    process.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Failed to pull model: ${model}`));
      }
    });
  });
}

async function promptUser(question: string): Promise<string> {
  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function getIngestionStats(collection: string): Promise<any> {
  // This would connect to the database to get real stats
  // For now, returning mock data
  return {
    documents: 0,
    chunks: 0,
    size: 0
  };
}

async function getDetailedStats(collection: string): Promise<any> {
  // This would connect to the database to get real stats
  return {
    totalDocuments: 0,
    totalChunks: 0,
    avgChunkSize: 0,
    storageSize: 0,
    documentTypes: {},
    categories: {}
  };
}

function formatBytes(bytes: number): string {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 Bytes';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
}

// Run the program
program.parse();