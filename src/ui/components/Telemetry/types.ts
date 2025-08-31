import { Vector3 } from 'three';

export interface TelemetryData {
  timestamp: number;
  vehicleId: string;
  position: Vector3;
  velocity: Vector3;
  speed: number; // km/h
  acceleration: Vector3;
  steering: number; // -1 to 1
  throttle: number; // 0 to 1
  brake: number; // 0 to 1
  rpm: number;
  gear: number;
  fuelLevel: number; // 0 to 1
  engineTemperature: number; // Celsius
  tireTemperatures: number[]; // Celsius per wheel
  brakeTemperatures: number[]; // Celsius per wheel
  damage: {
    engine: number; // 0 to 1
    tires: number; // 0 to 1
    suspension: number; // 0 to 1
    body: number; // 0 to 1
    total: number; // 0 to 1
  };
  sensors?: {
    gps: {
      latitude: number;
      longitude: number;
      accuracy: number;
    };
    ultrasonic: {
      front: number;
      rear: number;
      left: number;
      right: number;
    };
    camera: {
      objectsDetected: string[];
      lanesDetected: boolean;
    };
  };
  performance: {
    fps: number;
    frameTime: number;
    memoryUsage: number;
  };
}

export interface HUDConfig {
  showSpeedometer: boolean;
  showMiniMap: boolean;
  showTelemetry: boolean;
  showPerformance: boolean;
  showDamage: boolean;
  showSensors: boolean;
  opacity: number; // 0 to 1
  scale: number; // 0.5 to 2
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export interface MiniMapData {
  vehiclePosition: Vector3;
  vehicleRotation: number;
  obstacles: Array<{
    id: string;
    position: Vector3;
    size: Vector3;
    type: 'static' | 'dynamic';
  }>;
  waypoints: Array<{
    id: string;
    position: Vector3;
    reached: boolean;
  }>;
  mapBounds: {
    min: Vector3;
    max: Vector3;
  };
}

export interface PerformanceMetrics {
  fps: number;
  frameTime: number;
  memoryUsage: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export interface TelemetryRecording {
  id: string;
  name: string;
  startTime: number;
  endTime: number;
  duration: number;
  vehicleId: string;
  data: TelemetryData[];
  metadata: {
    environment: string;
    weather: string;
    controlMode: string;
    notes?: string;
  };
}

export interface TelemetryExportOptions {
  format: 'json' | 'csv' | 'xlsx';
  includeMetadata: boolean;
  includePerformance: boolean;
  includeSensors: boolean;
  timeRange?: {
    start: number;
    end: number;
  };
  sampleRate?: number; // Hz, for downsampling
}