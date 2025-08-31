import { Vector3, Quaternion } from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { VehiclePhysics, VehiclePhysicsConfig, TireConfig, SuspensionConfig, VehicleState, DamageState } from './VehiclePhysics';
import { VehicleConstraints, ConstraintConfig, StabilityMetrics, ConstraintViolation } from './VehicleConstraints';
import { SensorArray, SensorArrayConfig, SensorFusionData } from './sensors';

export interface VehicleConfig {
  id: string;
  name: string;
  physics: VehiclePhysicsConfig;
  tires: TireConfig;
  suspension: SuspensionConfig;
  constraints: ConstraintConfig;
  sensors?: SensorArrayConfig;
  initialPosition?: Vector3;
  initialRotation?: Quaternion;
}

export interface VehicleControlInput {
  throttle: number; // 0-1
  brake: number; // 0-1
  steering: number; // -1 to 1
}

export interface VehicleTelemetry {
  state: VehicleState;
  stability: StabilityMetrics;
  violations: ConstraintViolation[];
  controlSystemStatus: {
    stabilityControl: boolean;
    tractionControl: boolean;
    abs: boolean;
  };
  performance: {
    powerOutput: number; // 0-1
    fuelConsumption: number; // L/100km (simulated)
    tireTemperature: number[]; // Celsius per wheel
    brakeTemperature: number[]; // Celsius per wheel
  };
  sensors?: SensorFusionData;
}

/**
 * Complete vehicle system integrating physics, constraints, and telemetry
 */
export class Vehicle {
  private config: VehicleConfig;
  private physics: VehiclePhysics;
  private constraints: VehicleConstraints;
  private physicsWorld: PhysicsWorld;
  private sensors: SensorArray | null = null;
  
  // Control state
  private rawInput: VehicleControlInput = { throttle: 0, brake: 0, steering: 0 };
  private processedInput: VehicleControlInput = { throttle: 0, brake: 0, steering: 0 };
  
  // Telemetry
  private telemetry: VehicleTelemetry;
  private lastTelemetryUpdate: number = 0;
  
  // Performance simulation
  private engineTemperature: number = 85; // Celsius
  private tireTemperatures: number[] = [25, 25, 25, 25]; // Celsius
  private brakeTemperatures: number[] = [25, 25, 25, 25]; // Celsius
  private fuelLevel: number = 1.0; // 0-1
  private totalDistance: number = 0;

  constructor(physicsWorld: PhysicsWorld, config: VehicleConfig) {
    this.physicsWorld = physicsWorld;
    this.config = config;
    
    // Initialize physics system
    this.physics = new VehiclePhysics(
      physicsWorld,
      config.physics,
      config.tires,
      config.suspension,
      config.initialPosition || new Vector3(0, 1, 0)
    );
    
    // Initialize constraint system
    this.constraints = new VehicleConstraints(this.physics, config.constraints);
    
    // Initialize sensor system if configured
    if (config.sensors) {
      this.sensors = new SensorArray(config.sensors);
      this.initializeSensors();
    }
    
    // Initialize telemetry
    this.initializeTelemetry();
    
    // Set up collision handling
    this.setupCollisionHandling();
  }

  /**
   * Initialize sensor system
   */
  private async initializeSensors(): Promise<void> {
    if (this.sensors) {
      try {
        await this.sensors.initialize();
      } catch (error) {
        console.error('Failed to initialize vehicle sensors:', error);
      }
    }
  }

  /**
   * Initialize telemetry data structure
   */
  private initializeTelemetry(): void {
    this.telemetry = {
      state: this.physics.getState(),
      stability: this.constraints.getStabilityMetrics(),
      violations: [],
      controlSystemStatus: this.constraints.getControlSystemStatus(),
      performance: {
        powerOutput: 0,
        fuelConsumption: 0,
        tireTemperature: [...this.tireTemperatures],
        brakeTemperature: [...this.brakeTemperatures]
      }
    };
  }

  /**
   * Set up collision event handling
   */
  private setupCollisionHandling(): void {
    this.physicsWorld.onCollision((event) => {
      const chassisBody = this.physics.getChassisBody();
      const wheelBodies = this.physics.getWheelBodies();
      
      // Check if this vehicle is involved in the collision
      const isChassisCollision = event.bodyA === chassisBody || event.bodyB === chassisBody;
      const isWheelCollision = wheelBodies.some(wheel => 
        event.bodyA === wheel || event.bodyB === wheel
      );
      
      if (isChassisCollision || isWheelCollision) {
        this.handleCollision(event);
      }
    });
  }

  /**
   * Handle collision events and apply damage
   */
  private handleCollision(event: any): void {
    // Calculate collision severity based on relative velocity
    const relativeVelocity = new Vector3().subVectors(
      event.bodyA.velocity as any,
      event.bodyB.velocity as any
    );
    const collisionSpeed = relativeVelocity.length();
    
    // Apply damage based on collision severity
    if (collisionSpeed > 5) { // Significant collision
      const damageAmount = Math.min(0.2, (collisionSpeed - 5) / 50); // Scale damage
      
      // Determine damage type based on collision location
      const chassisBody = this.physics.getChassisBody();
      if (event.bodyA === chassisBody || event.bodyB === chassisBody) {
        // Chassis collision - distribute damage
        this.physics.applyDamage(damageAmount);
      } else {
        // Wheel collision - primarily tire and suspension damage
        this.physics.applyDamage(damageAmount * 0.5, 'tireDamage');
        this.physics.applyDamage(damageAmount * 0.3, 'suspensionDamage');
      }
      
      // Update brake and tire temperatures due to impact
      this.brakeTemperatures = this.brakeTemperatures.map(temp => 
        Math.min(300, temp + collisionSpeed * 2)
      );
    }
  }

  /**
   * Set vehicle control inputs
   */
  setControls(input: VehicleControlInput): void {
    this.rawInput = {
      throttle: Math.max(0, Math.min(1, input.throttle)),
      brake: Math.max(0, Math.min(1, input.brake)),
      steering: Math.max(-1, Math.min(1, input.steering))
    };
  }

  /**
   * Update vehicle simulation
   */
  update(deltaTime: number): void {
    // Apply constraints to control inputs
    this.processedInput = this.constraints.applyConstraints(
      this.rawInput.throttle,
      this.rawInput.brake,
      this.rawInput.steering,
      deltaTime
    );
    
    // Update physics with processed inputs
    this.physics.setControls(
      this.processedInput.throttle,
      this.processedInput.brake,
      this.processedInput.steering
    );
    
    // Update physics simulation
    this.physics.update(deltaTime);
    
    // Update performance simulation
    this.updatePerformanceSimulation(deltaTime);
    
    // Update sensors
    this.updateSensors(deltaTime);
    
    // Update telemetry
    this.updateTelemetry();
  }

  /**
   * Update performance simulation (temperatures, fuel consumption, etc.)
   */
  private updatePerformanceSimulation(deltaTime: number): void {
    const state = this.physics.getState();
    const currentSpeed = state.speed;
    
    // Update engine temperature
    const targetEngineTemp = 85 + (this.processedInput.throttle * 30) + (state.damage.engineDamage * 20);
    this.engineTemperature += (targetEngineTemp - this.engineTemperature) * deltaTime * 0.1;
    
    // Update tire temperatures
    for (let i = 0; i < 4; i++) {
      const wheelLoad = 1.0; // Simplified - would use actual wheel load from physics
      const slipFactor = this.constraints.getStabilityMetrics().wheelSlipRatios[i];
      const targetTemp = 25 + (currentSpeed * 0.5) + (slipFactor * 50) + (Math.abs(this.processedInput.steering) * 10);
      
      this.tireTemperatures[i] += (targetTemp - this.tireTemperatures[i]) * deltaTime * 0.2;
      this.tireTemperatures[i] = Math.max(0, Math.min(150, this.tireTemperatures[i]));
    }
    
    // Update brake temperatures
    for (let i = 0; i < 4; i++) {
      const brakeHeat = this.processedInput.brake * currentSpeed * 2;
      const coolingRate = Math.max(1, currentSpeed * 0.1); // Air cooling
      
      this.brakeTemperatures[i] += brakeHeat * deltaTime;
      this.brakeTemperatures[i] -= coolingRate * deltaTime;
      this.brakeTemperatures[i] = Math.max(25, Math.min(500, this.brakeTemperatures[i]));
    }
    
    // Update fuel consumption (simplified)
    if (this.processedInput.throttle > 0) {
      const baseConsumption = 0.1; // L/100km base
      const throttleConsumption = this.processedInput.throttle * 0.3;
      const damageConsumption = state.damage.engineDamage * 0.2;
      const totalConsumption = (baseConsumption + throttleConsumption + damageConsumption) * deltaTime / 3600;
      
      this.fuelLevel = Math.max(0, this.fuelLevel - totalConsumption);
    }
    
    // Update total distance
    this.totalDistance += currentSpeed * deltaTime;
  }

  /**
   * Update sensor system
   */
  private updateSensors(deltaTime: number): void {
    if (this.sensors) {
      const state = this.physics.getState();
      this.sensors.update(
        state.position,
        state.rotation,
        state.velocity,
        deltaTime
      );
    }
  }

  /**
   * Update telemetry data
   */
  private updateTelemetry(): void {
    const currentTime = performance.now();
    
    this.telemetry.state = this.physics.getState();
    this.telemetry.stability = this.constraints.getStabilityMetrics();
    this.telemetry.violations = this.constraints.getViolations();
    this.telemetry.controlSystemStatus = this.constraints.getControlSystemStatus();
    
    this.telemetry.performance = {
      powerOutput: this.processedInput.throttle * (1 - this.telemetry.state.damage.engineDamage),
      fuelConsumption: this.calculateFuelConsumption(),
      tireTemperature: [...this.tireTemperatures],
      brakeTemperature: [...this.brakeTemperatures]
    };
    
    // Update sensor data in telemetry
    if (this.sensors) {
      this.telemetry.sensors = this.sensors.getFusionData();
    }
    
    this.lastTelemetryUpdate = currentTime;
  }

  /**
   * Calculate current fuel consumption rate
   */
  private calculateFuelConsumption(): number {
    const state = this.physics.getState();
    if (state.speed < 0.1) return 0;
    
    const baseConsumption = 8.0; // L/100km
    const throttleFactor = 1 + (this.processedInput.throttle * 2);
    const damageFactor = 1 + (state.damage.engineDamage * 0.5);
    const speedFactor = 1 + Math.max(0, (state.speed - 20) / 100); // Increased consumption at high speeds
    
    return baseConsumption * throttleFactor * damageFactor * speedFactor;
  }

  /**
   * Get current vehicle telemetry
   */
  getTelemetry(): VehicleTelemetry {
    return { ...this.telemetry };
  }

  /**
   * Get vehicle configuration
   */
  getConfig(): VehicleConfig {
    return { ...this.config };
  }

  /**
   * Get vehicle ID
   */
  getId(): string {
    return this.config.id;
  }

  /**
   * Get vehicle name
   */
  getName(): string {
    return this.config.name;
  }

  /**
   * Get current position
   */
  getPosition(): Vector3 {
    return this.physics.getState().position.clone();
  }

  /**
   * Get current rotation
   */
  getRotation(): Quaternion {
    return this.physics.getState().rotation.clone();
  }

  /**
   * Get current velocity
   */
  getVelocity(): Vector3 {
    return this.physics.getState().velocity.clone();
  }

  /**
   * Get current speed
   */
  getSpeed(): number {
    return this.physics.getState().speed;
  }

  /**
   * Get damage state
   */
  getDamageState(): DamageState {
    return this.physics.getDamageState();
  }

  /**
   * Apply damage to the vehicle
   */
  applyDamage(amount: number, type?: keyof DamageState): void {
    this.physics.applyDamage(amount, type);
  }

  /**
   * Repair vehicle damage
   */
  repair(amount: number, type?: keyof DamageState): void {
    this.physics.repairDamage(amount, type);
  }

  /**
   * Check if vehicle is functional
   */
  isFunctional(): boolean {
    const damage = this.physics.getDamageState();
    return damage.totalDamage < 0.8; // Vehicle becomes non-functional at 80% damage
  }

  /**
   * Check if vehicle needs maintenance
   */
  needsMaintenance(): boolean {
    const damage = this.physics.getDamageState();
    const maxTireTemp = Math.max(...this.tireTemperatures);
    const maxBrakeTemp = Math.max(...this.brakeTemperatures);
    
    return damage.totalDamage > 0.3 || 
           maxTireTemp > 100 || 
           maxBrakeTemp > 300 || 
           this.fuelLevel < 0.1;
  }

  /**
   * Get maintenance recommendations
   */
  getMaintenanceRecommendations(): string[] {
    const recommendations: string[] = [];
    const damage = this.physics.getDamageState();
    
    if (damage.engineDamage > 0.2) {
      recommendations.push('Engine service required');
    }
    if (damage.tireDamage > 0.3) {
      recommendations.push('Tire replacement recommended');
    }
    if (damage.suspensionDamage > 0.2) {
      recommendations.push('Suspension inspection needed');
    }
    if (damage.bodyDamage > 0.1) {
      recommendations.push('Body repair required');
    }
    if (Math.max(...this.tireTemperatures) > 100) {
      recommendations.push('Tire cooling required - reduce speed');
    }
    if (Math.max(...this.brakeTemperatures) > 300) {
      recommendations.push('Brake cooling required - avoid heavy braking');
    }
    if (this.fuelLevel < 0.1) {
      recommendations.push('Refuel required');
    }
    
    return recommendations;
  }

  /**
   * Reset vehicle to initial state
   */
  reset(): void {
    this.physics.reset(this.config.initialPosition || new Vector3(0, 1, 0));
    this.constraints.reset();
    
    // Reset control inputs
    this.rawInput = { throttle: 0, brake: 0, steering: 0 };
    this.processedInput = { throttle: 0, brake: 0, steering: 0 };
    
    // Reset performance simulation
    this.engineTemperature = 85;
    this.tireTemperatures = [25, 25, 25, 25];
    this.brakeTemperatures = [25, 25, 25, 25];
    this.fuelLevel = 1.0;
    this.totalDistance = 0;
    
    // Reset sensors
    if (this.sensors) {
      this.sensors.reset();
    }
    
    // Reset telemetry
    this.initializeTelemetry();
  }

  /**
   * Get sensor array
   */
  getSensors(): SensorArray | null {
    return this.sensors;
  }

  /**
   * Get sensor fusion data
   */
  getSensorFusionData(): SensorFusionData | null {
    return this.sensors ? this.sensors.getFusionData() : null;
  }

  /**
   * Check if vehicle has sensors
   */
  hasSensors(): boolean {
    return this.sensors !== null;
  }

  /**
   * Check if vehicle has a specific sensor type
   */
  hasSensorType(type: string): boolean {
    return this.sensors ? this.sensors.hasSensorType(type) : false;
  }

  /**
   * Get sensor diagnostics
   */
  getSensorDiagnostics() {
    return this.sensors ? this.sensors.getDiagnostics() : null;
  }

  /**
   * Dispose of vehicle and clean up resources
   */
  dispose(): void {
    if (this.sensors) {
      this.sensors.dispose();
    }
    this.physics.dispose();
  }
}