/**
 * WebSocket Server for Real-time Communication
 * Provides real-time updates for workflow execution and agent activities
 */

import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { WorkflowManager, WorkflowEvent } from '../workflow/workflow-manager';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();

export interface WSMessage {
  type: string;
  payload: any;
  timestamp: Date;
  id?: string;
}

export interface WSClient {
  id: string;
  ws: WebSocket;
  userId?: string;
  subscriptions: Set<string>;
  isAlive: boolean;
}

export class TRIZWebSocketServer {
  private wss: WebSocketServer;
  private clients: Map<string, WSClient>;
  private workflowManager: WorkflowManager;
  private heartbeatInterval: NodeJS.Timeout;

  constructor(server: Server, workflowManager: WorkflowManager) {
    this.wss = new WebSocketServer({ 
      server,
      path: '/ws'
    });
    
    this.clients = new Map();
    this.workflowManager = workflowManager;
    
    this.initializeWebSocketServer();
    this.subscribeToWorkflowEvents();
    this.startHeartbeat();
  }

  /**
   * Initialize WebSocket server and handle connections
   */
  private initializeWebSocketServer(): void {
    this.wss.on('connection', async (ws: WebSocket, request) => {
      const clientId = this.generateClientId();
      
      // Create client object
      const client: WSClient = {
        id: clientId,
        ws,
        subscriptions: new Set(),
        isAlive: true
      };

      // Authenticate client (optional)
      const token = this.extractToken(request.url);
      if (token) {
        try {
          const decoded = await this.verifyToken(token);
          client.userId = decoded.userId;
        } catch (error) {
          console.error('Authentication failed:', error);
          ws.close(1008, 'Authentication failed');
          return;
        }
      }

      // Store client
      this.clients.set(clientId, client);

      // Send welcome message
      this.sendToClient(client, {
        type: 'connection',
        payload: {
          clientId,
          message: 'Connected to TRIZ WebSocket server'
        },
        timestamp: new Date()
      });

      // Handle client messages
      ws.on('message', (data: Buffer) => {
        this.handleClientMessage(client, data);
      });

      // Handle pong for heartbeat
      ws.on('pong', () => {
        client.isAlive = true;
      });

      // Handle client disconnect
      ws.on('close', () => {
        this.handleClientDisconnect(client);
      });

      // Handle errors
      ws.on('error', (error) => {
        console.error(`WebSocket error for client ${clientId}:`, error);
        this.handleClientDisconnect(client);
      });
    });
  }

  /**
   * Handle incoming messages from clients
   */
  private async handleClientMessage(client: WSClient, data: Buffer): Promise<void> {
    try {
      const message = JSON.parse(data.toString()) as WSMessage;
      
      switch (message.type) {
        case 'subscribe':
          await this.handleSubscribe(client, message.payload);
          break;
        
        case 'unsubscribe':
          await this.handleUnsubscribe(client, message.payload);
          break;
        
        case 'workflow:start':
          await this.handleWorkflowStart(client, message.payload);
          break;
        
        case 'workflow:pause':
          await this.handleWorkflowPause(client, message.payload);
          break;
        
        case 'workflow:resume':
          await this.handleWorkflowResume(client, message.payload);
          break;
        
        case 'workflow:cancel':
          await this.handleWorkflowCancel(client, message.payload);
          break;
        
        case 'workflow:status':
          await this.handleWorkflowStatus(client, message.payload);
          break;
        
        case 'agent:query':
          await this.handleAgentQuery(client, message.payload);
          break;
        
        case 'ping':
          this.sendToClient(client, {
            type: 'pong',
            payload: {},
            timestamp: new Date()
          });
          break;
        
        default:
          this.sendToClient(client, {
            type: 'error',
            payload: { message: `Unknown message type: ${message.type}` },
            timestamp: new Date()
          });
      }
    } catch (error) {
      console.error('Error handling client message:', error);
      this.sendToClient(client, {
        type: 'error',
        payload: { message: 'Invalid message format' },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handle subscription requests
   */
  private async handleSubscribe(client: WSClient, payload: any): Promise<void> {
    const { channel, filters } = payload;
    
    // Add subscription
    client.subscriptions.add(channel);
    
    // Send confirmation
    this.sendToClient(client, {
      type: 'subscribed',
      payload: { channel, filters },
      timestamp: new Date()
    });

    // Send initial data based on channel
    if (channel.startsWith('workflow:')) {
      const sessionId = channel.split(':')[1];
      const status = await this.workflowManager.getWorkflowStatus(sessionId);
      if (status) {
        this.sendToClient(client, {
          type: 'workflow:status',
          payload: status,
          timestamp: new Date()
        });
      }
    }
  }

  /**
   * Handle unsubscribe requests
   */
  private async handleUnsubscribe(client: WSClient, payload: any): Promise<void> {
    const { channel } = payload;
    
    // Remove subscription
    client.subscriptions.delete(channel);
    
    // Send confirmation
    this.sendToClient(client, {
      type: 'unsubscribed',
      payload: { channel },
      timestamp: new Date()
    });
  }

  /**
   * Handle workflow start request
   */
  private async handleWorkflowStart(client: WSClient, payload: any): Promise<void> {
    try {
      const { problemId } = payload;
      const sessionId = await this.workflowManager.startWorkflow(problemId);
      
      // Auto-subscribe to workflow updates
      client.subscriptions.add(`workflow:${sessionId}`);
      
      this.sendToClient(client, {
        type: 'workflow:started',
        payload: { sessionId, problemId },
        timestamp: new Date()
      });
    } catch (error) {
      this.sendToClient(client, {
        type: 'error',
        payload: { message: error.message },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handle workflow pause request
   */
  private async handleWorkflowPause(client: WSClient, payload: any): Promise<void> {
    try {
      const { sessionId } = payload;
      await this.workflowManager.pauseWorkflow(sessionId);
      
      this.sendToClient(client, {
        type: 'workflow:paused',
        payload: { sessionId },
        timestamp: new Date()
      });
    } catch (error) {
      this.sendToClient(client, {
        type: 'error',
        payload: { message: error.message },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handle workflow resume request
   */
  private async handleWorkflowResume(client: WSClient, payload: any): Promise<void> {
    try {
      const { sessionId, humanInput } = payload;
      await this.workflowManager.resumeWorkflow(sessionId, humanInput);
      
      this.sendToClient(client, {
        type: 'workflow:resumed',
        payload: { sessionId },
        timestamp: new Date()
      });
    } catch (error) {
      this.sendToClient(client, {
        type: 'error',
        payload: { message: error.message },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handle workflow cancel request
   */
  private async handleWorkflowCancel(client: WSClient, payload: any): Promise<void> {
    try {
      const { sessionId } = payload;
      await this.workflowManager.cancelWorkflow(sessionId);
      
      this.sendToClient(client, {
        type: 'workflow:cancelled',
        payload: { sessionId },
        timestamp: new Date()
      });
    } catch (error) {
      this.sendToClient(client, {
        type: 'error',
        payload: { message: error.message },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handle workflow status request
   */
  private async handleWorkflowStatus(client: WSClient, payload: any): Promise<void> {
    try {
      const { sessionId } = payload;
      const status = await this.workflowManager.getWorkflowStatus(sessionId);
      
      this.sendToClient(client, {
        type: 'workflow:status',
        payload: status,
        timestamp: new Date()
      });
    } catch (error) {
      this.sendToClient(client, {
        type: 'error',
        payload: { message: error.message },
        timestamp: new Date()
      });
    }
  }

  /**
   * Handle agent query request
   */
  private async handleAgentQuery(client: WSClient, payload: any): Promise<void> {
    try {
      const { agentType, query } = payload;
      
      // This would call the appropriate agent
      // For now, send a placeholder response
      this.sendToClient(client, {
        type: 'agent:response',
        payload: {
          agentType,
          query,
          response: 'Agent response placeholder',
          confidence: 0.85
        },
        timestamp: new Date()
      });
    } catch (error) {
      this.sendToClient(client, {
        type: 'error',
        payload: { message: error.message },
        timestamp: new Date()
      });
    }
  }

  /**
   * Subscribe to workflow manager events
   */
  private subscribeToWorkflowEvents(): void {
    // Subscribe to all workflow events
    this.workflowManager.on('workflow', (event: WorkflowEvent) => {
      this.broadcastWorkflowEvent(event);
    });

    // Subscribe to specific event types
    this.workflowManager.on('started', (data) => {
      this.broadcast({
        type: 'workflow:started',
        payload: data,
        timestamp: new Date()
      });
    });

    this.workflowManager.on('stage_complete', (data) => {
      this.broadcast({
        type: 'workflow:stage_complete',
        payload: data,
        timestamp: new Date()
      }, `workflow:${data.sessionId}`);
    });

    this.workflowManager.on('completed', (data) => {
      this.broadcast({
        type: 'workflow:completed',
        payload: data,
        timestamp: new Date()
      }, `workflow:${data.sessionId}`);
    });

    this.workflowManager.on('failed', (data) => {
      this.broadcast({
        type: 'workflow:failed',
        payload: data,
        timestamp: new Date()
      }, `workflow:${data.sessionId}`);
    });
  }

  /**
   * Broadcast workflow event to subscribed clients
   */
  private broadcastWorkflowEvent(event: WorkflowEvent): void {
    const channel = `workflow:${event.sessionId}`;
    const message: WSMessage = {
      type: `workflow:${event.type}`,
      payload: {
        sessionId: event.sessionId,
        stage: event.stage,
        data: event.data
      },
      timestamp: event.timestamp
    };

    this.broadcast(message, channel);
  }

  /**
   * Broadcast message to clients
   */
  private broadcast(message: WSMessage, channel?: string): void {
    this.clients.forEach((client) => {
      // Check if client is subscribed to channel
      if (channel && !client.subscriptions.has(channel)) {
        return;
      }

      this.sendToClient(client, message);
    });
  }

  /**
   * Send message to specific client
   */
  private sendToClient(client: WSClient, message: WSMessage): void {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Handle client disconnect
   */
  private handleClientDisconnect(client: WSClient): void {
    console.log(`Client ${client.id} disconnected`);
    this.clients.delete(client.id);
  }

  /**
   * Start heartbeat to detect disconnected clients
   */
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((client) => {
        if (!client.isAlive) {
          client.ws.terminate();
          this.clients.delete(client.id);
          return;
        }

        client.isAlive = false;
        client.ws.ping();
      });
    }, 30000); // 30 seconds
  }

  /**
   * Stop heartbeat
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
  }

  /**
   * Generate unique client ID
   */
  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Extract token from URL
   */
  private extractToken(url?: string): string | null {
    if (!url) return null;
    
    const match = url.match(/token=([^&]+)/);
    return match ? match[1] : null;
  }

  /**
   * Verify JWT token
   */
  private async verifyToken(token: string): Promise<any> {
    // In production, use actual JWT verification
    // For now, return a mock user
    return { userId: 'user_123' };
  }

  /**
   * Get connected clients count
   */
  getClientsCount(): number {
    return this.clients.size;
  }

  /**
   * Get client subscriptions
   */
  getClientSubscriptions(clientId: string): Set<string> | undefined {
    return this.clients.get(clientId)?.subscriptions;
  }

  /**
   * Shutdown WebSocket server
   */
  shutdown(): void {
    this.stopHeartbeat();
    
    // Close all client connections
    this.clients.forEach((client) => {
      client.ws.close(1000, 'Server shutdown');
    });
    
    this.clients.clear();
    this.wss.close();
  }
}