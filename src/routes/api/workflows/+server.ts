/**
 * API endpoint for workflow management
 * Handles workflow creation, status, and control
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { WorkflowManager } from '$lib/server/workflow/workflow-manager';
import { PrismaClient } from '@prisma/client';
import type { WorkflowStatus } from '@prisma/client';

const prisma = new PrismaClient();
const workflowManager = new WorkflowManager();

export const GET: RequestHandler = async ({ url }) => {
  try {
    const sessionId = url.searchParams.get('sessionId');
    const problemId = url.searchParams.get('problemId');
    const status = url.searchParams.get('status');
    const limit = parseInt(url.searchParams.get('limit') || '20');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    if (sessionId) {
      // Get specific workflow status
      const workflow = await workflowManager.getWorkflowStatus(sessionId);
      
      if (!workflow) {
        return json(
          { success: false, error: 'Workflow not found' },
          { status: 404 }
        );
      }

      return json({
        success: true,
        data: workflow
      });
    }

    if (problemId) {
      // Get workflow history for a problem
      const workflows = await workflowManager.getWorkflowHistory(problemId);
      
      return json({
        success: true,
        data: workflows
      });
    }

    // Get all workflows with filters
    const where: any = {};
    if (status) where.status = status as WorkflowStatus;

    const [workflows, total] = await Promise.all([
      prisma.workflowSession.findMany({
        where,
        include: {
          problem: true,
          agentLogs: {
            orderBy: { createdAt: 'desc' },
            take: 5
          }
        },
        orderBy: { startedAt: 'desc' },
        take: limit,
        skip: offset
      }),
      prisma.workflowSession.count({ where })
    ]);

    return json({
      success: true,
      data: workflows,
      pagination: {
        total,
        limit,
        offset
      }
    });
  } catch (error) {
    console.error('Error fetching workflows:', error);
    return json(
      { success: false, error: 'Failed to fetch workflows' },
      { status: 500 }
    );
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { problemId } = body;

    if (!problemId) {
      return json(
        { success: false, error: 'Problem ID is required' },
        { status: 400 }
      );
    }

    // Start new workflow
    const sessionId = await workflowManager.startWorkflow(problemId);

    return json({
      success: true,
      data: {
        sessionId,
        problemId,
        message: 'Workflow started successfully'
      }
    });
  } catch (error) {
    console.error('Error starting workflow:', error);
    return json(
      { success: false, error: error.message || 'Failed to start workflow' },
      { status: 500 }
    );
  }
};