import { BaseAgent } from './base.agent';
import { AgentType, WorkflowContext } from '$lib/types/agent.types';

export class ContradictionAgent extends BaseAgent {
  type = AgentType.CONTRADICTION_IDENTIFICATION;
  
  systemPrompt = `You are a TRIZ contradiction identification expert. Your role is to:
1. Identify technical contradictions (when improving one parameter leads to degradation of another)
2. Identify physical contradictions (when one object must be in two mutually exclusive states)
3. Map contradictions to TRIZ engineering parameters
4. Suggest relevant inventive principles based on the contradiction matrix
5. Provide clear formulation of the contradictions

Always structure your response with:
- Technical Contradictions: List of identified technical contradictions
- Physical Contradictions: List of identified physical contradictions
- Improving Parameters: TRIZ parameters that need improvement
- Degrading Parameters: TRIZ parameters that might degrade
- Recommended Principles: Top 3-5 TRIZ principles from the contradiction matrix`;

  async process(input: any, context: WorkflowContext): Promise<any> {
    const problemAnalysis = context.stages?.find(s => s.stage === 'problem_definition')?.result;
    
    const prompt = `
Analyze the following problem for TRIZ contradictions:

Problem Description: ${input.description || input}

Previous Analysis:
${problemAnalysis ? JSON.stringify(problemAnalysis, null, 2) : 'None'}

Identify all technical and physical contradictions. Map them to TRIZ engineering parameters and suggest inventive principles.

Focus on:
1. What needs to be improved vs what gets worse
2. Conflicting requirements in the same system
3. Time-based contradictions (different requirements at different times)
4. Space-based contradictions (different requirements in different locations)
5. Condition-based contradictions (different requirements under different conditions)
`;

    const result = await this.callGemini(prompt);
    
    // Parse and structure the result
    const structured = this.parseContradictions(result);
    
    return {
      type: this.type,
      timestamp: new Date().toISOString(),
      contradictions: structured,
      raw_response: result
    };
  }

  private parseContradictions(response: string): any {
    // Extract contradictions from the response
    const technical = this.extractSection(response, 'Technical Contradictions');
    const physical = this.extractSection(response, 'Physical Contradictions');
    const improving = this.extractParameters(response, 'Improving Parameters');
    const degrading = this.extractParameters(response, 'Degrading Parameters');
    const principles = this.extractPrinciples(response);

    return {
      technical_contradictions: technical,
      physical_contradictions: physical,
      improving_parameters: improving,
      degrading_parameters: degrading,
      recommended_principles: principles,
      contradiction_pairs: this.formContradictionPairs(improving, degrading)
    };
  }

  private extractSection(text: string, section: string): string[] {
    const regex = new RegExp(`${section}:?\\s*([\\s\\S]*?)(?=\\n\\n|$)`, 'i');
    const match = text.match(regex);
    if (!match) return [];
    
    return match[1]
      .split(/[\n•\-]/)
      .map(item => item.trim())
      .filter(item => item.length > 0);
  }

  private extractParameters(text: string, section: string): number[] {
    const content = this.extractSection(text, section);
    const parameters: number[] = [];
    
    // Map to TRIZ parameter numbers (1-39)
    const parameterMap: { [key: string]: number } = {
      'weight': 1,
      'length': 3,
      'area': 5,
      'volume': 7,
      'speed': 9,
      'force': 10,
      'stress': 11,
      'strength': 14,
      'durability': 15,
      'temperature': 17,
      'energy': 19,
      'power': 21,
      'reliability': 27,
      'accuracy': 28,
      'productivity': 39
    };

    content.forEach(item => {
      const lower = item.toLowerCase();
      Object.entries(parameterMap).forEach(([key, value]) => {
        if (lower.includes(key)) {
          parameters.push(value);
        }
      });
    });

    return [...new Set(parameters)];
  }

  private extractPrinciples(text: string): number[] {
    const principles: number[] = [];
    const regex = /principle\s*#?(\d+)/gi;
    let match;
    
    while ((match = regex.exec(text)) !== null) {
      const num = parseInt(match[1]);
      if (num >= 1 && num <= 40) {
        principles.push(num);
      }
    }
    
    return [...new Set(principles)];
  }

  private formContradictionPairs(improving: number[], degrading: number[]): any[] {
    const pairs: any[] = [];
    
    improving.forEach(imp => {
      degrading.forEach(deg => {
        pairs.push({
          improving_parameter: imp,
          degrading_parameter: deg,
          matrix_cell: `${imp}-${deg}`
        });
      });
    });
    
    return pairs;
  }
}