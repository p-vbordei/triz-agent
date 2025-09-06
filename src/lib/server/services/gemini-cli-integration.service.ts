import { spawn, type ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import { WebSocket } from 'ws';

/**
 * Integration layer for Gemini CLI capabilities
 * This service wraps Gemini CLI functionality and extends it with TRIZ-specific tools
 */
export class GeminiCLIIntegration extends EventEmitter {
  private process: ChildProcess | null = null;
  private ws: WebSocket | null = null;
  private isConnected: boolean = false;
  private messageQueue: Array<any> = [];

  constructor(private config: {
    geminiPath?: string;
    wsPort?: number;
    apiKey?: string;
  } = {}) {
    super();
    this.config.geminiPath = config.geminiPath || 'npx @google/gemini-cli';
    this.config.wsPort = config.wsPort || 8765;
  }

  /**
   * Initialize Gemini CLI with TRIZ extensions
   */
  async initialize(): Promise<void> {
    try {
      // Start Gemini CLI in API mode
      await this.startGeminiProcess();
      
      // Connect via WebSocket for real-time communication
      await this.connectWebSocket();
      
      // Register TRIZ-specific tools
      await this.registerTRIZTools();
      
      this.isConnected = true;
      this.emit('connected');
      
      // Process queued messages
      this.processMessageQueue();
    } catch (error) {
      console.error('Failed to initialize Gemini CLI:', error);
      throw error;
    }
  }

  private async startGeminiProcess(): Promise<void> {
    return new Promise((resolve, reject) => {
      const args = [
        '--api-mode',
        '--ws-port', this.config.wsPort.toString(),
        '--no-interactive'
      ];

      if (this.config.apiKey) {
        args.push('--api-key', this.config.apiKey);
      }

      this.process = spawn(this.config.geminiPath, args, {
        env: {
          ...process.env,
          GEMINI_API_KEY: this.config.apiKey
        }
      });

      this.process.stdout?.on('data', (data) => {
        const message = data.toString();
        console.log('Gemini CLI:', message);
        
        if (message.includes('API server started')) {
          resolve();
        }
      });

      this.process.stderr?.on('data', (data) => {
        console.error('Gemini CLI Error:', data.toString());
      });

      this.process.on('error', (error) => {
        reject(error);
      });

      this.process.on('exit', (code) => {
        this.isConnected = false;
        this.emit('disconnected', code);
      });

      // Timeout if process doesn't start
      setTimeout(() => {
        if (!this.isConnected) {
          reject(new Error('Gemini CLI startup timeout'));
        }
      }, 10000);
    });
  }

  private async connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(`ws://localhost:${this.config.wsPort}`);

      this.ws.on('open', () => {
        console.log('WebSocket connected to Gemini CLI');
        resolve();
      });

      this.ws.on('message', (data) => {
        const message = JSON.parse(data.toString());
        this.handleMessage(message);
      });

      this.ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        reject(error);
      });

      this.ws.on('close', () => {
        this.isConnected = false;
        this.emit('disconnected');
      });
    });
  }

  private async registerTRIZTools(): Promise<void> {
    const trizTools = [
      {
        name: 'search_contradiction_matrix',
        description: 'Search TRIZ contradiction matrix for applicable principles',
        parameters: {
          improvingParameter: 'number',
          worseningParameter: 'number'
        },
        handler: this.searchContradictionMatrix.bind(this)
      },
      {
        name: 'search_principles',
        description: 'Search for TRIZ principles by keyword or problem type',
        parameters: {
          query: 'string',
          limit: 'number'
        },
        handler: this.searchPrinciples.bind(this)
      },
      {
        name: 'search_patents',
        description: 'Search patent database for similar solutions',
        parameters: {
          query: 'string',
          industry: 'string',
          limit: 'number'
        },
        handler: this.searchPatents.bind(this)
      },
      {
        name: 'search_materials',
        description: 'Search materials database by properties',
        parameters: {
          properties: 'object',
          application: 'string'
        },
        handler: this.searchMaterials.bind(this)
      },
      {
        name: 'search_cross_industry',
        description: 'Find similar problems solved in other industries',
        parameters: {
          problem: 'string',
          sourceIndustry: 'string',
          limit: 'number'
        },
        handler: this.searchCrossIndustry.bind(this)
      }
    ];

    // Register each tool with Gemini CLI
    for (const tool of trizTools) {
      await this.sendMessage({
        type: 'register_tool',
        tool: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters
        }
      });
    }
  }

  /**
   * Send a message to Gemini CLI
   */
  async sendMessage(message: any): Promise<any> {
    if (!this.isConnected) {
      this.messageQueue.push(message);
      return;
    }

    return new Promise((resolve, reject) => {
      const messageId = this.generateMessageId();
      
      const wrappedMessage = {
        id: messageId,
        timestamp: new Date().toISOString(),
        ...message
      };

      // Set up response handler
      const responseHandler = (response: any) => {
        if (response.id === messageId) {
          this.removeListener(`response:${messageId}`, responseHandler);
          
          if (response.error) {
            reject(new Error(response.error));
          } else {
            resolve(response.data);
          }
        }
      };

      this.on(`response:${messageId}`, responseHandler);

      // Send message
      this.ws?.send(JSON.stringify(wrappedMessage));

      // Timeout handler
      setTimeout(() => {
        this.removeListener(`response:${messageId}`, responseHandler);
        reject(new Error('Message timeout'));
      }, 30000);
    });
  }

  private handleMessage(message: any): void {
    // Handle tool execution requests
    if (message.type === 'tool_execution') {
      this.handleToolExecution(message);
    } 
    // Handle responses to our messages
    else if (message.id) {
      this.emit(`response:${message.id}`, message);
    }
    // Handle general events
    else {
      this.emit('message', message);
    }
  }

  private async handleToolExecution(message: any): Promise<void> {
    const { tool, parameters, requestId } = message;
    
    try {
      let result;
      
      // Route to appropriate handler
      switch (tool) {
        case 'search_contradiction_matrix':
          result = await this.searchContradictionMatrix(parameters);
          break;
        case 'search_principles':
          result = await this.searchPrinciples(parameters);
          break;
        case 'search_patents':
          result = await this.searchPatents(parameters);
          break;
        case 'search_materials':
          result = await this.searchMaterials(parameters);
          break;
        case 'search_cross_industry':
          result = await this.searchCrossIndustry(parameters);
          break;
        default:
          throw new Error(`Unknown tool: ${tool}`);
      }

      // Send result back
      this.ws?.send(JSON.stringify({
        type: 'tool_result',
        requestId,
        result
      }));
    } catch (error) {
      this.ws?.send(JSON.stringify({
        type: 'tool_error',
        requestId,
        error: error.message
      }));
    }
  }

  /**
   * TRIZ Tool Implementations
   */
  private async searchContradictionMatrix(params: any): Promise<any> {
    // This would connect to the database
    // For now, return mock data
    return {
      improvingParameter: params.improvingParameter,
      worseningParameter: params.worseningParameter,
      principles: [1, 35, 2, 14], // Example principle IDs
      confidence: 0.85
    };
  }

  private async searchPrinciples(params: any): Promise<any> {
    // Vector search implementation would go here
    return {
      principles: [
        {
          id: 1,
          name: 'Segmentation',
          relevance: 0.92,
          examples: []
        }
      ]
    };
  }

  private async searchPatents(params: any): Promise<any> {
    // Patent search implementation
    return {
      patents: [],
      total: 0
    };
  }

  private async searchMaterials(params: any): Promise<any> {
    // Materials database search
    return {
      materials: [],
      total: 0
    };
  }

  private async searchCrossIndustry(params: any): Promise<any> {
    // Cross-industry pattern search
    return {
      patterns: [],
      total: 0
    };
  }

  private processMessageQueue(): void {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      this.sendMessage(message);
    }
  }

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Execute a command using Gemini CLI
   */
  async executeCommand(command: string, context?: any): Promise<any> {
    return this.sendMessage({
      type: 'execute',
      command,
      context
    });
  }

  /**
   * Stream a response from Gemini
   */
  async *streamResponse(prompt: string, context?: any): AsyncGenerator<string> {
    const stream = await this.sendMessage({
      type: 'stream',
      prompt,
      context
    });

    for await (const chunk of stream) {
      yield chunk;
    }
  }

  /**
   * Cleanup and shutdown
   */
  async shutdown(): Promise<void> {
    this.ws?.close();
    this.process?.kill();
    this.isConnected = false;
  }
}