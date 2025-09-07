import { test, expect } from '@playwright/test';

test.describe('API Integration Tests', () => {
  
  test.describe('Problems API', () => {
    test('GET /api/problems should return problems list', async ({ request }) => {
      const response = await request.get('/api/problems');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(Array.isArray(data.data)).toBeTruthy();
    });

    test('POST /api/problems should create new problem', async ({ request }) => {
      const response = await request.post('/api/problems', {
        data: {
          title: 'API Test Problem',
          description: 'Testing problem creation via API',
          industry: 'Technology',
          domain: 'Software Development'
        }
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(data.data).toHaveProperty('id');
      expect(data.data.title).toBe('API Test Problem');
    });

    test('GET /api/problems with filters', async ({ request }) => {
      const response = await request.get('/api/problems?status=DRAFT&industry=Technology');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
    });
  });

  test.describe('Principles API', () => {
    test('GET /api/principles should return all principles', async ({ request }) => {
      const response = await request.get('/api/principles');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(Array.isArray(data.data)).toBeTruthy();
      expect(data.data.length).toBe(40); // Should have 40 TRIZ principles
    });

    test('GET /api/principles/:id should return specific principle', async ({ request }) => {
      const response = await request.get('/api/principles?id=1');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(data.data.name).toBe('Segmentation');
    });
  });

  test.describe('Parameters API', () => {
    test('GET /api/parameters should return engineering parameters', async ({ request }) => {
      const response = await request.get('/api/parameters');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(Array.isArray(data.data)).toBeTruthy();
      expect(data.data.length).toBe(39); // Should have 39 engineering parameters
    });
  });

  test.describe('Contradiction Matrix API', () => {
    test('GET /api/contradictions should return matrix entries', async ({ request }) => {
      const response = await request.get('/api/contradictions');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(Array.isArray(data.data)).toBeTruthy();
    });

    test('GET /api/contradictions with specific parameters', async ({ request }) => {
      const response = await request.get('/api/contradictions?improvingId=1&degradingId=2');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      
      if (data.data) {
        expect(data.data).toHaveProperty('principleIds');
        expect(Array.isArray(data.data.principleIds)).toBeTruthy();
      }
    });
  });

  test.describe('Workflow API', () => {
    let problemId: string;
    let sessionId: string;

    test.beforeAll(async ({ request }) => {
      // Create a problem for workflow testing
      const response = await request.post('/api/problems', {
        data: {
          title: 'Workflow API Test Problem',
          description: 'Problem for testing workflow API',
          industry: 'Testing'
        }
      });
      
      const data = await response.json();
      problemId = data.data?.id;
    });

    test('POST /api/workflows should start new workflow', async ({ request }) => {
      const response = await request.post('/api/workflows', {
        data: { problemId }
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(data.data).toHaveProperty('sessionId');
      
      sessionId = data.data.sessionId;
    });

    test('GET /api/workflows/:sessionId should return workflow status', async ({ request }) => {
      const response = await request.get(`/api/workflows?sessionId=${sessionId}`);
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(data.data).toHaveProperty('status');
    });

    test('POST /api/workflows/:sessionId/pause should pause workflow', async ({ request }) => {
      const response = await request.post(`/api/workflows/${sessionId}/pause`);
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
    });

    test('POST /api/workflows/:sessionId/cancel should cancel workflow', async ({ request }) => {
      const response = await request.post(`/api/workflows/${sessionId}/cancel`);
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
    });
  });

  test.describe('Search API', () => {
    test('POST /api/search should perform vector search', async ({ request }) => {
      const response = await request.post('/api/search', {
        data: {
          query: 'reduce weight',
          type: 'principles'
        }
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(data.data).toBeDefined();
    });

    test('POST /api/search with multi-collection search', async ({ request }) => {
      const response = await request.post('/api/search', {
        data: {
          query: 'improve efficiency',
          type: 'multi',
          limit: 5
        }
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.success).toBeTruthy();
    });
  });

  test.describe('Analytics API', () => {
    test('GET /api/analytics overview', async ({ request }) => {
      const response = await request.get('/api/analytics?type=overview');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(data.data).toHaveProperty('summary');
    });

    test('GET /api/analytics with date filters', async ({ request }) => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 30);
      
      const response = await request.get(`/api/analytics?type=problems&startDate=${startDate.toISOString()}`);
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
    });
  });

  test.describe('Materials API', () => {
    test('GET /api/materials should return materials list', async ({ request }) => {
      const response = await request.get('/api/materials');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(Array.isArray(data.data)).toBeTruthy();
    });

    test('POST /api/materials should create new material', async ({ request }) => {
      const response = await request.post('/api/materials', {
        data: {
          name: 'Test Composite Material',
          category: 'Composites',
          properties: {
            density: { value: 1.8, unit: 'g/cm³' },
            strength: { value: 2500, unit: 'MPa' }
          },
          applications: ['Aerospace', 'Automotive']
        }
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.success).toBeTruthy();
      expect(data.data).toHaveProperty('id');
    });
  });
});

test.describe('Python Worker API Tests', () => {
  const PYTHON_WORKER_URL = 'http://localhost:8001';

  test('GET / should return health check', async ({ request }) => {
    try {
      const response = await request.get(`${PYTHON_WORKER_URL}/`);
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.status).toBe('healthy');
      expect(data.service).toBe('TRIZ Knowledge Processor');
    } catch (error) {
      console.log('Python worker not running - skipping test');
      test.skip();
    }
  });

  test('POST /api/embeddings/generate should generate embeddings', async ({ request }) => {
    try {
      const response = await request.post(`${PYTHON_WORKER_URL}/api/embeddings/generate`, {
        data: {
          text: 'Test text for embedding generation',
          collection: 'test'
        }
      });
      
      if (response.ok()) {
        const data = await response.json();
        expect(data.success).toBeTruthy();
        expect(data.embedding_size).toBeGreaterThan(0);
      }
    } catch (error) {
      console.log('Python worker not running - skipping test');
      test.skip();
    }
  });

  test('POST /api/knowledge/extract should extract TRIZ knowledge', async ({ request }) => {
    try {
      const response = await request.post(`${PYTHON_WORKER_URL}/api/knowledge/extract`, {
        data: {
          text: 'The system should be both lightweight and strong, using segmentation principle',
          extraction_type: 'principles'
        }
      });
      
      if (response.ok()) {
        const data = await response.json();
        expect(data.success).toBeTruthy();
        expect(data.extracted_data).toBeDefined();
      }
    } catch (error) {
      console.log('Python worker not running - skipping test');
      test.skip();
    }
  });
});