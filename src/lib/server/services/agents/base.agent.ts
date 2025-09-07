import { GoogleGenerativeAI } from '@google/genai';
import type { AgentConfig, AgentType, WorkflowContext } from '$lib/types/agent.types';
import { env } from '$env/dynamic/private';

export abstract class BaseAgent {
  protected genAI: GoogleGenerativeAI;
  protected model: any;
  protected config: AgentConfig;
  
  abstract type: AgentType;
  abstract systemPrompt: string;

  constructor(config?: Partial<AgentConfig>) {
    this.genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY || '');
    
    this.config = {
      model: env.AGENT_MODEL || 'gemini-2.0-flash-exp',
      temperature: parseFloat(env.TEMPERATURE || '0.7'),
      maxTokens: parseInt(env.MAX_TOKENS || '8192'),
      systemPrompt: this.systemPrompt,
      ...config
    };

    this.model = this.genAI.getGenerativeModel({
      model: this.config.model,
      generationConfig: {
        temperature: this.config.temperature,
        maxOutputTokens: this.config.maxTokens,
      }
    });
  }

  abstract process(input: any, context: WorkflowContext): Promise<any>;

  protected async generateResponse(prompt: string, systemContext?: string): Promise<any> {
    try {
      const fullPrompt = `${systemContext || this.systemPrompt}\n\n${prompt}`;
      const result = await this.model.generateContent(fullPrompt);
      const response = await result.response;
      const text = response.text();
      
      // Try to parse JSON if the response looks like JSON
      if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
        try {
          return JSON.parse(text);
        } catch {
          return { content: text };
        }
      }
      
      return { content: text };
    } catch (error) {
      console.error(`Error in ${this.type} agent:`, error);
      throw error;
    }
  }

  protected async generateStructuredResponse(
    prompt: string, 
    schema: any,
    systemContext?: string
  ): Promise<any> {
    const structuredPrompt = `${prompt}\n\nPlease respond with a valid JSON object matching this schema:\n${JSON.stringify(schema, null, 2)}`;
    
    const response = await this.generateResponse(structuredPrompt, systemContext);
    
    // Validate against schema if needed
    return response;
  }

  protected extractJsonFromText(text: string): any {
    // Extract JSON from markdown code blocks or mixed text
    const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1]);
      } catch (e) {
        console.error('Failed to parse JSON from code block:', e);
      }
    }
    
    // Try to find JSON object in the text
    const objectMatch = text.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      try {
        return JSON.parse(objectMatch[0]);
      } catch (e) {
        console.error('Failed to parse JSON object:', e);
      }
    }
    
    return null;
  }

  protected async *streamResponse(prompt: string): AsyncGenerator<string> {
    const result = await this.model.generateContentStream(prompt);
    
    for await (const chunk of result.stream) {
      const text = chunk.text();
      yield text;
    }
  }
}