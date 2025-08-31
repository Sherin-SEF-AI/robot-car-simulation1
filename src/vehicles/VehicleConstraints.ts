import * as CANNON from 'cannon-es';
import { Vector3 } from 'three';
import { VehiclePhysics, VehicleState } from './VehiclePhysics';

export interface ConstraintConfig {
  maxSteeringRate: number; // rad/s
  maxAcceleration: number; // m/s²
  maxDeceleration: number; // m/s²
  maxLateralAcceleration: number; // m/s²
  maxSlope: number; // radians
  minGroundClearance: number; // meters
  maxWheelSlip: number; // 0-1
  stabilityControlEnabled: boolean;
  tractionControlEnabled: boolean;
  absEnabled: boolean;
}

export interface ConstraintViolation {
  type: string;
  severity: number; // 0-1
  description: string;
  timestamp: number;
}

export interface StabilityMetrics {
  lateralAcceleration: number;
  longitudinalAcceleration: number;
  yawRate: number;
  rollAngle: number;
  pitchAngle: number;
  wheelSlipRatios: number[];
  stabilityFactor: number; // 0-1, 1 = perfectly stable
}

/**
 * Vehicle constraint system for realistic movement limitations and stability control
 */
export class VehicleConstraints {
  private config: ConstraintConfig;
  private vehiclePhysics: VehiclePhysics;
  private violations: ConstraintViolation[] = [];
  private stabilityMetrics: StabilityMetrics;
  
  // Control system states
  private lastSteeringAngle: number = 0;
  private lastVelocity: Vector3 = new Vector3();
  private lastAngularVelocity: Vector3 = new Vector3();
  private lastUpdateTime: number = 0;
  
  // Stability control parameters
  private targetYawRate: number = 0;
  private yawRateError: number = 0;
  private stabilityControlActive: boolean = false;
  private tractionControlActive: boolean = false;
  private absActive: boolean = false;

  constructor(vehiclePhysics: VehiclePhysics, config: ConstraintConfig) {
    this.vehiclePhysics = vehiclePhysics;
    this.config = config;
    this.initializeStabilityMetrics();
  }

  /**
   * Initialize stability metrics
   */
  private initializeStabilityMetrics(): void {
    this.stabilityMetrics = {
      lateralAcceleration: 0,
      longitudinalAcceleration: 0,
      yawRate: 0,
      rollAngle: 0,
      pitchAngle: 0,
      wheelSlipRatios: [0, 0, 0, 0],
      stabilityFactor: 1
    };
  }

  /**
   * Apply constraints to vehicle controls and physics
   */
  applyConstraints(
    throttleInput: number,
    brakeInput: number,
    steeringInput: number,
    deltaTime: number
  ): { throttle: number; brake: number; steering: number } {
    const currentTime = performance.now();
    if (this.lastUpdateTime === 0) {
      this.lastUpdateTime = currentTime;
      return { throttle: throttleInput, brake: brakeInput, steering: steeringInput };
    }

    const vehicleState = this.vehiclePhysics.getState();
    
    // Update stability metrics
    this.updateStabilityMetrics(vehicleState, deltaTime);
    
    // Apply steering rate limiting
    const constrainedSteering = this.applySteeringRateLimit(steeringInput, deltaTime);
    
    // Apply acceleration/deceleration limits
    const constrainedThrottle = this.applyAccelerationLimits(throttleInput, vehicleState);
    
    // Apply stability control systems
    const stabilityAdjustments = this.applyStabilityControl(vehicleState, deltaTime);
    
    // Apply traction control
    const tractionAdjustments = this.applyTractionControl(constrainedThrottle, vehicleState);
    
    // Apply ABS
    const absAdjustments = this.applyABS(brakeInput, vehicleState);
    
    // Check for constraint violations
    this.checkConstraintViolations(vehicleState);
    
    this.lastUpdateTime = currentTime;
    
    // Ensure all outputs are properly clamped
    const finalThrottle = Math.max(0, Math.min(1, tractionAdjustments.throttle));
    const finalBrake = Math.max(0, Math.min(1, absAdjustments.brake));
    const finalSteering = Math.max(-1, Math.min(1, constrainedSteering + stabilityAdjustments.steeringCorrection));
    
    return {
      throttle: finalThrottle,
      brake: finalBrake,
      steering: finalSteering
    };
  }

  /**
   * Update stability metrics based on current vehicle state
   */
  private updateStabilityMetrics(vehicleState: VehicleState, deltaTime: number): void {
    // Calculate accelerations
    const currentVelocity = vehicleState.velocity;
    const velocityChange = new Vector3().subVectors(currentVelocity, this.lastVelocity);
    const acceleration = velocityChange.divideScalar(deltaTime);
    
    // Transform acceleration to vehicle coordinate system
    const vehicleRotation = vehicleState.rotation;
    const localAcceleration = acceleration.clone().applyQuaternion(vehicleRotation.clone().invert());
    
    this.stabilityMetrics.lateralAcceleration = localAcceleration.x;
    this.stabilityMetrics.longitudinalAcceleration = localAcceleration.z;
    
    // Calculate yaw rate
    const currentAngularVelocity = vehicleState.angularVelocity;
    this.stabilityMetrics.yawRate = currentAngularVelocity.y;
    
    // Calculate roll and pitch angles from rotation
    const euler = this.quaternionToEuler(vehicleState.rotation);
    this.stabilityMetrics.rollAngle = euler.x;
    this.stabilityMetrics.pitchAngle = euler.z;
    
    // Calculate wheel slip ratios (simplified)
    this.calculateWheelSlipRatios(vehicleState);
    
    // Calculate overall stability factor
    this.calculateStabilityFactor();
    
    // Update last values
    this.lastVelocity.copy(currentVelocity);
    this.lastAngularVelocity.copy(currentAngularVelocity);
  }

  /**
   * Apply steering rate limiting
   */
  private applySteeringRateLimit(steeringInput: number, deltaTime: number): number {
    const maxSteeringChange = this.config.maxSteeringRate * deltaTime;
    const steeringChange = steeringInput - this.lastSteeringAngle;
    
    const limitedChange = Math.max(-maxSteeringChange, Math.min(maxSteeringChange, steeringChange));
    const constrainedSteering = Math.max(-1, Math.min(1, this.lastSteeringAngle + limitedChange));
    
    this.lastSteeringAngle = constrainedSteering;
    
    return constrainedSteering;
  }

  /**
   * Apply acceleration and deceleration limits
   */
  private applyAccelerationLimits(throttleInput: number, vehicleState: VehicleState): number {
    const currentSpeed = vehicleState.speed;
    const longitudinalAccel = Math.abs(this.stabilityMetrics.longitudinalAcceleration);
    
    // Limit acceleration based on current acceleration
    if (longitudinalAccel > this.config.maxAcceleration) {
      return Math.max(0, throttleInput * 0.5); // Reduce throttle
    }
    
    // Limit acceleration on slopes
    const slopeAngle = Math.abs(this.stabilityMetrics.pitchAngle);
    if (slopeAngle > this.config.maxSlope) {
      const slopeFactor = Math.cos(slopeAngle);
      return throttleInput * slopeFactor;
    }
    
    return throttleInput;
  }

  /**
   * Apply electronic stability control (ESC)
   */
  private applyStabilityControl(vehicleState: VehicleState, deltaTime: number): { steeringCorrection: number } {
    if (!this.config.stabilityControlEnabled) {
      this.stabilityControlActive = false;
      return { steeringCorrection: 0 };
    }
    
    const currentSpeed = vehicleState.speed;
    const steeringAngle = vehicleState.steeringAngle;
    
    // Calculate target yaw rate based on steering input and speed
    if (currentSpeed > 1) { // Only apply at reasonable speeds
      const wheelbase = 2.5; // Approximate wheelbase
      this.targetYawRate = (currentSpeed * Math.tan(steeringAngle)) / wheelbase;
    } else {
      this.targetYawRate = 0;
    }
    
    // Calculate yaw rate error
    this.yawRateError = this.targetYawRate - this.stabilityMetrics.yawRate;
    
    // Determine if stability control should be active
    const yawRateThreshold = 0.5; // rad/s
    const lateralAccelThreshold = this.config.maxLateralAcceleration * 0.8;
    
    this.stabilityControlActive = 
      Math.abs(this.yawRateError) > yawRateThreshold ||
      Math.abs(this.stabilityMetrics.lateralAcceleration) > lateralAccelThreshold;
    
    if (this.stabilityControlActive) {
      // Calculate steering correction using PID-like control
      const kp = 0.3; // Proportional gain
      const steeringCorrection = -kp * this.yawRateError;
      
      // Add violation
      this.addViolation({
        type: 'stability_control_active',
        severity: Math.min(1, Math.abs(this.yawRateError) / yawRateThreshold),
        description: 'Electronic stability control is actively correcting vehicle dynamics',
        timestamp: performance.now()
      });
      
      return { steeringCorrection: Math.max(-0.2, Math.min(0.2, steeringCorrection)) };
    }
    
    return { steeringCorrection: 0 };
  }

  /**
   * Apply traction control system (TCS)
   */
  private applyTractionControl(throttleInput: number, vehicleState: VehicleState): { throttle: number } {
    if (!this.config.tractionControlEnabled) {
      this.tractionControlActive = false;
      return { throttle: throttleInput };
    }
    
    // Check for excessive wheel slip
    const maxSlipRatio = Math.max(...this.stabilityMetrics.wheelSlipRatios);
    
    this.tractionControlActive = maxSlipRatio > this.config.maxWheelSlip;
    
    if (this.tractionControlActive) {
      // Reduce throttle proportionally to slip amount
      const slipFactor = Math.max(0, 1 - (maxSlipRatio - this.config.maxWheelSlip) * 2);
      const adjustedThrottle = throttleInput * slipFactor;
      
      this.addViolation({
        type: 'traction_control_active',
        severity: maxSlipRatio,
        description: `Traction control reducing power due to wheel slip (${(maxSlipRatio * 100).toFixed(1)}%)`,
        timestamp: performance.now()
      });
      
      return { throttle: adjustedThrottle };
    }
    
    return { throttle: throttleInput };
  }

  /**
   * Apply anti-lock braking system (ABS)
   */
  private applyABS(brakeInput: number, vehicleState: VehicleState): { brake: number } {
    if (!this.config.absEnabled) {
      this.absActive = false;
      return { brake: brakeInput };
    }
    
    const currentSpeed = vehicleState.speed;
    
    // ABS only active above minimum speed
    if (currentSpeed < 2) {
      this.absActive = false;
      return { brake: brakeInput };
    }
    
    // Check for wheel lockup (simplified)
    const maxSlipRatio = Math.max(...this.stabilityMetrics.wheelSlipRatios);
    const lockupThreshold = 0.15; // 15% slip ratio threshold
    
    this.absActive = brakeInput > 0.3 && maxSlipRatio > lockupThreshold;
    
    if (this.absActive) {
      // Modulate brake pressure to prevent lockup
      const modulationFactor = Math.max(0.3, 1 - (maxSlipRatio - lockupThreshold) * 3);
      const adjustedBrake = brakeInput * modulationFactor;
      
      this.addViolation({
        type: 'abs_active',
        severity: maxSlipRatio,
        description: `ABS preventing wheel lockup (${(maxSlipRatio * 100).toFixed(1)}% slip)`,
        timestamp: performance.now()
      });
      
      return { brake: adjustedBrake };
    }
    
    return { brake: brakeInput };
  }

  /**
   * Calculate wheel slip ratios (simplified)
   */
  private calculateWheelSlipRatios(vehicleState: VehicleState): void {
    const wheelBodies = this.vehiclePhysics.getWheelBodies();
    const chassisVelocity = vehicleState.velocity.length();
    
    for (let i = 0; i < 4; i++) {
      const wheelVelocity = wheelBodies[i].velocity.length();
      
      if (chassisVelocity > 0.1) {
        this.stabilityMetrics.wheelSlipRatios[i] = Math.abs(wheelVelocity - chassisVelocity) / chassisVelocity;
      } else {
        this.stabilityMetrics.wheelSlipRatios[i] = 0;
      }
      
      // Limit to reasonable values
      this.stabilityMetrics.wheelSlipRatios[i] = Math.min(1, this.stabilityMetrics.wheelSlipRatios[i]);
    }
  }

  /**
   * Calculate overall stability factor
   */
  private calculateStabilityFactor(): void {
    const factors = [
      1 - Math.min(1, Math.abs(this.stabilityMetrics.lateralAcceleration) / this.config.maxLateralAcceleration),
      1 - Math.min(1, Math.abs(this.yawRateError) / 1.0),
      1 - Math.min(1, Math.abs(this.stabilityMetrics.rollAngle) / (Math.PI / 6)), // 30 degrees max
      1 - Math.min(1, Math.max(...this.stabilityMetrics.wheelSlipRatios) / this.config.maxWheelSlip)
    ];
    
    this.stabilityMetrics.stabilityFactor = factors.reduce((sum, factor) => sum + factor, 0) / factors.length;
  }

  /**
   * Check for constraint violations
   */
  private checkConstraintViolations(vehicleState: VehicleState): void {
    // Check lateral acceleration limit
    if (Math.abs(this.stabilityMetrics.lateralAcceleration) > this.config.maxLateralAcceleration) {
      this.addViolation({
        type: 'lateral_acceleration_exceeded',
        severity: Math.abs(this.stabilityMetrics.lateralAcceleration) / this.config.maxLateralAcceleration,
        description: `Lateral acceleration limit exceeded: ${this.stabilityMetrics.lateralAcceleration.toFixed(2)} m/s²`,
        timestamp: performance.now()
      });
    }
    
    // Check longitudinal acceleration limit
    if (Math.abs(this.stabilityMetrics.longitudinalAcceleration) > this.config.maxAcceleration) {
      this.addViolation({
        type: 'longitudinal_acceleration_exceeded',
        severity: Math.abs(this.stabilityMetrics.longitudinalAcceleration) / this.config.maxAcceleration,
        description: `Longitudinal acceleration limit exceeded: ${this.stabilityMetrics.longitudinalAcceleration.toFixed(2)} m/s²`,
        timestamp: performance.now()
      });
    }
    
    // Check slope limit
    if (Math.abs(this.stabilityMetrics.pitchAngle) > this.config.maxSlope) {
      this.addViolation({
        type: 'slope_limit_exceeded',
        severity: Math.abs(this.stabilityMetrics.pitchAngle) / this.config.maxSlope,
        description: `Maximum slope exceeded: ${(this.stabilityMetrics.pitchAngle * 180 / Math.PI).toFixed(1)}°`,
        timestamp: performance.now()
      });
    }
    
    // Clean up old violations (keep only last 100)
    if (this.violations.length > 100) {
      this.violations = this.violations.slice(-100);
    }
  }

  /**
   * Add a constraint violation
   */
  private addViolation(violation: ConstraintViolation): void {
    this.violations.push(violation);
  }

  /**
   * Convert quaternion to Euler angles
   */
  private quaternionToEuler(quaternion: any): { x: number; y: number; z: number } {
    const { x, y, z, w } = quaternion;
    
    // Roll (x-axis rotation)
    const sinr_cosp = 2 * (w * x + y * z);
    const cosr_cosp = 1 - 2 * (x * x + y * y);
    const roll = Math.atan2(sinr_cosp, cosr_cosp);
    
    // Pitch (y-axis rotation)
    const sinp = 2 * (w * y - z * x);
    const pitch = Math.abs(sinp) >= 1 ? Math.sign(sinp) * Math.PI / 2 : Math.asin(sinp);
    
    // Yaw (z-axis rotation)
    const siny_cosp = 2 * (w * z + x * y);
    const cosy_cosp = 1 - 2 * (y * y + z * z);
    const yaw = Math.atan2(siny_cosp, cosy_cosp);
    
    return { x: roll, y: yaw, z: pitch };
  }

  /**
   * Get current stability metrics
   */
  getStabilityMetrics(): StabilityMetrics {
    return { ...this.stabilityMetrics };
  }

  /**
   * Get recent constraint violations
   */
  getViolations(maxAge: number = 5000): ConstraintViolation[] {
    const currentTime = performance.now();
    return this.violations.filter(violation => currentTime - violation.timestamp < maxAge);
  }

  /**
   * Check if any stability control system is active
   */
  isStabilityControlActive(): boolean {
    return this.stabilityControlActive || this.tractionControlActive || this.absActive;
  }

  /**
   * Get status of individual control systems
   */
  getControlSystemStatus(): {
    stabilityControl: boolean;
    tractionControl: boolean;
    abs: boolean;
  } {
    return {
      stabilityControl: this.stabilityControlActive,
      tractionControl: this.tractionControlActive,
      abs: this.absActive
    };
  }

  /**
   * Update constraint configuration
   */
  updateConfig(newConfig: Partial<ConstraintConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Reset constraint system
   */
  reset(): void {
    this.violations = [];
    this.lastSteeringAngle = 0;
    this.lastVelocity.set(0, 0, 0);
    this.lastAngularVelocity.set(0, 0, 0);
    this.lastUpdateTime = 0;
    this.targetYawRate = 0;
    this.yawRateError = 0;
    this.stabilityControlActive = false;
    this.tractionControlActive = false;
    this.absActive = false;
    this.initializeStabilityMetrics();
  }
}