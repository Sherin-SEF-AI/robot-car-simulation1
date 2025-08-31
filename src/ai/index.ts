export { PathPlanning } from './PathPlanning';
export { WaypointSystem } from './WaypointSystem';
export { ObstacleDetection } from './ObstacleDetection';
export { ObstacleAvoidance } from './ObstacleAvoidance';
export { PathVisualization } from './PathVisualization';
export { AutonomousBehaviorTree, BehaviorNode, SelectorNode, SequenceNode } from './BehaviorTree';
export { ComputerVision } from './ComputerVision';
export { MachineLearningAdapter } from './MachineLearningAdapter';

export type {
  PathNode,
  RoadNetwork,
  RoadEdge,
  Waypoint,
  PathPlanningResult,
  ObstacleInfo,
  PathVisualization as PathVisualizationData
} from './types';

export type { DetectedObstacle, ObstacleDetectionConfig } from './ObstacleDetection';
export type { 
  ObstacleAvoidanceConfig, 
  AvoidanceResult, 
  CollisionPrediction, 
  AvoidanceForce 
} from './ObstacleAvoidance';
export type { WaypointSystemConfig } from './WaypointSystem';
export type { VisualizationConfig } from './PathVisualization';
export type {
  BehaviorContext,
  BehaviorOutput,
  TrafficSign,
  LaneInfo,
  NodeStatus
} from './BehaviorTree';
export type {
  ComputerVisionConfig,
  DetectedLane,
  DetectedObject,
  VisionProcessingResult,
  DebugVisualization,
  BehaviorAdaptation
} from './ComputerVision';
export type {
  LearningPattern,
  AdaptationRule,
  AdaptationContext
} from './MachineLearningAdapter';