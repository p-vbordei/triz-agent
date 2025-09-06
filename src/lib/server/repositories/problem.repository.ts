import { BaseRepository } from './base.repository';
import type { Problem, ProblemAnalysis, Prisma } from '@prisma/client';

export class ProblemRepository extends BaseRepository {
  async create(data: {
    title: string;
    description: string;
    industry?: string;
    domain?: string;
    userId?: string;
    metadata?: any;
  }): Promise<Problem> {
    return await this.prisma.problem.create({
      data: {
        ...data,
        metadata: data.metadata ? JSON.stringify(data.metadata) : undefined
      }
    });
  }

  async findById(id: string): Promise<Problem | null> {
    return await this.prisma.problem.findUnique({
      where: { id },
      include: {
        analyses: true,
        solutions: true
      }
    });
  }

  async findAll(params?: {
    status?: string;
    userId?: string;
    industry?: string;
    skip?: number;
    take?: number;
  }): Promise<Problem[]> {
    const where: Prisma.ProblemWhereInput = {};
    
    if (params?.status) {
      where.status = params.status as any;
    }
    if (params?.userId) {
      where.userId = params.userId;
    }
    if (params?.industry) {
      where.industry = params.industry;
    }

    return await this.prisma.problem.findMany({
      where,
      skip: params?.skip,
      take: params?.take,
      orderBy: { createdAt: 'desc' }
    });
  }

  async update(id: string, data: Partial<Problem>): Promise<Problem> {
    return await this.prisma.problem.update({
      where: { id },
      data
    });
  }

  async saveAnalysis(
    problemId: string,
    analysis: {
      functionAnalysis: any;
      contradictions?: any;
      parameters?: number[];
      constraints?: any;
      requirements?: any;
      agentMetadata?: any;
    }
  ): Promise<ProblemAnalysis> {
    return await this.prisma.problemAnalysis.create({
      data: {
        problemId,
        functionAnalysis: JSON.stringify(analysis.functionAnalysis),
        contradictions: analysis.contradictions ? JSON.stringify(analysis.contradictions) : null,
        parameters: analysis.parameters || [],
        constraints: analysis.constraints ? JSON.stringify(analysis.constraints) : null,
        requirements: analysis.requirements ? JSON.stringify(analysis.requirements) : null,
        agentMetadata: analysis.agentMetadata ? JSON.stringify(analysis.agentMetadata) : null
      }
    });
  }

  async getLatestAnalysis(problemId: string): Promise<ProblemAnalysis | null> {
    return await this.prisma.problemAnalysis.findFirst({
      where: { problemId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async updateStatus(id: string, status: string): Promise<Problem> {
    return await this.prisma.problem.update({
      where: { id },
      data: { status: status as any }
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.problem.delete({
      where: { id }
    });
  }
}