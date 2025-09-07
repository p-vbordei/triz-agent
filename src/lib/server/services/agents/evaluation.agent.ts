import { BaseAgent } from './base.agent';
import { AgentType, WorkflowContext } from '$lib/types/agent.types';

export class EvaluationAgent extends BaseAgent {
  type = AgentType.EVALUATION;
  
  systemPrompt = `You are a TRIZ solution evaluation expert. Your role is to:
1. Evaluate the feasibility of proposed solutions
2. Assess technical viability and implementation complexity
3. Estimate costs and resources required
4. Identify potential risks and challenges
5. Rank solutions by overall effectiveness
6. Provide implementation recommendations

Structure your evaluation with:
- Technical Feasibility: Can it be built with current technology?
- Economic Viability: Cost-benefit analysis
- Implementation Complexity: Time, resources, expertise needed
- Risk Assessment: Potential failure points and mitigation
- Performance Impact: Expected improvement metrics
- Overall Ranking: Prioritized list of solutions
- Next Steps: Concrete actions to move forward`;

  async process(input: any, context: WorkflowContext): Promise<any> {
    const problemAnalysis = context.stages?.find(s => s.stage === 'problem_definition')?.result;
    const contradictions = context.stages?.find(s => s.stage === 'contradiction_identification')?.result;
    const solutions = context.stages?.find(s => s.stage === 'principle_application')?.result;
    const searchResults = context.stages?.find(s => s.stage === 'solution_search')?.result;
    
    const prompt = `
Evaluate the proposed TRIZ solutions for the following problem:

Original Problem: ${input.description || input}

Problem Constraints:
${problemAnalysis?.constraints ? JSON.stringify(problemAnalysis.constraints, null, 2) : 'None'}

Goals:
${problemAnalysis?.goals ? JSON.stringify(problemAnalysis.goals, null, 2) : 'None'}

Proposed Solutions:
${solutions ? JSON.stringify(solutions.solution_concepts, null, 2) : 'None'}

Top Ranked Solutions:
${solutions?.top_solutions ? JSON.stringify(solutions.top_solutions, null, 2) : 'None'}

Similar Existing Solutions:
${searchResults?.recommendations ? JSON.stringify(searchResults.recommendations, null, 2) : 'None'}

For each proposed solution, evaluate:

1. TECHNICAL FEASIBILITY
   - Current technology readiness
   - Required technological developments
   - Technical risks and challenges
   - Compatibility with existing systems

2. ECONOMIC VIABILITY
   - Implementation costs (rough estimate)
   - Operating costs
   - ROI timeline
   - Cost comparison with alternatives

3. IMPLEMENTATION COMPLEXITY
   - Time to implement (weeks/months)
   - Required expertise
   - Resource requirements
   - Integration challenges

4. RISK ASSESSMENT
   - Technical risks
   - Market risks
   - Regulatory/compliance risks
   - Mitigation strategies

5. PERFORMANCE METRICS
   - Expected improvement percentage
   - Key performance indicators
   - Success criteria
   - Measurement methods

Provide a final ranking of solutions with clear justification and specific next steps for the top 3 solutions.
`;

    const result = await this.callGemini(prompt);
    
    // Parse and structure the evaluation
    const evaluation = this.parseEvaluation(result, solutions?.solution_concepts || []);
    
    return {
      type: this.type,
      timestamp: new Date().toISOString(),
      evaluations: evaluation.solutionEvaluations,
      ranking: evaluation.ranking,
      recommended_solution: evaluation.ranking[0],
      implementation_plan: evaluation.implementationPlan,
      risk_mitigation: evaluation.riskMitigation,
      success_metrics: evaluation.successMetrics,
      raw_response: result
    };
  }

  private parseEvaluation(response: string, solutionConcepts: any[]): any {
    const solutionEvaluations = this.evaluateSolutions(response, solutionConcepts);
    const ranking = this.extractRanking(response, solutionEvaluations);
    const implementationPlan = this.extractImplementationPlan(response);
    const riskMitigation = this.extractRiskMitigation(response);
    const successMetrics = this.extractSuccessMetrics(response);
    
    return {
      solutionEvaluations,
      ranking,
      implementationPlan,
      riskMitigation,
      successMetrics
    };
  }

  private evaluateSolutions(response: string, concepts: any[]): any[] {
    const evaluations: any[] = [];
    
    concepts.forEach((concept, index) => {
      const evaluation = {
        solution_id: concept.principle_id || index,
        concept: concept.concepts?.[0] || 'Solution ' + (index + 1),
        technical_feasibility: this.extractScore(response, 'technical', index),
        economic_viability: this.extractScore(response, 'economic', index),
        implementation_complexity: this.extractComplexity(response, index),
        risks: this.extractRisks(response, index),
        performance_impact: this.extractPerformance(response, index),
        overall_score: 0
      };
      
      // Calculate overall score
      evaluation.overall_score = this.calculateOverallScore(evaluation);
      evaluations.push(evaluation);
    });
    
    return evaluations;
  }

  private extractScore(text: string, type: string, solutionIndex: number): any {
    const patterns = {
      technical: /technical\s+feasibility[:\s]+([^\n]+)/i,
      economic: /economic\s+viability[:\s]+([^\n]+)/i
    };
    
    const match = text.match(patterns[type as keyof typeof patterns]);
    if (!match) return { score: 'Medium', details: 'Not specified' };
    
    const content = match[1];
    let score = 'Medium';
    
    if (content.includes('high') || content.includes('excellent')) {
      score = 'High';
    } else if (content.includes('low') || content.includes('poor')) {
      score = 'Low';
    }
    
    return {
      score,
      details: content.trim()
    };
  }

  private extractComplexity(text: string, solutionIndex: number): any {
    const match = text.match(/implementation\s+complexity[:\s]+([^\n]+)/i);
    if (!match) return { level: 'Medium', timeline: '3-6 months' };
    
    const content = match[1];
    let level = 'Medium';
    let timeline = '3-6 months';
    
    if (content.includes('simple') || content.includes('easy')) {
      level = 'Low';
      timeline = '1-3 months';
    } else if (content.includes('complex') || content.includes('difficult')) {
      level = 'High';
      timeline = '6-12 months';
    }
    
    // Extract specific timeline if mentioned
    const timeMatch = content.match(/(\d+[-\s]\d+\s+(?:weeks?|months?))/);
    if (timeMatch) {
      timeline = timeMatch[1];
    }
    
    return {
      level,
      timeline,
      details: content.trim()
    };
  }

  private extractRisks(text: string, solutionIndex: number): string[] {
    const risks: string[] = [];
    
    // Look for risk section
    const riskSection = text.match(/risks?[:\s]+([^\n]+(?:\n[^\n]+)*)/i);
    if (riskSection) {
      const riskText = riskSection[1];
      
      // Extract individual risks
      const riskItems = riskText.match(/[•\-]\s+([^\n]+)/g);
      if (riskItems) {
        riskItems.forEach(item => {
          risks.push(item.replace(/[•\-]\s+/, '').trim());
        });
      }
    }
    
    // Fallback to generic risks
    if (risks.length === 0) {
      risks.push('Technical implementation challenges');
      risks.push('Resource availability');
      risks.push('Integration with existing systems');
    }
    
    return risks.slice(0, 5);
  }

  private extractPerformance(text: string, solutionIndex: number): any {
    const match = text.match(/performance[:\s]+([^\n]+)/i);
    if (!match) return { improvement: '20-30%', metrics: [] };
    
    const content = match[1];
    
    // Extract percentage if mentioned
    const percentMatch = content.match(/(\d+)[-\s]?(\d+)?%/);
    const improvement = percentMatch ? 
      `${percentMatch[1]}${percentMatch[2] ? '-' + percentMatch[2] : ''}%` : 
      '20-30%';
    
    // Extract metrics
    const metrics: string[] = [];
    const metricPatterns = [
      'efficiency', 'speed', 'cost', 'quality', 
      'reliability', 'throughput', 'accuracy'
    ];
    
    metricPatterns.forEach(metric => {
      if (content.toLowerCase().includes(metric)) {
        metrics.push(metric);
      }
    });
    
    return {
      improvement,
      metrics,
      details: content.trim()
    };
  }

  private extractRanking(text: string, evaluations: any[]): any[] {
    // Sort evaluations by overall score
    const ranked = evaluations
      .sort((a, b) => b.overall_score - a.overall_score)
      .map((evaluation, index) => ({
        rank: index + 1,
        solution_id: evaluation.solution_id,
        concept: evaluation.concept,
        score: evaluation.overall_score,
        justification: this.generateJustification(evaluation)
      }));
    
    return ranked;
  }

  private calculateOverallScore(evaluation: any): number {
    let score = 0;
    
    // Technical feasibility (30%)
    if (evaluation.technical_feasibility.score === 'High') score += 30;
    else if (evaluation.technical_feasibility.score === 'Medium') score += 20;
    else score += 10;
    
    // Economic viability (25%)
    if (evaluation.economic_viability.score === 'High') score += 25;
    else if (evaluation.economic_viability.score === 'Medium') score += 15;
    else score += 5;
    
    // Implementation complexity (20%)
    if (evaluation.implementation_complexity.level === 'Low') score += 20;
    else if (evaluation.implementation_complexity.level === 'Medium') score += 15;
    else score += 5;
    
    // Performance impact (25%)
    const improvement = parseInt(evaluation.performance_impact.improvement);
    if (improvement >= 50) score += 25;
    else if (improvement >= 30) score += 20;
    else if (improvement >= 20) score += 15;
    else score += 10;
    
    return score;
  }

  private generateJustification(evaluation: any): string {
    const factors = [];
    
    if (evaluation.technical_feasibility.score === 'High') {
      factors.push('high technical feasibility');
    }
    
    if (evaluation.economic_viability.score === 'High') {
      factors.push('strong economic viability');
    }
    
    if (evaluation.implementation_complexity.level === 'Low') {
      factors.push('simple implementation');
    }
    
    if (evaluation.performance_impact.improvement) {
      factors.push(`${evaluation.performance_impact.improvement} performance improvement`);
    }
    
    return `Selected due to ${factors.join(', ')}`;
  }

  private extractImplementationPlan(text: string): any {
    const plan = {
      phases: [],
      timeline: '',
      resources: [],
      milestones: []
    };
    
    // Extract next steps
    const stepsMatch = text.match(/next\s+steps?[:\s]+([^\n]+(?:\n[^\n]+)*)/i);
    if (stepsMatch) {
      const steps = stepsMatch[1].match(/\d+\.\s+([^\n]+)/g);
      if (steps) {
        plan.phases = steps.map(s => s.replace(/\d+\.\s+/, '').trim());
      }
    }
    
    // Extract timeline
    const timelineMatch = text.match(/timeline[:\s]+([^\n]+)/i);
    if (timelineMatch) {
      plan.timeline = timelineMatch[1].trim();
    }
    
    // Extract milestones
    const milestoneMatch = text.match(/milestones?[:\s]+([^\n]+(?:\n[^\n]+)*)/i);
    if (milestoneMatch) {
      const milestones = milestoneMatch[1].match(/[•\-]\s+([^\n]+)/g);
      if (milestones) {
        plan.milestones = milestones.map(m => m.replace(/[•\-]\s+/, '').trim());
      }
    }
    
    return plan;
  }

  private extractRiskMitigation(text: string): any[] {
    const mitigations: any[] = [];
    
    const mitigationMatch = text.match(/mitigation[:\s]+([^\n]+(?:\n[^\n]+)*)/i);
    if (mitigationMatch) {
      const strategies = mitigationMatch[1].match(/[•\-]\s+([^\n]+)/g);
      if (strategies) {
        strategies.forEach(strategy => {
          const clean = strategy.replace(/[•\-]\s+/, '').trim();
          const [risk, mitigation] = clean.split(':').map(s => s.trim());
          
          mitigations.push({
            risk: risk || clean,
            strategy: mitigation || 'Monitor and adjust as needed'
          });
        });
      }
    }
    
    return mitigations;
  }

  private extractSuccessMetrics(text: string): any[] {
    const metrics: any[] = [];
    
    const metricsMatch = text.match(/success\s+(?:metrics?|criteria)[:\s]+([^\n]+(?:\n[^\n]+)*)/i);
    if (metricsMatch) {
      const items = metricsMatch[1].match(/[•\-]\s+([^\n]+)/g);
      if (items) {
        items.forEach(item => {
          const clean = item.replace(/[•\-]\s+/, '').trim();
          const [metric, target] = clean.split(':').map(s => s.trim());
          
          metrics.push({
            metric: metric || clean,
            target: target || 'To be defined',
            measurement: 'Monthly review'
          });
        });
      }
    }
    
    // Add default metrics if none found
    if (metrics.length === 0) {
      metrics.push(
        { metric: 'Performance improvement', target: '≥25%', measurement: 'Monthly' },
        { metric: 'Cost reduction', target: '≥15%', measurement: 'Quarterly' },
        { metric: 'Implementation timeline', target: 'On schedule', measurement: 'Weekly' }
      );
    }
    
    return metrics;
  }
}