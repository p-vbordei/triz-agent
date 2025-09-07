import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { VectorDatabaseService } from '$lib/server/services/vector-database.service';

const vectorService = new VectorDatabaseService();

export const GET: RequestHandler = async ({ url }) => {
  try {
    const query = url.searchParams.get('q');
    const collection = url.searchParams.get('collection') || 'principles';
    const limit = parseInt(url.searchParams.get('limit') || '10');

    if (!query) {
      return json({
        success: false,
        error: 'Query parameter q is required'
      }, { status: 400 });
    }

    const threshold = parseFloat(url.searchParams.get('threshold') || '0.3');
    const results = await vectorService.search(query, collection, limit, threshold);

    return json({
      success: true,
      data: results,
      query,
      collection
    });
  } catch (error) {
    console.error('Error performing search:', error);
    return json({
      success: false,
      error: 'Search failed'
    }, { status: 500 });
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const { query, type, limit = 10 } = await request.json();

    if (!query) {
      return json({
        success: false,
        error: 'Query is required'
      }, { status: 400 });
    }

    let results;

    switch (type) {
      case 'principles':
        results = await vectorService.searchPrinciples(query, limit);
        break;
      
      case 'solutions':
        results = await vectorService.searchSolutions(query, limit);
        break;
      
      case 'materials':
        const { properties } = await request.json();
        results = await vectorService.searchMaterials(query, properties, limit);
        break;
      
      case 'patents':
        const { classifications } = await request.json();
        results = await vectorService.searchPatents(query, classifications, limit);
        break;
      
      case 'cross-industry':
        const { sourceIndustry } = await request.json();
        results = await vectorService.searchCrossIndustryPatterns(query, sourceIndustry, limit);
        break;
      
      case 'multi':
        const collections = ['principles', 'solutions', 'materials', 'patents'];
        const multiResults = await vectorService.multiSearch(query, collections, limit);
        results = Object.fromEntries(multiResults);
        break;
      
      default:
        return json({
          success: false,
          error: 'Invalid search type. Must be one of: principles, solutions, materials, patents, cross-industry, multi'
        }, { status: 400 });
    }

    return json({
      success: true,
      data: results
    });
  } catch (error) {
    console.error('Error performing search:', error);
    return json({
      success: false,
      error: 'Search failed'
    }, { status: 500 });
  }
};