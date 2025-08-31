import { WebSocketMessage, VehicleState, SensorData } from './types';
import { AuthManager } from './AuthManager';

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private url: string;
  private authManager: AuthManager;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private messageHandlers = new Map<string, ((message: WebSocketMessage) => void)[]>();
  private isConnecting = false;

  constructor(url: string, authManager: AuthManager) {
    this.url = url;
    this.authManager = authManager;
  }

  async connect(): Promise<boolean> {
    if (this.isConnecting || (this.ws && this.ws.readyState === WebSocket.OPEN)) {
      return true;
    }

    this.isConnecting = true;

    try {
      const wsUrl = this.authManager.isAuthenticated() 
        ? `${this.url}?token=${this.authManager.getAuthHeaders().Authorization?.split(' ')[1]}`
        : this.url;

      this.ws = new WebSocket(wsUrl);

      return new Promise((resolve, reject) => {
        if (!this.ws) {
          reject(new Error('Failed to create WebSocket'));
          return;
        }

        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.isConnecting = false;
          this.reconnectAttempts = 0;
          resolve(true);
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event);
        };

        this.ws.onclose = (event) => {
          console.log('WebSocket closed:', event.code, event.reason);
          this.isConnecting = false;
          this.handleDisconnection();
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.isConnecting = false;
          reject(error);
        };

        // Timeout after 10 seconds
        setTimeout(() => {
          if (this.isConnecting) {
            this.isConnecting = false;
            reject(new Error('WebSocket connection timeout'));
          }
        }, 10000);
      });
    } catch (error) {
      this.isConnecting = false;
      console.error('WebSocket connection failed:', error);
      return false;
    }
  }

  private handleMessage(event: MessageEvent): void {
    try {
      const message: WebSocketMessage = JSON.parse(event.data);
      const handlers = this.messageHandlers.get(message.type) || [];
      handlers.forEach(handler => handler(message));
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  }

  private handleDisconnection(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      
      console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts})`);
      
      setTimeout(() => {
        this.connect().catch(error => {
          console.error('Reconnection failed:', error);
        });
      }, delay);
    } else {
      console.error('Max reconnection attempts reached');
    }
  }

  send(message: WebSocketMessage): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(message));
        return true;
      } catch (error) {
        console.error('Failed to send WebSocket message:', error);
        return false;
      }
    }
    return false;
  }

  // ROS-compatible message sending
  sendVehicleState(vehicleId: string, state: VehicleState): boolean {
    return this.send({
      type: 'vehicle_state',
      payload: {
        vehicleId,
        ...state
      },
      timestamp: Date.now()
    });
  }

  sendSensorData(vehicleId: string, sensorData: SensorData): boolean {
    return this.send({
      type: 'sensor_data',
      payload: {
        vehicleId,
        ...sensorData
      },
      timestamp: Date.now()
    });
  }

  // Subscribe to specific message types
  subscribe(messageType: string, handler: (message: WebSocketMessage) => void): void {
    if (!this.messageHandlers.has(messageType)) {
      this.messageHandlers.set(messageType, []);
    }
    this.messageHandlers.get(messageType)!.push(handler);
  }

  unsubscribe(messageType: string, handler: (message: WebSocketMessage) => void): void {
    const handlers = this.messageHandlers.get(messageType);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  // Request real-time telemetry stream
  requestTelemetryStream(vehicleId: string): boolean {
    return this.send({
      type: 'subscribe_telemetry',
      payload: { vehicleId },
      timestamp: Date.now()
    });
  }

  // Stop telemetry stream
  stopTelemetryStream(vehicleId: string): boolean {
    return this.send({
      type: 'unsubscribe_telemetry',
      payload: { vehicleId },
      timestamp: Date.now()
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.messageHandlers.clear();
    this.reconnectAttempts = 0;
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}