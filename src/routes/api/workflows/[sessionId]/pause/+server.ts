/**
 * API endpoint to pause a workflow
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { WorkflowManager } from '$lib/server/workflow/workflow-manager';

const workflowManager = new WorkflowManager();

export const POST: RequestHandler = async ({ params }) => {
  try {
    const { sessionId } = params;

    await workflowManager.pauseWorkflow(sessionId);

    return json({
      success: true,
      message: 'Workflow paused successfully',
      sessionId
    });
  } catch (error) {
    console.error('Error pausing workflow:', error);
    return json(
      { success: false, error: error.message || 'Failed to pause workflow' },
      { status: 500 }
    );
  }
};