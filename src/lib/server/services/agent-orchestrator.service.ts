import type { 
  AgentMessage, 
  AgentType, 
  WorkflowStage, 
  WorkflowContext,
  StageResult 
} from '$lib/types/agent.types';
import { ProblemAnalysisAgent } from './agents/problem-analysis.agent';
import { ContradictionAgent } from './agents/contradiction.agent';
import { SolutionSearchAgent } from './agents/solution-search.agent';
import { PrincipleApplicationAgent } from './agents/principle-application.agent';
import { EvaluationAgent } from './agents/evaluation.agent';
import { WorkflowRepository } from '../repositories/workflow.repository';
import { EventEmitter } from 'events';

export class AgentOrchestrator extends EventEmitter {
  private agents: Map<AgentType, any>;
  private workflowRepo: WorkflowRepository;
  private activeWorkflows: Map<string, WorkflowContext>;

  constructor() {
    super();
    this.agents = new Map();
    this.workflowRepo = new WorkflowRepository();
    this.activeWorkflows = new Map();
    this.initializeAgents();
  }

  private initializeAgents(): void {
    this.agents.set(AgentType.PROBLEM_ANALYSIS, new ProblemAnalysisAgent());
    this.agents.set(AgentType.CONTRADICTION_IDENTIFICATION, new ContradictionAgent());
    this.agents.set(AgentType.SOLUTION_SEARCH, new SolutionSearchAgent());
    this.agents.set(AgentType.PRINCIPLE_APPLICATION, new PrincipleApplicationAgent());
    this.agents.set(AgentType.EVALUATION, new EvaluationAgent());
  }

  async executeWorkflow(problemId: string, problemDescription: string): Promise<any> {
    const sessionId = await this.workflowRepo.createSession(problemId);
    
    const context: WorkflowContext = {
      sessionId,
      problemId,
      currentStage: WorkflowStage.PROBLEM_DEFINITION,
      stages: new Map(),
      metadata: {}
    };

    this.activeWorkflows.set(sessionId, context);

    try {
      // Execute workflow stages in sequence
      const stages = [
        WorkflowStage.PROBLEM_DEFINITION,
        WorkflowStage.FUNCTION_ANALYSIS,
        WorkflowStage.CONTRADICTION_IDENTIFICATION,
        WorkflowStage.PARAMETER_MAPPING,
        WorkflowStage.PRINCIPLE_SELECTION,
        WorkflowStage.SOLUTION_GENERATION,
        WorkflowStage.CROSS_INDUSTRY_SEARCH,
        WorkflowStage.FEASIBILITY_ANALYSIS,
        WorkflowStage.IMPLEMENTATION_PLANNING
      ];

      let previousResult: any = { description: problemDescription };

      for (const stage of stages) {
        context.currentStage = stage;
        
        // Emit progress event
        this.emit('stage:start', {
          sessionId,
          stage,
          timestamp: new Date()
        });

        const result = await this.executeStage(context, stage, previousResult);
        
        context.stages.set(stage, result);
        previousResult = result.output;

        // Save progress to database
        await this.workflowRepo.updateSession(sessionId, {
          currentStage: stage,
          context: JSON.stringify(Array.from(context.stages.entries())),
          results: result.output
        });

        // Emit completion event
        this.emit('stage:complete', {
          sessionId,
          stage,
          result,
          timestamp: new Date()
        });

        // Check if human intervention is required
        if (result.output.requiresHumanInput) {
          this.emit('input:required', {
            sessionId,
            stage,
            prompt: result.output.inputPrompt
          });
          
          // Pause workflow for human input
          await this.pauseWorkflow(sessionId);
          break;
        }
      }

      // Generate final solution
      const solutions = await this.synthesizeSolutions(context);
      
      await this.workflowRepo.completeSession(sessionId, solutions);
      
      return {
        sessionId,
        solutions,
        context: Array.from(context.stages.entries())
      };

    } catch (error) {
      await this.workflowRepo.failSession(sessionId, error.message);
      throw error;
    } finally {
      this.activeWorkflows.delete(sessionId);
    }
  }

  private async executeStage(
    context: WorkflowContext, 
    stage: WorkflowStage, 
    input: any
  ): Promise<StageResult> {
    const startTime = Date.now();
    const agent = this.getAgentForStage(stage);
    
    if (!agent) {
      throw new Error(`No agent configured for stage: ${stage}`);
    }

    try {
      const output = await agent.process(input, context);
      
      return {
        stage,
        agent: agent.type,
        input,
        output,
        confidence: output.confidence || 0,
        timestamp: new Date(),
        duration: Date.now() - startTime
      };
    } catch (error) {
      console.error(`Error in stage ${stage}:`, error);
      throw error;
    }
  }

  private getAgentForStage(stage: WorkflowStage): any {
    const stageToAgent: Record<WorkflowStage, AgentType> = {
      [WorkflowStage.PROBLEM_DEFINITION]: AgentType.PROBLEM_ANALYSIS,
      [WorkflowStage.FUNCTION_ANALYSIS]: AgentType.PROBLEM_ANALYSIS,
      [WorkflowStage.CONTRADICTION_IDENTIFICATION]: AgentType.CONTRADICTION_IDENTIFICATION,
      [WorkflowStage.PARAMETER_MAPPING]: AgentType.CONTRADICTION_IDENTIFICATION,
      [WorkflowStage.PRINCIPLE_SELECTION]: AgentType.PRINCIPLE_APPLICATION,
      [WorkflowStage.SOLUTION_GENERATION]: AgentType.SOLUTION_SEARCH,
      [WorkflowStage.CROSS_INDUSTRY_SEARCH]: AgentType.SOLUTION_SEARCH,
      [WorkflowStage.FEASIBILITY_ANALYSIS]: AgentType.EVALUATION,
      [WorkflowStage.IMPLEMENTATION_PLANNING]: AgentType.EVALUATION
    };

    const agentType = stageToAgent[stage];
    return this.agents.get(agentType);
  }

  private async synthesizeSolutions(context: WorkflowContext): Promise<any[]> {
    // Combine results from all stages to generate final solutions
    const stageResults = Array.from(context.stages.values());
    
    const solutions = [];
    
    // Extract principles from principle selection stage
    const principleStage = context.stages.get(WorkflowStage.PRINCIPLE_SELECTION);
    const principles = principleStage?.output?.principles || [];
    
    // Extract solutions from generation stage
    const solutionStage = context.stages.get(WorkflowStage.SOLUTION_GENERATION);
    const generatedSolutions = solutionStage?.output?.solutions || [];
    
    // Extract cross-industry patterns
    const crossIndustryStage = context.stages.get(WorkflowStage.CROSS_INDUSTRY_SEARCH);
    const crossIndustryPatterns = crossIndustryStage?.output?.patterns || [];
    
    // Combine and rank solutions
    for (const solution of generatedSolutions) {
      const evaluationStage = context.stages.get(WorkflowStage.FEASIBILITY_ANALYSIS);
      const evaluation = evaluationStage?.output?.evaluations?.find(
        e => e.solutionId === solution.id
      );
      
      solutions.push({
        ...solution,
        principles,
        crossIndustryExamples: crossIndustryPatterns.filter(
          p => p.relevance > 0.7
        ),
        evaluation,
        confidence: this.calculateConfidence(context, solution)
      });
    }
    
    // Sort by confidence and feasibility
    solutions.sort((a, b) => {
      const scoreA = (a.confidence * 0.4) + (a.evaluation?.feasibility || 0) * 0.6;
      const scoreB = (b.confidence * 0.4) + (b.evaluation?.feasibility || 0) * 0.6;
      return scoreB - scoreA;
    });
    
    return solutions.slice(0, 5); // Return top 5 solutions
  }

  private calculateConfidence(context: WorkflowContext, solution: any): number {
    // Calculate overall confidence based on stage results
    const stageConfidences = Array.from(context.stages.values())
      .map(s => s.confidence)
      .filter(c => c > 0);
    
    const avgConfidence = stageConfidences.reduce((a, b) => a + b, 0) / stageConfidences.length;
    
    // Adjust based on solution-specific factors
    let confidence = avgConfidence;
    
    if (solution.principleCount > 3) confidence *= 1.1;
    if (solution.hasPatentSupport) confidence *= 1.15;
    if (solution.crossIndustryValidation) confidence *= 1.2;
    
    return Math.min(confidence, 1.0);
  }

  async pauseWorkflow(sessionId: string): Promise<void> {
    await this.workflowRepo.pauseSession(sessionId);
    this.emit('workflow:paused', { sessionId });
  }

  async resumeWorkflow(sessionId: string, userInput: any): Promise<any> {
    const context = this.activeWorkflows.get(sessionId);
    
    if (!context) {
      // Restore from database
      const session = await this.workflowRepo.getSession(sessionId);
      if (!session) {
        throw new Error(`Session ${sessionId} not found`);
      }
      
      // Reconstruct context and continue
      // ... implementation
    }
    
    // Continue workflow with user input
    // ... implementation
  }

  async cancelWorkflow(sessionId: string): Promise<void> {
    await this.workflowRepo.cancelSession(sessionId);
    this.activeWorkflows.delete(sessionId);
    this.emit('workflow:cancelled', { sessionId });
  }
}