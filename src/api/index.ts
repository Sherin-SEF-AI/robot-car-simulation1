// API Integration System
export { APIManager } from './APIManager';
export { AuthManager } from './AuthManager';
export { WebSocketManager } from './WebSocketManager';
export { RestAPI } from './RestAPI';
export { ROSBridge } from './ROSBridge';

// Types
export type {
  APIConfig,
  AuthToken,
  APIResponse,
  WebSocketMessage,
  ROSMessage,
  VehicleState,
  SensorData,
  SimulationConfig,
  TelemetryExport,
} from './types';

// Default configuration
export const DEFAULT_API_CONFIG: APIConfig = {
  baseUrl: 'http://localhost:8080/api/v1',
  version: 'v1',
  enableAuth: true,
  enableWebSocket: true,
  corsOrigins: ['http://localhost:3000'],
};

// Utility functions
export const createAPIManager = (config: Partial<APIConfig> = {}): APIManager => {
  const fullConfig = { ...DEFAULT_API_CONFIG, ...config };
  return new APIManager(fullConfig);
};

// Export documentation and examples paths for reference
export const API_DOCUMENTATION_PATH = './documentation/API_DOCUMENTATION.md';
export const EXAMPLES_PATH = './examples/';