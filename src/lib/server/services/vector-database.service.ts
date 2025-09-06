import OpenAI from 'openai';
import { env } from '$env/dynamic/private';
import { PrismaClient } from '@prisma/client';

export interface VectorSearchResult {
  id: string;
  score: number;
  metadata: any;
  content?: string;
}

export class VectorDatabaseService {
  private openai: OpenAI;
  private prisma: PrismaClient;
  private embeddingModel: string;

  constructor() {
    this.openai = new OpenAI({
      apiKey: env.OPENAI_API_KEY
    });
    this.prisma = new PrismaClient();
    this.embeddingModel = env.EMBEDDING_MODEL || 'text-embedding-3-small';
  }

  /**
   * Generate embeddings for text
   */
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.openai.embeddings.create({
        model: this.embeddingModel,
        input: text,
      });
      
      return response.data[0].embedding;
    } catch (error) {
      console.error('Error generating embedding:', error);
      throw error;
    }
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
    const queryEmbedding = await this.generateEmbedding(query);
    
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
      const docEmbedding = JSON.parse(doc.embedding as string) as number[];
      const similarity = this.cosineSimilarity(queryEmbedding, docEmbedding);
      
      return {
        id: doc.documentId,
        score: similarity,
        metadata: JSON.parse(doc.metadata as string)
      };
    });
    
    // Filter by threshold and sort by score
    return results
      .filter(r => r.score >= threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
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
    const results = await this.search(query, 'principles', limit);
    
    // Fetch full principle data
    const principles = await Promise.all(
      results.map(async (result) => {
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
    const results = await this.search(problemDescription, 'solutions', limit);
    
    const solutions = await Promise.all(
      results.map(async (result) => {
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
        p && p.classification.some(c => classifications.includes(c))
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
}