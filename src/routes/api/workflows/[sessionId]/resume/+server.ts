/**
 * API endpoint to resume a paused workflow
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { WorkflowManager } from '$lib/server/workflow/workflow-manager';

const workflowManager = new WorkflowManager();

export const POST: RequestHandler = async ({ params, request }) => {
  try {
    const { sessionId } = params;
    const body = await request.json();
    const { humanInput } = body;

    await workflowManager.resumeWorkflow(sessionId, humanInput);

    return json({
      success: true,
      message: 'Workflow resumed successfully',
      sessionId
    });
  } catch (error) {
    console.error('Error resuming workflow:', error);
    return json(
      { success: false, error: error.message || 'Failed to resume workflow' },
      { status: 500 }
    );
  }
};