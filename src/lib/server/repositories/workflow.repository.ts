import { BaseRepository } from './base.repository';
import type { WorkflowSession, AgentLog } from '@prisma/client';

export class WorkflowRepository extends BaseRepository {
  async createSession(problemId: string): Promise<string> {
    const session = await this.prisma.workflowSession.create({
      data: {
        problemId,
        currentStage: 'problem_definition',
        context: JSON.stringify({}),
        results: JSON.stringify({})
      }
    });
    
    return session.id;
  }

  async getSession(sessionId: string): Promise<WorkflowSession | null> {
    return await this.prisma.workflowSession.findUnique({
      where: { id: sessionId },
      include: {
        problem: true,
        agentLogs: {
          orderBy: { createdAt: 'asc' }
        }
      }
    });
  }

  async updateSession(
    sessionId: string,
    data: {
      currentStage?: string;
      context?: string;
      results?: any;
    }
  ): Promise<WorkflowSession> {
    return await this.prisma.workflowSession.update({
      where: { id: sessionId },
      data: {
        currentStage: data.currentStage,
        context: data.context,
        results: data.results ? JSON.stringify(data.results) : undefined
      }
    });
  }

  async pauseSession(sessionId: string): Promise<void> {
    await this.prisma.workflowSession.update({
      where: { id: sessionId },
      data: { status: 'PAUSED' }
    });
  }

  async resumeSession(sessionId: string): Promise<void> {
    await this.prisma.workflowSession.update({
      where: { id: sessionId },
      data: { status: 'IN_PROGRESS' }
    });
  }

  async completeSession(sessionId: string, results: any): Promise<void> {
    await this.prisma.workflowSession.update({
      where: { id: sessionId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        results: JSON.stringify(results)
      }
    });
  }

  async failSession(sessionId: string, error: string): Promise<void> {
    await this.prisma.workflowSession.update({
      where: { id: sessionId },
      data: {
        status: 'FAILED',
        completedAt: new Date(),
        results: JSON.stringify({ error })
      }
    });
  }

  async cancelSession(sessionId: string): Promise<void> {
    await this.prisma.workflowSession.update({
      where: { id: sessionId },
      data: {
        status: 'CANCELLED',
        completedAt: new Date()
      }
    });
  }

  async logAgentActivity(
    sessionId: string,
    agentType: string,
    stage: string,
    input: any,
    output: any,
    metadata?: {
      confidence?: number;
      tokens?: number;
      model?: string;
      duration?: number;
      error?: string;
    }
  ): Promise<AgentLog> {
    return await this.prisma.agentLog.create({
      data: {
        sessionId,
        agentType,
        stage,
        input: JSON.stringify(input),
        output: JSON.stringify(output),
        confidence: metadata?.confidence,
        tokens: metadata?.tokens,
        model: metadata?.model,
        duration: metadata?.duration,
        error: metadata?.error
      }
    });
  }

  async getAgentLogs(sessionId: string): Promise<AgentLog[]> {
    return await this.prisma.agentLog.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' }
    });
  }

  async getActiveSessions(): Promise<WorkflowSession[]> {
    return await this.prisma.workflowSession.findMany({
      where: {
        status: {
          in: ['IN_PROGRESS', 'PAUSED']
        }
      },
      include: {
        problem: true
      }
    });
  }
}