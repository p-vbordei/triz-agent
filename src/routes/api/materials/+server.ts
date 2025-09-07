/**
 * API endpoint for materials database
 * Provides access to materials data and properties
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrismaClient } from '@prisma/client';
import { VectorDatabaseService } from '$lib/server/services/vector-database.service';

const prisma = new PrismaClient();
const vectorService = new VectorDatabaseService();

export const GET: RequestHandler = async ({ url }) => {
  try {
    const id = url.searchParams.get('id');
    const category = url.searchParams.get('category');
    const search = url.searchParams.get('search');
    const applications = url.searchParams.get('applications');
    const limit = parseInt(url.searchParams.get('limit') || '20');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    if (id) {
      // Get specific material
      const material = await prisma.material.findUnique({
        where: { id }
      });

      if (!material) {
        return json(
          { success: false, error: 'Material not found' },
          { status: 404 }
        );
      }

      return json({
        success: true,
        data: material
      });
    }

    // Build query filters
    const where: any = {};
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } }
      ];
    }
    if (applications) {
      where.applications = { has: applications };
    }

    const [materials, total] = await Promise.all([
      prisma.material.findMany({
        where,
        orderBy: { name: 'asc' },
        take: limit,
        skip: offset
      }),
      prisma.material.count({ where })
    ]);

    // Get unique categories
    const categories = await prisma.material.findMany({
      select: { category: true },
      distinct: ['category']
    });

    return json({
      success: true,
      data: materials,
      categories: categories.map(c => c.category),
      pagination: {
        total,
        limit,
        offset
      }
    });
  } catch (error) {
    console.error('Error fetching materials:', error);
    return json(
      { success: false, error: 'Failed to fetch materials' },
      { status: 500 }
    );
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { name, category, properties, applications, processing } = body;

    if (!name || !category) {
      return json(
        { success: false, error: 'Name and category are required' },
        { status: 400 }
      );
    }

    // Generate embedding for the material
    const description = `${name} ${category} ${applications?.join(' ') || ''}`;
    const embedding = await vectorService.generateEmbedding(description);

    // Create material
    const material = await prisma.material.create({
      data: {
        name,
        category,
        properties: properties || {},
        applications: applications || [],
        processing: processing || {},
        embedding: embedding as any,
        metadata: {
          createdVia: 'api',
          timestamp: new Date().toISOString()
        }
      }
    });

    // Store in vector database
    await vectorService.storeDocument(
      'materials',
      material.id,
      description,
      {
        name,
        category,
        applications
      }
    );

    return json({
      success: true,
      data: material
    });
  } catch (error) {
    console.error('Error creating material:', error);
    return json(
      { success: false, error: 'Failed to create material' },
      { status: 500 }
    );
  }
};