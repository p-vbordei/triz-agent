import { readFile, readdir, stat } from 'fs/promises';
import { join, extname } from 'path';
import { createHash } from 'crypto';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import { VectorDatabaseService } from './vector-database.service';
import { PrismaClient } from '@prisma/client';

/**
 * Local embedding model options
 */
export enum LocalEmbeddingModel {
  OLLAMA_NOMIC = 'nomic-embed-text', // Ollama with nomic-embed-text
  OLLAMA_LLAMA = 'llama2', // Ollama with llama2
  SENTENCE_TRANSFORMERS = 'all-MiniLM-L6-v2', // Sentence transformers
  INSTRUCTOR = 'instructor-xl', // Instructor embeddings
}

/**
 * Document metadata interface
 */
interface DocumentMetadata {
  source: string;
  type: string;
  title?: string;
  author?: string;
  pages?: number;
  hash: string;
  extractedAt: Date;
  chunkIndex?: number;
  totalChunks?: number;
}

/**
 * Processed document chunk
 */
interface DocumentChunk {
  content: string;
  metadata: DocumentMetadata;
  embedding?: number[];
}

/**
 * Knowledge Ingestion Service
 * Processes documents from local folders and creates embeddings using local models
 */
export class KnowledgeIngestionService {
  private prisma: PrismaClient;
  private vectorService: VectorDatabaseService;
  private chunkSize: number = 1000; // Characters per chunk
  private chunkOverlap: number = 200; // Overlap between chunks
  private batchSize: number = 10; // Documents to process in parallel

  constructor() {
    this.prisma = new PrismaClient();
    this.vectorService = new VectorDatabaseService();
  }

  /**
   * Process all documents in a directory
   */
  async ingestDirectory(
    directoryPath: string,
    collection: string = 'materials',
    useLocalModel: boolean = true
  ): Promise<void> {
    console.log(`📚 Starting knowledge ingestion from: ${directoryPath}`);
    
    try {
      // Get all files recursively
      const files = await this.getFilesRecursively(directoryPath);
      console.log(`Found ${files.length} files to process`);

      // Process files in batches
      const chunks: DocumentChunk[] = [];
      for (let i = 0; i < files.length; i += this.batchSize) {
        const batch = files.slice(i, i + this.batchSize);
        const batchChunks = await Promise.all(
          batch.map(file => this.processFile(file))
        );
        chunks.push(...batchChunks.flat());
      }

      console.log(`📄 Extracted ${chunks.length} chunks from documents`);

      // Generate embeddings
      if (useLocalModel) {
        await this.generateLocalEmbeddings(chunks);
      } else {
        await this.generateOpenAIEmbeddings(chunks);
      }

      // Store in vector database
      await this.storeChunks(chunks, collection);
      
      console.log(`✅ Successfully ingested ${chunks.length} chunks into ${collection} collection`);
    } catch (error) {
      console.error('Error during ingestion:', error);
      throw error;
    }
  }

  /**
   * Get all files recursively from a directory
   */
  private async getFilesRecursively(dir: string): Promise<string[]> {
    const files: string[] = [];
    
    try {
      const entries = await readdir(dir);
      
      for (const entry of entries) {
        const fullPath = join(dir, entry);
        const fileStat = await stat(fullPath);
        
        if (fileStat.isDirectory()) {
          // Recursively process subdirectories
          const subFiles = await this.getFilesRecursively(fullPath);
          files.push(...subFiles);
        } else if (this.isSupportedFile(fullPath)) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.error(`Error reading directory ${dir}:`, error);
    }
    
    return files;
  }

  /**
   * Check if file type is supported
   */
  private isSupportedFile(filePath: string): boolean {
    const ext = extname(filePath).toLowerCase();
    return ['.pdf', '.txt', '.md', '.docx', '.doc', '.html'].includes(ext);
  }

  /**
   * Process a single file and extract text chunks
   */
  private async processFile(filePath: string): Promise<DocumentChunk[]> {
    console.log(`Processing: ${filePath}`);
    
    try {
      const ext = extname(filePath).toLowerCase();
      let content = '';
      let metadata: Partial<DocumentMetadata> = {
        source: filePath,
        type: ext.substring(1),
        extractedAt: new Date()
      };

      // Extract text based on file type
      switch (ext) {
        case '.pdf':
          content = await this.extractPDF(filePath, metadata);
          break;
        case '.docx':
        case '.doc':
          content = await this.extractDOCX(filePath, metadata);
          break;
        case '.txt':
        case '.md':
          content = await this.extractText(filePath);
          break;
        case '.html':
          content = await this.extractHTML(filePath);
          break;
        default:
          console.warn(`Unsupported file type: ${ext}`);
          return [];
      }

      // Generate file hash
      metadata.hash = this.generateHash(content);

      // Split into chunks
      const chunks = this.splitIntoChunks(content, metadata as DocumentMetadata);
      
      return chunks;
    } catch (error) {
      console.error(`Error processing ${filePath}:`, error);
      return [];
    }
  }

  /**
   * Extract text from PDF
   */
  private async extractPDF(filePath: string, metadata: Partial<DocumentMetadata>): Promise<string> {
    const dataBuffer = await readFile(filePath);
    const data = await pdf(dataBuffer);
    
    metadata.pages = data.numpages;
    metadata.title = data.info?.Title;
    metadata.author = data.info?.Author;
    
    return data.text;
  }

  /**
   * Extract text from DOCX
   */
  private async extractDOCX(filePath: string, metadata: Partial<DocumentMetadata>): Promise<string> {
    const buffer = await readFile(filePath);
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  /**
   * Extract text from plain text file
   */
  private async extractText(filePath: string): Promise<string> {
    return await readFile(filePath, 'utf-8');
  }

  /**
   * Extract text from HTML
   */
  private async extractHTML(filePath: string): Promise<string> {
    const html = await readFile(filePath, 'utf-8');
    // Simple HTML tag removal (consider using a proper HTML parser for complex HTML)
    return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /**
   * Split text into chunks with overlap
   */
  private splitIntoChunks(text: string, metadata: DocumentMetadata): DocumentChunk[] {
    const chunks: DocumentChunk[] = [];
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
    
    let currentChunk = '';
    let chunkIndex = 0;
    
    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > this.chunkSize) {
        if (currentChunk) {
          chunks.push({
            content: currentChunk.trim(),
            metadata: {
              ...metadata,
              chunkIndex: chunkIndex++,
              totalChunks: 0 // Will be updated later
            }
          });
          
          // Add overlap
          const words = currentChunk.split(' ');
          const overlapWords = words.slice(-Math.floor(this.chunkOverlap / 5));
          currentChunk = overlapWords.join(' ') + ' ';
        }
      }
      currentChunk += sentence + ' ';
    }
    
    // Add last chunk
    if (currentChunk.trim()) {
      chunks.push({
        content: currentChunk.trim(),
        metadata: {
          ...metadata,
          chunkIndex: chunkIndex++,
          totalChunks: 0
        }
      });
    }
    
    // Update total chunks
    chunks.forEach(chunk => {
      chunk.metadata.totalChunks = chunks.length;
    });
    
    return chunks;
  }

  /**
   * Generate embeddings using local model (Ollama)
   */
  private async generateLocalEmbeddings(chunks: DocumentChunk[]): Promise<void> {
    console.log('🤖 Generating embeddings with local model...');
    
    for (const chunk of chunks) {
      try {
        // Use Ollama API for local embeddings
        const response = await fetch('http://localhost:11434/api/embeddings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: LocalEmbeddingModel.OLLAMA_NOMIC,
            prompt: chunk.content
          })
        });
        
        if (response.ok) {
          const data = await response.json();
          chunk.embedding = data.embedding;
        } else {
          console.warn('Failed to generate embedding for chunk');
        }
      } catch (error) {
        console.error('Error generating local embedding:', error);
        // Fallback to a simple hash-based pseudo-embedding
        chunk.embedding = this.generatePseudoEmbedding(chunk.content);
      }
    }
  }

  /**
   * Generate embeddings using OpenAI
   */
  private async generateOpenAIEmbeddings(chunks: DocumentChunk[]): Promise<void> {
    console.log('🤖 Generating embeddings with OpenAI...');
    
    for (const chunk of chunks) {
      try {
        chunk.embedding = await this.vectorService.generateEmbedding(chunk.content);
      } catch (error) {
        console.error('Error generating OpenAI embedding:', error);
        chunk.embedding = this.generatePseudoEmbedding(chunk.content);
      }
    }
  }

  /**
   * Generate pseudo-embedding for fallback
   */
  private generatePseudoEmbedding(text: string): number[] {
    const embedding = new Array(384).fill(0);
    const words = text.toLowerCase().split(/\s+/);
    
    words.forEach((word, i) => {
      const hash = this.simpleHash(word);
      embedding[hash % embedding.length] += 1 / (i + 1);
    });
    
    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / magnitude);
  }

  /**
   * Simple hash function for strings
   */
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  /**
   * Generate SHA256 hash of content
   */
  private generateHash(content: string): string {
    return createHash('sha256').update(content).digest('hex');
  }

  /**
   * Store chunks in vector database
   */
  private async storeChunks(chunks: DocumentChunk[], collection: string): Promise<void> {
    console.log(`💾 Storing ${chunks.length} chunks in database...`);
    
    for (const chunk of chunks) {
      if (!chunk.embedding) continue;
      
      try {
        // Store in vector index
        await this.prisma.vectorIndex.create({
          data: {
            collection,
            documentId: chunk.metadata.hash + '_' + chunk.metadata.chunkIndex,
            embedding: JSON.stringify(chunk.embedding),
            metadata: JSON.stringify({
              ...chunk.metadata,
              preview: chunk.content.substring(0, 200)
            })
          }
        });
        
        // Also store as material if it's materials collection
        if (collection === 'materials') {
          await this.storeMaterial(chunk);
        }
      } catch (error) {
        console.error('Error storing chunk:', error);
      }
    }
  }

  /**
   * Store material in materials table
   */
  private async storeMaterial(chunk: DocumentChunk): Promise<void> {
    try {
      // Extract material properties from content (simplified)
      const properties = this.extractMaterialProperties(chunk.content);
      
      await this.prisma.material.create({
        data: {
          name: chunk.metadata.title || 'Unknown Material',
          category: this.categorizeContent(chunk.content),
          properties: properties,
          applications: this.extractApplications(chunk.content),
          embedding: JSON.stringify(chunk.embedding),
          metadata: JSON.stringify(chunk.metadata)
        }
      });
    } catch (error) {
      // Ignore duplicate errors
      if (!error.message.includes('Unique constraint')) {
        console.error('Error storing material:', error);
      }
    }
  }

  /**
   * Extract material properties from text
   */
  private extractMaterialProperties(text: string): any {
    const properties: any = {};
    
    // Look for common material properties
    const patterns = {
      density: /density[:\s]+([0-9.]+)\s*(kg\/m|g\/cm)/i,
      strength: /strength[:\s]+([0-9.]+)\s*(MPa|GPa)/i,
      temperature: /temperature[:\s]+([0-9.]+)\s*(°C|K|F)/i,
      conductivity: /conductivity[:\s]+([0-9.]+)/i,
    };
    
    for (const [key, pattern] of Object.entries(patterns)) {
      const match = text.match(pattern);
      if (match) {
        properties[key] = {
          value: parseFloat(match[1]),
          unit: match[2] || ''
        };
      }
    }
    
    return properties;
  }

  /**
   * Categorize content based on keywords
   */
  private categorizeContent(text: string): string {
    const categories = {
      'Metals': ['steel', 'iron', 'aluminum', 'copper', 'titanium'],
      'Polymers': ['plastic', 'polymer', 'resin', 'rubber', 'elastomer'],
      'Ceramics': ['ceramic', 'glass', 'porcelain', 'oxide'],
      'Composites': ['composite', 'fiber', 'reinforced', 'laminate'],
      'Electronics': ['semiconductor', 'conductor', 'insulator', 'silicon']
    };
    
    const lowerText = text.toLowerCase();
    
    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => lowerText.includes(keyword))) {
        return category;
      }
    }
    
    return 'General';
  }

  /**
   * Extract applications from text
   */
  private extractApplications(text: string): string[] {
    const applications: string[] = [];
    const patterns = [
      /used in ([^.]+)/gi,
      /applications? include ([^.]+)/gi,
      /applied to ([^.]+)/gi,
      /suitable for ([^.]+)/gi
    ];
    
    patterns.forEach(pattern => {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        applications.push(match[1].trim());
      }
    });
    
    return applications.slice(0, 10); // Limit to 10 applications
  }

  /**
   * Search ingested knowledge
   */
  async searchKnowledge(query: string, limit: number = 10): Promise<any[]> {
    return await this.vectorService.search(query, 'materials', limit);
  }
}