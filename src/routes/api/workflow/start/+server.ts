import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { AgentOrchestrator } from '$lib/server/services/agent-orchestrator.service';
import { ProblemRepository } from '$lib/server/repositories/problem.repository';

const orchestrator = new AgentOrchestrator();
const problemRepo = new ProblemRepository();

export const POST: RequestHandler = async ({ request }) => {
  try {
    const { problemId, problemDescription, immediate } = await request.json();

    // If problemId is provided, fetch the problem
    let problem;
    let description = problemDescription;

    if (problemId) {
      problem = await problemRepo.findById(problemId);
      if (!problem) {
        return json({
          success: false,
          error: 'Problem not found'
        }, { status: 404 });
      }
      description = problem.description;
    } else if (!problemDescription) {
      return json({
        success: false,
        error: 'Either problemId or problemDescription is required'
      }, { status: 400 });
    } else {
      // Create a new problem if only description is provided
      problem = await problemRepo.create({
        title: 'New Problem',
        description: problemDescription
      });
    }

    // Update problem status
    await problemRepo.updateStatus(problem.id, 'ANALYZING');

    // Start workflow
    if (immediate) {
      // Execute workflow synchronously (for demo/testing)
      const result = await orchestrator.executeWorkflow(problem.id, description);
      
      await problemRepo.updateStatus(problem.id, 'SOLVED');
      
      return json({
        success: true,
        data: result
      });
    } else {
      // Start workflow asynchronously
      orchestrator.executeWorkflow(problem.id, description)
        .then(async (result) => {
          await problemRepo.updateStatus(problem.id, 'SOLVED');
          console.log('Workflow completed:', result.sessionId);
        })
        .catch(async (error) => {
          await problemRepo.updateStatus(problem.id, 'DRAFT');
          console.error('Workflow failed:', error);
        });

      return json({
        success: true,
        data: {
          problemId: problem.id,
          message: 'Workflow started',
          status: 'IN_PROGRESS'
        }
      });
    }
  } catch (error) {
    console.error('Error starting workflow:', error);
    return json({
      success: false,
      error: 'Failed to start workflow'
    }, { status: 500 });
  }
};