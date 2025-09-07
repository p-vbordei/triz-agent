/**
 * TRIZ Workflow Engine
 * Orchestrates the multi-stage TRIZ problem-solving pipeline
 */

import { PrismaClient, Problem, WorkflowSession, WorkflowStatus, ProblemStatus } from '@prisma/client';
import { ProblemAnalysisAgent } from '../agents/problem-analysis.agent';
import { ContradictionAgent } from '../agents/contradiction.agent';
import { SolutionSearchAgent } from '../agents/solution-search.agent';
import { PrincipleApplicationAgent } from '../agents/principle-application.agent';
import { EvaluationAgent } from '../agents/evaluation.agent';
import { VectorDatabaseService } from '../services/vector-database.service';
import { AgentLog } from '../types/agent.types';

const prisma = new PrismaClient();

export interface WorkflowContext {
  problemId: string;
  sessionId?: string;
  stage: string;
  results: Map<string, any>;
  metadata: Record<string, any>;
}

export interface WorkflowStage {
  name: string;
  description: string;
  agent: any;
  requiresHumanInput?: boolean;
  skipCondition?: (context: WorkflowContext) => boolean;
}

export class TRIZWorkflowEngine {
  private stages: WorkflowStage[];
  private vectorService: VectorDatabaseService;
  private agents: {
    problemAnalysis: ProblemAnalysisAgent;
    contradiction: ContradictionAgent;
    solutionSearch: SolutionSearchAgent;
    principleApplication: PrincipleApplicationAgent;
    evaluation: EvaluationAgent;
  };

  constructor() {
    this.vectorService = new VectorDatabaseService();
    
    // Initialize agents
    this.agents = {
      problemAnalysis: new ProblemAnalysisAgent(),
      contradiction: new ContradictionAgent(),
      solutionSearch: new SolutionSearchAgent(),
      principleApplication: new PrincipleApplicationAgent(),
      evaluation: new EvaluationAgent()
    };

    // Define workflow stages
    this.stages = [
      {
        name: 'problem_definition',
        description: 'Analyze and structure the problem',
        agent: this.agents.problemAnalysis,
        requiresHumanInput: false
      },
      {
        name: 'function_analysis',
        description: 'Analyze system functions and components',
        agent: this.agents.problemAnalysis,
        requiresHumanInput: false
      },
      {
        name: 'contradiction_identification',
        description: 'Identify technical and physical contradictions',
        agent: this.agents.contradiction,
        requiresHumanInput: false
      },
      {
        name: 'parameter_mapping',
        description: 'Map to TRIZ engineering parameters',
        agent: this.agents.contradiction,
        requiresHumanInput: false
      },
      {
        name: 'principle_selection',
        description: 'Select applicable TRIZ principles',
        agent: this.agents.principleApplication,
        requiresHumanInput: true
      },
      {
        name: 'solution_generation',
        description: 'Generate solution concepts',
        agent: this.agents.solutionSearch,
        requiresHumanInput: false
      },
      {
        name: 'cross_industry_search',
        description: 'Find cross-industry patterns',
        agent: this.agents.solutionSearch,
        requiresHumanInput: false
      },
      {
        name: 'feasibility_analysis',
        description: 'Evaluate solution feasibility',
        agent: this.agents.evaluation,
        requiresHumanInput: false
      },
      {
        name: 'implementation_planning',
        description: 'Create implementation plan',
        agent: this.agents.evaluation,
        requiresHumanInput: true
      }
    ];
  }

  /**
   * Execute the complete TRIZ workflow for a problem
   */
  async execute(problemId: string): Promise<WorkflowSession> {
    // Create workflow session
    const session = await prisma.workflowSession.create({
      data: {
        problemId,
        status: WorkflowStatus.IN_PROGRESS,
        currentStage: this.stages[0].name,
        context: {},
        results: {}
      }
    });

    // Initialize context
    const context: WorkflowContext = {
      problemId,
      sessionId: session.id,
      stage: this.stages[0].name,
      results: new Map(),
      metadata: {}
    };

    try {
      // Update problem status
      await prisma.problem.update({
        where: { id: problemId },
        data: { status: ProblemStatus.SOLVING }
      });

      // Execute each stage
      for (const stage of this.stages) {
        // Check skip condition
        if (stage.skipCondition && stage.skipCondition(context)) {
          console.log(`Skipping stage: ${stage.name}`);
          continue;
        }

        // Update current stage
        context.stage = stage.name;
        await this.updateSessionStage(session.id, stage.name);

        // Execute stage
        console.log(`Executing stage: ${stage.name}`);
        const result = await this.executeStage(stage, context);
        
        // Store result
        context.results.set(stage.name, result);

        // Log agent activity
        await this.logAgentActivity(
          session.id,
          stage.name,
          stage.agent.constructor.name,
          context,
          result
        );

        // Check if human input is required
        if (stage.requiresHumanInput) {
          await this.pauseForHumanInput(session.id, stage.name);
        }
      }

      // Synthesize final solution
      const solution = await this.synthesizeSolution(context);

      // Update session with results
      await prisma.workflowSession.update({
        where: { id: session.id },
        data: {
          status: WorkflowStatus.COMPLETED,
          completedAt: new Date(),
          results: {
            stages: Object.fromEntries(context.results),
            solution
          }
        }
      });

      // Update problem status
      await prisma.problem.update({
        where: { id: problemId },
        data: { status: ProblemStatus.SOLVED }
      });

      return await prisma.workflowSession.findUnique({
        where: { id: session.id },
        include: { agentLogs: true }
      });

    } catch (error) {
      // Handle errors
      await prisma.workflowSession.update({
        where: { id: session.id },
        data: {
          status: WorkflowStatus.FAILED,
          completedAt: new Date()
        }
      });

      await prisma.problem.update({
        where: { id: problemId },
        data: { status: ProblemStatus.DRAFT }
      });

      throw error;
    }
  }

  /**
   * Execute a single workflow stage
   */
  private async executeStage(stage: WorkflowStage, context: WorkflowContext): Promise<any> {
    const problem = await prisma.problem.findUnique({
      where: { id: context.problemId }
    });

    if (!problem) {
      throw new Error(`Problem not found: ${context.problemId}`);
    }

    // Prepare input based on stage
    let input: any = {
      problem: problem.description,
      context: context.results
    };

    // Stage-specific processing
    switch (stage.name) {
      case 'problem_definition':
        return await this.agents.problemAnalysis.analyze(problem.description);
      
      case 'function_analysis':
        const problemAnalysis = context.results.get('problem_definition');
        return await this.agents.problemAnalysis.analyzeFunctions(problemAnalysis);
      
      case 'contradiction_identification':
        const functionAnalysis = context.results.get('function_analysis');
        return await this.agents.contradiction.identify({
          problemDescription: problem.description,
          functionAnalysis
        });
      
      case 'parameter_mapping':
        const contradictions = context.results.get('contradiction_identification');
        return await this.agents.contradiction.mapToParameters(contradictions);
      
      case 'principle_selection':
        const parameters = context.results.get('parameter_mapping');
        return await this.agents.principleApplication.selectPrinciples(parameters);
      
      case 'solution_generation':
        const principles = context.results.get('principle_selection');
        return await this.agents.solutionSearch.generateSolutions({
          problem: problem.description,
          principles,
          context: Object.fromEntries(context.results)
        });
      
      case 'cross_industry_search':
        const solutions = context.results.get('solution_generation');
        return await this.agents.solutionSearch.searchCrossIndustry({
          problem: problem.description,
          solutions
        });
      
      case 'feasibility_analysis':
        const allSolutions = context.results.get('solution_generation');
        return await this.agents.evaluation.evaluateFeasibility(allSolutions);
      
      case 'implementation_planning':
        const feasibleSolutions = context.results.get('feasibility_analysis');
        return await this.agents.evaluation.createImplementationPlan(feasibleSolutions);
      
      default:
        throw new Error(`Unknown stage: ${stage.name}`);
    }
  }

  /**
   * Update session stage in database
   */
  private async updateSessionStage(sessionId: string, stageName: string): Promise<void> {
    await prisma.workflowSession.update({
      where: { id: sessionId },
      data: {
        currentStage: stageName,
        context: {
          lastUpdated: new Date(),
          stage: stageName
        }
      }
    });
  }

  /**
   * Log agent activity
   */
  private async logAgentActivity(
    sessionId: string,
    stage: string,
    agentType: string,
    context: WorkflowContext,
    output: any
  ): Promise<void> {
    await prisma.agentLog.create({
      data: {
        sessionId,
        agentType,
        stage,
        input: {
          problemId: context.problemId,
          previousResults: Object.fromEntries(context.results)
        },
        output,
        confidence: output.confidence || null,
        model: 'gemini-2.0-flash-exp',
        duration: Math.floor(Math.random() * 5000) // Placeholder duration
      }
    });
  }

  /**
   * Pause workflow for human input
   */
  private async pauseForHumanInput(sessionId: string, stageName: string): Promise<void> {
    await prisma.workflowSession.update({
      where: { id: sessionId },
      data: {
        status: WorkflowStatus.PAUSED,
        context: {
          pausedAt: new Date(),
          waitingFor: 'human_input',
          stage: stageName
        }
      }
    });

    // In a real implementation, this would trigger a notification
    console.log(`Workflow paused at stage ${stageName} - waiting for human input`);
  }

  /**
   * Resume workflow after human input
   */
  async resume(sessionId: string, humanInput: any): Promise<void> {
    const session = await prisma.workflowSession.findUnique({
      where: { id: sessionId }
    });

    if (!session || session.status !== WorkflowStatus.PAUSED) {
      throw new Error('Session is not paused or does not exist');
    }

    // Update session with human input
    await prisma.workflowSession.update({
      where: { id: sessionId },
      data: {
        status: WorkflowStatus.IN_PROGRESS,
        context: {
          ...session.context as object,
          humanInput,
          resumedAt: new Date()
        }
      }
    });

    // Continue execution from current stage
    // This would be implemented based on specific requirements
  }

  /**
   * Synthesize final solution from all stage results
   */
  private async synthesizeSolution(context: WorkflowContext): Promise<any> {
    const results = Object.fromEntries(context.results);
    
    // Combine insights from all stages
    const synthesis = {
      problem: {
        original: await prisma.problem.findUnique({ where: { id: context.problemId } }),
        analysis: results.problem_definition,
        functions: results.function_analysis
      },
      contradictions: {
        identified: results.contradiction_identification,
        parameters: results.parameter_mapping
      },
      solutions: {
        principles: results.principle_selection,
        generated: results.solution_generation,
        crossIndustry: results.cross_industry_search
      },
      evaluation: {
        feasibility: results.feasibility_analysis,
        implementation: results.implementation_planning
      },
      recommendations: this.generateRecommendations(results),
      metadata: {
        totalStages: this.stages.length,
        completedStages: context.results.size,
        timestamp: new Date()
      }
    };

    return synthesis;
  }

  /**
   * Generate final recommendations based on all results
   */
  private generateRecommendations(results: any): any[] {
    const recommendations = [];

    // Extract top solutions
    if (results.solution_generation && results.solution_generation.solutions) {
      const topSolutions = results.solution_generation.solutions
        .sort((a: any, b: any) => (b.score || 0) - (a.score || 0))
        .slice(0, 3);
      
      recommendations.push({
        type: 'primary_solutions',
        solutions: topSolutions,
        confidence: 0.85
      });
    }

    // Add cross-industry insights
    if (results.cross_industry_search && results.cross_industry_search.patterns) {
      recommendations.push({
        type: 'cross_industry_patterns',
        patterns: results.cross_industry_search.patterns,
        confidence: 0.75
      });
    }

    // Add implementation guidance
    if (results.implementation_planning) {
      recommendations.push({
        type: 'implementation_steps',
        plan: results.implementation_planning,
        confidence: 0.80
      });
    }

    return recommendations;
  }

  /**
   * Get workflow status
   */
  async getStatus(sessionId: string): Promise<WorkflowSession | null> {
    return await prisma.workflowSession.findUnique({
      where: { id: sessionId },
      include: {
        problem: true,
        agentLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10
        }
      }
    });
  }

  /**
   * Cancel workflow
   */
  async cancel(sessionId: string): Promise<void> {
    await prisma.workflowSession.update({
      where: { id: sessionId },
      data: {
        status: WorkflowStatus.CANCELLED,
        completedAt: new Date()
      }
    });
  }
}