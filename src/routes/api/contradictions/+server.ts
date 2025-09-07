/**
 * API endpoint for contradiction matrix
 * Provides access to TRIZ contradiction matrix data
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const GET: RequestHandler = async ({ url }) => {
  try {
    const improvingId = url.searchParams.get('improvingId');
    const degradingId = url.searchParams.get('degradingId');

    if (improvingId && degradingId) {
      // Get specific contradiction
      const contradiction = await prisma.contradictionMatrix.findUnique({
        where: {
          improvingId_degradingId: {
            improvingId: parseInt(improvingId),
            degradingId: parseInt(degradingId)
          }
        }
      });

      if (!contradiction) {
        return json({
          success: true,
          data: null,
          message: 'No contradiction found for these parameters'
        });
      }

      // Get principle details
      const principles = await prisma.trizPrinciple.findMany({
        where: {
          id: { in: contradiction.principleIds }
        }
      });

      return json({
        success: true,
        data: {
          ...contradiction,
          principles
        }
      });
    }

    // Get all contradictions or filter by parameter
    const where: any = {};
    if (improvingId) where.improvingId = parseInt(improvingId);
    if (degradingId) where.degradingId = parseInt(degradingId);

    const contradictions = await prisma.contradictionMatrix.findMany({
      where,
      orderBy: [
        { improvingId: 'asc' },
        { degradingId: 'asc' }
      ]
    });

    return json({
      success: true,
      data: contradictions
    });
  } catch (error) {
    console.error('Error fetching contradictions:', error);
    return json(
      { success: false, error: 'Failed to fetch contradictions' },
      { status: 500 }
    );
  }
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { improvingId, degradingId, principleIds } = body;

    if (!improvingId || !degradingId || !principleIds) {
      return json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create or update contradiction
    const contradiction = await prisma.contradictionMatrix.upsert({
      where: {
        improvingId_degradingId: {
          improvingId,
          degradingId
        }
      },
      create: {
        improvingId,
        degradingId,
        principleIds
      },
      update: {
        principleIds
      }
    });

    return json({
      success: true,
      data: contradiction
    });
  } catch (error) {
    console.error('Error creating contradiction:', error);
    return json(
      { success: false, error: 'Failed to create contradiction' },
      { status: 500 }
    );
  }
};