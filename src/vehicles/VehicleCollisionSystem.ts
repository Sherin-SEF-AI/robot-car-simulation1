import { Vector3 } from 'three';
import { Vehicle } from './Vehicle';
import { PhysicsWorld, CollisionEvent } from '../physics/PhysicsWorld';

export interface VehicleCollisionData {
  vehicleA: Vehicle;
  vehicleB: Vehicle;
  collisionPoint: Vector3;
  relativeVelocity: Vector3;
  collisionForce: number;
  timestamp: number;
}

export interface CollisionAvoidanceConfig {
  enabled: boolean;
  detectionRadius: number;
  avoidanceForce: number;
  minimumSeparation: number;
  emergencyBrakeDistance: number;
  lateralAvoidanceStrength: number;
}

/**
 * Vehicle-to-vehicle collision detection and avoidance system
 */
export class VehicleCollisionSystem {
  private vehicles: Map<string, Vehicle> = new Map();
  private physicsWorld: PhysicsWorld;
  private config: CollisionAvoidanceConfig;
  private collisionCallbacks: Array<(data: VehicleCollisionData) => void> = [];
  private avoidanceEnabled: boolean = true;

  constructor(physicsWorld: PhysicsWorld, config: Partial<CollisionAvoidanceConfig> = {}) {
    this.physicsWorld = physicsWorld;
    this.config = {
      enabled: true,
      detectionRadius: 10.0,
      avoidanceForce: 5.0,
      minimumSeparation: 3.0,
      emergencyBrakeDistance: 2.0,
      lateralAvoidanceStrength: 0.8,
      ...config
    };

    this.setupCollisionDetection();
  }

  /**
   * Set up collision detection for vehicle-to-vehicle interactions
   */
  private setupCollisionDetection(): void {
    this.physicsWorld.onCollision((event: CollisionEvent) => {
      const vehicleA = this.findVehicleByBody(event.bodyA);
      const vehicleB = this.findVehicleByBody(event.bodyB);

      // Only handle vehicle-to-vehicle collisions
      if (vehicleA && vehicleB) {
        this.handleVehicleCollision(vehicleA, vehicleB, event);
      }
    });
  }

  /**
   * Find vehicle by physics body
   */
  private findVehicleByBody(body: any): Vehicle | null {
    for (const vehicle of this.vehicles.values()) {
      const vehiclePhysics = (vehicle as any).physics;
      if (vehiclePhysics && 
          (vehiclePhysics.getChassisBody() === body || 
           vehiclePhysics.getWheelBodies().includes(body))) {
        return vehicle;
      }
    }
    return null;
  }

  /**
   * Handle vehicle-to-vehicle collision
   */
  private handleVehicleCollision(vehicleA: Vehicle, vehicleB: Vehicle, event: CollisionEvent): void {
    const positionA = vehicleA.getPosition();
    const positionB = vehicleB.getPosition();
    const velocityA = vehicleA.getVelocity();
    const velocityB = vehicleB.getVelocity();

    // Calculate collision data
    const collisionPoint = new Vector3().addVectors(positionA, positionB).multiplyScalar(0.5);
    const relativeVelocity = new Vector3().subVectors(velocityA, velocityB);
    const collisionForce = relativeVelocity.length();

    const collisionData: VehicleCollisionData = {
      vehicleA,
      vehicleB,
      collisionPoint,
      relativeVelocity,
      collisionForce,
      timestamp: performance.now()
    };

    // Apply collision damage based on force
    const damageAmount = Math.min(0.3, collisionForce / 20);
    vehicleA.applyDamage(damageAmount);
    vehicleB.applyDamage(damageAmount);

    // Notify collision callbacks
    this.collisionCallbacks.forEach(callback => {
      try {
        callback(collisionData);
      } catch (error) {
        console.error('Error in vehicle collision callback:', error);
      }
    });
  }

  /**
   * Add a vehicle to the collision system
   */
  addVehicle(vehicle: Vehicle): void {
    this.vehicles.set(vehicle.getId(), vehicle);
  }

  /**
   * Remove a vehicle from the collision system
   */
  removeVehicle(vehicleId: string): void {
    this.vehicles.delete(vehicleId);
  }

  /**
   * Update collision avoidance for all vehicles
   */
  update(deltaTime: number): void {
    if (!this.config.enabled || !this.avoidanceEnabled) {
      return;
    }

    const vehicleArray = Array.from(this.vehicles.values());
    
    // Check each vehicle against all others
    for (let i = 0; i < vehicleArray.length; i++) {
      const vehicleA = vehicleArray[i];
      
      for (let j = i + 1; j < vehicleArray.length; j++) {
        const vehicleB = vehicleArray[j];
        this.updateVehiclePairAvoidance(vehicleA, vehicleB, deltaTime);
      }
    }
  }

  /**
   * Update collision avoidance between two vehicles
   */
  private updateVehiclePairAvoidance(vehicleA: Vehicle, vehicleB: Vehicle, deltaTime: number): void {
    const positionA = vehicleA.getPosition();
    const positionB = vehicleB.getPosition();
    const velocityA = vehicleA.getVelocity();
    const velocityB = vehicleB.getVelocity();

    const distance = positionA.distanceTo(positionB);
    
    // Skip if vehicles are too far apart
    if (distance > this.config.detectionRadius) {
      return;
    }

    // Calculate relative position and velocity
    const relativePosition = new Vector3().subVectors(positionB, positionA);
    const relativeVelocity = new Vector3().subVectors(velocityB, velocityA);

    // Predict future collision
    const timeToCollision = this.calculateTimeToCollision(
      relativePosition,
      relativeVelocity
    );

    if (timeToCollision > 0 && timeToCollision < 3.0) { // 3 second lookahead
      this.applyAvoidanceForces(vehicleA, vehicleB, relativePosition, timeToCollision, deltaTime);
    }
  }

  /**
   * Calculate time to collision between two vehicles
   */
  private calculateTimeToCollision(relativePosition: Vector3, relativeVelocity: Vector3): number {
    const closingSpeed = -relativeVelocity.dot(relativePosition.clone().normalize());
    
    if (closingSpeed <= 0) {
      return -1; // Vehicles are moving away from each other
    }

    const distance = relativePosition.length();
    return (distance - this.config.minimumSeparation) / closingSpeed;
  }

  /**
   * Apply avoidance forces to vehicles
   */
  private applyAvoidanceForces(
    vehicleA: Vehicle,
    vehicleB: Vehicle,
    relativePosition: Vector3,
    timeToCollision: number,
    deltaTime: number
  ): void {
    const urgency = Math.max(0, 1 - timeToCollision / 3.0); // 0 to 1 based on time to collision
    const distance = relativePosition.length();

    // Calculate avoidance direction (perpendicular to relative position)
    const avoidanceDirection = new Vector3(-relativePosition.z, 0, relativePosition.x).normalize();
    
    // Determine which direction each vehicle should avoid
    const velocityA = vehicleA.getVelocity();
    const velocityB = vehicleB.getVelocity();
    
    // Vehicle A avoids to the right, Vehicle B to the left (or vice versa based on approach angle)
    const approachAngle = velocityA.angleTo(relativePosition);
    const avoidanceDirectionA = approachAngle < Math.PI / 2 ? avoidanceDirection : avoidanceDirection.clone().negate();
    const avoidanceDirectionB = avoidanceDirectionA.clone().negate();

    // Apply steering adjustments
    const steeringAdjustmentA = this.calculateSteeringAdjustment(vehicleA, avoidanceDirectionA, urgency);
    const steeringAdjustmentB = this.calculateSteeringAdjustment(vehicleB, avoidanceDirectionB, urgency);

    // Apply emergency braking if very close
    let brakeAdjustmentA = 0;
    let brakeAdjustmentB = 0;
    
    if (distance < this.config.emergencyBrakeDistance) {
      const brakeUrgency = 1 - (distance / this.config.emergencyBrakeDistance);
      brakeAdjustmentA = brakeUrgency * 0.8; // 80% brake force
      brakeAdjustmentB = brakeUrgency * 0.8;
    }

    // Apply the adjustments to vehicle controls
    this.applyAvoidanceToVehicle(vehicleA, steeringAdjustmentA, brakeAdjustmentA);
    this.applyAvoidanceToVehicle(vehicleB, steeringAdjustmentB, brakeAdjustmentB);
  }

  /**
   * Calculate steering adjustment for avoidance
   */
  private calculateSteeringAdjustment(vehicle: Vehicle, avoidanceDirection: Vector3, urgency: number): number {
    const vehicleForward = new Vector3(0, 0, 1).applyQuaternion(vehicle.getRotation());
    const steeringAngle = vehicleForward.angleTo(avoidanceDirection);
    
    // Determine steering direction (left or right)
    const cross = new Vector3().crossVectors(vehicleForward, avoidanceDirection);
    const steeringDirection = cross.y > 0 ? 1 : -1;
    
    // Calculate steering magnitude based on angle and urgency
    const maxSteering = this.config.lateralAvoidanceStrength;
    const steeringMagnitude = Math.min(maxSteering, (steeringAngle / Math.PI) * urgency);
    
    return steeringDirection * steeringMagnitude;
  }

  /**
   * Apply avoidance adjustments to vehicle controls
   */
  private applyAvoidanceToVehicle(vehicle: Vehicle, steeringAdjustment: number, brakeAdjustment: number): void {
    // Get current vehicle telemetry to access control inputs
    const telemetry = vehicle.getTelemetry();
    
    // This would need to be integrated with the vehicle's control system
    // For now, we'll emit an event that the vehicle controller can listen to
    const avoidanceData = {
      vehicleId: vehicle.getId(),
      steeringAdjustment,
      brakeAdjustment,
      timestamp: performance.now()
    };

    // Emit avoidance event (would be handled by vehicle controller)
    if ((vehicle as any).onAvoidanceAdjustment) {
      (vehicle as any).onAvoidanceAdjustment(avoidanceData);
    }
  }

  /**
   * Enable or disable collision avoidance
   */
  setAvoidanceEnabled(enabled: boolean): void {
    this.avoidanceEnabled = enabled;
  }

  /**
   * Get collision avoidance status
   */
  isAvoidanceEnabled(): boolean {
    return this.avoidanceEnabled && this.config.enabled;
  }

  /**
   * Update collision avoidance configuration
   */
  updateConfig(newConfig: Partial<CollisionAvoidanceConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): CollisionAvoidanceConfig {
    return { ...this.config };
  }

  /**
   * Add collision callback
   */
  onCollision(callback: (data: VehicleCollisionData) => void): void {
    this.collisionCallbacks.push(callback);
  }

  /**
   * Remove collision callback
   */
  removeCollisionCallback(callback: (data: VehicleCollisionData) => void): void {
    const index = this.collisionCallbacks.indexOf(callback);
    if (index > -1) {
      this.collisionCallbacks.splice(index, 1);
    }
  }

  /**
   * Get collision statistics
   */
  getCollisionStats(): {
    totalVehicles: number;
    activeAvoidanceCount: number;
    averageDistance: number;
  } {
    const vehicleArray = Array.from(this.vehicles.values());
    let totalDistance = 0;
    let distanceCount = 0;
    let activeAvoidanceCount = 0;

    for (let i = 0; i < vehicleArray.length; i++) {
      for (let j = i + 1; j < vehicleArray.length; j++) {
        const distance = vehicleArray[i].getPosition().distanceTo(vehicleArray[j].getPosition());
        totalDistance += distance;
        distanceCount++;

        if (distance < this.config.detectionRadius) {
          activeAvoidanceCount++;
        }
      }
    }

    return {
      totalVehicles: vehicleArray.length,
      activeAvoidanceCount,
      averageDistance: distanceCount > 0 ? totalDistance / distanceCount : 0
    };
  }

  /**
   * Clear all vehicles
   */
  clear(): void {
    this.vehicles.clear();
  }

  /**
   * Dispose of the collision system
   */
  dispose(): void {
    this.vehicles.clear();
    this.collisionCallbacks = [];
  }
}