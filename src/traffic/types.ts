import { Vector3 } from 'three';

export interface TrafficLight {
  id: string;
  position: Vector3;
  state: TrafficLightState;
  timer: number;
  duration: TrafficLightDuration;
  direction: Vector3;
}

export enum TrafficLightState {
  RED = 'red',
  YELLOW = 'yellow',
  GREEN = 'green'
}

export interface TrafficLightDuration {
  red: number;
  yellow: number;
  green: number;
}

export interface RoadSign {
  id: string;
  type: RoadSignType;
  position: Vector3;
  rotation: Vector3;
  speedLimit?: number;
  priority?: number;
}

export enum RoadSignType {
  STOP = 'stop',
  YIELD = 'yield',
  SPEED_LIMIT = 'speed_limit',
  NO_ENTRY = 'no_entry',
  TURN_LEFT = 'turn_left',
  TURN_RIGHT = 'turn_right',
  STRAIGHT_ONLY = 'straight_only'
}

export interface NPCVehicle {
  id: string;
  position: Vector3;
  velocity: Vector3;
  rotation: Vector3;
  targetSpeed: number;
  currentSpeed: number;
  route: Vector3[];
  currentWaypoint: number;
  behavior: NPCBehavior;
  state: NPCVehicleState;
  lastDecision: number;
}

export enum NPCBehaviorType {
  CONSERVATIVE = 'conservative',
  NORMAL = 'normal',
  AGGRESSIVE = 'aggressive'
}

export interface NPCBehavior {
  type: NPCBehaviorType;
  followDistance: number;
  reactionTime: number;
  maxAcceleration: number;
  maxDeceleration: number;
  laneChangeFrequency: number;
}

export enum NPCVehicleState {
  DRIVING = 'driving',
  STOPPING = 'stopping',
  WAITING = 'waiting',
  TURNING = 'turning',
  LANE_CHANGING = 'lane_changing'
}

export interface TrafficRule {
  id: string;
  type: TrafficRuleType;
  position: Vector3;
  radius: number;
  priority: number;
  condition?: (vehicle: NPCVehicle) => boolean;
  action: (vehicle: NPCVehicle) => void;
}

export enum TrafficRuleType {
  STOP_SIGN = 'stop_sign',
  TRAFFIC_LIGHT = 'traffic_light',
  SPEED_LIMIT = 'speed_limit',
  YIELD = 'yield',
  RIGHT_OF_WAY = 'right_of_way'
}

export interface TrafficFlow {
  density: number; // vehicles per km
  averageSpeed: number; // km/h
  spawnRate: number; // vehicles per second
  despawnDistance: number; // distance from player to despawn
  maxVehicles: number;
}

export interface TrafficScenario {
  id: string;
  name: string;
  description: string;
  trafficLights: TrafficLight[];
  roadSigns: RoadSign[];
  trafficRules: TrafficRule[];
  trafficFlow: TrafficFlow;
  spawnPoints: Vector3[];
  routes: Vector3[][];
}

export interface TrafficConfig {
  enabled: boolean;
  scenario: TrafficScenario;
  debugMode: boolean;
  visualizeRules: boolean;
  performanceMode: boolean;
}