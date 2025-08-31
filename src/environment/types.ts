import * as THREE from 'three';

export type EnvironmentPreset = 'city' | 'racing_track' | 'off_road' | 'parking_lot';

export interface EnvironmentConfig {
  preset: EnvironmentPreset;
  terrain: TerrainConfig;
  lighting: LightingConfig;
  objects: EnvironmentObject[];
}

export interface TerrainConfig {
  type: 'flat' | 'rough' | 'track';
  size: number;
  roads?: boolean;
  roadWidth?: number;
  roadNetwork?: RoadSegment[];
  parkingSpaces?: boolean;
  elevation?: boolean;
  trackLayout?: 'oval' | 'figure8' | 'circuit';
}

export interface RoadSegment {
  start: THREE.Vector3;
  end: THREE.Vector3;
}

export interface LightingConfig {
  ambientIntensity: number;
  directionalIntensity: number;
  directionalPosition: THREE.Vector3;
  shadows: boolean;
  dayNightCycle?: DayNightConfig;
}

export interface EnvironmentObject {
  id: string;
  type: 'building' | 'tree' | 'obstacle' | 'road_sign' | 'generic';
  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: THREE.Vector3;
  dimensions?: {
    width: number;
    height: number;
    depth: number;
  };
  color?: number;
  mesh?: THREE.Object3D;
  dynamic?: boolean;
  animation?: {
    type: 'rotate' | 'translate' | 'scale';
    speed: number;
    axis?: THREE.Vector3;
  };
}

export interface EnvironmentStats {
  objectCount: number;
  triangleCount: number;
  memoryUsage: number;
  renderTime: number;
}

export type WeatherType = 'clear' | 'rain' | 'fog' | 'storm' | 'snow';

export interface WeatherConfig {
  intensity: number; // 0-1
  windStrength: number; // 0-1
  windDirection?: THREE.Vector3;
  temperature: number; // Celsius
  transitionDuration?: number; // milliseconds
}

export interface WeatherEffects {
  visibility: number; // 0-1, affects rendering distance and camera
  frictionMultiplier: number; // 0-1, affects vehicle physics
  lightingMultiplier: number; // 0-1, affects ambient and directional light
  windStrength: number; // 0-1, affects particle systems and physics
  windDirection: THREE.Vector3;
  precipitation: number; // 0-1, rain/snow intensity
  temperature: number; // Celsius, affects physics (ice, etc.)
}

export interface DayNightConfig {
  enabled: boolean;
  cycleDuration: number; // seconds for full day/night cycle
  startTime: number; // 0-1, where 0.5 is noon
  sunriseTime: number; // 0-1
  sunsetTime: number; // 0-1
}