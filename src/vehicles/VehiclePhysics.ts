import * as CANNON from 'cannon-es';
import { Vector3, Quaternion } from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld';

export interface VehiclePhysicsConfig {
  mass: number;
  maxSpeed: number;
  acceleration: number;
  brakeForce: number;
  steeringAngle: number;
  wheelBase: number;
  trackWidth: number;
  centerOfMassHeight: number;
  dragCoefficient: number;
  downforceCoefficient: number;
}

export interface TireConfig {
  radius: number;
  width: number;
  friction: number;
  grip: number;
  maxSlipAngle: number;
  corneringStiffness: number;
  loadSensitivity: number;
}

export interface SuspensionConfig {
  springConstant: number;
  damperConstant: number;
  restLength: number;
  maxCompression: number;
  maxExtension: number;
  antiRollBarStiffness: number;
}

export interface DamageState {
  engineDamage: number; // 0-1, affects max power
  suspensionDamage: number; // 0-1, affects handling
  tireDamage: number; // 0-1, affects grip
  bodyDamage: number; // 0-1, affects aerodynamics
  totalDamage: number; // 0-1, overall damage level
}

export interface VehicleState {
  position: Vector3;
  velocity: Vector3;
  acceleration: Vector3;
  angularVelocity: Vector3;
  rotation: Quaternion;
  wheelRotations: number[];
  steeringAngle: number;
  throttle: number;
  brake: number;
  speed: number;
  rpm: number;
  gear: number;
  damage: DamageState;
}

/**
 * Realistic vehicle physics system with advanced tire model, suspension, and damage simulation
 */
export class VehiclePhysics {
  private physicsWorld: PhysicsWorld;
  private config: VehiclePhysicsConfig;
  private tireConfig: TireConfig;
  private suspensionConfig: SuspensionConfig;
  
  // Physics bodies and constraints
  private chassisBody: CANNON.Body;
  private wheelBodies: CANNON.Body[] = [];
  private wheelConstraints: CANNON.PointToPointConstraint[] = [];
  private suspensionConstraints: CANNON.Spring[] = [];
  
  // Vehicle state
  private currentState: VehicleState;
  private damageState: DamageState;
  
  // Control inputs
  private throttleInput: number = 0;
  private brakeInput: number = 0;
  private steeringInput: number = 0;
  
  // Physics materials
  private chassisMaterial: CANNON.Material;
  private tireMaterial: CANNON.Material;
  
  // Performance tracking
  private lastUpdateTime: number = 0;
  private wheelSlipAngles: number[] = [0, 0, 0, 0];
  private wheelLoads: number[] = [0, 0, 0, 0];

  constructor(
    physicsWorld: PhysicsWorld,
    config: VehiclePhysicsConfig,
    tireConfig: TireConfig,
    suspensionConfig: SuspensionConfig,
    position: Vector3 = new Vector3(0, 1, 0)
  ) {
    this.physicsWorld = physicsWorld;
    this.config = config;
    this.tireConfig = tireConfig;
    this.suspensionConfig = suspensionConfig;
    
    this.initializeDamageState();
    this.initializeCurrentState();
    this.createMaterials();
    this.createChassisBody(position);
    this.createWheels();
    this.setupSuspension();
    this.setupConstraints();
  }

  /**
   * Initialize damage state to pristine condition
   */
  private initializeDamageState(): void {
    this.damageState = {
      engineDamage: 0,
      suspensionDamage: 0,
      tireDamage: 0,
      bodyDamage: 0,
      totalDamage: 0
    };
  }

  /**
   * Initialize current vehicle state
   */
  private initializeCurrentState(): void {
    this.currentState = {
      position: new Vector3(),
      velocity: new Vector3(),
      acceleration: new Vector3(),
      angularVelocity: new Vector3(),
      rotation: new Quaternion(),
      wheelRotations: [0, 0, 0, 0],
      steeringAngle: 0,
      throttle: 0,
      brake: 0,
      speed: 0,
      rpm: 0,
      gear: 1,
      damage: { ...this.damageState }
    };
  }

  /**
   * Create physics materials for chassis and tires
   */
  private createMaterials(): void {
    this.chassisMaterial = this.physicsWorld.createMaterial({
      name: 'chassis',
      friction: 0.3,
      restitution: 0.2,
      contactEquationStiffness: 1e8,
      contactEquationRelaxation: 3
    });

    this.tireMaterial = this.physicsWorld.createMaterial({
      name: 'tire',
      friction: this.tireConfig.friction,
      restitution: 0.1,
      contactEquationStiffness: 1e8,
      contactEquationRelaxation: 3
    });

    // Create contact material between tires and ground
    this.physicsWorld.createContactMaterial(
      this.tireMaterial,
      'ground', // Assuming ground material exists
      {
        friction: this.tireConfig.friction,
        restitution: 0.1,
        contactEquationStiffness: 1e8,
        contactEquationRelaxation: 3
      }
    );
  }

  /**
   * Create the main chassis body
   */
  private createChassisBody(position: Vector3): void {
    const chassisShape = new CANNON.Box(new CANNON.Vec3(2, 0.5, 1));
    this.chassisBody = new CANNON.Body({
      mass: this.config.mass,
      material: this.chassisMaterial
    });
    
    this.chassisBody.addShape(chassisShape);
    this.chassisBody.position.set(position.x, position.y, position.z);
    
    // Set center of mass offset
    const centerOfMassOffset = new CANNON.Vec3(0, -this.config.centerOfMassHeight, 0);
    this.chassisBody.shapeOffsets.push(centerOfMassOffset);
    
    this.physicsWorld.addBody(this.chassisBody);
    
    // Update initial state after adding to physics world
    this.updateVehicleState();
  }

  /**
   * Create wheel bodies
   */
  private createWheels(): void {
    const wheelShape = new CANNON.Cylinder(
      this.tireConfig.radius,
      this.tireConfig.radius,
      this.tireConfig.width,
      8
    );

    const wheelPositions = [
      { x: this.config.trackWidth / 2, y: 0, z: this.config.wheelBase / 2 },   // Front left
      { x: -this.config.trackWidth / 2, y: 0, z: this.config.wheelBase / 2 },  // Front right
      { x: this.config.trackWidth / 2, y: 0, z: -this.config.wheelBase / 2 },  // Rear left
      { x: -this.config.trackWidth / 2, y: 0, z: -this.config.wheelBase / 2 }  // Rear right
    ];

    for (let i = 0; i < 4; i++) {
      const wheelBody = new CANNON.Body({
        mass: this.config.mass * 0.05, // 5% of total mass per wheel
        material: this.tireMaterial
      });
      
      wheelBody.addShape(wheelShape);
      
      const chassisPos = this.chassisBody.position;
      wheelBody.position.set(
        chassisPos.x + wheelPositions[i].x,
        chassisPos.y + wheelPositions[i].y,
        chassisPos.z + wheelPositions[i].z
      );
      
      this.wheelBodies.push(wheelBody);
      this.physicsWorld.addBody(wheelBody);
    }
  }

  /**
   * Setup suspension system with springs and dampers
   */
  private setupSuspension(): void {
    for (let i = 0; i < 4; i++) {
      const spring = new CANNON.Spring(this.chassisBody, this.wheelBodies[i], {
        restLength: this.suspensionConfig.restLength,
        stiffness: this.suspensionConfig.springConstant,
        damping: this.suspensionConfig.damperConstant
      });
      
      this.suspensionConstraints.push(spring);
    }
  }

  /**
   * Setup wheel constraints and connections
   */
  private setupConstraints(): void {
    const wheelPositions = [
      new CANNON.Vec3(this.config.trackWidth / 2, 0, this.config.wheelBase / 2),
      new CANNON.Vec3(-this.config.trackWidth / 2, 0, this.config.wheelBase / 2),
      new CANNON.Vec3(this.config.trackWidth / 2, 0, -this.config.wheelBase / 2),
      new CANNON.Vec3(-this.config.trackWidth / 2, 0, -this.config.wheelBase / 2)
    ];

    for (let i = 0; i < 4; i++) {
      const constraint = new CANNON.PointToPointConstraint(
        this.chassisBody,
        wheelPositions[i],
        this.wheelBodies[i],
        new CANNON.Vec3(0, 0, 0)
      );
      
      this.wheelConstraints.push(constraint);
      this.physicsWorld.getWorld().addConstraint(constraint);
    }
  }

  /**
   * Set control inputs
   */
  setControls(throttle: number, brake: number, steering: number): void {
    this.throttleInput = Math.max(0, Math.min(1, throttle));
    this.brakeInput = Math.max(0, Math.min(1, brake));
    this.steeringInput = Math.max(-1, Math.min(1, steering));
    
    // Update state immediately to reflect new control inputs
    this.updateVehicleState();
  }

  /**
   * Update vehicle physics simulation
   */
  update(deltaTime: number): void {
    const currentTime = performance.now();
    if (this.lastUpdateTime === 0) {
      this.lastUpdateTime = currentTime;
      return;
    }

    this.updateVehicleState();
    this.calculateWheelLoads();
    this.calculateWheelSlip();
    this.applyTireForces();
    this.applySuspensionForces();
    this.applyAerodynamicForces();
    this.applyDamageEffects();
    this.updateWheelRotations(deltaTime);
    
    this.lastUpdateTime = currentTime;
  }

  /**
   * Update current vehicle state from physics bodies
   */
  private updateVehicleState(): void {
    // Update position and rotation
    this.currentState.position.set(
      this.chassisBody.position.x,
      this.chassisBody.position.y,
      this.chassisBody.position.z
    );
    this.currentState.rotation.set(
      this.chassisBody.quaternion.x,
      this.chassisBody.quaternion.y,
      this.chassisBody.quaternion.z,
      this.chassisBody.quaternion.w
    );
    
    // Update velocity and acceleration
    this.currentState.velocity.set(
      this.chassisBody.velocity.x,
      this.chassisBody.velocity.y,
      this.chassisBody.velocity.z
    );
    this.currentState.angularVelocity.set(
      this.chassisBody.angularVelocity.x,
      this.chassisBody.angularVelocity.y,
      this.chassisBody.angularVelocity.z
    );
    
    // Calculate speed
    this.currentState.speed = this.currentState.velocity.length();
    
    // Update control states - store the actual input values
    this.currentState.throttle = this.throttleInput;
    this.currentState.brake = this.brakeInput;
    this.currentState.steeringAngle = this.steeringInput * this.config.steeringAngle;
    
    // Calculate RPM (simplified)
    this.currentState.rpm = Math.min(8000, this.currentState.speed * 100 + this.throttleInput * 2000);
    
    // Update damage state
    this.currentState.damage = { ...this.damageState };
  }

  /**
   * Calculate wheel loads based on weight distribution and forces
   */
  private calculateWheelLoads(): void {
    const totalWeight = this.config.mass * 9.81;
    const acceleration = this.currentState.acceleration;
    
    // Base load distribution (50/50 front/rear, equal left/right)
    const baseLoadPerWheel = totalWeight / 4;
    
    // Longitudinal load transfer
    const longitudinalTransfer = (acceleration.z * this.config.mass * this.config.centerOfMassHeight) / this.config.wheelBase;
    
    // Lateral load transfer
    const lateralTransfer = (acceleration.x * this.config.mass * this.config.centerOfMassHeight) / this.config.trackWidth;
    
    // Apply load transfers
    this.wheelLoads[0] = baseLoadPerWheel - longitudinalTransfer / 2 - lateralTransfer / 2; // Front left
    this.wheelLoads[1] = baseLoadPerWheel - longitudinalTransfer / 2 + lateralTransfer / 2; // Front right
    this.wheelLoads[2] = baseLoadPerWheel + longitudinalTransfer / 2 - lateralTransfer / 2; // Rear left
    this.wheelLoads[3] = baseLoadPerWheel + longitudinalTransfer / 2 + lateralTransfer / 2; // Rear right
    
    // Ensure positive loads
    this.wheelLoads = this.wheelLoads.map(load => Math.max(0, load));
  }

  /**
   * Calculate wheel slip angles for tire physics
   */
  private calculateWheelSlip(): void {
    const chassisVelocity = this.currentState.velocity;
    const angularVelocity = this.currentState.angularVelocity;
    
    for (let i = 0; i < 4; i++) {
      const wheelVelocity = this.wheelBodies[i].velocity;
      const relativeVelocity = new Vector3().subVectors(wheelVelocity as any, chassisVelocity);
      
      // Calculate slip angle (simplified)
      const lateralVelocity = relativeVelocity.x;
      const longitudinalVelocity = Math.max(0.1, Math.abs(relativeVelocity.z));
      
      this.wheelSlipAngles[i] = Math.atan2(lateralVelocity, longitudinalVelocity);
      
      // Limit slip angle
      this.wheelSlipAngles[i] = Math.max(
        -this.tireConfig.maxSlipAngle,
        Math.min(this.tireConfig.maxSlipAngle, this.wheelSlipAngles[i])
      );
    }
  }

  /**
   * Apply tire forces based on slip angles and loads
   */
  private applyTireForces(): void {
    for (let i = 0; i < 4; i++) {
      const slipAngle = this.wheelSlipAngles[i];
      const wheelLoad = this.wheelLoads[i];
      const effectiveGrip = this.tireConfig.grip * (1 - this.damageState.tireDamage);
      
      // Calculate lateral force using simplified tire model
      const lateralForce = this.calculateTireForce(slipAngle, wheelLoad, effectiveGrip);
      
      // Apply steering to front wheels
      let steeringAngle = 0;
      if (i < 2) { // Front wheels
        steeringAngle = this.currentState.steeringAngle;
      }
      
      // Transform force to world coordinates
      const forceVector = new CANNON.Vec3(
        lateralForce * Math.cos(steeringAngle),
        0,
        lateralForce * Math.sin(steeringAngle)
      );
      
      // Apply force to wheel
      this.wheelBodies[i].applyForce(forceVector, this.wheelBodies[i].position);
      
      // Apply driving/braking force
      if (this.throttleInput > 0) {
        const driveForce = this.calculateDriveForce(i);
        const driveVector = new CANNON.Vec3(0, 0, driveForce);
        this.wheelBodies[i].applyForce(driveVector, this.wheelBodies[i].position);
      }
      
      if (this.brakeInput > 0) {
        const brakeForce = this.calculateBrakeForce(i);
        const brakeVector = new CANNON.Vec3(0, 0, -brakeForce);
        this.wheelBodies[i].applyForce(brakeVector, this.wheelBodies[i].position);
      }
    }
  }

  /**
   * Calculate tire force using simplified Pacejka tire model
   */
  private calculateTireForce(slipAngle: number, wheelLoad: number, grip: number): number {
    const corneringStiffness = this.tireConfig.corneringStiffness * grip;
    const loadSensitivity = this.tireConfig.loadSensitivity;
    
    // Simplified Pacejka formula
    const normalizedLoad = wheelLoad / (this.config.mass * 9.81 / 4);
    const loadFactor = Math.pow(normalizedLoad, loadSensitivity);
    
    return corneringStiffness * Math.sin(slipAngle) * loadFactor;
  }

  /**
   * Calculate drive force for a wheel
   */
  private calculateDriveForce(wheelIndex: number): number {
    const maxForce = this.config.acceleration * this.config.mass / 4;
    const engineEfficiency = 1 - this.damageState.engineDamage;
    const speedFactor = Math.max(0, 1 - this.currentState.speed / this.config.maxSpeed);
    
    return maxForce * this.throttleInput * engineEfficiency * speedFactor;
  }

  /**
   * Calculate brake force for a wheel
   */
  private calculateBrakeForce(wheelIndex: number): number {
    const maxBrakeForce = this.config.brakeForce / 4;
    const currentSpeed = this.currentState.speed;
    
    // Reduce brake force at low speeds to prevent oscillation
    const speedFactor = Math.min(1, currentSpeed / 2);
    
    return maxBrakeForce * this.brakeInput * speedFactor;
  }

  /**
   * Apply suspension forces
   */
  private applySuspensionForces(): void {
    for (let i = 0; i < 4; i++) {
      const spring = this.suspensionConstraints[i];
      const damageMultiplier = 1 - this.damageState.suspensionDamage;
      
      // Apply spring force (this is handled by Cannon.js Spring class)
      // We just need to update the spring properties based on damage
      spring.stiffness = this.suspensionConfig.springConstant * damageMultiplier;
      spring.damping = this.suspensionConfig.damperConstant * damageMultiplier;
    }
  }

  /**
   * Apply aerodynamic forces (drag and downforce)
   */
  private applyAerodynamicForces(): void {
    const velocity = this.currentState.velocity;
    const speed = velocity.length();
    
    if (speed < 0.1) return;
    
    const airDensity = 1.225; // kg/m³ at sea level
    const frontalArea = 2.5; // m² (approximate)
    const effectiveDragCoeff = this.config.dragCoefficient * (1 + this.damageState.bodyDamage);
    
    // Drag force
    const dragMagnitude = 0.5 * airDensity * frontalArea * effectiveDragCoeff * speed * speed;
    const dragDirection = velocity.clone().normalize().multiplyScalar(-1);
    const dragForce = dragDirection.multiplyScalar(dragMagnitude);
    
    this.chassisBody.applyForce(
      new CANNON.Vec3(dragForce.x, dragForce.y, dragForce.z),
      this.chassisBody.position
    );
    
    // Downforce
    const downforceMagnitude = 0.5 * airDensity * frontalArea * this.config.downforceCoefficient * speed * speed;
    const downforce = new CANNON.Vec3(0, -downforceMagnitude, 0);
    
    this.chassisBody.applyForce(downforce, this.chassisBody.position);
  }

  /**
   * Apply damage effects to vehicle performance
   */
  private applyDamageEffects(): void {
    // Damage effects are already applied in individual force calculations
    // This method can be used for additional damage-related behaviors
    
    // Update total damage
    this.damageState.totalDamage = (
      this.damageState.engineDamage +
      this.damageState.suspensionDamage +
      this.damageState.tireDamage +
      this.damageState.bodyDamage
    ) / 4;
  }

  /**
   * Update wheel rotations based on vehicle movement
   */
  private updateWheelRotations(deltaTime: number): void {
    for (let i = 0; i < 4; i++) {
      const wheelSpeed = this.wheelBodies[i].velocity.length();
      const rotationSpeed = wheelSpeed / this.tireConfig.radius;
      
      this.currentState.wheelRotations[i] += rotationSpeed * deltaTime;
      this.currentState.wheelRotations[i] %= Math.PI * 2;
    }
  }

  /**
   * Apply damage to the vehicle
   */
  applyDamage(damageAmount: number, damageType: keyof DamageState = 'totalDamage'): void {
    if (damageType === 'totalDamage') {
      // Distribute damage across all systems
      const distributedDamage = damageAmount / 4;
      this.damageState.engineDamage = Math.min(1, this.damageState.engineDamage + distributedDamage);
      this.damageState.suspensionDamage = Math.min(1, this.damageState.suspensionDamage + distributedDamage);
      this.damageState.tireDamage = Math.min(1, this.damageState.tireDamage + distributedDamage);
      this.damageState.bodyDamage = Math.min(1, this.damageState.bodyDamage + distributedDamage);
    } else {
      this.damageState[damageType] = Math.min(1, this.damageState[damageType] + damageAmount);
    }
    
    this.updateTotalDamage();
  }

  /**
   * Repair damage to the vehicle
   */
  repairDamage(repairAmount: number, damageType?: keyof DamageState): void {
    if (damageType) {
      this.damageState[damageType] = Math.max(0, this.damageState[damageType] - repairAmount);
    } else {
      // Repair all damage types
      this.damageState.engineDamage = Math.max(0, this.damageState.engineDamage - repairAmount);
      this.damageState.suspensionDamage = Math.max(0, this.damageState.suspensionDamage - repairAmount);
      this.damageState.tireDamage = Math.max(0, this.damageState.tireDamage - repairAmount);
      this.damageState.bodyDamage = Math.max(0, this.damageState.bodyDamage - repairAmount);
    }
    
    this.updateTotalDamage();
  }

  /**
   * Update total damage calculation
   */
  private updateTotalDamage(): void {
    this.damageState.totalDamage = Math.max(
      this.damageState.engineDamage,
      this.damageState.suspensionDamage,
      this.damageState.tireDamage,
      this.damageState.bodyDamage,
      (this.damageState.engineDamage +
       this.damageState.suspensionDamage +
       this.damageState.tireDamage +
       this.damageState.bodyDamage) / 4
    );
  }

  /**
   * Get current vehicle state
   */
  getState(): VehicleState {
    return { ...this.currentState };
  }

  /**
   * Get current damage state
   */
  getDamageState(): DamageState {
    return { ...this.damageState };
  }

  /**
   * Get chassis body for external access
   */
  getChassisBody(): CANNON.Body {
    return this.chassisBody;
  }

  /**
   * Get wheel bodies for external access
   */
  getWheelBodies(): CANNON.Body[] {
    return [...this.wheelBodies];
  }

  /**
   * Reset vehicle to initial state
   */
  reset(position: Vector3 = new Vector3(0, 1, 0)): void {
    // Reset physics bodies
    this.chassisBody.position.set(position.x, position.y, position.z);
    this.chassisBody.velocity.set(0, 0, 0);
    this.chassisBody.angularVelocity.set(0, 0, 0);
    this.chassisBody.quaternion.set(0, 0, 0, 1);
    
    // Reset wheels
    const wheelPositions = [
      { x: this.config.trackWidth / 2, y: 0, z: this.config.wheelBase / 2 },
      { x: -this.config.trackWidth / 2, y: 0, z: this.config.wheelBase / 2 },
      { x: this.config.trackWidth / 2, y: 0, z: -this.config.wheelBase / 2 },
      { x: -this.config.trackWidth / 2, y: 0, z: -this.config.wheelBase / 2 }
    ];
    
    for (let i = 0; i < 4; i++) {
      this.wheelBodies[i].position.set(
        position.x + wheelPositions[i].x,
        position.y + wheelPositions[i].y,
        position.z + wheelPositions[i].z
      );
      this.wheelBodies[i].velocity.set(0, 0, 0);
      this.wheelBodies[i].angularVelocity.set(0, 0, 0);
      this.wheelBodies[i].quaternion.set(0, 0, 0, 1);
    }
    
    // Reset control inputs
    this.throttleInput = 0;
    this.brakeInput = 0;
    this.steeringInput = 0;
    
    // Reset damage
    this.initializeDamageState();
    this.initializeCurrentState();
    
    // Update state immediately after reset
    this.updateVehicleState();
  }

  /**
   * Dispose of the vehicle physics and clean up resources
   */
  dispose(): void {
    // Remove constraints
    this.wheelConstraints.forEach(constraint => {
      this.physicsWorld.getWorld().removeConstraint(constraint);
    });
    
    // Remove bodies
    this.physicsWorld.removeBody(this.chassisBody);
    this.wheelBodies.forEach(body => {
      this.physicsWorld.removeBody(body);
    });
    
    // Clear arrays
    this.wheelBodies = [];
    this.wheelConstraints = [];
    this.suspensionConstraints = [];
  }
}