import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { GeminiStyleOrchestrator } from '$lib/server/orchestration/gemini-style-orchestrator';

// Create a single orchestrator instance
const orchestrator = new GeminiStyleOrchestrator();

export const POST: RequestHandler = async ({ request }) => {
  try {
    const { message, sessionId, streaming = false } = await request.json();
    
    if (!message) {
      return json({
        success: false,
        error: 'Message is required'
      }, { status: 400 });
    }
    
    // For streaming responses, we'll use Server-Sent Events
    if (streaming) {
      const stream = new ReadableStream({
        async start(controller) {
          try {
            for await (const response of orchestrator.chat(message, { sessionId })) {
              const data = JSON.stringify(response);
              controller.enqueue(new TextEncoder().encode(`data: ${data}\n\n`));
            }
            controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        }
      });
      
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive'
        }
      });
    }
    
    // Non-streaming response
    const responses = [];
    for await (const response of orchestrator.chat(message, { sessionId })) {
      responses.push(response);
    }
    
    return json({
      success: true,
      data: responses
    });
    
  } catch (error) {
    console.error('Chat error:', error);
    return json({
      success: false,
      error: 'Failed to process message'
    }, { status: 500 });
  }
};

// GET endpoint for testing
export const GET: RequestHandler = async ({ url }) => {
  const message = url.searchParams.get('message');
  
  if (!message) {
    return json({
      success: true,
      info: 'TRIZ Chat API',
      usage: 'POST /api/chat with { message: string, sessionId?: string, streaming?: boolean }'
    });
  }
  
  // Simple non-streaming response for GET requests
  const responses = [];
  for await (const response of orchestrator.chat(message)) {
    responses.push(response);
  }
  
  return json({
    success: true,
    data: responses
  });
};