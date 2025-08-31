import { Vector3 } from 'three';

export enum ChallengeType {
  PARKING = 'parking',
  TIME_TRIAL = 'time_trial',
  OBSTACLE_COURSE = 'obstacle_course'
}

export enum ChallengeDifficulty {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard',
  EXPERT = 'expert'
}

export enum ChallengeStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

export interface ChallengeObjective {
  id: string;
  type: 'reach_position' | 'avoid_obstacles' | 'complete_time' | 'park_vehicle' | 'collect_item';
  description: string;
  position?: Vector3;
  radius?: number;
  timeLimit?: number;
  completed: boolean;
  required: boolean;
}

export interface ChallengeConfig {
  id: string;
  name: string;
  description: string;
  type: ChallengeType;
  difficulty: ChallengeDifficulty;
  objectives: ChallengeObjective[];
  environment: string;
  vehicleConfig?: any;
  timeLimit?: number;
  maxAttempts?: number;
  scoring: ScoringConfig;
  unlockRequirements?: string[];
}

export interface ScoringConfig {
  baseScore: number;
  timeBonus: boolean;
  damageePenalty: boolean;
  collisionPenalty: number;
  completionBonus: number;
  perfectRunBonus?: number;
}

export interface ChallengeResult {
  challengeId: string;
  playerId: string;
  score: number;
  completionTime: number;
  attempts: number;
  objectives: { [key: string]: boolean };
  collisions: number;
  damage: number;
  timestamp: number;
  replay?: string;
}

export interface ScenarioElement {
  id: string;
  type: 'obstacle' | 'checkpoint' | 'parking_spot' | 'traffic_light' | 'npc_vehicle';
  position: Vector3;
  rotation: Vector3;
  scale: Vector3;
  properties: { [key: string]: any };
}

export interface ScenarioConfig {
  id: string;
  name: string;
  description: string;
  environment: string;
  elements: ScenarioElement[];
  spawnPoints: Vector3[];
  boundaries?: {
    min: Vector3;
    max: Vector3;
  };
}

export interface LeaderboardEntry {
  playerId: string;
  playerName: string;
  score: number;
  completionTime: number;
  attempts: number;
  timestamp: number;
  challengeId: string;
}

export interface ChallengeProgress {
  challengeId: string;
  status: ChallengeStatus;
  bestScore: number;
  bestTime: number;
  attempts: number;
  lastAttempt: number;
  unlockedAt?: number;
}