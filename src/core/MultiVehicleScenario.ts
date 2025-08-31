import { Vector3, Quaternion } from 'three';
import { VehicleConfig } from '../vehicles/Vehicle';

export interface ScenarioVehicle {
  id: string;
  name: string;
  config: VehicleConfig;
  initialPosition: Vector3;
  initialRotation?: Quaternion;
  behavior?: 'manual' | 'autonomous' | 'scripted';
  script?: ScenarioAction[];
}

export interface ScenarioAction {
  type: 'move' | 'wait' | 'accelerate' | 'brake' | 'turn' | 'stop';
  duration?: number;
  target?: Vector3 | number;
  parameters?: { [key: string]: any };
}

export interface ScenarioObjective {
  id: string;
  type: 'reach_destination' | 'avoid_collision' | 'maintain_formation' | 'race' | 'parking';
  description: string;
  parameters: { [key: string]: any };
  completed: boolean;
  score?: number;
}

export interface ScenarioConfig {
  id: string;
  name: string;
  description: string;
  vehicles: ScenarioVehicle[];
  objectives: ScenarioObjective[];
  environment?: {
    weather?: string;
    timeOfDay?: string;
    obstacles?: Array<{
      position: Vector3;
      size: Vector3;
      type: string;
    }>;
  };
  duration?: number; // in seconds
  maxVehicles?: number;
}

export interface ScenarioResult {
  scenarioId: string;
  completed: boolean;
  score: number;
  duration: number;
  objectives: Array<{
    id: string;
    completed: boolean;
    score: number;
  }>;
  vehicleStats: Array<{
    vehicleId: string;
    distance: number;
    averageSpeed: number;
    collisions: number;
    damage: number;
  }>;
}

/**
 * Multi-vehicle scenario management system
 */
export class MultiVehicleScenario {
  private config: ScenarioConfig;
  private startTime: number = 0;
  private isRunning: boolean = false;
  private objectives: Map<string, ScenarioObjective> = new Map();
  private vehicleStats: Map<string, {
    startPosition: Vector3;
    totalDistance: number;
    totalTime: number;
    collisionCount: number;
    lastPosition: Vector3;
  }> = new Map();

  constructor(config: ScenarioConfig) {
    this.config = config;
    this.initializeObjectives();
  }

  /**
   * Initialize scenario objectives
   */
  private initializeObjectives(): void {
    this.config.objectives.forEach(objective => {
      this.objectives.set(objective.id, { ...objective });
    });
  }

  /**
   * Start the scenario
   */
  start(): void {
    if (this.isRunning) {
      console.warn('Scenario is already running');
      return;
    }

    this.startTime = performance.now();
    this.isRunning = true;
    
    // Initialize vehicle statistics
    this.config.vehicles.forEach(vehicle => {
      this.vehicleStats.set(vehicle.id, {
        startPosition: vehicle.initialPosition.clone(),
        totalDistance: 0,
        totalTime: 0,
        collisionCount: 0,
        lastPosition: vehicle.initialPosition.clone()
      });
    });

    console.log(`Scenario "${this.config.name}" started with ${this.config.vehicles.length} vehicles`);
  }

  /**
   * Stop the scenario
   */
  stop(): ScenarioResult {
    if (!this.isRunning) {
      console.warn('Scenario is not running');
      return this.createEmptyResult();
    }

    this.isRunning = false;
    const endTime = performance.now();
    const duration = (endTime - this.startTime) / 1000; // Convert to seconds

    return this.generateResult(duration);
  }

  /**
   * Update scenario state
   */
  update(deltaTime: number, vehicles: Map<string, any>): void {
    if (!this.isRunning) {
      return;
    }

    // Update vehicle statistics
    vehicles.forEach((vehicle, vehicleId) => {
      const stats = this.vehicleStats.get(vehicleId);
      if (stats) {
        const currentPosition = vehicle.getPosition();
        const distance = stats.lastPosition.distanceTo(currentPosition);
        
        stats.totalDistance += distance;
        stats.totalTime += deltaTime;
        stats.lastPosition = currentPosition.clone();
      }
    });

    // Update objectives
    this.updateObjectives(vehicles);

    // Check if scenario should end
    if (this.shouldEndScenario()) {
      this.stop();
    }
  }

  /**
   * Update objective completion status
   */
  private updateObjectives(vehicles: Map<string, any>): void {
    this.objectives.forEach((objective, objectiveId) => {
      if (objective.completed) {
        return; // Skip already completed objectives
      }

      switch (objective.type) {
        case 'reach_destination':
          this.checkReachDestinationObjective(objective, vehicles);
          break;
        case 'avoid_collision':
          this.checkAvoidCollisionObjective(objective, vehicles);
          break;
        case 'maintain_formation':
          this.checkMaintainFormationObjective(objective, vehicles);
          break;
        case 'race':
          this.checkRaceObjective(objective, vehicles);
          break;
        case 'parking':
          this.checkParkingObjective(objective, vehicles);
          break;
      }
    });
  }

  /**
   * Check reach destination objective
   */
  private checkReachDestinationObjective(objective: ScenarioObjective, vehicles: Map<string, any>): void {
    const targetPosition = new Vector3().fromArray(objective.parameters.targetPosition);
    const threshold = objective.parameters.threshold || 2.0;
    const vehicleId = objective.parameters.vehicleId;

    const vehicle = vehicles.get(vehicleId);
    if (vehicle) {
      const distance = vehicle.getPosition().distanceTo(targetPosition);
      if (distance <= threshold) {
        objective.completed = true;
        objective.score = Math.max(0, 100 - distance * 10);
      }
    }
  }

  /**
   * Check avoid collision objective
   */
  private checkAvoidCollisionObjective(objective: ScenarioObjective, vehicles: Map<string, any>): void {
    const maxCollisions = objective.parameters.maxCollisions || 0;
    let totalCollisions = 0;

    this.vehicleStats.forEach(stats => {
      totalCollisions += stats.collisionCount;
    });

    if (totalCollisions <= maxCollisions) {
      objective.completed = true;
      objective.score = Math.max(0, 100 - totalCollisions * 20);
    }
  }

  /**
   * Check maintain formation objective
   */
  private checkMaintainFormationObjective(objective: ScenarioObjective, vehicles: Map<string, any>): void {
    const vehicleIds = objective.parameters.vehicleIds as string[];
    const maxDistance = objective.parameters.maxDistance || 5.0;
    const duration = objective.parameters.duration || 30.0;

    if (vehicleIds.length < 2) return;

    // Check if vehicles are within formation distance
    let inFormation = true;
    const positions = vehicleIds.map(id => {
      const vehicle = vehicles.get(id);
      return vehicle ? vehicle.getPosition() : null;
    }).filter(pos => pos !== null);

    for (let i = 0; i < positions.length - 1; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const distance = positions[i].distanceTo(positions[j]);
        if (distance > maxDistance) {
          inFormation = false;
          break;
        }
      }
      if (!inFormation) break;
    }

    // Update formation time tracking
    if (!objective.parameters.formationStartTime && inFormation) {
      objective.parameters.formationStartTime = performance.now();
    } else if (!inFormation) {
      objective.parameters.formationStartTime = null;
    }

    // Check if formation has been maintained for required duration
    if (objective.parameters.formationStartTime) {
      const formationTime = (performance.now() - objective.parameters.formationStartTime) / 1000;
      if (formationTime >= duration) {
        objective.completed = true;
        objective.score = 100;
      }
    }
  }

  /**
   * Check race objective
   */
  private checkRaceObjective(objective: ScenarioObjective, vehicles: Map<string, any>): void {
    const finishLine = new Vector3().fromArray(objective.parameters.finishLine);
    const threshold = objective.parameters.threshold || 2.0;

    vehicles.forEach((vehicle, vehicleId) => {
      const distance = vehicle.getPosition().distanceTo(finishLine);
      if (distance <= threshold && !objective.parameters.winner) {
        objective.parameters.winner = vehicleId;
        objective.completed = true;
        objective.score = 100;
      }
    });
  }

  /**
   * Check parking objective
   */
  private checkParkingObjective(objective: ScenarioObjective, vehicles: Map<string, any>): void {
    const parkingSpot = new Vector3().fromArray(objective.parameters.parkingSpot);
    const vehicleId = objective.parameters.vehicleId;
    const threshold = objective.parameters.threshold || 1.0;
    const maxSpeed = objective.parameters.maxSpeed || 0.5;

    const vehicle = vehicles.get(vehicleId);
    if (vehicle) {
      const distance = vehicle.getPosition().distanceTo(parkingSpot);
      const speed = vehicle.getSpeed();

      if (distance <= threshold && speed <= maxSpeed) {
        objective.completed = true;
        objective.score = Math.max(0, 100 - distance * 50 - speed * 20);
      }
    }
  }

  /**
   * Check if scenario should end
   */
  private shouldEndScenario(): boolean {
    // End if all objectives are completed
    const allCompleted = Array.from(this.objectives.values()).every(obj => obj.completed);
    if (allCompleted) {
      return true;
    }

    // End if duration limit is reached
    if (this.config.duration) {
      const elapsed = (performance.now() - this.startTime) / 1000;
      if (elapsed >= this.config.duration) {
        return true;
      }
    }

    return false;
  }

  /**
   * Record vehicle collision
   */
  recordCollision(vehicleId: string): void {
    const stats = this.vehicleStats.get(vehicleId);
    if (stats) {
      stats.collisionCount++;
    }
  }

  /**
   * Generate scenario result
   */
  private generateResult(duration: number): ScenarioResult {
    const completedObjectives = Array.from(this.objectives.values()).filter(obj => obj.completed);
    const totalScore = completedObjectives.reduce((sum, obj) => sum + (obj.score || 0), 0);
    const maxPossibleScore = this.config.objectives.length * 100;
    const normalizedScore = maxPossibleScore > 0 ? (totalScore / maxPossibleScore) * 100 : 0;

    return {
      scenarioId: this.config.id,
      completed: completedObjectives.length === this.config.objectives.length,
      score: normalizedScore,
      duration,
      objectives: Array.from(this.objectives.values()).map(obj => ({
        id: obj.id,
        completed: obj.completed,
        score: obj.score || 0
      })),
      vehicleStats: Array.from(this.vehicleStats.entries()).map(([vehicleId, stats]) => ({
        vehicleId,
        distance: stats.totalDistance,
        averageSpeed: stats.totalTime > 0 ? stats.totalDistance / stats.totalTime : 0,
        collisions: stats.collisionCount,
        damage: 0 // Would need to get from vehicle
      }))
    };
  }

  /**
   * Create empty result for error cases
   */
  private createEmptyResult(): ScenarioResult {
    return {
      scenarioId: this.config.id,
      completed: false,
      score: 0,
      duration: 0,
      objectives: [],
      vehicleStats: []
    };
  }

  /**
   * Get scenario configuration
   */
  getConfig(): ScenarioConfig {
    return { ...this.config };
  }

  /**
   * Get current objectives status
   */
  getObjectives(): ScenarioObjective[] {
    return Array.from(this.objectives.values());
  }

  /**
   * Get scenario progress
   */
  getProgress(): {
    isRunning: boolean;
    elapsed: number;
    completedObjectives: number;
    totalObjectives: number;
    score: number;
  } {
    const elapsed = this.isRunning ? (performance.now() - this.startTime) / 1000 : 0;
    const completed = Array.from(this.objectives.values()).filter(obj => obj.completed);
    const totalScore = completed.reduce((sum, obj) => sum + (obj.score || 0), 0);

    return {
      isRunning: this.isRunning,
      elapsed,
      completedObjectives: completed.length,
      totalObjectives: this.config.objectives.length,
      score: totalScore
    };
  }

  /**
   * Check if scenario is running
   */
  isActive(): boolean {
    return this.isRunning;
  }
}

/**
 * Predefined scenario templates
 */
export class ScenarioTemplates {
  /**
   * Create a basic multi-vehicle driving scenario
   */
  static createBasicDriving(): ScenarioConfig {
    return {
      id: 'basic_driving',
      name: 'Basic Multi-Vehicle Driving',
      description: 'Multiple vehicles driving in the same environment with collision avoidance',
      vehicles: [
        {
          id: 'vehicle_1',
          name: 'Car 1',
          config: this.createStandardVehicleConfig('vehicle_1', 'Car 1'),
          initialPosition: new Vector3(-5, 1, 0),
          behavior: 'autonomous'
        },
        {
          id: 'vehicle_2',
          name: 'Car 2',
          config: this.createStandardVehicleConfig('vehicle_2', 'Car 2'),
          initialPosition: new Vector3(5, 1, 0),
          behavior: 'autonomous'
        }
      ],
      objectives: [
        {
          id: 'avoid_collisions',
          type: 'avoid_collision',
          description: 'Avoid collisions between vehicles',
          parameters: { maxCollisions: 0 },
          completed: false
        }
      ],
      duration: 60,
      maxVehicles: 5
    };
  }

  /**
   * Create a formation driving scenario
   */
  static createFormationDriving(): ScenarioConfig {
    return {
      id: 'formation_driving',
      name: 'Formation Driving',
      description: 'Vehicles must maintain formation while driving',
      vehicles: [
        {
          id: 'leader',
          name: 'Leader',
          config: this.createStandardVehicleConfig('leader', 'Leader'),
          initialPosition: new Vector3(0, 1, 0),
          behavior: 'autonomous'
        },
        {
          id: 'follower_1',
          name: 'Follower 1',
          config: this.createStandardVehicleConfig('follower_1', 'Follower 1'),
          initialPosition: new Vector3(-3, 1, -3),
          behavior: 'autonomous'
        },
        {
          id: 'follower_2',
          name: 'Follower 2',
          config: this.createStandardVehicleConfig('follower_2', 'Follower 2'),
          initialPosition: new Vector3(3, 1, -3),
          behavior: 'autonomous'
        }
      ],
      objectives: [
        {
          id: 'maintain_formation',
          type: 'maintain_formation',
          description: 'Maintain formation for 30 seconds',
          parameters: {
            vehicleIds: ['leader', 'follower_1', 'follower_2'],
            maxDistance: 5.0,
            duration: 30.0
          },
          completed: false
        }
      ],
      duration: 60,
      maxVehicles: 3
    };
  }

  /**
   * Create a parking scenario
   */
  static createParkingChallenge(): ScenarioConfig {
    return {
      id: 'parking_challenge',
      name: 'Multi-Vehicle Parking',
      description: 'Multiple vehicles must park in designated spots',
      vehicles: [
        {
          id: 'parker_1',
          name: 'Parker 1',
          config: this.createStandardVehicleConfig('parker_1', 'Parker 1'),
          initialPosition: new Vector3(-10, 1, 0),
          behavior: 'autonomous'
        },
        {
          id: 'parker_2',
          name: 'Parker 2',
          config: this.createStandardVehicleConfig('parker_2', 'Parker 2'),
          initialPosition: new Vector3(10, 1, 0),
          behavior: 'autonomous'
        }
      ],
      objectives: [
        {
          id: 'park_vehicle_1',
          type: 'parking',
          description: 'Park vehicle 1 in designated spot',
          parameters: {
            vehicleId: 'parker_1',
            parkingSpot: [-2, 1, 10],
            threshold: 1.0,
            maxSpeed: 0.5
          },
          completed: false
        },
        {
          id: 'park_vehicle_2',
          type: 'parking',
          description: 'Park vehicle 2 in designated spot',
          parameters: {
            vehicleId: 'parker_2',
            parkingSpot: [2, 1, 10],
            threshold: 1.0,
            maxSpeed: 0.5
          },
          completed: false
        }
      ],
      duration: 120,
      maxVehicles: 2
    };
  }

  /**
   * Create standard vehicle configuration
   */
  private static createStandardVehicleConfig(id: string, name: string): VehicleConfig {
    return {
      id,
      name,
      physics: {
        mass: 1200,
        maxSpeed: 30,
        acceleration: 8,
        brakeForce: 12,
        dragCoefficient: 0.3,
        downforce: 0.1,
        centerOfMass: { x: 0, y: -0.2, z: 0.2 }
      },
      tires: {
        frontTires: {
          radius: 0.3,
          width: 0.2,
          friction: 0.8,
          grip: 0.9,
          maxSteerAngle: Math.PI / 6
        },
        rearTires: {
          radius: 0.3,
          width: 0.2,
          friction: 0.8,
          grip: 0.9,
          maxSteerAngle: 0
        }
      },
      suspension: {
        stiffness: 100,
        damping: 10,
        restLength: 0.4,
        maxTravel: 0.2
      },
      constraints: {
        maxSpeed: 50,
        maxAcceleration: 15,
        maxBrakeForce: 20,
        maxSteerAngle: Math.PI / 4,
        stabilityControl: true,
        tractionControl: true,
        abs: true
      }
    };
  }
}