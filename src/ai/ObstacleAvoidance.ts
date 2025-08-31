import { Vector3 } from 'three';
import { DetectedObstacle } from './ObstacleDetection';

export interface AvoidanceForce {
  force: Vector3;
  priority: number;
  source: 'obstacle' | 'goal' | 'path' | 'emergency';
}

export interface CollisionPrediction {
  willCollide: boolean;
  timeToCollision: number;
  collisionPoint: Vector3;
  obstacle: DetectedObstacle;
  severity: 'low' | 'medium' | 'high';
}

export interface ObstacleAvoidanceConfig {
  maxAvoidanceForce: number;
  lookAheadTime: number;
  safetyMargin: number;
  emergencyBrakeDistance: number;
  potentialFieldStrength: number;
  goalAttractionStrength: number;
  pathFollowingStrength: number;
  maxSteeringAngle: number;
  emergencyBrakeThreshold: number;
}

export interface AvoidanceResult {
  steeringForce: Vector3;
  brakeForce: number;
  emergencyBrake: boolean;
  avoidanceActive: boolean;
  predictedCollisions: CollisionPrediction[];
}

export class ObstacleAvoidance {
  private config: ObstacleAvoidanceConfig;
  private lastAvoidanceTime: number = 0;
  private emergencyBrakeActive: boolean = false;
  private avoidanceHistory: Vector3[] = [];

  constructor(config: Partial<ObstacleAvoidanceConfig> = {}) {
    this.config = {
      maxAvoidanceForce: 10.0,
      lookAheadTime: 3.0,
      safetyMargin: 2.0,
      emergencyBrakeDistance: 5.0,
      potentialFieldStrength: 5.0,
      goalAttractionStrength: 2.0,
      pathFollowingStrength: 3.0,
      maxSteeringAngle: Math.PI / 4, // 45 degrees
      emergencyBrakeThreshold: 0.8,
      ...config
    };
  }

  /**
   * Calculate avoidance forces and steering commands
   */
  calculateAvoidance(
    vehiclePosition: Vector3,
    vehicleVelocity: Vector3,
    vehicleHeading: Vector3,
    obstacles: DetectedObstacle[],
    goalPosition?: Vector3,
    pathPoints?: Vector3[]
  ): AvoidanceResult {
    this.lastAvoidanceTime = Date.now();

    // Predict potential collisions
    const collisionPredictions = this.predictCollisions(
      vehiclePosition,
      vehicleVelocity,
      vehicleHeading,
      obstacles
    );

    // Calculate various forces
    const forces: AvoidanceForce[] = [];

    // Obstacle repulsion forces
    const obstacleForces = this.calculateObstacleRepulsion(
      vehiclePosition,
      vehicleVelocity,
      obstacles
    );
    forces.push(...obstacleForces);

    // Goal attraction force
    if (goalPosition) {
      const goalForce = this.calculateGoalAttraction(vehiclePosition, goalPosition);
      forces.push(goalForce);
    }

    // Path following force
    if (pathPoints && pathPoints.length > 0) {
      const pathForce = this.calculatePathFollowing(vehiclePosition, pathPoints);
      forces.push(pathForce);
    }

    // Combine forces using potential field method
    const combinedForce = this.combinePotentialFields(forces);

    // Check for emergency braking
    const emergencyBrake = this.shouldEmergencyBrake(collisionPredictions);
    const brakeForce = this.calculateBrakeForce(collisionPredictions, emergencyBrake);

    // Convert force to steering command
    const steeringForce = this.forceToSteering(combinedForce, vehicleHeading);

    // Update avoidance history for smoothing
    this.updateAvoidanceHistory(steeringForce);

    return {
      steeringForce: this.smoothSteering(steeringForce),
      brakeForce,
      emergencyBrake,
      avoidanceActive: forces.length > 0 || collisionPredictions.length > 0,
      predictedCollisions: collisionPredictions
    };
  }

  /**
   * Predict potential collisions with obstacles
   */
  private predictCollisions(
    vehiclePosition: Vector3,
    vehicleVelocity: Vector3,
    vehicleHeading: Vector3,
    obstacles: DetectedObstacle[]
  ): CollisionPrediction[] {
    const predictions: CollisionPrediction[] = [];
    const speed = vehicleVelocity.length();

    if (speed < 0.1) return predictions; // Not moving

    for (const obstacle of obstacles) {
      const relativePosition = obstacle.position.clone().sub(vehiclePosition);
      const distance = relativePosition.length();

      // Skip very distant obstacles (but be more generous)
      const maxLookAheadDistance = this.config.lookAheadTime * speed + 10.0; // Add extra buffer
      if (distance > maxLookAheadDistance) {
        continue;
      }

      // Calculate time to collision
      const relativeVelocity = vehicleVelocity.clone();
      if (obstacle.velocity) {
        relativeVelocity.sub(obstacle.velocity);
      }

      const timeToCollision = this.calculateTimeToCollision(
        vehiclePosition,
        relativeVelocity,
        obstacle
      );

      if (timeToCollision > 0 && timeToCollision <= this.config.lookAheadTime) {
        const collisionPoint = vehiclePosition.clone()
          .add(vehicleVelocity.clone().multiplyScalar(timeToCollision));

        const severity = this.assessCollisionSeverity(timeToCollision, distance, speed);

        predictions.push({
          willCollide: true,
          timeToCollision,
          collisionPoint,
          obstacle,
          severity
        });
      }
    }

    return predictions.sort((a, b) => a.timeToCollision - b.timeToCollision);
  }

  /**
   * Calculate time to collision with an obstacle
   */
  private calculateTimeToCollision(
    vehiclePosition: Vector3,
    relativeVelocity: Vector3,
    obstacle: DetectedObstacle
  ): number {
    const toObstacle = obstacle.position.clone().sub(vehiclePosition);
    const speed = relativeVelocity.length();

    if (speed < 0.01) return -1; // No relative motion

    // Project velocity onto direction to obstacle
    const velocityDirection = relativeVelocity.clone().normalize();
    const obstacleDirection = toObstacle.clone().normalize();
    
    const dot = velocityDirection.dot(obstacleDirection);
    if (dot <= 0) return -1; // Moving away from obstacle

    // Simple collision detection assuming spherical obstacles
    const obstacleRadius = Math.max(obstacle.size.x, obstacle.size.z) / 2 + this.config.safetyMargin;
    const distance = toObstacle.length();

    if (distance <= obstacleRadius) return 0; // Already colliding

    // Simplified collision time calculation
    // Time = (distance - obstacle radius) / relative speed
    const collisionDistance = Math.max(0, distance - obstacleRadius);
    return collisionDistance / speed;
  }

  /**
   * Calculate closest approach distance between vehicle and obstacle
   */
  private calculateClosestApproachDistance(
    vehiclePosition: Vector3,
    velocity: Vector3,
    obstaclePosition: Vector3
  ): number {
    const toObstacle = obstaclePosition.clone().sub(vehiclePosition);
    const velocityNorm = velocity.clone().normalize();
    
    // Project obstacle position onto velocity vector
    const projection = toObstacle.dot(velocityNorm);
    const closestPoint = vehiclePosition.clone().add(velocityNorm.multiplyScalar(projection));
    
    return closestPoint.distanceTo(obstaclePosition);
  }

  /**
   * Assess collision severity
   */
  private assessCollisionSeverity(
    timeToCollision: number,
    distance: number,
    speed: number
  ): 'low' | 'medium' | 'high' {
    const urgency = speed / Math.max(timeToCollision, 0.1);
    
    if (timeToCollision < 1.0 || urgency > 10.0) return 'high';
    if (timeToCollision < 2.0 || urgency > 5.0) return 'medium';
    return 'low';
  }

  /**
   * Calculate obstacle repulsion forces using potential fields
   */
  private calculateObstacleRepulsion(
    vehiclePosition: Vector3,
    vehicleVelocity: Vector3,
    obstacles: DetectedObstacle[]
  ): AvoidanceForce[] {
    const forces: AvoidanceForce[] = [];

    for (const obstacle of obstacles) {
      const toObstacle = obstacle.position.clone().sub(vehiclePosition);
      const distance = toObstacle.length();

      // Skip distant obstacles
      const influenceRadius = this.config.safetyMargin * 5; // Increased influence radius
      if (distance > influenceRadius) continue;

      // Calculate repulsion strength (inverse square law with minimum)
      const minDistance = 0.5; // Minimum distance to prevent division by zero
      const effectiveDistance = Math.max(distance, minDistance);
      const repulsionStrength = this.config.potentialFieldStrength / (effectiveDistance * effectiveDistance);

      // Direction away from obstacle
      const repulsionDirection = distance > 0.01 ? 
        toObstacle.clone().normalize().negate() : 
        new Vector3(1, 0, 0); // Default direction if too close

      // Adjust strength based on threat level and relative velocity
      let adjustedStrength = repulsionStrength;
      
      if (obstacle.threat === 'high') {
        adjustedStrength *= 3.0;
      } else if (obstacle.threat === 'medium') {
        adjustedStrength *= 2.0;
      }

      // Consider relative motion
      if (obstacle.velocity) {
        const relativeVelocity = vehicleVelocity.clone().sub(obstacle.velocity);
        const approachingSpeed = -relativeVelocity.dot(toObstacle.normalize());
        if (approachingSpeed > 0) {
          adjustedStrength *= (1.0 + approachingSpeed / 10.0);
        }
      }

      const force = repulsionDirection.multiplyScalar(adjustedStrength);
      
      forces.push({
        force,
        priority: obstacle.threat === 'high' ? 3 : obstacle.threat === 'medium' ? 2 : 1,
        source: 'obstacle'
      });
    }

    return forces;
  }

  /**
   * Calculate goal attraction force
   */
  private calculateGoalAttraction(
    vehiclePosition: Vector3,
    goalPosition: Vector3
  ): AvoidanceForce {
    const toGoal = goalPosition.clone().sub(vehiclePosition);
    const distance = toGoal.length();

    if (distance < 0.1) {
      return {
        force: new Vector3(),
        priority: 1,
        source: 'goal'
      };
    }

    const attractionDirection = toGoal.normalize();
    const attractionStrength = Math.min(
      this.config.goalAttractionStrength,
      this.config.goalAttractionStrength * distance / 10.0
    );

    return {
      force: attractionDirection.multiplyScalar(attractionStrength),
      priority: 1,
      source: 'goal'
    };
  }

  /**
   * Calculate path following force
   */
  private calculatePathFollowing(
    vehiclePosition: Vector3,
    pathPoints: Vector3[]
  ): AvoidanceForce {
    if (pathPoints.length === 0) {
      return {
        force: new Vector3(),
        priority: 1,
        source: 'path'
      };
    }

    // Find closest point on path
    let closestPoint = pathPoints[0];
    let closestDistance = vehiclePosition.distanceTo(closestPoint);
    let closestIndex = 0;

    for (let i = 1; i < pathPoints.length; i++) {
      const distance = vehiclePosition.distanceTo(pathPoints[i]);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestPoint = pathPoints[i];
        closestIndex = i;
      }
    }

    // Look ahead on the path
    const lookAheadIndex = Math.min(closestIndex + 2, pathPoints.length - 1);
    const targetPoint = pathPoints[lookAheadIndex];

    const toTarget = targetPoint.clone().sub(vehiclePosition);
    const distance = toTarget.length();

    if (distance < 0.1) {
      return {
        force: new Vector3(),
        priority: 2,
        source: 'path'
      };
    }

    const pathDirection = toTarget.normalize();
    const pathStrength = this.config.pathFollowingStrength;

    return {
      force: pathDirection.multiplyScalar(pathStrength),
      priority: 2,
      source: 'path'
    };
  }

  /**
   * Combine multiple forces using potential field method
   */
  private combinePotentialFields(forces: AvoidanceForce[]): Vector3 {
    if (forces.length === 0) return new Vector3();

    const combinedForce = new Vector3();

    for (const avoidanceForce of forces) {
      const weight = avoidanceForce.priority;
      combinedForce.add(avoidanceForce.force.clone().multiplyScalar(weight));
    }

    // Limit maximum force
    if (combinedForce.length() > this.config.maxAvoidanceForce) {
      combinedForce.normalize().multiplyScalar(this.config.maxAvoidanceForce);
    }

    return combinedForce;
  }

  /**
   * Check if emergency braking should be activated
   */
  private shouldEmergencyBrake(predictions: CollisionPrediction[]): boolean {
    for (const prediction of predictions) {
      if (prediction.severity === 'high' && 
          prediction.timeToCollision < this.config.emergencyBrakeThreshold) {
        return true;
      }
    }
    return false;
  }

  /**
   * Calculate brake force based on collision predictions
   */
  private calculateBrakeForce(
    predictions: CollisionPrediction[],
    emergencyBrake: boolean
  ): number {
    if (emergencyBrake) {
      this.emergencyBrakeActive = true;
      return 1.0; // Maximum brake force
    }

    this.emergencyBrakeActive = false;

    if (predictions.length === 0) return 0;

    // Calculate brake force based on most urgent collision
    const mostUrgent = predictions[0];
    const timeToCollision = mostUrgent.timeToCollision;

    if (timeToCollision > this.config.lookAheadTime) return 0;

    // Gradual braking based on time to collision
    const brakeIntensity = Math.max(0, 1.0 - timeToCollision / this.config.lookAheadTime);
    
    if (mostUrgent.severity === 'high') {
      return Math.min(1.0, brakeIntensity * 1.5);
    } else if (mostUrgent.severity === 'medium') {
      return Math.min(0.8, brakeIntensity * 1.2);
    } else {
      return Math.min(0.5, brakeIntensity);
    }
  }

  /**
   * Convert force vector to steering command
   */
  private forceToSteering(force: Vector3, vehicleHeading: Vector3): Vector3 {
    if (force.length() < 0.01) return new Vector3();

    // Project force onto horizontal plane
    const horizontalForce = new Vector3(force.x, 0, force.z);
    const forceStrength = horizontalForce.length();
    
    if (forceStrength < 0.01) return new Vector3();
    
    // Calculate steering angle relative to vehicle heading
    const forceDirection = horizontalForce.clone().normalize();
    const headingDirection = new Vector3(vehicleHeading.x, 0, vehicleHeading.z).normalize();
    
    // Cross product to determine left/right steering
    const cross = headingDirection.clone().cross(forceDirection);
    const steeringAngle = Math.asin(Math.max(-1, Math.min(1, cross.y)));
    
    // Limit steering angle
    const limitedAngle = Math.max(-this.config.maxSteeringAngle, 
                                 Math.min(this.config.maxSteeringAngle, steeringAngle));
    
    // Return steering force with magnitude preserved
    return new Vector3(limitedAngle * forceStrength, limitedAngle, forceStrength);
  }

  /**
   * Update avoidance history for smoothing
   */
  private updateAvoidanceHistory(steeringForce: Vector3): void {
    this.avoidanceHistory.push(steeringForce.clone());
    
    // Keep only recent history
    const maxHistoryLength = 5;
    if (this.avoidanceHistory.length > maxHistoryLength) {
      this.avoidanceHistory.shift();
    }
  }

  /**
   * Smooth steering commands using history
   */
  private smoothSteering(currentSteering: Vector3): Vector3 {
    if (this.avoidanceHistory.length === 0) return currentSteering;

    const smoothed = new Vector3();
    let totalWeight = 0;

    // Weighted average with more recent commands having higher weight
    for (let i = 0; i < this.avoidanceHistory.length; i++) {
      const weight = (i + 1) / this.avoidanceHistory.length;
      smoothed.add(this.avoidanceHistory[i].clone().multiplyScalar(weight));
      totalWeight += weight;
    }

    if (totalWeight > 0) {
      smoothed.divideScalar(totalWeight);
    }

    return smoothed;
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<ObstacleAvoidanceConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): ObstacleAvoidanceConfig {
    return { ...this.config };
  }

  /**
   * Check if emergency brake is currently active
   */
  isEmergencyBrakeActive(): boolean {
    return this.emergencyBrakeActive;
  }

  /**
   * Reset avoidance system state
   */
  reset(): void {
    this.emergencyBrakeActive = false;
    this.avoidanceHistory = [];
    this.lastAvoidanceTime = 0;
  }

  /**
   * Get avoidance system status
   */
  getStatus(): {
    emergencyBrakeActive: boolean;
    lastUpdateTime: number;
    historyLength: number;
  } {
    return {
      emergencyBrakeActive: this.emergencyBrakeActive,
      lastUpdateTime: this.lastAvoidanceTime,
      historyLength: this.avoidanceHistory.length
    };
  }
}