/**
 * WebSocket Client for TRIZ Agent System
 * Handles real-time communication with the server
 */

export interface WSClientConfig {
  url?: string;
  autoReconnect?: boolean;
  reconnectDelay?: number;
  maxReconnectAttempts?: number;
  heartbeatInterval?: number;
}

export interface WSMessage {
  type: string;
  payload: any;
  timestamp: Date;
  id?: string;
}

export type MessageHandler = (message: WSMessage) => void;
export type ConnectionHandler = () => void;
export type ErrorHandler = (error: Error) => void;

export class TRIZWebSocketClient {
  private ws: WebSocket | null = null;
  private config: Required<WSClientConfig>;
  private messageHandlers: Map<string, Set<MessageHandler>>;
  private connectionHandlers: Set<ConnectionHandler>;
  private disconnectionHandlers: Set<ConnectionHandler>;
  private errorHandlers: Set<ErrorHandler>;
  private reconnectAttempts: number = 0;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private isConnected: boolean = false;
  private messageQueue: WSMessage[] = [];
  private subscriptions: Set<string> = new Set();

  constructor(config: WSClientConfig = {}) {
    this.config = {
      url: config.url || `ws://localhost:5173/ws`,
      autoReconnect: config.autoReconnect ?? true,
      reconnectDelay: config.reconnectDelay || 1000,
      maxReconnectAttempts: config.maxReconnectAttempts || 10,
      heartbeatInterval: config.heartbeatInterval || 30000
    };

    this.messageHandlers = new Map();
    this.connectionHandlers = new Set();
    this.disconnectionHandlers = new Set();
    this.errorHandlers = new Set();
  }

  /**
   * Connect to WebSocket server
   */
  connect(token?: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const url = token 
          ? `${this.config.url}?token=${token}`
          : this.config.url;

        this.ws = new WebSocket(url);

        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          
          // Process queued messages
          this.processMessageQueue();
          
          // Start heartbeat
          this.startHeartbeat();
          
          // Resubscribe to channels
          this.resubscribe();
          
          // Notify handlers
          this.connectionHandlers.forEach(handler => handler());
          
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data) as WSMessage;
            this.handleMessage(message);
          } catch (error) {
            console.error('Error parsing WebSocket message:', error);
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.errorHandlers.forEach(handler => handler(new Error('WebSocket error')));
        };

        this.ws.onclose = () => {
          console.log('WebSocket disconnected');
          this.isConnected = false;
          this.stopHeartbeat();
          
          // Notify handlers
          this.disconnectionHandlers.forEach(handler => handler());
          
          // Attempt reconnection if enabled
          if (this.config.autoReconnect && this.reconnectAttempts < this.config.maxReconnectAttempts) {
            this.scheduleReconnect();
          }
        };

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.config.autoReconnect = false;
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    
    this.stopHeartbeat();
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    this.isConnected = false;
  }

  /**
   * Send message to server
   */
  send(type: string, payload: any): void {
    const message: WSMessage = {
      type,
      payload,
      timestamp: new Date(),
      id: this.generateMessageId()
    };

    if (this.isConnected && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      // Queue message for later
      this.messageQueue.push(message);
    }
  }

  /**
   * Subscribe to channel
   */
  subscribe(channel: string, filters?: any): void {
    this.subscriptions.add(channel);
    this.send('subscribe', { channel, filters });
  }

  /**
   * Unsubscribe from channel
   */
  unsubscribe(channel: string): void {
    this.subscriptions.delete(channel);
    this.send('unsubscribe', { channel });
  }

  /**
   * Start workflow
   */
  startWorkflow(problemId: string): void {
    this.send('workflow:start', { problemId });
  }

  /**
   * Pause workflow
   */
  pauseWorkflow(sessionId: string): void {
    this.send('workflow:pause', { sessionId });
  }

  /**
   * Resume workflow
   */
  resumeWorkflow(sessionId: string, humanInput: any): void {
    this.send('workflow:resume', { sessionId, humanInput });
  }

  /**
   * Cancel workflow
   */
  cancelWorkflow(sessionId: string): void {
    this.send('workflow:cancel', { sessionId });
  }

  /**
   * Get workflow status
   */
  getWorkflowStatus(sessionId: string): void {
    this.send('workflow:status', { sessionId });
  }

  /**
   * Query agent
   */
  queryAgent(agentType: string, query: string): void {
    this.send('agent:query', { agentType, query });
  }

  /**
   * Register message handler
   */
  on(type: string, handler: MessageHandler): void {
    if (!this.messageHandlers.has(type)) {
      this.messageHandlers.set(type, new Set());
    }
    this.messageHandlers.get(type)!.add(handler);
  }

  /**
   * Unregister message handler
   */
  off(type: string, handler: MessageHandler): void {
    const handlers = this.messageHandlers.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  /**
   * Register connection handler
   */
  onConnect(handler: ConnectionHandler): void {
    this.connectionHandlers.add(handler);
  }

  /**
   * Register disconnection handler
   */
  onDisconnect(handler: ConnectionHandler): void {
    this.disconnectionHandlers.add(handler);
  }

  /**
   * Register error handler
   */
  onError(handler: ErrorHandler): void {
    this.errorHandlers.add(handler);
  }

  /**
   * Handle incoming message
   */
  private handleMessage(message: WSMessage): void {
    // Handle specific message types
    const handlers = this.messageHandlers.get(message.type);
    if (handlers) {
      handlers.forEach(handler => handler(message));
    }

    // Handle wildcard handlers
    const wildcardHandlers = this.messageHandlers.get('*');
    if (wildcardHandlers) {
      wildcardHandlers.forEach(handler => handler(message));
    }
  }

  /**
   * Process queued messages
   */
  private processMessageQueue(): void {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      if (message && this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(message));
      }
    }
  }

  /**
   * Resubscribe to channels after reconnection
   */
  private resubscribe(): void {
    this.subscriptions.forEach(channel => {
      this.send('subscribe', { channel });
    });
  }

  /**
   * Start heartbeat
   */
  private startHeartbeat(): void {
    this.stopHeartbeat();
    
    this.heartbeatInterval = setInterval(() => {
      if (this.isConnected && this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send('ping', {});
      }
    }, this.config.heartbeatInterval);
  }

  /**
   * Stop heartbeat
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Schedule reconnection attempt
   */
  private scheduleReconnect(): void {
    this.reconnectAttempts++;
    const delay = this.config.reconnectDelay * Math.pow(2, Math.min(this.reconnectAttempts - 1, 5));
    
    console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.config.maxReconnectAttempts})`);
    
    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, delay);
  }

  /**
   * Generate unique message ID
   */
  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get connection status
   */
  isConnectedStatus(): boolean {
    return this.isConnected;
  }

  /**
   * Get WebSocket ready state
   */
  getReadyState(): number | undefined {
    return this.ws?.readyState;
  }

  /**
   * Get subscribed channels
   */
  getSubscriptions(): Set<string> {
    return new Set(this.subscriptions);
  }
}

// Create singleton instance
export const wsClient = new TRIZWebSocketClient();

// Helper hooks for Svelte components
export function useWebSocket() {
  return wsClient;
}

// Workflow-specific helpers
export function subscribeToWorkflow(sessionId: string, handler: MessageHandler): () => void {
  const channel = `workflow:${sessionId}`;
  wsClient.subscribe(channel);
  
  // Register handlers for workflow events
  const eventTypes = [
    'workflow:started',
    'workflow:stage_complete',
    'workflow:paused',
    'workflow:resumed',
    'workflow:completed',
    'workflow:failed'
  ];
  
  eventTypes.forEach(type => {
    wsClient.on(type, (message) => {
      if (message.payload?.sessionId === sessionId) {
        handler(message);
      }
    });
  });
  
  // Return cleanup function
  return () => {
    wsClient.unsubscribe(channel);
  };
}

// Agent-specific helpers
export function queryAgentAsync(agentType: string, query: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const messageId = `query_${Date.now()}`;
    
    // Set up one-time response handler
    const handler = (message: WSMessage) => {
      if (message.type === 'agent:response' && 
          message.payload?.agentType === agentType) {
        wsClient.off('agent:response', handler);
        resolve(message.payload);
      } else if (message.type === 'error') {
        wsClient.off('error', handler);
        reject(new Error(message.payload.message));
      }
    };
    
    wsClient.on('agent:response', handler);
    wsClient.on('error', handler);
    
    // Send query
    wsClient.queryAgent(agentType, query);
    
    // Timeout after 30 seconds
    setTimeout(() => {
      wsClient.off('agent:response', handler);
      wsClient.off('error', handler);
      reject(new Error('Query timeout'));
    }, 30000);
  });
}