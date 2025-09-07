/**
 * API endpoint for analytics and statistics
 * Provides insights and metrics about the TRIZ system usage
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrismaClient, WorkflowStatus, ProblemStatus, SolutionStatus } from '@prisma/client';
import { WorkflowManager } from '$lib/server/workflow/workflow-manager';

const prisma = new PrismaClient();
const workflowManager = new WorkflowManager();

export const GET: RequestHandler = async ({ url }) => {
  try {
    const type = url.searchParams.get('type') || 'overview';
    const startDate = url.searchParams.get('startDate');
    const endDate = url.searchParams.get('endDate');
    const userId = url.searchParams.get('userId');

    // Build date filter
    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    let analytics: any = {};

    switch (type) {
      case 'overview':
        analytics = await getOverviewAnalytics(dateFilter, userId);
        break;

      case 'problems':
        analytics = await getProblemAnalytics(dateFilter, userId);
        break;

      case 'solutions':
        analytics = await getSolutionAnalytics(dateFilter, userId);
        break;

      case 'workflows':
        analytics = await getWorkflowAnalytics(dateFilter, userId);
        break;

      case 'principles':
        analytics = await getPrincipleAnalytics(dateFilter);
        break;

      case 'materials':
        analytics = await getMaterialAnalytics(dateFilter);
        break;

      case 'performance':
        analytics = await getPerformanceAnalytics(dateFilter);
        break;

      default:
        return json(
          { success: false, error: 'Invalid analytics type' },
          { status: 400 }
        );
    }

    return json({
      success: true,
      data: analytics,
      filters: {
        type,
        startDate,
        endDate,
        userId
      }
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    return json(
      { success: false, error: 'Failed to fetch analytics' },
      { status: 500 }
    );
  }
};

async function getOverviewAnalytics(dateFilter: any, userId?: string): Promise<any> {
  const userFilter = userId ? { userId } : {};
  const createdAtFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};

  const [
    totalProblems,
    totalSolutions,
    totalWorkflows,
    activeWorkflows,
    completedWorkflows,
    avgSolutionsPerProblem,
    topPrinciples,
    recentActivity
  ] = await Promise.all([
    prisma.problem.count({ where: { ...userFilter, ...createdAtFilter } }),
    prisma.solution.count({ where: createdAtFilter }),
    prisma.workflowSession.count({ where: { startedAt: dateFilter } }),
    prisma.workflowSession.count({ 
      where: { 
        status: { in: [WorkflowStatus.IN_PROGRESS, WorkflowStatus.PAUSED] }
      } 
    }),
    prisma.workflowSession.count({ 
      where: { 
        status: WorkflowStatus.COMPLETED,
        completedAt: dateFilter
      } 
    }),
    getAverageSolutionsPerProblem(dateFilter, userFilter),
    getTopPrinciples(5),
    getRecentActivity(10, userFilter)
  ]);

  return {
    summary: {
      totalProblems,
      totalSolutions,
      totalWorkflows,
      activeWorkflows,
      completedWorkflows,
      avgSolutionsPerProblem
    },
    topPrinciples,
    recentActivity
  };
}

async function getProblemAnalytics(dateFilter: any, userId?: string): Promise<any> {
  const userFilter = userId ? { userId } : {};
  const createdAtFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};

  const [
    statusDistribution,
    industryDistribution,
    domainDistribution,
    complexityMetrics,
    solutionRate
  ] = await Promise.all([
    prisma.problem.groupBy({
      by: ['status'],
      where: { ...userFilter, ...createdAtFilter },
      _count: true
    }),
    prisma.problem.groupBy({
      by: ['industry'],
      where: { ...userFilter, ...createdAtFilter, industry: { not: null } },
      _count: true
    }),
    prisma.problem.groupBy({
      by: ['domain'],
      where: { ...userFilter, ...createdAtFilter, domain: { not: null } },
      _count: true
    }),
    getComplexityMetrics(dateFilter, userFilter),
    getSolutionRate(dateFilter, userFilter)
  ]);

  return {
    statusDistribution,
    industryDistribution,
    domainDistribution,
    complexityMetrics,
    solutionRate
  };
}

async function getSolutionAnalytics(dateFilter: any, userId?: string): Promise<any> {
  const createdAtFilter = Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {};

  const [
    statusDistribution,
    effectivenessDistribution,
    feasibilityDistribution,
    principleUsage,
    topSolutions
  ] = await Promise.all([
    prisma.solution.groupBy({
      by: ['status'],
      where: createdAtFilter,
      _count: true
    }),
    getEffectivenessDistribution(dateFilter),
    getFeasibilityDistribution(dateFilter),
    getPrincipleUsageInSolutions(dateFilter),
    getTopSolutions(10, dateFilter)
  ]);

  return {
    statusDistribution,
    effectivenessDistribution,
    feasibilityDistribution,
    principleUsage,
    topSolutions
  };
}

async function getWorkflowAnalytics(dateFilter: any, userId?: string): Promise<any> {
  const workflowStats = await workflowManager.getStatistics();
  
  const [
    stageCompletionRates,
    averageDuration,
    successRate,
    humanInterventionRate
  ] = await Promise.all([
    getStageCompletionRates(dateFilter),
    getAverageWorkflowDuration(dateFilter),
    getWorkflowSuccessRate(dateFilter),
    getHumanInterventionRate(dateFilter)
  ]);

  return {
    ...workflowStats,
    stageCompletionRates,
    averageDuration,
    successRate,
    humanInterventionRate
  };
}

async function getPrincipleAnalytics(dateFilter: any): Promise<any> {
  const [
    usageFrequency,
    effectivenessByPrinciple,
    combinationPatterns,
    industryApplication
  ] = await Promise.all([
    getPrincipleUsageFrequency(),
    getPrincipleEffectiveness(),
    getPrincipleCombinations(),
    getPrincipleIndustryApplication()
  ]);

  return {
    usageFrequency,
    effectivenessByPrinciple,
    combinationPatterns,
    industryApplication
  };
}

async function getMaterialAnalytics(dateFilter: any): Promise<any> {
  const [
    categoryDistribution,
    applicationAreas,
    propertyRanges,
    recentAdditions
  ] = await Promise.all([
    prisma.material.groupBy({
      by: ['category'],
      _count: true
    }),
    getApplicationAreas(),
    getPropertyRanges(),
    prisma.material.findMany({
      where: { createdAt: dateFilter },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        name: true,
        category: true,
        createdAt: true
      }
    })
  ]);

  return {
    categoryDistribution,
    applicationAreas,
    propertyRanges,
    recentAdditions
  };
}

async function getPerformanceAnalytics(dateFilter: any): Promise<any> {
  const [
    agentPerformance,
    searchAccuracy,
    responseTime,
    tokenUsage
  ] = await Promise.all([
    getAgentPerformanceMetrics(dateFilter),
    getSearchAccuracyMetrics(),
    getAverageResponseTime(dateFilter),
    getTokenUsageStats(dateFilter)
  ]);

  return {
    agentPerformance,
    searchAccuracy,
    responseTime,
    tokenUsage
  };
}

// Helper functions
async function getAverageSolutionsPerProblem(dateFilter: any, userFilter: any): Promise<number> {
  const result = await prisma.problem.findMany({
    where: { ...userFilter, createdAt: dateFilter },
    include: { _count: { select: { solutions: true } } }
  });
  
  if (result.length === 0) return 0;
  
  const total = result.reduce((sum, p) => sum + p._count.solutions, 0);
  return total / result.length;
}

async function getTopPrinciples(limit: number): Promise<any[]> {
  // This would need a more complex query to count principle usage across solutions
  const solutions = await prisma.solution.findMany({
    select: { principleIds: true }
  });
  
  const principleCount = new Map<number, number>();
  for (const solution of solutions) {
    for (const principleId of solution.principleIds) {
      principleCount.set(principleId, (principleCount.get(principleId) || 0) + 1);
    }
  }
  
  const sorted = Array.from(principleCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
  
  const principles = await prisma.trizPrinciple.findMany({
    where: { id: { in: sorted.map(s => s[0]) } }
  });
  
  return sorted.map(([id, count]) => ({
    principle: principles.find(p => p.id === id),
    count
  }));
}

async function getRecentActivity(limit: number, userFilter: any): Promise<any[]> {
  const [problems, solutions, workflows] = await Promise.all([
    prisma.problem.findMany({
      where: userFilter,
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        createdAt: true
      }
    }),
    prisma.solution.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        createdAt: true,
        problemId: true
      }
    }),
    prisma.workflowSession.findMany({
      orderBy: { startedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        problemId: true,
        status: true,
        startedAt: true
      }
    })
  ]);
  
  const activities = [
    ...problems.map(p => ({ type: 'problem', ...p })),
    ...solutions.map(s => ({ type: 'solution', ...s })),
    ...workflows.map(w => ({ type: 'workflow', ...w, createdAt: w.startedAt }))
  ];
  
  return activities
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, limit);
}

async function getComplexityMetrics(dateFilter: any, userFilter: any): Promise<any> {
  const problems = await prisma.problem.findMany({
    where: { ...userFilter, createdAt: dateFilter },
    include: {
      analyses: true,
      _count: { select: { solutions: true } }
    }
  });
  
  return {
    averageAnalysisCount: problems.reduce((sum, p) => sum + p.analyses.length, 0) / (problems.length || 1),
    averageSolutionCount: problems.reduce((sum, p) => sum + p._count.solutions, 0) / (problems.length || 1)
  };
}

async function getSolutionRate(dateFilter: any, userFilter: any): Promise<number> {
  const [totalProblems, solvedProblems] = await Promise.all([
    prisma.problem.count({ where: { ...userFilter, createdAt: dateFilter } }),
    prisma.problem.count({ 
      where: { 
        ...userFilter, 
        createdAt: dateFilter,
        status: ProblemStatus.SOLVED
      } 
    })
  ]);
  
  return totalProblems > 0 ? (solvedProblems / totalProblems) * 100 : 0;
}

async function getEffectivenessDistribution(dateFilter: any): Promise<any> {
  const solutions = await prisma.solution.findMany({
    where: { 
      createdAt: dateFilter,
      effectiveness: { not: null }
    },
    select: { effectiveness: true }
  });
  
  const ranges = {
    low: 0,
    medium: 0,
    high: 0
  };
  
  for (const solution of solutions) {
    if (solution.effectiveness! < 0.33) ranges.low++;
    else if (solution.effectiveness! < 0.67) ranges.medium++;
    else ranges.high++;
  }
  
  return ranges;
}

async function getFeasibilityDistribution(dateFilter: any): Promise<any> {
  const solutions = await prisma.solution.findMany({
    where: { 
      createdAt: dateFilter,
      feasibility: { not: null }
    },
    select: { feasibility: true }
  });
  
  const ranges = {
    low: 0,
    medium: 0,
    high: 0
  };
  
  for (const solution of solutions) {
    if (solution.feasibility! < 0.33) ranges.low++;
    else if (solution.feasibility! < 0.67) ranges.medium++;
    else ranges.high++;
  }
  
  return ranges;
}

async function getPrincipleUsageInSolutions(dateFilter: any): Promise<any> {
  const solutions = await prisma.solution.findMany({
    where: { createdAt: dateFilter },
    select: { principleIds: true }
  });
  
  const principleCount = new Map<number, number>();
  for (const solution of solutions) {
    for (const principleId of solution.principleIds) {
      principleCount.set(principleId, (principleCount.get(principleId) || 0) + 1);
    }
  }
  
  return Array.from(principleCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([principleId, count]) => ({ principleId, count }));
}

async function getTopSolutions(limit: number, dateFilter: any): Promise<any[]> {
  return await prisma.solution.findMany({
    where: { 
      createdAt: dateFilter,
      effectiveness: { not: null }
    },
    orderBy: { effectiveness: 'desc' },
    take: limit,
    include: {
      problem: { select: { title: true } },
      evaluations: true
    }
  });
}

async function getStageCompletionRates(dateFilter: any): Promise<any> {
  const logs = await prisma.agentLog.findMany({
    where: { createdAt: dateFilter },
    select: { stage: true }
  });
  
  const stageCounts = new Map<string, number>();
  for (const log of logs) {
    stageCounts.set(log.stage, (stageCounts.get(log.stage) || 0) + 1);
  }
  
  return Object.fromEntries(stageCounts);
}

async function getAverageWorkflowDuration(dateFilter: any): Promise<number> {
  const result = await prisma.$queryRaw`
    SELECT AVG(EXTRACT(EPOCH FROM ("completedAt" - "startedAt"))) as avg_duration
    FROM "WorkflowSession"
    WHERE status = 'COMPLETED' 
      AND "completedAt" IS NOT NULL
      ${dateFilter.gte ? prisma.$queryRaw`AND "startedAt" >= ${dateFilter.gte}` : prisma.$queryRaw``}
      ${dateFilter.lte ? prisma.$queryRaw`AND "startedAt" <= ${dateFilter.lte}` : prisma.$queryRaw``}
  `;
  
  return result[0]?.avg_duration || 0;
}

async function getWorkflowSuccessRate(dateFilter: any): Promise<number> {
  const [total, successful] = await Promise.all([
    prisma.workflowSession.count({ where: { startedAt: dateFilter } }),
    prisma.workflowSession.count({ 
      where: { 
        startedAt: dateFilter,
        status: WorkflowStatus.COMPLETED
      } 
    })
  ]);
  
  return total > 0 ? (successful / total) * 100 : 0;
}

async function getHumanInterventionRate(dateFilter: any): Promise<number> {
  const [total, paused] = await Promise.all([
    prisma.workflowSession.count({ where: { startedAt: dateFilter } }),
    prisma.workflowSession.count({ 
      where: { 
        startedAt: dateFilter,
        status: WorkflowStatus.PAUSED
      } 
    })
  ]);
  
  return total > 0 ? (paused / total) * 100 : 0;
}

async function getPrincipleUsageFrequency(): Promise<any[]> {
  const solutions = await prisma.solution.findMany({
    select: { principleIds: true }
  });
  
  const principleCount = new Map<number, number>();
  for (const solution of solutions) {
    for (const principleId of solution.principleIds) {
      principleCount.set(principleId, (principleCount.get(principleId) || 0) + 1);
    }
  }
  
  return Array.from(principleCount.entries())
    .map(([principleId, count]) => ({ principleId, count }))
    .sort((a, b) => b.count - a.count);
}

async function getPrincipleEffectiveness(): Promise<any[]> {
  const solutions = await prisma.solution.findMany({
    where: { effectiveness: { not: null } },
    select: { 
      principleIds: true,
      effectiveness: true
    }
  });
  
  const principleStats = new Map<number, { total: number, count: number }>();
  
  for (const solution of solutions) {
    for (const principleId of solution.principleIds) {
      const stats = principleStats.get(principleId) || { total: 0, count: 0 };
      stats.total += solution.effectiveness!;
      stats.count++;
      principleStats.set(principleId, stats);
    }
  }
  
  return Array.from(principleStats.entries())
    .map(([principleId, stats]) => ({
      principleId,
      averageEffectiveness: stats.total / stats.count,
      sampleSize: stats.count
    }))
    .sort((a, b) => b.averageEffectiveness - a.averageEffectiveness);
}

async function getPrincipleCombinations(): Promise<any[]> {
  const combinations = await prisma.principleCombination.findMany({
    include: {
      principle: { select: { name: true } },
      combinesWith: { select: { name: true } }
    },
    orderBy: { effectiveness: 'desc' },
    take: 10
  });
  
  return combinations;
}

async function getPrincipleIndustryApplication(): Promise<any> {
  const solutions = await prisma.solution.findMany({
    where: { industry: { not: null } },
    select: {
      industry: true,
      principleIds: true
    }
  });
  
  const industryPrinciples = new Map<string, Map<number, number>>();
  
  for (const solution of solutions) {
    if (!solution.industry) continue;
    
    if (!industryPrinciples.has(solution.industry)) {
      industryPrinciples.set(solution.industry, new Map());
    }
    
    const principles = industryPrinciples.get(solution.industry)!;
    for (const principleId of solution.principleIds) {
      principles.set(principleId, (principles.get(principleId) || 0) + 1);
    }
  }
  
  return Array.from(industryPrinciples.entries()).map(([industry, principles]) => ({
    industry,
    topPrinciples: Array.from(principles.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([principleId, count]) => ({ principleId, count }))
  }));
}

async function getApplicationAreas(): Promise<any[]> {
  const materials = await prisma.material.findMany({
    select: { applications: true }
  });
  
  const applicationCount = new Map<string, number>();
  for (const material of materials) {
    for (const application of material.applications) {
      applicationCount.set(application, (applicationCount.get(application) || 0) + 1);
    }
  }
  
  return Array.from(applicationCount.entries())
    .map(([application, count]) => ({ application, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
}

async function getPropertyRanges(): Promise<any> {
  // This would need actual property extraction from the JSON properties field
  // For now, return placeholder data
  return {
    density: { min: 0.1, max: 20, unit: 'g/cm³' },
    strength: { min: 10, max: 5000, unit: 'MPa' },
    temperature: { min: -200, max: 3000, unit: '°C' }
  };
}

async function getAgentPerformanceMetrics(dateFilter: any): Promise<any> {
  const logs = await prisma.agentLog.findMany({
    where: { 
      createdAt: dateFilter,
      confidence: { not: null }
    },
    select: {
      agentType: true,
      confidence: true,
      duration: true
    }
  });
  
  const agentStats = new Map<string, { totalConfidence: number, totalDuration: number, count: number }>();
  
  for (const log of logs) {
    const stats = agentStats.get(log.agentType) || { totalConfidence: 0, totalDuration: 0, count: 0 };
    stats.totalConfidence += log.confidence!;
    stats.totalDuration += log.duration || 0;
    stats.count++;
    agentStats.set(log.agentType, stats);
  }
  
  return Array.from(agentStats.entries()).map(([agentType, stats]) => ({
    agentType,
    averageConfidence: stats.totalConfidence / stats.count,
    averageDuration: stats.totalDuration / stats.count,
    totalCalls: stats.count
  }));
}

async function getSearchAccuracyMetrics(): Promise<any> {
  // This would need actual tracking of search relevance
  // For now, return placeholder data
  return {
    averagePrecision: 0.85,
    averageRecall: 0.78,
    averageF1Score: 0.81
  };
}

async function getAverageResponseTime(dateFilter: any): Promise<number> {
  const logs = await prisma.agentLog.findMany({
    where: { 
      createdAt: dateFilter,
      duration: { not: null }
    },
    select: { duration: true }
  });
  
  if (logs.length === 0) return 0;
  
  const totalDuration = logs.reduce((sum, log) => sum + (log.duration || 0), 0);
  return totalDuration / logs.length;
}

async function getTokenUsageStats(dateFilter: any): Promise<any> {
  const logs = await prisma.agentLog.findMany({
    where: { 
      createdAt: dateFilter,
      tokens: { not: null }
    },
    select: {
      tokens: true,
      model: true
    }
  });
  
  const modelUsage = new Map<string, number>();
  let totalTokens = 0;
  
  for (const log of logs) {
    if (log.tokens) {
      totalTokens += log.tokens;
      const model = log.model || 'unknown';
      modelUsage.set(model, (modelUsage.get(model) || 0) + log.tokens);
    }
  }
  
  return {
    totalTokens,
    byModel: Object.fromEntries(modelUsage),
    averagePerRequest: logs.length > 0 ? totalTokens / logs.length : 0
  };
}