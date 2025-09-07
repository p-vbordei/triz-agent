/**
 * Test Fixtures and Mock Data for TRIZ Agent System
 * Provides consistent test data for all test scenarios
 */

export const testFixtures = {
  // TRIZ Principles test data
  trizPrinciples: [
    {
      number: 1,
      name: 'Segmentation',
      description: 'Divide an object into independent parts',
      examples: [
        'Modular furniture',
        'Sectional sofas',
        'Computer components'
      ]
    },
    {
      number: 2,
      name: 'Taking out',
      description: 'Separate interfering parts or properties',
      examples: [
        'Noise cancellation',
        'Vibration isolation',
        'Separating noisy compressor from quiet office'
      ]
    },
    {
      number: 3,
      name: 'Local quality',
      description: 'Change structure from uniform to non-uniform',
      examples: [
        'Ergonomic tools with varying grip',
        'Multi-layer insulation',
        'Variable thickness materials'
      ]
    },
    {
      number: 35,
      name: 'Parameter changes',
      description: 'Change physical or chemical states',
      examples: [
        'Phase change materials',
        'Freeze drying',
        'Liquid to gas transformation'
      ]
    }
  ],

  // Engineering Parameters test data
  engineeringParameters: [
    {
      number: 1,
      name: 'Weight of moving object',
      description: 'The mass of the object in motion'
    },
    {
      number: 2,
      name: 'Weight of stationary object',
      description: 'The mass of the object at rest'
    },
    {
      number: 9,
      name: 'Speed',
      description: 'Velocity of an object or process'
    },
    {
      number: 14,
      name: 'Strength',
      description: 'Ability to resist force without breaking'
    }
  ],

  // Contradiction Matrix sample
  contradictionMatrix: {
    '1,14': [1, 8, 15, 40],  // Weight vs Strength
    '9,32': [2, 14, 17, 25], // Speed vs Ease of manufacture
    '14,1': [1, 8, 15, 35],  // Strength vs Weight
  },

  // Test Problems
  problems: [
    {
      id: 'test-problem-1',
      title: 'Reduce component weight while maintaining strength',
      description: 'Need to reduce the weight of a structural component by 30% without compromising its load-bearing capacity',
      domain: 'Mechanical Engineering',
      industry: 'Aerospace',
      constraints: {
        technical: ['Must support 1000kg load', 'Operating temperature -40 to +80°C'],
        economic: ['Budget limit $10,000', 'Production volume 1000 units'],
        environmental: ['Recyclable materials preferred']
      }
    },
    {
      id: 'test-problem-2',
      title: 'Increase production speed without quality loss',
      description: 'Manufacturing process needs 50% speed increase while maintaining current defect rate',
      domain: 'Manufacturing',
      industry: 'Electronics',
      constraints: {
        technical: ['Current speed: 100 units/hour', 'Defect rate < 0.1%'],
        economic: ['ROI within 12 months'],
        environmental: ['No increase in energy consumption']
      }
    }
  ],

  // Test Solutions
  solutions: [
    {
      problemId: 'test-problem-1',
      principleIds: [1, 35, 40],
      title: 'Honeycomb structure with composite materials',
      description: 'Use segmented honeycomb internal structure with carbon fiber composite',
      confidence: 0.85,
      implementation: {
        steps: [
          'Design honeycomb internal structure',
          'Select appropriate composite material',
          'Prototype and test',
          'Optimize wall thickness'
        ],
        estimatedCost: 8500,
        estimatedTime: '3 months'
      }
    }
  ],

  // Test Materials
  materials: [
    {
      name: 'Carbon Fiber Composite',
      category: 'Composite',
      properties: {
        density: 1.6, // g/cm³
        tensileStrength: 3500, // MPa
        elasticModulus: 230, // GPa
        thermalExpansion: 0.5, // μm/m·K
        maxTemp: 300 // °C
      },
      applications: ['Aerospace', 'Automotive', 'Sports equipment']
    },
    {
      name: 'Aluminum 7075-T6',
      category: 'Metal',
      properties: {
        density: 2.81,
        tensileStrength: 572,
        elasticModulus: 71.7,
        thermalExpansion: 23.6,
        maxTemp: 200
      },
      applications: ['Aircraft structures', 'High-stress components']
    }
  ],

  // Test Embeddings (mock 768-dimensional vectors)
  mockEmbeddings: {
    generateMockEmbedding: (seed = 1) => {
      const embedding = [];
      for (let i = 0; i < 768; i++) {
        // Generate deterministic pseudo-random values
        embedding.push(Math.sin(seed * (i + 1)) * 0.5 + 0.5);
      }
      return embedding;
    },
    
    similarEmbedding: (baseEmbedding, similarity = 0.9) => {
      // Create a similar embedding by adding small noise
      return baseEmbedding.map(val => {
        const noise = (Math.random() - 0.5) * (1 - similarity) * 0.2;
        return Math.max(0, Math.min(1, val + noise));
      });
    }
  },

  // Workflow test data
  workflowSessions: [
    {
      id: 'test-session-1',
      problemId: 'test-problem-1',
      status: 'IN_PROGRESS',
      currentStage: 'PRINCIPLE_SELECTION',
      stages: {
        PROBLEM_DEFINITION: {
          status: 'COMPLETED',
          output: { validated: true },
          timestamp: new Date('2024-01-01T10:00:00Z')
        },
        FUNCTION_ANALYSIS: {
          status: 'COMPLETED',
          output: { 
            primaryFunction: 'Support load',
            harmfulFunctions: ['Add weight']
          },
          timestamp: new Date('2024-01-01T10:30:00Z')
        },
        CONTRADICTION_IDENTIFICATION: {
          status: 'COMPLETED',
          output: {
            technicalContradiction: 'Weight vs Strength',
            parameters: [1, 14]
          },
          timestamp: new Date('2024-01-01T11:00:00Z')
        },
        PRINCIPLE_SELECTION: {
          status: 'IN_PROGRESS',
          output: null,
          timestamp: new Date('2024-01-01T11:30:00Z')
        }
      }
    }
  ],

  // API test responses
  apiResponses: {
    success: {
      status: 'success',
      data: {},
      timestamp: new Date().toISOString()
    },
    error: {
      status: 'error',
      error: 'Test error message',
      code: 'TEST_ERROR',
      timestamp: new Date().toISOString()
    }
  },

  // Database seed functions
  seedDatabase: async (prisma) => {
    const results = {
      principles: 0,
      parameters: 0,
      problems: 0,
      materials: 0
    };

    try {
      // Seed TRIZ Principles
      for (const principle of testFixtures.trizPrinciples) {
        await prisma.trizPrinciple.upsert({
          where: { number: principle.number },
          update: {},
          create: principle
        });
        results.principles++;
      }

      // Seed Engineering Parameters
      for (const param of testFixtures.engineeringParameters) {
        await prisma.engineeringParameter.upsert({
          where: { number: param.number },
          update: {},
          create: param
        });
        results.parameters++;
      }

      // Seed Problems
      for (const problem of testFixtures.problems) {
        await prisma.problem.upsert({
          where: { id: problem.id },
          update: {},
          create: {
            ...problem,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        });
        results.problems++;
      }

      // Seed Materials with embeddings
      for (const material of testFixtures.materials) {
        const embedding = testFixtures.mockEmbeddings.generateMockEmbedding(
          material.name.charCodeAt(0)
        );
        
        await prisma.material.upsert({
          where: { name: material.name },
          update: {},
          create: {
            ...material,
            embedding: embedding
          }
        });
        results.materials++;
      }

      return results;
    } catch (error) {
      console.error('Error seeding database:', error);
      throw error;
    }
  },

  // Clean test data
  cleanDatabase: async (prisma) => {
    try {
      // Delete test data in reverse order of dependencies
      await prisma.solution.deleteMany({
        where: { problemId: { startsWith: 'test-' } }
      });
      
      await prisma.problem.deleteMany({
        where: { id: { startsWith: 'test-' } }
      });
      
      await prisma.vectorIndex.deleteMany({
        where: { collection: 'test' }
      });
      
      return true;
    } catch (error) {
      console.error('Error cleaning database:', error);
      return false;
    }
  }
};

export default testFixtures;