// API Types and Interfaces
export interface APIConfig {
  baseUrl: string;
  version: string;
  enableAuth: boolean;
  enableWebSocket: boolean;
  corsOrigins: string[];
}

export interface AuthToken {
  token: string;
  expiresAt: number;
  refreshToken?: string;
}

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: number;
}

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: number;
  id?: string;
}

// ROS-compatible message types
export interface ROSMessage {
  header: {
    seq: number;
    stamp: {
      sec: number;
      nsec: number;
    };
    frame_id: string;
  };
  data: any;
}

export interface VehicleState extends ROSMessage {
  data: {
    position: { x: number; y: number; z: number };
    orientation: { x: number; y: number; z: number; w: number };
    velocity: { linear: { x: number; y: number; z: number }; angular: { x: number; y: number; z: number } };
    steering_angle: number;
    throttle: number;
    brake: number;
  };
}

export interface SensorData extends ROSMessage {
  data: {
    sensor_type: string;
    readings: any[];
    confidence: number;
  };
}

export interface SimulationConfig {
  vehicles: any[];
  environment: any;
  physics: any;
  weather: any;
}

export interface TelemetryExport {
  sessionId: string;
  startTime: number;
  endTime: number;
  vehicleData: any[];
  environmentData: any;
  metadata: any;
}