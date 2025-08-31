import { Vector3, Quaternion, Raycaster } from 'three';
import { BaseSensor } from './BaseSensor';
import { UltrasonicReading, UltrasonicConfig } from './types';

/**
 * Ultrasonic distance sensor simulation
 * Simulates realistic ultrasonic sensor behavior with beam pattern and noise
 */
export class UltrasonicSensor extends BaseSensor<UltrasonicReading, UltrasonicConfig> {
  private raycaster: Raycaster;
  private beamRays: Vector3[] = [];

  constructor(config: UltrasonicConfig) {
    super(config);
    this.raycaster = new Raycaster();
    this.generateBeamPattern();
  }

  /**
   * Initialize the ultrasonic sensor
   */
  async initialize(): Promise<void> {
    this.generateBeamPattern();
    this.isInitialized = true;
  }

  /**
   * Generate beam pattern for ultrasonic sensor
   * Creates multiple rays to simulate the cone-shaped beam
   */
  private generateBeamPattern(): void {
    this.beamRays = [];
    
    // Number of rays based on beam angle (more rays for wider beams)
    const rayCount = Math.max(5, Math.floor(this.config.beamAngle * 10));
    
    // Generate rays in a cone pattern
    for (let i = 0; i < rayCount; i++) {
      const angle = (i / (rayCount - 1) - 0.5) * this.config.beamAngle;
      const direction = new Vector3(
        Math.sin(angle),
        0,
        Math.cos(angle)
      ).normalize();
      
      this.beamRays.push(direction);
    }
  }

  /**
   * Update ultrasonic sensor reading
   */
  update(
    vehiclePosition: Vector3,
    vehicleRotation: Quaternion,
    vehicleVelocity: Vector3,
    deltaTime: number
  ): UltrasonicReading | null {
    const currentTime = performance.now();
    
    if (!this.shouldUpdate(currentTime)) {
      return this.lastReading;
    }

    const sensorWorldPosition = this.getWorldPosition(vehiclePosition, vehicleRotation);
    const sensorWorldRotation = this.getWorldRotation(vehicleRotation);

    // Perform distance measurement using multiple rays
    const distances = this.measureDistances(sensorWorldPosition, sensorWorldRotation);
    
    // Calculate the minimum distance (closest obstacle)
    const minDistance = Math.min(...distances.filter(d => d > 0));
    const isValidReading = minDistance < this.config.maxRange && minDistance > this.config.minRange;
    
    // Add noise to the measurement
    const noisyDistance = isValidReading ? 
      this.addNoise(minDistance, this.config.accuracy) : 
      this.config.maxRange;
    
    // Calculate confidence based on distance and environmental factors
    const confidence = this.calculateConfidence(
      minDistance,
      this.config.maxRange,
      this.getEnvironmentalFactors(vehiclePosition)
    );

    this.lastReading = {
      timestamp: currentTime,
      sensorId: this.config.id,
      sensorType: 'ultrasonic',
      isValid: isValidReading && confidence > 0.1,
      confidence,
      distance: Math.max(this.config.minRange, Math.min(this.config.maxRange, noisyDistance)),
      maxRange: this.config.maxRange,
      minRange: this.config.minRange,
      angle: this.config.beamAngle
    };

    this.lastUpdateTime = currentTime;
    return this.lastReading;
  }

  /**
   * Measure distances using raycasting for each beam ray
   */
  private measureDistances(position: Vector3, rotation: Quaternion): number[] {
    const distances: number[] = [];

    for (const rayDirection of this.beamRays) {
      // Transform ray direction to world space
      const worldDirection = rayDirection.clone();
      worldDirection.applyQuaternion(rotation);

      // Set up raycaster
      this.raycaster.set(position, worldDirection);
      this.raycaster.far = this.config.maxRange;
      this.raycaster.near = this.config.minRange;

      // Perform raycast (in a real implementation, this would intersect with the scene)
      // For now, we'll simulate obstacles at various distances
      const distance = this.simulateObstacleDetection(position, worldDirection);
      distances.push(distance);
    }

    return distances;
  }

  /**
   * Simulate obstacle detection (placeholder for actual scene intersection)
   * In a real implementation, this would use the physics world or scene graph
   */
  private simulateObstacleDetection(position: Vector3, direction: Vector3): number {
    // Simulate some obstacles at various distances
    // This is a placeholder - in reality, this would raycast against the scene
    
    // Simulate ground detection
    if (direction.y < -0.5) {
      const groundDistance = Math.abs(position.y / direction.y);
      if (groundDistance > this.config.minRange && groundDistance < this.config.maxRange) {
        return groundDistance;
      }
    }

    // Simulate random obstacles for testing
    const randomObstacle = Math.random();
    if (randomObstacle < 0.1) { // 10% chance of obstacle
      return this.config.minRange + Math.random() * (this.config.maxRange - this.config.minRange);
    }

    // No obstacle detected
    return this.config.maxRange + 1;
  }

  /**
   * Get environmental factors that affect sensor performance
   */
  private getEnvironmentalFactors(position: Vector3): { visibility: number; interference: number } {
    // Simulate environmental effects
    // In a real implementation, this would check weather, temperature, etc.
    
    let visibility = 1.0;
    let interference = 0.0;

    // Simulate weather effects (placeholder)
    const weatherFactor = 1.0; // Would be obtained from weather system
    visibility *= weatherFactor;

    // Simulate electromagnetic interference (placeholder)
    const emInterference = 0.0; // Would be calculated based on nearby electronics
    interference += emInterference;

    return { visibility, interference };
  }

  /**
   * Get the effective range of the sensor considering current conditions
   */
  getEffectiveRange(): number {
    const environmentalFactors = this.getEnvironmentalFactors(new Vector3());
    return this.config.maxRange * environmentalFactors.visibility * (1 - environmentalFactors.interference);
  }

  /**
   * Check if an obstacle is detected within a specific range
   */
  isObstacleDetected(maxDistance?: number): boolean {
    if (!this.lastReading || !this.lastReading.isValid) return false;
    
    const checkDistance = maxDistance || this.config.maxRange;
    return this.lastReading.distance < checkDistance;
  }

  /**
   * Get the angle to the detected obstacle
   */
  getObstacleAngle(): number | null {
    if (!this.lastReading || !this.lastReading.isValid) return null;
    
    // For ultrasonic sensors, we return the center beam angle
    // In a more sophisticated implementation, we could triangulate the exact angle
    return 0; // Center of beam
  }
}