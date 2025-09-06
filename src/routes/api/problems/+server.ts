import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ProblemRepository } from '$lib/server/repositories/problem.repository';
import { VectorDatabaseService } from '$lib/server/services/vector-database.service';

const problemRepo = new ProblemRepository();
const vectorService = new VectorDatabaseService();

export const GET: RequestHandler = async ({ url }) => {
  try {
    const status = url.searchParams.get('status');
    const industry = url.searchParams.get('industry');
    const userId = url.searchParams.get('userId');
    const skip = parseInt(url.searchParams.get('skip') || '0');
    const take = parseInt(url.searchParams.get('take') || '10');

    const problems = await problemRepo.findAll({
      status: status || undefined,
      industry: industry || undefined,
      userId: userId || undefined,
      skip,
      take
    });

    return json({
      success: true,
      data: problems
    });
  } catch (error) {
    console.error('Error fetching problems:', error);
    return json({
      success: false,
      error: 'Failed to fetch problems'
    }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const data = await request.json();
    
    // Validate required fields
    if (!data.title || !data.description) {
      return json({
        success: false,
        error: 'Title and description are required'
      }, { status: 400 });
    }

    // Create problem
    const problem = await problemRepo.create({
      title: data.title,
      description: data.description,
      industry: data.industry,
      domain: data.domain,
      userId: data.userId,
      metadata: data.metadata
    });

    // Generate and store embedding for vector search
    if (problem.id) {
      await vectorService.storeDocument(
        'problems',
        problem.id,
        `${problem.title} ${problem.description}`,
        {
          industry: problem.industry,
          domain: problem.domain
        }
      );
    }

    return json({
      success: true,
      data: problem
    });
  } catch (error) {
    console.error('Error creating problem:', error);
    return json({
      success: false,
      error: 'Failed to create problem'
    }, { status: 500 });
  }
};