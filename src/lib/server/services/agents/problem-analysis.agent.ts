import { BaseAgent } from './base.agent';
import { AgentType, WorkflowStage, type WorkflowContext } from '$lib/types/agent.types';
import { ProblemRepository } from '../../repositories/problem.repository';

export class ProblemAnalysisAgent extends BaseAgent {
  type = AgentType.PROBLEM_ANALYSIS;
  systemPrompt = `You are a TRIZ Problem Analysis Expert. Your role is to:
1. Understand and decompose technical problems
2. Identify key functions and components
3. Extract constraints and requirements
4. Classify the problem domain and industry
5. Prepare structured analysis for TRIZ methodology

Analyze problems systematically and provide structured outputs.`;

  private problemRepo: ProblemRepository;

  constructor() {
    super();
    this.problemRepo = new ProblemRepository();
  }

  async process(input: any, context: WorkflowContext): Promise<any> {
    const stage = context.currentStage;
    
    switch (stage) {
      case WorkflowStage.PROBLEM_DEFINITION:
        return await this.analyzeProblem(input.description, context);
      case WorkflowStage.FUNCTION_ANALYSIS:
        return await this.analyzeFunctions(input, context);
      default:
        throw new Error(`Stage ${stage} not supported by ${this.type}`);
    }
  }

  private async analyzeProblem(description: string, context: WorkflowContext): Promise<any> {
    const prompt = `Analyze the following technical problem and provide a structured analysis:

Problem Description: ${description}

Provide a JSON response with the following structure:
{
  "title": "Brief problem title",
  "domain": "Technical domain (mechanical, electrical, chemical, software, etc.)",
  "industry": "Primary industry",
  "components": ["List of key system components"],
  "constraints": {
    "technical": ["Technical constraints"],
    "economic": ["Economic constraints"],
    "environmental": ["Environmental constraints"]
  },
  "requirements": {
    "functional": ["What the system must do"],
    "performance": ["Performance requirements"],
    "quality": ["Quality requirements"]
  },
  "currentSolution": "Description of current solution if any",
  "desiredOutcome": "What the ideal solution should achieve",
  "keyMetrics": ["Measurable success criteria"],
  "confidence": 0.0 to 1.0
}`;

    const response = await this.generateResponse(prompt);
    
    // Save analysis to database
    if (context.problemId) {
      await this.problemRepo.saveAnalysis(context.problemId, {
        functionAnalysis: response,
        constraints: response.constraints,
        requirements: response.requirements
      });
    }
    
    return {
      ...response,
      stage: WorkflowStage.PROBLEM_DEFINITION,
      agent: this.type
    };
  }

  private async analyzeFunctions(input: any, context: WorkflowContext): Promise<any> {
    const prompt = `Perform a functional analysis of the system based on the problem analysis:

Problem: ${input.title}
Domain: ${input.domain}
Components: ${JSON.stringify(input.components)}
Requirements: ${JSON.stringify(input.requirements)}

Provide a JSON response with:
{
  "primaryFunction": "Main function of the system",
  "secondaryFunctions": ["Supporting functions"],
  "harmfulFunctions": ["Undesired functions or side effects"],
  "functionalModel": {
    "subject": "What performs the function",
    "action": "The function being performed",
    "object": "What receives the function"
  },
  "functionalParameters": [
    {
      "parameter": "Parameter name",
      "currentValue": "Current value/state",
      "desiredValue": "Desired value/state",
      "constraint": "What limits improvement"
    }
  ],
  "systemConflicts": [
    {
      "description": "Description of conflict",
      "affectedFunctions": ["Functions involved"]
    }
  ],
  "confidence": 0.0 to 1.0
}`;

    const response = await this.generateResponse(prompt);
    
    return {
      ...response,
      stage: WorkflowStage.FUNCTION_ANALYSIS,
      agent: this.type,
      previousAnalysis: input
    };
  }
}