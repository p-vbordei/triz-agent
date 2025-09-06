export interface AgentMessage {
  id: string;
  type: 'request' | 'response' | 'stream' | 'error';
  agent: AgentType;
  stage: WorkflowStage;
  payload: {
    content: any;
    confidence?: number;
    sources?: Source[];
    nextActions?: Action[];
  };
  metadata: {
    timestamp: Date;
    tokens?: number;
    model?: string;
    duration?: number;
  };
}

export enum AgentType {
  PROBLEM_ANALYSIS = 'problem_analysis',
  CONTRADICTION_IDENTIFICATION = 'contradiction_identification',
  SOLUTION_SEARCH = 'solution_search',
  PRINCIPLE_APPLICATION = 'principle_application',
  EVALUATION = 'evaluation',
  ORCHESTRATOR = 'orchestrator'
}

export enum WorkflowStage {
  PROBLEM_DEFINITION = 'problem_definition',
  FUNCTION_ANALYSIS = 'function_analysis',
  CONTRADICTION_IDENTIFICATION = 'contradiction_identification',
  PARAMETER_MAPPING = 'parameter_mapping',
  PRINCIPLE_SELECTION = 'principle_selection',
  SOLUTION_GENERATION = 'solution_generation',
  CROSS_INDUSTRY_SEARCH = 'cross_industry_search',
  FEASIBILITY_ANALYSIS = 'feasibility_analysis',
  IMPLEMENTATION_PLANNING = 'implementation_planning'
}

export interface Source {
  type: 'principle' | 'patent' | 'material' | 'solution' | 'paper';
  id: string;
  title: string;
  relevance: number;
  snippet?: string;
}

export interface Action {
  type: 'next_stage' | 'require_input' | 'search' | 'generate' | 'evaluate';
  description: string;
  params?: Record<string, any>;
}

export interface AgentConfig {
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  tools?: Tool[];
}

export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, any>;
  handler: (params: any) => Promise<any>;
}

export interface WorkflowContext {
  sessionId: string;
  problemId: string;
  currentStage: WorkflowStage;
  stages: Map<WorkflowStage, StageResult>;
  metadata: Record<string, any>;
}

export interface StageResult {
  stage: WorkflowStage;
  agent: AgentType;
  input: any;
  output: any;
  confidence: number;
  timestamp: Date;
  duration: number;
}