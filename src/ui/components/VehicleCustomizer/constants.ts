import { ColorOption, PerformanceParameter, SensorTemplate } from './types';

export const COLOR_OPTIONS: ColorOption[] = [
  { name: 'Racing Red', value: '#FF0000', preview: '#FF0000' },
  { name: 'Electric Blue', value: '#0066FF', preview: '#0066FF' },
  { name: 'Forest Green', value: '#228B22', preview: '#228B22' },
  { name: 'Sunset Orange', value: '#FF8C00', preview: '#FF8C00' },
  { name: 'Deep Purple', value: '#8A2BE2', preview: '#8A2BE2' },
  { name: 'Metallic Silver', value: '#C0C0C0', preview: '#C0C0C0' },
  { name: 'Matte Black', value: '#1C1C1C', preview: '#1C1C1C' },
  { name: 'Pearl White', value: '#F8F8FF', preview: '#F8F8FF' },
  { name: 'Golden Yellow', value: '#FFD700', preview: '#FFD700' },
  { name: 'Crimson', value: '#DC143C', preview: '#DC143C' }
];

export const PERFORMANCE_PARAMETERS: PerformanceParameter[] = [
  {
    key: 'maxSpeed',
    label: 'Max Speed',
    min: 50,
    max: 300,
    step: 5,
    unit: 'km/h',
    description: 'Maximum achievable speed of the vehicle'
  },
  {
    key: 'acceleration',
    label: 'Acceleration',
    min: 0.5,
    max: 5.0,
    step: 0.1,
    unit: 'm/s²',
    description: 'Rate of speed increase when accelerating'
  },
  {
    key: 'brakeForce',
    label: 'Brake Force',
    min: 1000,
    max: 8000,
    step: 100,
    unit: 'N',
    description: 'Maximum braking force applied to wheels'
  },
  {
    key: 'steeringAngle',
    label: 'Steering Angle',
    min: 15,
    max: 45,
    step: 1,
    unit: '°',
    description: 'Maximum steering wheel turn angle'
  },
  {
    key: 'mass',
    label: 'Vehicle Mass',
    min: 800,
    max: 3000,
    step: 50,
    unit: 'kg',
    description: 'Total mass of the vehicle affecting physics'
  }
];

export const SENSOR_TEMPLATES: SensorTemplate[] = [
  {
    type: 'ultrasonic',
    name: 'Ultrasonic Sensor',
    description: 'Short-range distance measurement sensor',
    icon: '📡',
    defaultConfig: {
      type: 'ultrasonic',
      enabled: true,
      updateRate: 20,
      maxRange: 5,
      minRange: 0.1,
      beamAngle: 0.26, // ~15 degrees
      accuracy: 0.05
    }
  },
  {
    type: 'camera',
    name: 'Camera Sensor',
    description: 'Visual sensor for object detection and lane recognition',
    icon: '📷',
    defaultConfig: {
      type: 'camera',
      enabled: true,
      updateRate: 30,
      resolution: { width: 640, height: 480 },
      fieldOfView: 1.047, // ~60 degrees
      maxRange: 100,
      enableObjectDetection: true,
      detectionAccuracy: 0.8
    }
  },
  {
    type: 'gps',
    name: 'GPS Sensor',
    description: 'Global positioning system for location tracking',
    icon: '🛰️',
    defaultConfig: {
      type: 'gps',
      enabled: true,
      updateRate: 10,
      accuracy: 2.0,
      enableNoise: true,
      noiseLevel: 1.0
    }
  }
];

export const BODY_TYPES = [
  { value: 'sedan', label: 'Sedan', description: 'Balanced performance and comfort' },
  { value: 'suv', label: 'SUV', description: 'Higher ground clearance and stability' },
  { value: 'sports', label: 'Sports Car', description: 'Enhanced speed and acceleration' },
  { value: 'truck', label: 'Truck', description: 'Heavy-duty with high mass and power' }
] as const;

export const DEFAULT_SENSOR_POSITIONS = {
  ultrasonic: {
    front: { x: 0, y: 0.5, z: 2 },
    rear: { x: 0, y: 0.5, z: -2 },
    left: { x: -1, y: 0.5, z: 0 },
    right: { x: 1, y: 0.5, z: 0 }
  },
  camera: {
    front: { x: 0, y: 1.2, z: 1.8 },
    rear: { x: 0, y: 1.2, z: -1.8 }
  },
  gps: {
    roof: { x: 0, y: 2, z: 0 }
  }
};