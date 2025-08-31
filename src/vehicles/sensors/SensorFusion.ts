import { Vector3 } from 'three';
import { SensorReading, SensorFusionData, UltrasonicReading, GPSReading, CameraReading, DetectedObject } from './types';

/**
 * Sensor fusion system that combines data from multiple sensors
 * to provide more accurate and reliable information
 */
export class SensorFusion {
  private readings: Map<string, SensorReading> = new Map();
  private fusionHistory: SensorFusionData[] = [];
  private maxHistorySize: number = 100;
  
  // Fusion parameters
  private positionWeights = {
    gps: 0.7,
    ultrasonic: 0.2,
    camera: 0.1
  };
  
  private velocityWeights = {
    gps: 0.8,
    imu: 0.2 // Placeholder for future IMU sensor
  };

  constructor() {}

  /**
   * Add a sensor reading to the fusion system
   */
  addReading(reading: SensorReading): void {
    this.readings.set(reading.sensorId, reading);
  }

  /**
   * Perform sensor fusion and generate combined data
   */
  fuse(vehiclePosition: Vector3, vehicleVelocity: Vector3): SensorFusionData {
    const timestamp = performance.now();
    
    // Fuse position data
    const fusedPosition = this.fusePosition(vehiclePosition);
    const positionConfidence = this.calculatePositionConfidence();
    
    // Fuse velocity data
    const fusedVelocity = this.fuseVelocity(vehicleVelocity);
    const velocityConfidence = this.calculateVelocityConfidence();
    
    // Combine obstacle data from all sensors
    const nearestObstacles = this.fuseObstacleData();
    
    // Combine detected objects from camera sensors
    const detectedObjects = this.fuseDetectedObjects();
    
    // Get environmental data
    const environmentData = this.getEnvironmentalData();
    
    const fusionData: SensorFusionData = {
      timestamp,
      position: fusedPosition,
      positionConfidence,
      velocity: fusedVelocity,
      velocityConfidence,
      nearestObstacles,
      detectedObjects,
      environmentData
    };
    
    // Add to history
    this.addToHistory(fusionData);
    
    return fusionData;
  }

  /**
   * Fuse position data from multiple sensors
   */
  private fusePosition(vehiclePosition: Vector3): Vector3 {
    const positions: Array<{ position: Vector3; weight: number; confidence: number }> = [];
    
    // Add GPS position if available
    const gpsReadings = this.getReadingsByType('gps') as GPSReading[];
    for (const gps of gpsReadings) {
      if (gps.isValid) {
        positions.push({
          position: gps.position,
          weight: this.positionWeights.gps,
          confidence: gps.confidence
        });
      }
    }
    
    // Add vehicle's physics position as fallback
    positions.push({
      position: vehiclePosition,
      weight: 0.5,
      confidence: 0.8
    });
    
    // Weighted average of positions
    if (positions.length === 0) return vehiclePosition;
    
    const fusedPosition = new Vector3();
    let totalWeight = 0;
    
    for (const pos of positions) {
      const effectiveWeight = pos.weight * pos.confidence;
      fusedPosition.add(pos.position.clone().multiplyScalar(effectiveWeight));
      totalWeight += effectiveWeight;
    }
    
    if (totalWeight > 0) {
      fusedPosition.divideScalar(totalWeight);
    }
    
    return fusedPosition;
  }

  /**
   * Calculate confidence in the fused position
   */
  private calculatePositionConfidence(): number {
    const gpsReadings = this.getReadingsByType('gps') as GPSReading[];
    
    if (gpsReadings.length === 0) return 0.5; // Medium confidence without GPS
    
    // Use the best GPS reading confidence
    const bestGPS = gpsReadings.reduce((best, current) => 
      current.confidence > best.confidence ? current : best
    );
    
    return Math.min(1.0, bestGPS.confidence * 1.2); // Boost confidence slightly for fusion
  }

  /**
   * Fuse velocity data from multiple sensors
   */
  private fuseVelocity(vehicleVelocity: Vector3): Vector3 {
    const velocities: Array<{ velocity: Vector3; weight: number; confidence: number }> = [];
    
    // Add GPS velocity if available
    const gpsReadings = this.getReadingsByType('gps') as GPSReading[];
    for (const gps of gpsReadings) {
      if (gps.isValid && gps.speed > 0.1) {
        // Convert GPS speed and heading to velocity vector
        const gpsVelocity = new Vector3(
          Math.sin(gps.heading) * gps.speed,
          0,
          Math.cos(gps.heading) * gps.speed
        );
        
        velocities.push({
          velocity: gpsVelocity,
          weight: this.velocityWeights.gps,
          confidence: gps.confidence
        });
      }
    }
    
    // Add vehicle's physics velocity
    velocities.push({
      velocity: vehicleVelocity,
      weight: 0.6,
      confidence: 0.9
    });
    
    // Weighted average of velocities
    if (velocities.length === 0) return vehicleVelocity;
    
    const fusedVelocity = new Vector3();
    let totalWeight = 0;
    
    for (const vel of velocities) {
      const effectiveWeight = vel.weight * vel.confidence;
      fusedVelocity.add(vel.velocity.clone().multiplyScalar(effectiveWeight));
      totalWeight += effectiveWeight;
    }
    
    if (totalWeight > 0) {
      fusedVelocity.divideScalar(totalWeight);
    }
    
    return fusedVelocity;
  }

  /**
   * Calculate confidence in the fused velocity
   */
  private calculateVelocityConfidence(): number {
    const gpsReadings = this.getReadingsByType('gps') as GPSReading[];
    
    if (gpsReadings.length === 0) return 0.8; // Good confidence from physics
    
    const validGPS = gpsReadings.filter(gps => gps.isValid && gps.speed > 0.1);
    if (validGPS.length === 0) return 0.8;
    
    const avgConfidence = validGPS.reduce((sum, gps) => sum + gps.confidence, 0) / validGPS.length;
    return Math.min(1.0, avgConfidence * 1.1);
  }

  /**
   * Fuse obstacle data from ultrasonic and camera sensors
   */
  private fuseObstacleData(): Array<{ distance: number; angle: number; confidence: number; sensorSource: string }> {
    const obstacles: Array<{ distance: number; angle: number; confidence: number; sensorSource: string }> = [];
    
    // Add ultrasonic sensor data
    const ultrasonicReadings = this.getReadingsByType('ultrasonic') as UltrasonicReading[];
    for (const ultrasonic of ultrasonicReadings) {
      if (ultrasonic.isValid && ultrasonic.distance < ultrasonic.maxRange) {
        obstacles.push({
          distance: ultrasonic.distance,
          angle: ultrasonic.angle,
          confidence: ultrasonic.confidence,
          sensorSource: ultrasonic.sensorId
        });
      }
    }
    
    // Add camera sensor obstacle data
    const cameraReadings = this.getReadingsByType('camera') as CameraReading[];
    for (const camera of cameraReadings) {
      if (camera.isValid) {
        for (const obj of camera.detectedObjects) {
          if (obj.type === 'obstacle' || obj.type === 'vehicle') {
            // Convert relative position to distance and angle
            const distance = obj.relativePosition.length();
            const angle = Math.atan2(obj.relativePosition.x, obj.relativePosition.z);
            
            obstacles.push({
              distance,
              angle,
              confidence: obj.confidence * camera.confidence,
              sensorSource: camera.sensorId
            });
          }
        }
      }
    }
    
    // Sort by distance and remove duplicates
    return this.mergeSimilarObstacles(obstacles);
  }

  /**
   * Merge similar obstacle detections from different sensors
   */
  private mergeSimilarObstacles(
    obstacles: Array<{ distance: number; angle: number; confidence: number; sensorSource: string }>
  ): Array<{ distance: number; angle: number; confidence: number; sensorSource: string }> {
    if (obstacles.length === 0) return [];
    
    const merged: Array<{ distance: number; angle: number; confidence: number; sensorSource: string }> = [];
    const processed = new Set<number>();
    
    for (let i = 0; i < obstacles.length; i++) {
      if (processed.has(i)) continue;
      
      const current = obstacles[i];
      const similar = [current];
      
      // Find similar obstacles
      for (let j = i + 1; j < obstacles.length; j++) {
        if (processed.has(j)) continue;
        
        const other = obstacles[j];
        const distanceDiff = Math.abs(current.distance - other.distance);
        const angleDiff = Math.abs(current.angle - other.angle);
        
        if (distanceDiff < 1.0 && angleDiff < 0.2) { // Similar if within 1m and 0.2 rad
          similar.push(other);
          processed.add(j);
        }
      }
      
      // Merge similar obstacles
      const avgDistance = similar.reduce((sum, obs) => sum + obs.distance, 0) / similar.length;
      const avgAngle = similar.reduce((sum, obs) => sum + obs.angle, 0) / similar.length;
      const maxConfidence = Math.max(...similar.map(obs => obs.confidence));
      const sources = similar.map(obs => obs.sensorSource).join(',');
      
      merged.push({
        distance: avgDistance,
        angle: avgAngle,
        confidence: Math.min(1.0, maxConfidence * 1.2), // Boost confidence for fused data
        sensorSource: sources
      });
      
      processed.add(i);
    }
    
    // Sort by distance
    return merged.sort((a, b) => a.distance - b.distance);
  }

  /**
   * Fuse detected objects from camera sensors
   */
  private fuseDetectedObjects(): DetectedObject[] {
    const allObjects: DetectedObject[] = [];
    
    const cameraReadings = this.getReadingsByType('camera') as CameraReading[];
    for (const camera of cameraReadings) {
      if (camera.isValid) {
        // Adjust confidence based on camera confidence
        const adjustedObjects = camera.detectedObjects.map(obj => ({
          ...obj,
          confidence: obj.confidence * camera.confidence
        }));
        allObjects.push(...adjustedObjects);
      }
    }
    
    // Merge similar objects from different cameras
    return this.mergeSimilarDetectedObjects(allObjects);
  }

  /**
   * Merge similar detected objects from different cameras
   */
  private mergeSimilarDetectedObjects(objects: DetectedObject[]): DetectedObject[] {
    if (objects.length === 0) return [];
    
    const merged: DetectedObject[] = [];
    const processed = new Set<number>();
    
    for (let i = 0; i < objects.length; i++) {
      if (processed.has(i)) continue;
      
      const current = objects[i];
      const similar = [current];
      
      // Find similar objects
      for (let j = i + 1; j < objects.length; j++) {
        if (processed.has(j)) continue;
        
        const other = objects[j];
        if (this.areDetectedObjectsSimilar(current, other)) {
          similar.push(other);
          processed.add(j);
        }
      }
      
      // Merge similar objects
      const mergedObject = this.mergeDetectedObjects(similar);
      merged.push(mergedObject);
      processed.add(i);
    }
    
    return merged;
  }

  /**
   * Check if two detected objects are similar
   */
  private areDetectedObjectsSimilar(obj1: DetectedObject, obj2: DetectedObject): boolean {
    if (obj1.type !== obj2.type) return false;
    
    const distanceThreshold = 2.0; // meters
    const distance = obj1.relativePosition.distanceTo(obj2.relativePosition);
    
    return distance < distanceThreshold;
  }

  /**
   * Merge multiple detected objects into one
   */
  private mergeDetectedObjects(objects: DetectedObject[]): DetectedObject {
    if (objects.length === 1) return objects[0];
    
    const avgPosition = new Vector3();
    let totalConfidence = 0;
    
    for (const obj of objects) {
      avgPosition.add(obj.relativePosition);
      totalConfidence += obj.confidence;
    }
    
    avgPosition.divideScalar(objects.length);
    const avgConfidence = totalConfidence / objects.length;
    
    return {
      id: objects[0].id,
      type: objects[0].type,
      confidence: Math.min(1.0, avgConfidence * 1.3), // Boost confidence for fused objects
      boundingBox: objects[0].boundingBox, // Use first object's bounding box
      distance: avgPosition.length(),
      relativePosition: avgPosition
    };
  }

  /**
   * Get environmental data from sensors
   */
  private getEnvironmentalData(): { visibility: number; lighting: number; weather: string } {
    // Default values
    let visibility = 1.0;
    let lighting = 1.0;
    let weather = 'clear';
    
    // Get data from camera sensors (they can assess visibility and lighting)
    const cameraReadings = this.getReadingsByType('camera') as CameraReading[];
    if (cameraReadings.length > 0) {
      const validCameras = cameraReadings.filter(cam => cam.isValid);
      if (validCameras.length > 0) {
        // Use average confidence as visibility indicator
        visibility = validCameras.reduce((sum, cam) => sum + cam.confidence, 0) / validCameras.length;
        lighting = visibility; // Simplified - lighting affects camera confidence
      }
    }
    
    return { visibility, lighting, weather };
  }

  /**
   * Get readings by sensor type
   */
  private getReadingsByType(type: string): SensorReading[] {
    return Array.from(this.readings.values()).filter(reading => reading.sensorType === type);
  }

  /**
   * Add fusion data to history
   */
  private addToHistory(data: SensorFusionData): void {
    this.fusionHistory.push(data);
    
    // Limit history size
    if (this.fusionHistory.length > this.maxHistorySize) {
      this.fusionHistory.shift();
    }
  }

  /**
   * Get fusion history
   */
  getHistory(): SensorFusionData[] {
    return [...this.fusionHistory];
  }

  /**
   * Get the latest fusion data
   */
  getLatestFusion(): SensorFusionData | null {
    return this.fusionHistory.length > 0 ? this.fusionHistory[this.fusionHistory.length - 1] : null;
  }

  /**
   * Clear all sensor readings
   */
  clearReadings(): void {
    this.readings.clear();
  }

  /**
   * Get all current sensor readings
   */
  getAllReadings(): SensorReading[] {
    return Array.from(this.readings.values());
  }

  /**
   * Check if a specific sensor type is available
   */
  hasSensorType(type: string): boolean {
    return this.getReadingsByType(type).length > 0;
  }

  /**
   * Get sensor reading by ID
   */
  getReadingById(sensorId: string): SensorReading | null {
    return this.readings.get(sensorId) || null;
  }
}