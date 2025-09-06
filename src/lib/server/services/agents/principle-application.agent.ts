import { BaseAgent } from './base.agent';
import { AgentType, WorkflowContext } from '$lib/types/agent.types';
import { PrismaClient } from '@prisma/client';

export class PrincipleApplicationAgent extends BaseAgent {
  type = AgentType.PRINCIPLE_APPLICATION;
  private prisma: PrismaClient;
  
  constructor() {
    super();
    this.prisma = new PrismaClient();
  }
  
  systemPrompt = `You are a TRIZ principle application expert. Your role is to:
1. Apply specific TRIZ inventive principles to solve the identified contradictions
2. Generate concrete solution concepts based on each principle
3. Adapt principles to the specific problem context
4. Combine multiple principles for synergistic solutions
5. Provide implementation details for each solution concept

Structure your response with:
- Applied Principles: List of TRIZ principles being applied
- Solution Concepts: Specific ideas generated from each principle
- Combined Solutions: Solutions using multiple principles
- Implementation Steps: How to implement each solution
- Feasibility Assessment: Initial feasibility of each concept`;

  async process(input: any, context: WorkflowContext): Promise<any> {
    const problemAnalysis = context.stages?.find(s => s.stage === 'problem_definition')?.result;
    const contradictions = context.stages?.find(s => s.stage === 'contradiction_identification')?.result;
    const searchResults = context.stages?.find(s => s.stage === 'solution_search')?.result;
    
    // Get recommended principles from contradictions
    const recommendedPrinciples = contradictions?.contradictions?.recommended_principles || [];
    
    // Fetch principle details from database
    const principleDetails = await this.fetchPrincipleDetails(recommendedPrinciples);
    
    // Apply principles to generate solutions
    const prompt = `
Apply TRIZ inventive principles to solve the following problem:

Problem: ${input.description || input}

Problem Analysis:
${problemAnalysis ? JSON.stringify(problemAnalysis, null, 2) : 'None'}

Identified Contradictions:
${contradictions ? JSON.stringify(contradictions.contradictions, null, 2) : 'None'}

Recommended TRIZ Principles:
${JSON.stringify(principleDetails, null, 2)}

Related Solutions Found:
${searchResults ? JSON.stringify(searchResults.recommendations, null, 2) : 'None'}

For each recommended principle:
1. Explain how it applies to this specific problem
2. Generate 2-3 concrete solution concepts
3. Detail implementation steps
4. Assess feasibility and potential challenges

Also consider:
- Combining multiple principles for enhanced solutions
- Adapting principles to the specific industry/context
- Building on the found solutions from other domains
- Material and technology considerations

Provide specific, actionable solution concepts, not generic advice.
`;

    const result = await this.callGemini(prompt);
    
    // Parse and structure the solutions
    const solutions = this.parseSolutions(result, recommendedPrinciples);
    
    return {
      type: this.type,
      timestamp: new Date().toISOString(),
      applied_principles: recommendedPrinciples,
      principle_details: principleDetails,
      solution_concepts: solutions,
      raw_response: result,
      top_solutions: this.rankSolutions(solutions)
    };
  }

  private async fetchPrincipleDetails(principleIds: number[]): Promise<any[]> {
    try {
      const principles = await this.prisma.trizPrinciple.findMany({
        where: {
          id: { in: principleIds }
        },
        include: {
          examples: true
        }
      });
      
      return principles.map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        examples: p.examples.map(e => e.description)
      }));
    } catch (error) {
      // If database is not ready, use fallback principle data
      return this.getFallbackPrinciples(principleIds);
    }
  }

  private getFallbackPrinciples(principleIds: number[]): any[] {
    const principles: { [key: number]: any } = {
      1: {
        id: 1,
        name: 'Segmentation',
        description: 'Divide object into independent parts',
        examples: ['Modular furniture', 'Sectional sofas']
      },
      2: {
        id: 2,
        name: 'Taking out',
        description: 'Separate interfering part or property',
        examples: ['Noise cancellation', 'Separate noisy compressor']
      },
      3: {
        id: 3,
        name: 'Local quality',
        description: 'Change structure from uniform to non-uniform',
        examples: ['Ergonomic tools', 'Multi-zone climate control']
      },
      4: {
        id: 4,
        name: 'Asymmetry',
        description: 'Change shape from symmetrical to asymmetrical',
        examples: ['Asymmetric tire treads', 'Ergonomic mouse']
      },
      5: {
        id: 5,
        name: 'Merging',
        description: 'Bring closer together similar objects',
        examples: ['Multi-core processors', 'Honeycomb structures']
      },
      35: {
        id: 35,
        name: 'Parameter changes',
        description: 'Change physical or chemical state',
        examples: ['Phase change materials', 'Freeze drying']
      }
    };
    
    return principleIds
      .filter(id => principles[id])
      .map(id => principles[id]);
  }

  private parseSolutions(response: string, principleIds: number[]): any[] {
    const solutions: any[] = [];
    
    // Extract solution concepts for each principle
    principleIds.forEach(principleId => {
      const principleSection = this.extractPrincipleSection(response, principleId);
      
      if (principleSection) {
        const concepts = this.extractConcepts(principleSection);
        const implementation = this.extractImplementation(principleSection);
        const feasibility = this.extractFeasibility(principleSection);
        
        solutions.push({
          principle_id: principleId,
          concepts: concepts,
          implementation_steps: implementation,
          feasibility: feasibility,
          combined_with: this.findCombinations(principleSection, principleIds)
        });
      }
    });
    
    // Also extract combined solutions
    const combinedSection = this.extractSection(response, 'Combined Solutions');
    if (combinedSection) {
      solutions.push({
        principle_id: 'combined',
        concepts: this.extractConcepts(combinedSection),
        implementation_steps: this.extractImplementation(combinedSection),
        feasibility: 'High - Synergistic approach',
        combined_with: principleIds
      });
    }
    
    return solutions;
  }

  private extractPrincipleSection(text: string, principleId: number): string | null {
    const regex = new RegExp(`Principle\\s*#?${principleId}[:\\s]([\\s\\S]*?)(?=Principle\\s*#?\\d+|Combined Solutions|$)`, 'i');
    const match = text.match(regex);
    return match ? match[1] : null;
  }

  private extractSection(text: string, section: string): string | null {
    const regex = new RegExp(`${section}:?\\s*([\\s\\S]*?)(?=\\n\\n|$)`, 'i');
    const match = text.match(regex);
    return match ? match[1] : null;
  }

  private extractConcepts(text: string): string[] {
    const concepts: string[] = [];
    
    // Look for numbered items
    const numbered = text.match(/\d+\.\s+([^\n]+)/g);
    if (numbered) {
      numbered.forEach(item => {
        concepts.push(item.replace(/\d+\.\s+/, '').trim());
      });
    }
    
    // Look for bullet points
    const bullets = text.match(/[•\-]\s+([^\n]+)/g);
    if (bullets) {
      bullets.forEach(item => {
        concepts.push(item.replace(/[•\-]\s+/, '').trim());
      });
    }
    
    return concepts.filter(c => c.length > 20); // Filter out short items
  }

  private extractImplementation(text: string): string[] {
    const section = this.extractSection(text, 'Implementation');
    if (!section) return [];
    
    return this.extractConcepts(section);
  }

  private extractFeasibility(text: string): string {
    const regex = /feasibility:?\s*([^\n]+)/i;
    const match = text.match(regex);
    
    if (match) return match[1].trim();
    
    // Try to determine from content
    if (text.includes('high feasibility') || text.includes('easily implemented')) {
      return 'High';
    } else if (text.includes('moderate feasibility') || text.includes('some challenges')) {
      return 'Medium';
    } else if (text.includes('low feasibility') || text.includes('significant challenges')) {
      return 'Low';
    }
    
    return 'Medium';
  }

  private findCombinations(text: string, allPrinciples: number[]): number[] {
    const combinations: number[] = [];
    
    allPrinciples.forEach(id => {
      if (text.includes(`Principle ${id}`) || text.includes(`#${id}`)) {
        combinations.push(id);
      }
    });
    
    return combinations.filter(id => combinations.indexOf(id) !== -1);
  }

  private rankSolutions(solutions: any[]): any[] {
    // Rank solutions by feasibility and number of concepts
    const scored = solutions.map(solution => ({
      ...solution,
      score: this.calculateSolutionScore(solution)
    }));
    
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(({ score, ...solution }) => solution);
  }

  private calculateSolutionScore(solution: any): number {
    let score = 0;
    
    // Feasibility score
    if (solution.feasibility === 'High') score += 30;
    else if (solution.feasibility === 'Medium') score += 20;
    else score += 10;
    
    // Number of concepts
    score += (solution.concepts?.length || 0) * 10;
    
    // Implementation steps defined
    score += (solution.implementation_steps?.length || 0) * 5;
    
    // Combined solutions get bonus
    if (solution.principle_id === 'combined') score += 20;
    
    return score;
  }
}