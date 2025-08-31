import { APIConfig } from './types';
import { AuthManager } from './AuthManager';
import { WebSocketManager } from './WebSocketManager';
import { RestAPI } from './RestAPI';
import { ROSBridge } from './ROSBridge';

export class APIManager {
  private config: APIConfig;
  private authManager: AuthManager;
  private wsManager: WebSocketManager;
  private restAPI: RestAPI;
  private rosBridge: ROSBridge;
  private isInitialized = false;

  constructor(config: APIConfig) {
    this.config = config;
    this.authManager = new AuthManager(config.baseUrl);
    
    if (config.enableWebSocket) {
      const wsUrl = config.baseUrl.replace(/^http/, 'ws').replace('/api/v1', '') + '/ws';
      this.wsManager = new WebSocketManager(wsUrl, this.authManager);
      this.rosBridge = new ROSBridge(this.wsManager);
    }
    
    this.restAPI = new RestAPI(config.baseUrl, this.authManager);
  }

  async initialize(): Promise<boolean> {
    try {
      if (this.config.enableWebSocket && this.wsManager) {
        await this.wsManager.connect();
      }
      
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('API Manager initialization failed:', error);
      return false;
    }
  }

  // Authentication methods
  async authenticate(username: string, password: string): Promise<boolean> {
    return this.authManager.authenticate(username, password);
  }

  async authenticateWithApiKey(apiKey: string): Promise<boolean> {
    return this.authManager.authenticateWithApiKey(apiKey);
  }

  isAuthenticated(): boolean {
    return this.authManager.isAuthenticated();
  }

  async logout(): Promise<void> {
    await this.authManager.logout();
    if (this.wsManager) {
      this.wsManager.disconnect();
    }
  }

  // REST API access
  getRestAPI(): RestAPI {
    return this.restAPI;
  }

  // WebSocket access
  getWebSocketManager(): WebSocketManager | null {
    return this.wsManager || null;
  }

  // ROS Bridge access
  getROSBridge(): ROSBridge | null {
    return this.rosBridge || null;
  }

  // Convenience methods for common operations
  async exportTelemetryData(sessionId: string, format: 'json' | 'csv' | 'rosbag' = 'json') {
    return this.restAPI.exportTelemetryData(sessionId, format);
  }

  async uploadScenario(file: File) {
    return this.restAPI.uploadFile(file, 'scenario');
  }

  async getSystemStatus() {
    return this.restAPI.getSystemStatus();
  }

  // Real-time data streaming
  startTelemetryStream(vehicleId: string, handler: (data: any) => void): boolean {
    if (!this.wsManager) return false;

    this.wsManager.subscribe('telemetry_data', (message) => {
      if (message.payload.vehicleId === vehicleId) {
        handler(message.payload.data);
      }
    });

    return this.wsManager.requestTelemetryStream(vehicleId);
  }

  stopTelemetryStream(vehicleId: string): boolean {
    if (!this.wsManager) return false;
    return this.wsManager.stopTelemetryStream(vehicleId);
  }

  // ROS integration helpers
  publishVehicleData(vehicleId: string, vehicleData: any): boolean {
    if (!this.rosBridge) return false;

    const { position, orientation, velocity, controls } = vehicleData;
    return this.rosBridge.publishVehicleState(vehicleId, position, orientation, velocity, controls);
  }

  publishSensorData(vehicleId: string, sensorType: string, data: any[]): boolean {
    if (!this.rosBridge) return false;
    return this.rosBridge.publishSensorData(vehicleId, sensorType, data);
  }

  subscribeToROSTopic(topic: string, handler: (message: any) => void): void {
    if (this.rosBridge) {
      this.rosBridge.subscribe(topic, handler);
    }
  }

  // Configuration management
  async saveConfiguration(config: any): Promise<boolean> {
    const result = await this.restAPI.updateSimulationConfig(config);
    return result.success;
  }

  async loadConfiguration(): Promise<any> {
    const result = await this.restAPI.getSimulationConfig();
    return result.success ? result.data : null;
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      const result = await this.restAPI.getSystemHealth();
      return result.success;
    } catch (error) {
      return false;
    }
  }

  // Cleanup
  destroy(): void {
    if (this.wsManager) {
      this.wsManager.disconnect();
    }
    this.authManager.clearToken();
    this.isInitialized = false;
  }

  // Status
  getStatus(): {
    initialized: boolean;
    authenticated: boolean;
    websocketConnected: boolean;
    config: APIConfig;
  } {
    return {
      initialized: this.isInitialized,
      authenticated: this.authManager.isAuthenticated(),
      websocketConnected: this.wsManager ? this.wsManager.isConnected() : false,
      config: this.config,
    };
  }
}