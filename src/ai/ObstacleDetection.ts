import { Vector3 } from 'three';
import { ObstacleInfo } from './types';
import { SensorReading } from '../vehicles/sensors/types';

export interface DetectedObstacle extends ObstacleInfo {
  confidence: number;
  detectionTime: number;
  sensorSource: string;
  threat: 'low' | 'medium' | 'high';
}

export interface ObstacleDetectionConfig {
  maxDetectionRange: number;
  minConfidence: number;
  obstacleTimeout: number;
  threatAssessmentEnabled: boolean;
  fusionEnabled: boolean;
}

export class ObstacleDetection {
  private detectedObstacles: Map<string, DetectedObstacle> = new Map();
  private config: ObstacleDetectionConfig;
  private lastUpdateTime: number = 0;

  constructor(config: Partial<ObstacleDetectionConfig> = {}) {
    this.config = {
      maxDetectionRange: 50.0,
      minConfidence: 0.3,
      obstacleTimeout: 5000, // 5 seconds
      threatAssessmentEnabled: true,
      fusionEnabled: true,
      ...config
    };
  }

  /**
   * Process sensor readings to detect obstacles
   */
  processSensorData(
    sensorReadings: SensorReading[], 
    vehiclePosition: Vector3, 
    vehicleVelocity: Vector3
  ): DetectedObstacle[] {
    this.lastUpdateTime = Date.now();
    
    // Clear expired obstacles
    this.clearExpiredObstacles();

    // Process each sensor reading
    for (const reading of sensorReadings) {
      this.processSensorReading(reading, vehiclePosition, vehicleVelocity);
    }

    // Apply sensor fusion if enabled
    if (this.config.fusionEnabled) {
      this.applySensorFusion();
    }

    // Return filtered obstacles
    return this.getFilteredObstacles();
  }

  /**
   * Process individual sensor reading
   */
  private processSensorReading(
    reading: SensorReading, 
    vehiclePosition: Vector3, 
    vehicleVelocity: Vector3
  ): void {
    switch (reading.type) {
      case 'ultrasonic':
        this.processUltrasonicReading(reading, vehiclePosition);
        break;
      case 'camera':
        this.processCameraReading(reading, vehiclePosition);
        break;
      case 'lidar':
        this.processLidarReading(reading, vehiclePosition);
        break;
      case 'gps':
        // GPS doesn't directly detect obstacles
        break;
    }
  }

  /**
   * Process ultrasonic sensor reading
   */
  private processUltrasonicReading(reading: SensorReading, vehiclePosition: Vector3): void {
    if (!reading.data.distance || reading.data.distance > this.config.maxDetectionRange) {
      return;
    }

    const sensorDirection = new Vector3(
      reading.data.direction?.x || 0,
      reading.data.direction?.y || 0,
      reading.data.direction?.z || 1
    ).normalize();

    const obstaclePosition = vehiclePosition.clone()
      .add(sensorDirection.multiplyScalar(reading.data.distance));

    const obstacleId = this.generateObstacleId(obstaclePosition, 'ultrasonic');
    
    const obstacle: DetectedObstacle = {
      position: obstaclePosition,
      size: new Vector3(1.0, 1.0, 1.0), // Default size for ultrasonic detection
      type: 'static', // Assume static unless proven otherwise
      confidence: this.calculateUltrasonicConfidence(reading.data.distance),
      detectionTime: this.lastUpdateTime,
      sensorSource: reading.sensorId,
      threat: this.assessThreat(obstaclePosition, vehiclePosition, new Vector3())
    };

    this.updateOrAddObstacle(obstacleId, obstacle);
  }

  /**
   * Process camera sensor reading
   */
  private processCameraReading(reading: SensorReading, vehiclePosition: Vector3): void {
    if (!reading.data.detectedObjects) return;

    for (const obj of reading.data.detectedObjects) {
      if (!obj.position || !obj.size) continue;

      const obstaclePosition = new Vector3(obj.position.x, obj.position.y, obj.position.z);
      const obstacleSize = new Vector3(obj.size.x, obj.size.y, obj.size.z);
      
      // Convert from camera-relative to world coordinates
      const worldPosition = vehiclePosition.clone().add(obstaclePosition);

      const obstacleId = this.generateObstacleId(worldPosition, 'camera');
      
      const obstacle: DetectedObstacle = {
        position: worldPosition,
        size: obstacleSize,
        type: obj.velocity ? 'dynamic' : 'static',
        velocity: obj.velocity ? new Vector3(obj.velocity.x, obj.velocity.y, obj.velocity.z) : undefined,
        confidence: obj.confidence || 0.8,
        detectionTime: this.lastUpdateTime,
        sensorSource: reading.sensorId,
        threat: this.assessThreat(worldPosition, vehiclePosition, obj.velocity ? new Vector3(obj.velocity.x, obj.velocity.y, obj.velocity.z) : new Vector3())
      };

      this.updateOrAddObstacle(obstacleId, obstacle);
    }
  }

  /**
   * Process LIDAR sensor reading
   */
  private processLidarReading(reading: SensorReading, vehiclePosition: Vector3): void {
    if (!reading.data.pointCloud) return;

    // Cluster point cloud data to identify obstacles
    const clusters = this.clusterPointCloud(reading.data.pointCloud);
    
    for (const cluster of clusters) {
      const obstaclePosition = this.calculateClusterCenter(cluster);
      const obstacleSize = this.calculateClusterSize(cluster);
      
      // Convert from LIDAR-relative to world coordinates
      const worldPosition = vehiclePosition.clone().add(obstaclePosition);

      const obstacleId = this.generateObstacleId(worldPosition, 'lidar');
      
      const obstacle: DetectedObstacle = {
        position: worldPosition,
        size: obstacleSize,
        type: 'static', // LIDAR typically detects static obstacles
        confidence: this.calculateLidarConfidence(cluster.length),
        detectionTime: this.lastUpdateTime,
        sensorSource: reading.sensorId,
        threat: this.assessThreat(worldPosition, vehiclePosition, new Vector3())
      };

      this.updateOrAddObstacle(obstacleId, obstacle);
    }
  }

  /**
   * Calculate confidence for ultrasonic detection
   */
  private calculateUltrasonicConfidence(distance: number): number {
    // Confidence decreases with distance
    const maxRange = 20.0; // Use the same as maxDetectionRange
    return Math.max(0.1, 1.0 - (distance / maxRange));
  }

  /**
   * Calculate confidence for LIDAR detection
   */
  private calculateLidarConfidence(pointCount: number): number {
    // More points = higher confidence
    const minPoints = 5;
    const maxPoints = 50;
    return Math.min(1.0, Math.max(0.1, (pointCount - minPoints) / (maxPoints - minPoints)));
  }

  /**
   * Assess threat level of detected obstacle
   */
  private assessThreat(
    obstaclePos: Vector3, 
    vehiclePos: Vector3, 
    obstacleVel: Vector3
  ): 'low' | 'medium' | 'high' {
    if (!this.config.threatAssessmentEnabled) {
      return 'medium';
    }

    const distance = obstaclePos.distanceTo(vehiclePos);
    const isMoving = obstacleVel && obstacleVel.length() > 0.1;

    // Close moving obstacles are high threat
    if (distance < 5.0 && isMoving) {
      return 'high';
    }

    // Close static obstacles are medium threat
    if (distance < 3.0) {
      return 'medium';
    }

    // Distant obstacles are low threat
    return 'low';
  }

  /**
   * Generate unique obstacle ID based on position and sensor type
   */
  private generateObstacleId(position: Vector3, sensorType: string): string {
    const gridSize = 2.0; // 2m grid for obstacle grouping
    const gridX = Math.floor(position.x / gridSize);
    const gridZ = Math.floor(position.z / gridSize);
    return `${sensorType}_${gridX}_${gridZ}`;
  }

  /**
   * Update existing obstacle or add new one
   */
  private updateOrAddObstacle(id: string, newObstacle: DetectedObstacle): void {
    const existing = this.detectedObstacles.get(id);
    
    if (existing) {
      // Update with sensor fusion
      existing.confidence = Math.max(existing.confidence, newObstacle.confidence);
      existing.detectionTime = this.lastUpdateTime;
      existing.threat = this.getHigherThreat(existing.threat, newObstacle.threat);
      
      // Average positions for better accuracy
      existing.position.lerp(newObstacle.position, 0.3);
    } else {
      this.detectedObstacles.set(id, newObstacle);
    }
  }

  /**
   * Apply sensor fusion to improve obstacle detection accuracy
   */
  private applySensorFusion(): void {
    // Group obstacles by proximity
    const groups = this.groupObstaclesByProximity();
    
    // Merge similar obstacles from different sensors
    for (const group of groups) {
      if (group.length > 1) {
        const merged = this.mergeObstacles(group);
        
        // Find the obstacle IDs to remove
        const idsToRemove: string[] = [];
        for (const [id, obstacle] of this.detectedObstacles.entries()) {
          if (group.includes(obstacle)) {
            idsToRemove.push(id);
          }
        }
        
        // Remove individual obstacles and add merged one
        for (const id of idsToRemove) {
          this.detectedObstacles.delete(id);
        }
        
        const mergedId = this.generateObstacleId(merged.position, 'fused');
        this.detectedObstacles.set(mergedId, merged);
      }
    }
  }

  /**
   * Group obstacles by proximity for fusion
   */
  private groupObstaclesByProximity(): DetectedObstacle[][] {
    const obstacles = Array.from(this.detectedObstacles.values());
    const groups: DetectedObstacle[][] = [];
    const processed = new Set<DetectedObstacle>();

    for (const obstacle of obstacles) {
      if (processed.has(obstacle)) continue;

      const group = [obstacle];
      processed.add(obstacle);

      // Find nearby obstacles from different sensors
      for (const other of obstacles) {
        if (other === obstacle) continue;
        if (other.sensorSource === obstacle.sensorSource) continue;
        if (processed.has(other)) continue;

        const distance = obstacle.position.distanceTo(other.position);
        if (distance < 3.0) { // 3m fusion radius
          group.push(other);
          processed.add(other);
        }
      }

      groups.push(group);
    }

    return groups;
  }

  /**
   * Merge multiple obstacles into one
   */
  private mergeObstacles(obstacles: DetectedObstacle[]): DetectedObstacle {
    const merged = { ...obstacles[0] };
    
    // Average positions
    const avgPosition = new Vector3();
    for (const obs of obstacles) {
      avgPosition.add(obs.position);
    }
    avgPosition.divideScalar(obstacles.length);
    merged.position = avgPosition;

    // Take maximum confidence
    merged.confidence = Math.max(...obstacles.map(o => o.confidence));
    
    // Take highest threat level
    merged.threat = obstacles.reduce((highest, obs) => 
      this.getHigherThreat(highest, obs.threat), 'low');

    // Combine sensor sources
    merged.sensorSource = obstacles.map(o => o.sensorSource).join(',');

    return merged;
  }

  /**
   * Get higher threat level
   */
  private getHigherThreat(a: 'low' | 'medium' | 'high', b: 'low' | 'medium' | 'high'): 'low' | 'medium' | 'high' {
    const levels = { low: 0, medium: 1, high: 2 };
    return levels[a] > levels[b] ? a : b;
  }

  /**
   * Clear expired obstacles
   */
  private clearExpiredObstacles(): void {
    const currentTime = this.lastUpdateTime;
    
    for (const [id, obstacle] of this.detectedObstacles.entries()) {
      if (currentTime - obstacle.detectionTime > this.config.obstacleTimeout) {
        this.detectedObstacles.delete(id);
      }
    }
  }

  /**
   * Get filtered obstacles above confidence threshold
   */
  private getFilteredObstacles(): DetectedObstacle[] {
    return Array.from(this.detectedObstacles.values())
      .filter(obstacle => obstacle.confidence >= this.config.minConfidence);
  }

  /**
   * Simple point cloud clustering (placeholder implementation)
   */
  private clusterPointCloud(pointCloud: Vector3[]): Vector3[][] {
    if (pointCloud.length === 0) return [];
    
    // Simplified clustering - group points within 2m of each other
    const clusters: Vector3[][] = [];
    const processed = new Set<number>();

    for (let i = 0; i < pointCloud.length; i++) {
      if (processed.has(i)) continue;

      const cluster = [pointCloud[i]];
      processed.add(i);

      // Find all nearby points using a more comprehensive search
      for (let j = 0; j < pointCloud.length; j++) {
        if (processed.has(j) || i === j) continue;

        // Check if this point is close to any point in the current cluster
        let isNearCluster = false;
        for (const clusterPoint of cluster) {
          if (pointCloud[j].distanceTo(clusterPoint) < 2.0) {
            isNearCluster = true;
            break;
          }
        }

        if (isNearCluster) {
          cluster.push(pointCloud[j]);
          processed.add(j);
        }
      }

      if (cluster.length >= 3) { // Minimum points for valid obstacle
        clusters.push(cluster);
      }
    }

    return clusters;
  }

  /**
   * Calculate center of point cluster
   */
  private calculateClusterCenter(cluster: Vector3[]): Vector3 {
    const center = new Vector3();
    for (const point of cluster) {
      center.add(point);
    }
    return center.divideScalar(cluster.length);
  }

  /**
   * Calculate size of point cluster
   */
  private calculateClusterSize(cluster: Vector3[]): Vector3 {
    if (cluster.length === 0) return new Vector3(1, 1, 1);

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    for (const point of cluster) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
      minZ = Math.min(minZ, point.z);
      maxZ = Math.max(maxZ, point.z);
    }

    return new Vector3(
      Math.max(0.5, maxX - minX),
      Math.max(0.5, maxY - minY),
      Math.max(0.5, maxZ - minZ)
    );
  }

  /**
   * Get all detected obstacles
   */
  getDetectedObstacles(): DetectedObstacle[] {
    return this.getFilteredObstacles();
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<ObstacleDetectionConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): ObstacleDetectionConfig {
    return { ...this.config };
  }

  /**
   * Clear all detected obstacles
   */
  clearObstacles(): void {
    this.detectedObstacles.clear();
  }
}