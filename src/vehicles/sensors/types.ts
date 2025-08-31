import { Vector3, Quaternion } from 'three';

/**
 * Base sensor reading interface
 */
export interface SensorReading {
  timestamp: number;
  sensorId: string;
  sensorType: string;
  isValid: boolean;
  confidence: number; // 0-1
}

/**
 * Ultrasonic sensor reading
 */
export interface UltrasonicReading extends SensorReading {
  sensorType: 'ultrasonic';
  distance: number; // meters
  maxRange: number; // meters
  minRange: number; // meters
  angle: number; // radians
}

/**
 * GPS sensor reading
 */
export interface GPSReading extends SensorReading {
  sensorType: 'gps';
  position: Vector3; // world coordinates
  accuracy: number; // meters (standard deviation)
  altitude: number; // meters
  heading: number; // radians
  speed: number; // m/s
  satelliteCount: number;
}

/**
 * Camera sensor reading
 */
export interface CameraReading extends SensorReading {
  sensorType: 'camera';
  imageData: ImageData | null;
  resolution: { width: number; height: number };
  fieldOfView: number; // radians
  detectedObjects: DetectedObject[];
}

/**
 * LIDAR sensor reading
 */
export interface LIDARReading extends SensorReading {
  sensorType: 'lidar';
  pointCloud: LIDARPoint[];
  scanAngle: number; // radians (current scan position for rotating LIDAR)
  maxRange: number; // meters
  minRange: number; // meters
  resolution: number; // points per degree
  scanRate: number; // Hz
}

/**
 * Detected object in camera view
 */
export interface DetectedObject {
  id: string;
  type: 'vehicle' | 'pedestrian' | 'obstacle' | 'road_sign' | 'traffic_light' | 'lane_marking';
  confidence: number; // 0-1
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  distance: number; // meters
  relativePosition: Vector3;
}

/**
 * LIDAR point in 3D space
 */
export interface LIDARPoint {
  position: Vector3; // world coordinates
  distance: number; // meters from sensor
  intensity: number; // 0-1 (reflectance intensity)
  angle: { horizontal: number; vertical: number }; // radians
  timestamp: number; // when this point was captured
  confidence: number; // 0-1
}

/**
 * Sensor configuration base interface
 */
export interface SensorConfig {
  id: string;
  type: string;
  enabled: boolean;
  updateRate: number; // Hz
  position: Vector3; // relative to vehicle
  rotation: Quaternion; // relative to vehicle
}

/**
 * Ultrasonic sensor configuration
 */
export interface UltrasonicConfig extends SensorConfig {
  type: 'ultrasonic';
  maxRange: number; // meters
  minRange: number; // meters
  beamAngle: number; // radians
  accuracy: number; // standard deviation in meters
}

/**
 * GPS sensor configuration
 */
export interface GPSConfig extends SensorConfig {
  type: 'gps';
  accuracy: number; // meters (standard deviation)
  updateRate: number; // Hz
  enableNoise: boolean;
  noiseLevel: number; // meters
}

/**
 * Camera sensor configuration
 */
export interface CameraConfig extends SensorConfig {
  type: 'camera';
  resolution: { width: number; height: number };
  fieldOfView: number; // radians
  maxRange: number; // meters
  enableObjectDetection: boolean;
  detectionAccuracy: number; // 0-1
}

/**
 * LIDAR sensor configuration
 */
export interface LIDARConfig extends SensorConfig {
  type: 'lidar';
  maxRange: number; // meters
  minRange: number; // meters
  horizontalFOV: number; // radians (total horizontal field of view)
  verticalFOV: number; // radians (total vertical field of view)
  horizontalResolution: number; // points per degree horizontally
  verticalResolution: number; // points per degree vertically
  scanRate: number; // Hz (rotations per second for rotating LIDAR)
  accuracy: number; // meters (standard deviation)
  intensityNoise: number; // 0-1 (noise level for intensity readings)
  enableVisualization: boolean; // whether to generate visualization data
  visualizationColor: string; // hex color for point cloud visualization
}

/**
 * Sensor fusion data combining multiple sensor inputs
 */
export interface SensorFusionData {
  timestamp: number;
  position: Vector3;
  positionConfidence: number;
  velocity: Vector3;
  velocityConfidence: number;
  nearestObstacles: Array<{
    distance: number;
    angle: number;
    confidence: number;
    sensorSource: string;
  }>;
  detectedObjects: DetectedObject[];
  environmentData: {
    visibility: number; // 0-1
    lighting: number; // 0-1
    weather: string;
  };
}

/**
 * Sensor array configuration
 */
export interface SensorArrayConfig {
  sensors: (UltrasonicConfig | GPSConfig | CameraConfig | LIDARConfig)[];
  fusionEnabled: boolean;
  fusionUpdateRate: number; // Hz
}