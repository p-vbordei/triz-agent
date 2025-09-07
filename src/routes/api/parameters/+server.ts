/**
 * API endpoint for engineering parameters
 * Provides access to the 39 TRIZ engineering parameters
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const GET: RequestHandler = async ({ url }) => {
  try {
    const id = url.searchParams.get('id');
    const category = url.searchParams.get('category');
    const search = url.searchParams.get('search');

    if (id) {
      // Get specific parameter
      const parameter = await prisma.engineeringParameter.findUnique({
        where: { id: parseInt(id) },
        include: {
          improving: {
            include: {
              worseningParameter: true
            },
            take: 5
          },
          worsening: {
            include: {
              improvingParameter: true
            },
            take: 5
          }
        }
      });

      if (!parameter) {
        return json(
          { success: false, error: 'Parameter not found' },
          { status: 404 }
        );
      }

      return json({
        success: true,
        data: parameter
      });
    }

    // Build query filters
    const where: any = {};
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ];
    }

    const parameters = await prisma.engineeringParameter.findMany({
      where,
      include: {
        _count: {
          select: {
            improving: true,
            worsening: true
          }
        }
      },
      orderBy: { id: 'asc' }
    });

    // Get unique categories
    const categories = await prisma.engineeringParameter.findMany({
      select: { category: true },
      distinct: ['category']
    });

    return json({
      success: true,
      data: parameters,
      categories: categories.map(c => c.category)
    });
  } catch (error) {
    console.error('Error fetching parameters:', error);
    return json(
      { success: false, error: 'Failed to fetch parameters' },
      { status: 500 }
    );
  }
};