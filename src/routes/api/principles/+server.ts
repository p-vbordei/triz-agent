/**
 * API endpoint for TRIZ principles
 * Provides access to the 40 inventive principles
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const GET: RequestHandler = async ({ url }) => {
  try {
    const id = url.searchParams.get('id');
    const search = url.searchParams.get('search');
    const includeExamples = url.searchParams.get('includeExamples') === 'true';

    if (id) {
      // Get specific principle
      const principle = await prisma.trizPrinciple.findUnique({
        where: { id: parseInt(id) },
        include: {
          examples: includeExamples,
          solutions: includeExamples ? {
            take: 5,
            orderBy: { effectiveness: 'desc' }
          } : false
        }
      });

      if (!principle) {
        return json(
          { success: false, error: 'Principle not found' },
          { status: 404 }
        );
      }

      return json({
        success: true,
        data: principle
      });
    }

    // Get all principles or search
    const where = search ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ]
    } : undefined;

    const principles = await prisma.trizPrinciple.findMany({
      where,
      include: {
        examples: includeExamples,
        _count: {
          select: {
            solutions: true,
            examples: true
          }
        }
      },
      orderBy: { id: 'asc' }
    });

    return json({
      success: true,
      data: principles
    });
  } catch (error) {
    console.error('Error fetching principles:', error);
    return json(
      { success: false, error: 'Failed to fetch principles' },
      { status: 500 }
    );
  }
};