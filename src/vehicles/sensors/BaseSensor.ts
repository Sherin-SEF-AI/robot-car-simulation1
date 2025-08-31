import { Vector3, Quaternion } from 'three';
import { SensorReading, SensorConfig } from './types';

/**
 * Base class for all vehicle sensors
 */
export abstract class BaseSensor<TReading extends SensorReading, TConfig extends SensorConfig> {
  protected config: TConfig;
  protected lastReading: TReading | null = null;
  protected lastUpdateTime: number = 0;
  protected isInitialized: boolean = false;

  constructor(config: TConfig) {
    this.config = { ...config };
  }

  /**
   * Initialize the sensor
   */
  abstract initialize(): Promise<void>;

  /**
   * Update sensor and generate new reading
   */
  abstract update(
    vehiclePosition: Vector3,
    vehicleRotation: Quaternion,
    vehicleVelocity: Vector3,
    deltaTime: number
  ): TReading | null;

  /**
   * Get the latest sensor reading
   */
  getReading(): TReading | null {
    return this.lastReading ? { ...this.lastReading } : null;
  }

  /**
   * Get sensor configuration
   */
  getConfig(): TConfig {
    return { ...this.config };
  }

  /**
   * Update sensor configuration
   */
  updateConfig(config: Partial<TConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Check if sensor should update based on update rate
   */
  protected shouldUpdate(currentTime: number): boolean {
    if (!this.config.enabled) return false;
    
    const updateInterval = 1000 / this.config.updateRate; // ms
    return currentTime - this.lastUpdateTime >= updateInterval;
  }

  /**
   * Get world position of sensor
   */
  protected getWorldPosition(vehiclePosition: Vector3, vehicleRotation: Quaternion): Vector3 {
    const sensorWorldPosition = this.config.position.clone();
    sensorWorldPosition.applyQuaternion(vehicleRotation);
    sensorWorldPosition.add(vehiclePosition);
    return sensorWorldPosition;
  }

  /**
   * Get world rotation of sensor
   */
  protected getWorldRotation(vehicleRotation: Quaternion): Quaternion {
    const sensorWorldRotation = vehicleRotation.clone();
    sensorWorldRotation.multiply(this.config.rotation);
    return sensorWorldRotation;
  }

  /**
   * Add noise to a value based on standard deviation
   */
  protected addNoise(value: number, standardDeviation: number): number {
    if (standardDeviation <= 0) return value;
    
    // Box-Muller transform for Gaussian noise
    const u1 = Math.random();
    const u2 = Math.random();
    const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    
    return value + (z0 * standardDeviation);
  }

  /**
   * Add noise to a Vector3 based on standard deviation
   */
  protected addNoiseToVector3(vector: Vector3, standardDeviation: number): Vector3 {
    return new Vector3(
      this.addNoise(vector.x, standardDeviation),
      this.addNoise(vector.y, standardDeviation),
      this.addNoise(vector.z, standardDeviation)
    );
  }

  /**
   * Calculate confidence based on various factors
   */
  protected calculateConfidence(
    distance: number,
    maxRange: number,
    environmentalFactors: { visibility: number; interference: number } = { visibility: 1, interference: 0 }
  ): number {
    // Base confidence decreases with distance
    const distanceConfidence = Math.max(0, 1 - (distance / maxRange));
    
    // Environmental factors
    const environmentalConfidence = environmentalFactors.visibility * (1 - environmentalFactors.interference);
    
    // Combined confidence
    return Math.max(0, Math.min(1, distanceConfidence * environmentalConfidence));
  }

  /**
   * Check if sensor is enabled and initialized
   */
  isActive(): boolean {
    return this.config.enabled && this.isInitialized;
  }

  /**
   * Enable or disable the sensor
   */
  setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
  }

  /**
   * Get sensor ID
   */
  getId(): string {
    return this.config.id;
  }

  /**
   * Get sensor type
   */
  getType(): string {
    return this.config.type;
  }

  /**
   * Dispose of sensor resources
   */
  dispose(): void {
    this.lastReading = null;
    this.isInitialized = false;
  }
}