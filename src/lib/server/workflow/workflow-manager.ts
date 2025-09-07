/**
 * Workflow Manager
 * Manages multiple TRIZ workflows and provides real-time updates
 */

import { TRIZWorkflowEngine } from './workflow-engine';
import { PrismaClient, WorkflowSession, WorkflowStatus } from '@prisma/client';
import { EventEmitter } from 'events';

const prisma = new PrismaClient();

export interface WorkflowEvent {
  type: 'started' | 'stage_complete' | 'paused' | 'resumed' | 'completed' | 'failed';
  sessionId: string;
  stage?: string;
  data?: any;
  timestamp: Date;
}

export class WorkflowManager extends EventEmitter {
  private workflows: Map<string, TRIZWorkflowEngine>;
  private activeWorkflows: Set<string>;
  private maxConcurrent: number;

  constructor(maxConcurrent: number = 5) {
    super();
    this.workflows = new Map();
    this.activeWorkflows = new Set();
    this.maxConcurrent = maxConcurrent;
  }

  /**
   * Start a new workflow for a problem
   */
  async startWorkflow(problemId: string): Promise<string> {
    // Check if we're at max capacity
    if (this.activeWorkflows.size >= this.maxConcurrent) {
      throw new Error('Maximum concurrent workflows reached');
    }

    // Check if problem already has an active workflow
    const existingSession = await prisma.workflowSession.findFirst({
      where: {
        problemId,
        status: {
          in: [WorkflowStatus.IN_PROGRESS, WorkflowStatus.PAUSED]
        }
      }
    });

    if (existingSession) {
      throw new Error(`Problem already has an active workflow: ${existingSession.id}`);
    }

    // Create new workflow engine
    const engine = new TRIZWorkflowEngine();
    
    // Start workflow execution
    const sessionPromise = engine.execute(problemId);
    
    // Get session ID immediately after creation
    const session = await prisma.workflowSession.findFirst({
      where: {
        problemId,
        status: WorkflowStatus.IN_PROGRESS
      },
      orderBy: {
        startedAt: 'desc'
      }
    });

    if (!session) {
      throw new Error('Failed to create workflow session');
    }

    // Store workflow
    this.workflows.set(session.id, engine);
    this.activeWorkflows.add(session.id);

    // Emit start event
    this.emitEvent({
      type: 'started',
      sessionId: session.id,
      data: { problemId },
      timestamp: new Date()
    });

    // Handle workflow completion
    sessionPromise
      .then((completedSession) => {
        this.activeWorkflows.delete(session.id);
        this.emitEvent({
          type: 'completed',
          sessionId: session.id,
          data: completedSession,
          timestamp: new Date()
        });
      })
      .catch((error) => {
        this.activeWorkflows.delete(session.id);
        this.emitEvent({
          type: 'failed',
          sessionId: session.id,
          data: { error: error.message },
          timestamp: new Date()
        });
      });

    return session.id;
  }

  /**
   * Pause a workflow
   */
  async pauseWorkflow(sessionId: string): Promise<void> {
    const engine = this.workflows.get(sessionId);
    if (!engine) {
      throw new Error(`Workflow not found: ${sessionId}`);
    }

    await prisma.workflowSession.update({
      where: { id: sessionId },
      data: { status: WorkflowStatus.PAUSED }
    });

    this.emitEvent({
      type: 'paused',
      sessionId,
      timestamp: new Date()
    });
  }

  /**
   * Resume a paused workflow with human input
   */
  async resumeWorkflow(sessionId: string, humanInput: any): Promise<void> {
    const engine = this.workflows.get(sessionId);
    if (!engine) {
      throw new Error(`Workflow not found: ${sessionId}`);
    }

    await engine.resume(sessionId, humanInput);

    this.emitEvent({
      type: 'resumed',
      sessionId,
      data: { humanInput },
      timestamp: new Date()
    });
  }

  /**
   * Cancel a workflow
   */
  async cancelWorkflow(sessionId: string): Promise<void> {
    const engine = this.workflows.get(sessionId);
    if (!engine) {
      throw new Error(`Workflow not found: ${sessionId}`);
    }

    await engine.cancel(sessionId);
    
    this.activeWorkflows.delete(sessionId);
    this.workflows.delete(sessionId);

    this.emitEvent({
      type: 'failed',
      sessionId,
      data: { reason: 'Cancelled by user' },
      timestamp: new Date()
    });
  }

  /**
   * Get workflow status
   */
  async getWorkflowStatus(sessionId: string): Promise<WorkflowSession | null> {
    const engine = this.workflows.get(sessionId);
    if (!engine) {
      // Try to get from database even if not in memory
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

    return await engine.getStatus(sessionId);
  }

  /**
   * Get all active workflows
   */
  async getActiveWorkflows(): Promise<WorkflowSession[]> {
    return await prisma.workflowSession.findMany({
      where: {
        status: {
          in: [WorkflowStatus.IN_PROGRESS, WorkflowStatus.PAUSED]
        }
      },
      include: {
        problem: true
      },
      orderBy: {
        startedAt: 'desc'
      }
    });
  }

  /**
   * Get workflow history for a problem
   */
  async getWorkflowHistory(problemId: string): Promise<WorkflowSession[]> {
    return await prisma.workflowSession.findMany({
      where: { problemId },
      include: {
        agentLogs: {
          orderBy: { createdAt: 'asc' }
        }
      },
      orderBy: {
        startedAt: 'desc'
      }
    });
  }

  /**
   * Get workflow statistics
   */
  async getStatistics(): Promise<any> {
    const [total, inProgress, completed, failed, paused] = await Promise.all([
      prisma.workflowSession.count(),
      prisma.workflowSession.count({ where: { status: WorkflowStatus.IN_PROGRESS } }),
      prisma.workflowSession.count({ where: { status: WorkflowStatus.COMPLETED } }),
      prisma.workflowSession.count({ where: { status: WorkflowStatus.FAILED } }),
      prisma.workflowSession.count({ where: { status: WorkflowStatus.PAUSED } })
    ]);

    const avgDuration = await prisma.$queryRaw`
      SELECT AVG(EXTRACT(EPOCH FROM ("completedAt" - "startedAt"))) as avg_duration
      FROM "WorkflowSession"
      WHERE status = 'COMPLETED' AND "completedAt" IS NOT NULL
    `;

    return {
      total,
      byStatus: {
        inProgress,
        completed,
        failed,
        paused
      },
      averageDurationSeconds: avgDuration[0]?.avg_duration || 0,
      activeWorkflows: this.activeWorkflows.size,
      maxConcurrent: this.maxConcurrent
    };
  }

  /**
   * Emit workflow event
   */
  private emitEvent(event: WorkflowEvent): void {
    this.emit('workflow', event);
    
    // Also emit specific event types
    this.emit(event.type, {
      sessionId: event.sessionId,
      stage: event.stage,
      data: event.data,
      timestamp: event.timestamp
    });
  }

  /**
   * Clean up completed workflows from memory
   */
  async cleanup(): Promise<void> {
    const completedSessions = await prisma.workflowSession.findMany({
      where: {
        id: {
          in: Array.from(this.workflows.keys())
        },
        status: {
          in: [WorkflowStatus.COMPLETED, WorkflowStatus.FAILED, WorkflowStatus.CANCELLED]
        }
      },
      select: { id: true }
    });

    for (const session of completedSessions) {
      this.workflows.delete(session.id);
      this.activeWorkflows.delete(session.id);
    }
  }

  /**
   * Get workflow insights for a problem
   */
  async getWorkflowInsights(problemId: string): Promise<any> {
    const sessions = await prisma.workflowSession.findMany({
      where: {
        problemId,
        status: WorkflowStatus.COMPLETED
      },
      include: {
        agentLogs: true
      }
    });

    if (sessions.length === 0) {
      return null;
    }

    // Analyze completed workflows
    const insights = {
      totalAttempts: sessions.length,
      successRate: sessions.filter(s => s.status === WorkflowStatus.COMPLETED).length / sessions.length,
      averageStages: sessions.reduce((sum, s) => {
        const logs = s.agentLogs;
        const uniqueStages = new Set(logs.map(l => l.stage));
        return sum + uniqueStages.size;
      }, 0) / sessions.length,
      commonPrinciples: this.extractCommonPrinciples(sessions),
      averageConfidence: this.calculateAverageConfidence(sessions),
      bestSolution: this.extractBestSolution(sessions)
    };

    return insights;
  }

  /**
   * Extract common TRIZ principles from sessions
   */
  private extractCommonPrinciples(sessions: any[]): any[] {
    const principleCount = new Map<number, number>();
    
    for (const session of sessions) {
      if (session.results && session.results.solutions) {
        const principles = session.results.solutions.principles || [];
        for (const principle of principles) {
          const count = principleCount.get(principle.id) || 0;
          principleCount.set(principle.id, count + 1);
        }
      }
    }

    // Sort by frequency
    return Array.from(principleCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, count]) => ({ principleId: id, frequency: count }));
  }

  /**
   * Calculate average confidence from agent logs
   */
  private calculateAverageConfidence(sessions: any[]): number {
    let totalConfidence = 0;
    let count = 0;

    for (const session of sessions) {
      for (const log of session.agentLogs) {
        if (log.confidence !== null) {
          totalConfidence += log.confidence;
          count++;
        }
      }
    }

    return count > 0 ? totalConfidence / count : 0;
  }

  /**
   * Extract best solution from completed sessions
   */
  private extractBestSolution(sessions: any[]): any {
    let bestSolution = null;
    let bestScore = 0;

    for (const session of sessions) {
      if (session.results && session.results.solution) {
        const solution = session.results.solution;
        const score = solution.evaluation?.feasibility?.score || 0;
        
        if (score > bestScore) {
          bestScore = score;
          bestSolution = solution;
        }
      }
    }

    return bestSolution;
  }
}