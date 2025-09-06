import { BaseAgent } from './base.agent';
import { AgentType, WorkflowContext } from '$lib/types/agent.types';
import { VectorDatabaseService } from '../vector-database.service';
import { PrismaClient } from '@prisma/client';

export class SolutionSearchAgent extends BaseAgent {
  type = AgentType.SOLUTION_SEARCH;
  private vectorService: VectorDatabaseService;
  private prisma: PrismaClient;
  
  constructor() {
    super();
    this.vectorService = new VectorDatabaseService();
    this.prisma = new PrismaClient();
  }
  
  systemPrompt = `You are a TRIZ solution search expert. Your role is to:
1. Search for existing solutions to similar problems
2. Find analogous solutions from different industries
3. Identify relevant patents and prior art
4. Discover materials and technologies that could help
5. Synthesize findings into actionable recommendations

Structure your response with:
- Similar Problems: Previously solved similar problems
- Cross-Industry Solutions: Solutions from other fields
- Relevant Technologies: Applicable technologies and methods
- Material Recommendations: Specific materials that could help
- Implementation Approaches: How to apply the found solutions`;

  async process(input: any, context: WorkflowContext): Promise<any> {
    const problemAnalysis = context.stages?.find(s => s.stage === 'problem_definition')?.result;
    const contradictions = context.stages?.find(s => s.stage === 'contradiction_identification')?.result;
    
    // Search vector database for similar solutions
    const searchQueries = this.generateSearchQueries(input, problemAnalysis, contradictions);
    const searchResults = await this.performVectorSearches(searchQueries);
    
    // Search for relevant patents
    const patents = await this.searchPatents(input.description || input);
    
    // Search for materials
    const materials = await this.searchMaterials(problemAnalysis);
    
    // Synthesize with Gemini
    const prompt = `
Analyze and synthesize solution search results for the following problem:

Problem: ${input.description || input}

Problem Analysis:
${problemAnalysis ? JSON.stringify(problemAnalysis, null, 2) : 'None'}

Contradictions:
${contradictions ? JSON.stringify(contradictions, null, 2) : 'None'}

Similar Solutions Found:
${JSON.stringify(searchResults.solutions, null, 2)}

Cross-Industry Examples:
${JSON.stringify(searchResults.crossIndustry, null, 2)}

Relevant Patents:
${JSON.stringify(patents, null, 2)}

Applicable Materials:
${JSON.stringify(materials, null, 2)}

Synthesize these findings into actionable solution recommendations. Focus on:
1. Most promising solution approaches
2. How to adapt cross-industry solutions
3. Key technologies to leverage
4. Material selections and trade-offs
5. Implementation strategy
`;

    const result = await this.callGemini(prompt);
    
    return {
      type: this.type,
      timestamp: new Date().toISOString(),
      search_results: {
        solutions: searchResults.solutions,
        cross_industry: searchResults.crossIndustry,
        patents: patents,
        materials: materials
      },
      synthesis: result,
      recommendations: this.extractRecommendations(result)
    };
  }

  private generateSearchQueries(input: any, problemAnalysis: any, contradictions: any): string[] {
    const queries: string[] = [];
    
    // Base problem query
    queries.push(input.description || input);
    
    // Add constraint-based queries
    if (problemAnalysis?.constraints) {
      queries.push(`solutions for ${problemAnalysis.constraints.join(' ')}`);
    }
    
    // Add contradiction-based queries
    if (contradictions?.contradictions?.technical_contradictions) {
      contradictions.contradictions.technical_contradictions.forEach((c: string) => {
        queries.push(`resolve ${c}`);
      });
    }
    
    // Add goal-based queries
    if (problemAnalysis?.goals) {
      queries.push(`achieve ${problemAnalysis.goals.join(' ')}`);
    }
    
    return queries;
  }

  private async performVectorSearches(queries: string[]): Promise<any> {
    const solutions: any[] = [];
    const crossIndustry: any[] = [];
    
    for (const query of queries) {
      try {
        // Search for similar solutions
        const solutionResults = await this.vectorService.search(query, 'solutions', 5);
        solutions.push(...solutionResults);
        
        // Search for cross-industry examples
        const crossResults = await this.vectorService.search(query, 'cross-industry', 5);
        crossIndustry.push(...crossResults);
      } catch (error) {
        console.error('Vector search error:', error);
      }
    }
    
    // Deduplicate and rank
    return {
      solutions: this.deduplicateResults(solutions),
      crossIndustry: this.deduplicateResults(crossIndustry)
    };
  }

  private async searchPatents(query: string): Promise<any[]> {
    try {
      // Search in database for patents
      const patents = await this.prisma.patent.findMany({
        where: {
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { abstract: { contains: query, mode: 'insensitive' } }
          ]
        },
        take: 5,
        orderBy: { relevanceScore: 'desc' }
      });
      
      return patents.map(p => ({
        id: p.id,
        title: p.title,
        abstract: p.abstract,
        inventive_principles: p.principles
      }));
    } catch (error) {
      console.error('Patent search error:', error);
      return [];
    }
  }

  private async searchMaterials(problemAnalysis: any): Promise<any[]> {
    try {
      // Extract material requirements
      const requirements = this.extractMaterialRequirements(problemAnalysis);
      
      // Search materials database
      const materials = await this.prisma.material.findMany({
        where: {
          OR: requirements.map(req => ({
            properties: {
              path: ['$'],
              string_contains: req
            }
          }))
        },
        take: 10
      });
      
      // Also search vector database
      const vectorResults = await this.vectorService.searchMaterials(
        requirements.join(' '),
        {},
        10
      );
      
      return [...materials, ...vectorResults].slice(0, 10);
    } catch (error) {
      console.error('Material search error:', error);
      return [];
    }
  }

  private extractMaterialRequirements(problemAnalysis: any): string[] {
    const requirements: string[] = [];
    
    if (problemAnalysis?.constraints) {
      problemAnalysis.constraints.forEach((c: string) => {
        if (c.includes('temperature') || c.includes('strength') || 
            c.includes('weight') || c.includes('cost')) {
          requirements.push(c);
        }
      });
    }
    
    if (problemAnalysis?.environment) {
      requirements.push(problemAnalysis.environment);
    }
    
    return requirements;
  }

  private deduplicateResults(results: any[]): any[] {
    const seen = new Set();
    return results.filter(item => {
      const key = JSON.stringify(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private extractRecommendations(synthesis: string): string[] {
    const recommendations: string[] = [];
    
    // Extract numbered recommendations
    const regex = /\d+\.\s+([^\n]+)/g;
    let match;
    
    while ((match = regex.exec(synthesis)) !== null) {
      recommendations.push(match[1].trim());
    }
    
    // Also extract bullet points
    const bullets = synthesis.match(/[•\-]\s+([^\n]+)/g);
    if (bullets) {
      bullets.forEach(bullet => {
        recommendations.push(bullet.replace(/[•\-]\s+/, '').trim());
      });
    }
    
    return recommendations.slice(0, 10);
  }
}