import { Vector3, Quaternion } from 'three';
import { BaseSensor } from './BaseSensor';
import { GPSReading, GPSConfig } from './types';

/**
 * GPS sensor simulation with realistic accuracy and noise characteristics
 */
export class GPSSensor extends BaseSensor<GPSReading, GPSConfig> {
  private lastKnownPosition: Vector3 = new Vector3();
  private positionHistory: Array<{ position: Vector3; timestamp: number }> = [];
  private satelliteCount: number = 8;
  private dilutionOfPrecision: number = 1.0;

  constructor(config: GPSConfig) {
    super(config);
  }

  /**
   * Initialize the GPS sensor
   */
  async initialize(): Promise<void> {
    this.satelliteCount = this.simulateInitialSatelliteAcquisition();
    this.dilutionOfPrecision = this.calculateDOP();
    this.isInitialized = true;
  }

  /**
   * Update GPS sensor reading
   */
  update(
    vehiclePosition: Vector3,
    vehicleRotation: Quaternion,
    vehicleVelocity: Vector3,
    deltaTime: number
  ): GPSReading | null {
    const currentTime = performance.now();
    
    if (!this.shouldUpdate(currentTime)) {
      return this.lastReading;
    }

    // Update satellite tracking
    this.updateSatelliteTracking(deltaTime);
    
    // Get sensor world position
    const sensorWorldPosition = this.getWorldPosition(vehiclePosition, vehicleRotation);
    
    // Calculate GPS accuracy based on satellite count and environmental factors
    const currentAccuracy = this.calculateCurrentAccuracy(sensorWorldPosition);
    
    // Add GPS noise if enabled
    let gpsPosition = sensorWorldPosition.clone();
    if (this.config.enableNoise) {
      gpsPosition = this.addGPSNoise(gpsPosition, currentAccuracy);
    }
    
    // Calculate heading from velocity
    const heading = this.calculateHeading(vehicleVelocity, vehicleRotation);
    
    // Calculate speed
    const speed = vehicleVelocity.length();
    
    // Update position history for velocity calculation
    this.updatePositionHistory(gpsPosition, currentTime);
    
    // Calculate confidence based on satellite count and DOP
    const confidence = this.calculateGPSConfidence();
    
    this.lastReading = {
      timestamp: currentTime,
      sensorId: this.config.id,
      sensorType: 'gps',
      isValid: this.satelliteCount >= 4 && confidence > 0.1,
      confidence,
      position: gpsPosition,
      accuracy: currentAccuracy,
      altitude: gpsPosition.y, // Assuming Y is up
      heading,
      speed,
      satelliteCount: this.satelliteCount
    };

    this.lastKnownPosition = gpsPosition.clone();
    this.lastUpdateTime = currentTime;
    return this.lastReading;
  }

  /**
   * Simulate initial satellite acquisition
   */
  private simulateInitialSatelliteAcquisition(): number {
    // Simulate realistic satellite acquisition (4-12 satellites typical)
    return Math.floor(4 + Math.random() * 8);
  }

  /**
   * Update satellite tracking simulation
   */
  private updateSatelliteTracking(deltaTime: number): void {
    // Simulate satellite visibility changes over time
    const changeChance = deltaTime * 0.001; // Small chance per second
    
    if (Math.random() < changeChance) {
      // Randomly gain or lose a satellite
      const change = Math.random() < 0.6 ? 1 : -1; // 60% chance to gain
      this.satelliteCount = Math.max(3, Math.min(12, this.satelliteCount + change));
      
      // Recalculate DOP when satellite constellation changes
      this.dilutionOfPrecision = this.calculateDOP();
    }
  }

  /**
   * Calculate Dilution of Precision (DOP) based on satellite count
   */
  private calculateDOP(): number {
    // Simplified DOP calculation based on satellite count
    // Real DOP depends on satellite geometry
    if (this.satelliteCount < 4) return 10.0; // Poor geometry
    if (this.satelliteCount < 6) return 3.0;  // Adequate
    if (this.satelliteCount < 8) return 2.0;  // Good
    return 1.5; // Excellent
  }

  /**
   * Calculate current GPS accuracy
   */
  private calculateCurrentAccuracy(position: Vector3): number {
    let accuracy = this.config.accuracy;
    
    // Factor in DOP
    accuracy *= this.dilutionOfPrecision;
    
    // Environmental factors
    const environmentalFactors = this.getEnvironmentalFactors(position);
    accuracy *= (2.0 - environmentalFactors.visibility); // Worse accuracy with poor visibility
    accuracy *= (1.0 + environmentalFactors.interference); // Worse accuracy with interference
    
    return Math.max(0.5, accuracy); // Minimum 0.5m accuracy
  }

  /**
   * Add realistic GPS noise to position
   */
  private addGPSNoise(position: Vector3, accuracy: number): Vector3 {
    // GPS noise is typically larger in horizontal plane than vertical
    const horizontalNoise = accuracy;
    const verticalNoise = accuracy * 1.5; // Vertical accuracy is typically worse
    
    return new Vector3(
      this.addNoise(position.x, horizontalNoise),
      this.addNoise(position.y, verticalNoise),
      this.addNoise(position.z, horizontalNoise)
    );
  }

  /**
   * Calculate heading from velocity and rotation
   */
  private calculateHeading(velocity: Vector3, rotation: Quaternion): number {
    if (velocity.length() < 0.1) {
      // If not moving, use vehicle orientation
      const forward = new Vector3(0, 0, 1);
      forward.applyQuaternion(rotation);
      return Math.atan2(forward.x, forward.z);
    } else {
      // Use velocity direction
      const normalizedVelocity = velocity.clone().normalize();
      return Math.atan2(normalizedVelocity.x, normalizedVelocity.z);
    }
  }

  /**
   * Update position history for velocity calculations
   */
  private updatePositionHistory(position: Vector3, timestamp: number): void {
    this.positionHistory.push({ position: position.clone(), timestamp });
    
    // Keep only recent history (last 5 seconds)
    const cutoffTime = timestamp - 5000;
    this.positionHistory = this.positionHistory.filter(entry => entry.timestamp > cutoffTime);
  }

  /**
   * Calculate GPS confidence based on satellite count and DOP
   */
  private calculateGPSConfidence(): number {
    if (this.satelliteCount < 4) return 0.0; // No fix possible
    
    // Base confidence from satellite count
    const satelliteConfidence = Math.min(1.0, (this.satelliteCount - 3) / 6);
    
    // Factor in DOP (lower DOP = higher confidence)
    const dopConfidence = Math.max(0.1, 1.0 / this.dilutionOfPrecision);
    
    return satelliteConfidence * dopConfidence;
  }

  /**
   * Get environmental factors affecting GPS performance
   */
  private getEnvironmentalFactors(position: Vector3): { visibility: number; interference: number } {
    let visibility = 1.0;
    let interference = 0.0;

    // Simulate atmospheric conditions
    // In reality, this would consider ionospheric conditions, weather, etc.
    
    // Simulate multipath effects in urban environments (placeholder)
    const urbanFactor = 1.0; // Would be calculated based on nearby buildings
    visibility *= urbanFactor;
    
    // Simulate electromagnetic interference
    const emiFactor = 0.0; // Would be calculated based on nearby electronics
    interference += emiFactor;

    return { visibility, interference };
  }

  /**
   * Get current satellite count
   */
  getSatelliteCount(): number {
    return this.satelliteCount;
  }

  /**
   * Get current dilution of precision
   */
  getDOP(): number {
    return this.dilutionOfPrecision;
  }

  /**
   * Check if GPS has a valid fix
   */
  hasValidFix(): boolean {
    return this.satelliteCount >= 4 && this.lastReading?.isValid === true;
  }

  /**
   * Get GPS accuracy in meters
   */
  getCurrentAccuracy(): number {
    return this.lastReading?.accuracy || this.config.accuracy;
  }

  /**
   * Calculate distance traveled since last reading
   */
  getDistanceTraveled(): number {
    if (this.positionHistory.length < 2) return 0;
    
    const latest = this.positionHistory[this.positionHistory.length - 1];
    const previous = this.positionHistory[this.positionHistory.length - 2];
    
    return latest.position.distanceTo(previous.position);
  }

  /**
   * Calculate average speed over recent history
   */
  getAverageSpeed(timeWindow: number = 2000): number {
    const currentTime = performance.now();
    const cutoffTime = currentTime - timeWindow;
    
    const recentHistory = this.positionHistory.filter(entry => entry.timestamp > cutoffTime);
    
    if (recentHistory.length < 2) return 0;
    
    const oldest = recentHistory[0];
    const newest = recentHistory[recentHistory.length - 1];
    
    const distance = newest.position.distanceTo(oldest.position);
    const time = (newest.timestamp - oldest.timestamp) / 1000; // Convert to seconds
    
    return time > 0 ? distance / time : 0;
  }
}