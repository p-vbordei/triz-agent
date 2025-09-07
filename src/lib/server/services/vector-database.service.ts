import { env } from '$env/dynamic/private';
import { PrismaClient } from '@prisma/client';

export interface VectorSearchResult {
  id: string;
  score: number;
  metadata: any;
  content?: string;
}

export class VectorDatabaseService {
  private prisma: PrismaClient;
  private ollamaUrl: string;
  private embeddingModel: string;

  constructor() {
    this.prisma = new PrismaClient();
    this.ollamaUrl = env.OLLAMA_URL || 'http://localhost:11434';
    this.embeddingModel = env.EMBEDDING_MODEL || 'nomic-embed-text';
  }

  /**
   * Generate embeddings using Ollama (local)
   */
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await fetch(`${this.ollamaUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.embeddingModel,
          prompt: text
        })
      });
      
      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.statusText}`);
      }
      
      const data = await response.json();
      return data.embedding;
    } catch (error) {
      console.error('Error generating embedding with Ollama:', error);
      
      // Fallback to a simple hash-based pseudo-embedding for testing
      console.warn('Using fallback pseudo-embedding (not suitable for production)');
      return this.generatePseudoEmbedding(text);
    }
  }

  /**
   * Generate pseudo-embedding as fallback (for testing only)
   */
  private generatePseudoEmbedding(text: string): number[] {
    const embedding = new Array(384).fill(0); // nomic-embed-text uses 384 dimensions
    const words = text.toLowerCase().split(/\s+/);
    
    words.forEach((word, i) => {
      const hash = this.simpleHash(word);
      embedding[hash % embedding.length] += 1 / (i + 1);
    });
    
    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / (magnitude || 1));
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
   * Store document with embedding
   */
  async storeDocument(
    collection: string,
    documentId: string,
    content: string,
    metadata: any = {}
  ): Promise<void> {
    const embedding = await this.generateEmbedding(content);
    
    await this.prisma.vectorIndex.create({
      data: {
        collection,
        documentId,
        embedding: JSON.stringify(embedding),
        metadata: JSON.stringify(metadata)
      }
    });
  }

  /**
   * Search for similar documents using vector similarity
   */
  async search(
    query: string,
    collection: string,
    limit: number = 10,
    threshold: number = 0.7
  ): Promise<VectorSearchResult[]> {
    // Split compound queries into individual terms for better matching
    const queries = this.tokenizeQuery(query);
    const allResults = new Map<string, VectorSearchResult>();
    
    // Search for each term separately
    for (const subQuery of queries) {
      const queryEmbedding = await this.generateEmbedding(subQuery);
      
      // For PostgreSQL with pgvector, we would use:
      // SELECT * FROM vector_index 
      // WHERE collection = $1
      // ORDER BY embedding <-> $2
      // LIMIT $3
      
      // For now, using a simplified approach with Prisma
      const documents = await this.prisma.vectorIndex.findMany({
        where: { collection },
        take: limit * 3 // Get more to filter by similarity
      });
      
      // Calculate cosine similarity
      const results = documents.map(doc => {
        // Handle both string and direct array formats
        let docEmbedding: number[];
        if (typeof doc.embedding === 'string') {
          try {
            docEmbedding = JSON.parse(doc.embedding);
          } catch {
            // If parsing fails, assume it's already an array
            docEmbedding = doc.embedding as any;
          }
        } else {
          docEmbedding = doc.embedding as any;
        }
        
        const similarity = this.cosineSimilarity(queryEmbedding, docEmbedding);
        
        // Handle metadata parsing similarly
        let metadata = {};
        if (doc.metadata) {
          if (typeof doc.metadata === 'string') {
            try {
              metadata = JSON.parse(doc.metadata);
            } catch {
              metadata = doc.metadata;
            }
          } else {
            metadata = doc.metadata;
          }
        }
        
        return {
          id: doc.documentId,
          score: similarity,
          metadata
        };
      });
      
      // Merge results, keeping highest score for each document
      results.forEach(result => {
        const existing = allResults.get(result.id);
        if (!existing || result.score > existing.score) {
          allResults.set(result.id, result);
        }
      });
    }
    
    // Convert map to array and apply threshold
    const finalResults = Array.from(allResults.values());
    
    // Also search for the full query for exact matches
    const fullQueryEmbedding = await this.generateEmbedding(query);
    const documents = await this.prisma.vectorIndex.findMany({
      where: { collection },
      take: limit * 2
    });
    
    documents.forEach(doc => {
      let docEmbedding: number[];
      if (typeof doc.embedding === 'string') {
        try {
          docEmbedding = JSON.parse(doc.embedding);
        } catch {
          docEmbedding = doc.embedding as any;
        }
      } else {
        docEmbedding = doc.embedding as any;
      }
      
      const similarity = this.cosineSimilarity(fullQueryEmbedding, docEmbedding);
      
      let metadata = {};
      if (doc.metadata) {
        if (typeof doc.metadata === 'string') {
          try {
            metadata = JSON.parse(doc.metadata);
          } catch {
            metadata = doc.metadata;
          }
        } else {
          metadata = doc.metadata;
        }
      }
      
      const existing = allResults.get(doc.documentId);
      // Boost score if both individual terms and full query match
      const boostedScore = existing ? (existing.score + similarity) / 1.5 : similarity;
      
      if (!existing || boostedScore > existing.score) {
        allResults.set(doc.documentId, {
          id: doc.documentId,
          score: boostedScore,
          metadata
        });
      }
    });
    
    // Filter by threshold and sort by score
    return Array.from(allResults.values())
      .filter(r => r.score >= threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
  
  /**
   * Tokenize query into meaningful search terms
   */
  private tokenizeQuery(query: string): string[] {
    const terms = new Set<string>();
    
    // Add the full query
    terms.add(query);
    
    // Split by common delimiters and filter out small words
    const words = query.toLowerCase()
      .split(/[\s,\-_\/]+/)
      .filter(word => word.length > 2);
    
    // Add individual words
    words.forEach(word => terms.add(word));
    
    // Add word pairs for compound concepts
    for (let i = 0; i < words.length - 1; i++) {
      terms.add(`${words[i]} ${words[i + 1]}`);
    }
    
    return Array.from(terms);
  }

  /**
   * Multi-collection search
   */
  async multiSearch(
    query: string,
    collections: string[],
    limit: number = 10
  ): Promise<Map<string, VectorSearchResult[]>> {
    const results = new Map<string, VectorSearchResult[]>();
    
    await Promise.all(
      collections.map(async (collection) => {
        const searchResults = await this.search(query, collection, limit);
        results.set(collection, searchResults);
      })
    );
    
    return results;
  }

  /**
   * Search for TRIZ principles
   */
  async searchPrinciples(query: string, limit: number = 5): Promise<any[]> {
    // Use lower threshold for principles to be more inclusive
    const results = await this.search(query, 'principles', limit * 2, 0.2);
    
    // Fetch full principle data
    const principles = await Promise.all(
      results.slice(0, limit).map(async (result) => {
        const principle = await this.prisma.trizPrinciple.findUnique({
          where: { id: parseInt(result.id) },
          include: {
            examples: {
              take: 3,
              orderBy: { createdAt: 'desc' }
            }
          }
        });
        
        return {
          ...principle,
          relevance: result.score
        };
      })
    );
    
    return principles.filter(p => p !== null);
  }

  /**
   * Search for similar solutions
   */
  async searchSolutions(
    problemDescription: string,
    limit: number = 10
  ): Promise<any[]> {
    // Use lower threshold for solutions to be more inclusive
    const results = await this.search(problemDescription, 'solutions', limit * 2, 0.2);
    
    const solutions = await Promise.all(
      results.slice(0, limit).map(async (result) => {
        const solution = await this.prisma.solution.findUnique({
          where: { id: result.id },
          include: {
            principles: true,
            evaluations: true
          }
        });
        
        return {
          ...solution,
          similarity: result.score
        };
      })
    );
    
    return solutions.filter(s => s !== null);
  }

  /**
   * Search materials by properties
   */
  async searchMaterials(
    requirements: string,
    properties?: any,
    limit: number = 10
  ): Promise<any[]> {
    let query = requirements;
    
    if (properties) {
      query += ' ' + Object.entries(properties)
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ');
    }
    
    const results = await this.search(query, 'materials', limit);
    
    const materials = await Promise.all(
      results.map(async (result) => {
        const material = await this.prisma.material.findUnique({
          where: { id: result.id }
        });
        
        return {
          ...material,
          relevance: result.score
        };
      })
    );
    
    return materials.filter(m => m !== null);
  }

  /**
   * Search patents for prior art
   */
  async searchPatents(
    description: string,
    classifications?: string[],
    limit: number = 10
  ): Promise<any[]> {
    const results = await this.search(description, 'patents', limit);
    
    let patents = await Promise.all(
      results.map(async (result) => {
        const patent = await this.prisma.patent.findUnique({
          where: { id: result.id }
        });
        
        return {
          ...patent,
          relevance: result.score
        };
      })
    );
    
    // Filter by classification if provided
    if (classifications && classifications.length > 0) {
      patents = patents.filter(p => 
        p && p.classification && p.classification.some((c: string) => classifications.includes(c))
      );
    }
    
    return patents.filter(p => p !== null);
  }

  /**
   * Search cross-industry patterns
   */
  async searchCrossIndustryPatterns(
    problem: string,
    sourceIndustry: string,
    limit: number = 10
  ): Promise<any[]> {
    const query = `${problem} industry:${sourceIndustry}`;
    const results = await this.search(query, 'patterns', limit);
    
    const patterns = await Promise.all(
      results.map(async (result) => {
        const pattern = await this.prisma.crossIndustryPattern.findUnique({
          where: { id: result.id }
        });
        
        return {
          ...pattern,
          relevance: result.score
        };
      })
    );
    
    return patterns
      .filter(p => p !== null && p.targetIndustry !== sourceIndustry)
      .sort((a, b) => b.relevance - a.relevance);
  }

  /**
   * Index TRIZ knowledge base
   */
  async indexTRIZKnowledge(): Promise<void> {
    console.log('Starting TRIZ knowledge indexing with Ollama...');
    
    // Check Ollama availability
    try {
      const response = await fetch(`${this.ollamaUrl}/api/version`);
      if (!response.ok) {
        throw new Error('Ollama service not available');
      }
      console.log('✅ Ollama service is available');
    } catch (error) {
      console.error('❌ Ollama service not available. Please start Ollama first.');
      console.log('Run: ollama serve');
      return;
    }
    
    // Index principles
    const principles = await this.prisma.trizPrinciple.findMany({
      include: { examples: true }
    });
    
    for (const principle of principles) {
      const content = `${principle.name} ${principle.description} ${
        principle.examples.map(e => e.description).join(' ')
      }`;
      
      await this.storeDocument(
        'principles',
        principle.id.toString(),
        content,
        { name: principle.name, exampleCount: principle.examples.length }
      );
    }
    
    console.log(`Indexed ${principles.length} TRIZ principles`);
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(vec1: number[], vec2: number[]): number {
    if (vec1.length !== vec2.length) {
      throw new Error('Vectors must have the same length');
    }
    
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
    
    if (norm1 === 0 || norm2 === 0) {
      return 0;
    }
    
    return dotProduct / (norm1 * norm2);
  }

  /**
   * Check Ollama status
   */
  async checkOllamaStatus(): Promise<boolean> {
    try {
      const response = await fetch(`${this.ollamaUrl}/api/version`);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * List available Ollama models
   */
  async listOllamaModels(): Promise<string[]> {
    try {
      const response = await fetch(`${this.ollamaUrl}/api/tags`);
      if (!response.ok) return [];
      
      const data = await response.json();
      return data.models?.map((m: any) => m.name) || [];
    } catch {
      return [];
    }
  }
}