import { Vector3 } from 'three';

export interface PathNode {
  id: string;
  position: Vector3;
  connections: string[];
  type: 'road' | 'intersection' | 'waypoint';
  metadata?: {
    speedLimit?: number;
    laneCount?: number;
    width?: number;
  };
}

export interface RoadNetwork {
  nodes: Map<string, PathNode>;
  edges: Map<string, RoadEdge>;
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  distance: number;
  cost: number;
  bidirectional: boolean;
  metadata?: {
    roadType?: 'highway' | 'street' | 'parking';
    surface?: 'asphalt' | 'concrete' | 'dirt';
  };
}

export interface Waypoint {
  id: string;
  position: Vector3;
  radius: number;
  type: 'navigation' | 'stop' | 'checkpoint';
  completed: boolean;
}

export interface PathPlanningResult {
  path: Vector3[];
  nodes: string[];
  totalDistance: number;
  estimatedTime: number;
  success: boolean;
  error?: string;
}

export interface ObstacleInfo {
  position: Vector3;
  size: Vector3;
  type: 'static' | 'dynamic';
  velocity?: Vector3;
}

export interface PathVisualization {
  pathPoints: Vector3[];
  nodePositions: Vector3[];
  obstacles: ObstacleInfo[];
  currentTarget?: Vector3;
}