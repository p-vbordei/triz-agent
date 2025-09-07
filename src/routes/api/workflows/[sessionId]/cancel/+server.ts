/**
 * API endpoint to cancel a workflow
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { WorkflowManager } from '$lib/server/workflow/workflow-manager';

const workflowManager = new WorkflowManager();

export const POST: RequestHandler = async ({ params }) => {
  try {
    const { sessionId } = params;

    await workflowManager.cancelWorkflow(sessionId);

    return json({
      success: true,
      message: 'Workflow cancelled successfully',
      sessionId
    });
  } catch (error) {
    console.error('Error cancelling workflow:', error);
    return json(
      { success: false, error: error.message || 'Failed to cancel workflow' },
      { status: 500 }
    );
  }
};