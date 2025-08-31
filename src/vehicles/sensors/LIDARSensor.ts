import { Vector3, Quaternion, Raycaster, Object3D } from 'three';
import { BaseSensor } from './BaseSensor';
import { LIDARReading, LIDARConfig, LIDARPoint } from './types';

/**
 * LIDAR sensor implementation with 3D point cloud generation
 * Simulates realistic LIDAR physics with configurable range, resolution, and accuracy
 */
export class LIDARSensor extends BaseSensor<LIDARReading, LIDARConfig> {
  private raycaster: Raycaster;
  private sceneObjects: Object3D[] = [];
  private currentScanAngle: number = 0;
  private pointCloudHistory: LIDARPoint[][] = [];
  private maxHistorySize: number = 10;

  constructor(config: LIDARConfig) {
    super(config);
    this.raycaster = new Raycaster();
    this.raycaster.far = config.maxRange;
    this.raycaster.near = config.minRange;
  }

  /**
   * Initialize the LIDAR sensor
   */
  async initialize(): Promise<void> {
    this.isInitialized = true;
    this.currentScanAngle = 0;
    this.pointCloudHistory = [];
  }

  /**
   * Set scene objects for raycasting
   */
  setSceneObjects(objects: Object3D[]): void {
    this.sceneObjects = objects;
  }

  /**
   * Update LIDAR sensor and generate point cloud
   */
  update(
    vehiclePosition: Vector3,
    vehicleRotation: Quaternion,
    vehicleVelocity: Vector3,
    deltaTime: number
  ): LIDARReading | null {
    if (!this.isActive()) return null;

    const currentTime = performance.now();
    if (!this.shouldUpdate(currentTime)) return null;

    // Get sensor world position and rotation
    const sensorWorldPosition = this.getWorldPosition(vehiclePosition, vehicleRotation);
    const sensorWorldRotation = this.getWorldRotation(vehicleRotation);

    // Generate point cloud
    const pointCloud = this.generatePointCloud(sensorWorldPosition, sensorWorldRotation);

    // Update scan angle for rotating LIDAR
    this.updateScanAngle(deltaTime);

    // Create reading
    const reading: LIDARReading = {
      timestamp: currentTime,
      sensorId: this.config.id,
      sensorType: 'lidar',
      isValid: pointCloud.length > 0,
      confidence: this.calculateOverallConfidence(pointCloud),
      pointCloud,
      scanAngle: this.currentScanAngle,
      maxRange: this.config.maxRange,
      minRange: this.config.minRange,
      resolution: this.config.horizontalResolution,
      scanRate: this.config.scanRate
    };

    this.lastReading = reading;
    this.lastUpdateTime = currentTime;

    // Store point cloud in history for processing
    this.addToHistory(pointCloud);

    return reading;
  }

  /**
   * Generate 3D point cloud using raycasting
   */
  private generatePointCloud(sensorPosition: Vector3, sensorRotation: Quaternion): LIDARPoint[] {
    const pointCloud: LIDARPoint[] = [];
    const currentTime = performance.now();

    // Calculate angular steps (convert FOV from radians to degrees for calculation)
    const horizontalFOVDegrees = this.config.horizontalFOV * (180 / Math.PI);
    const verticalFOVDegrees = this.config.verticalFOV * (180 / Math.PI);
    
    const horizontalStepSize = horizontalFOVDegrees / this.config.horizontalResolution;
    const verticalStepSize = verticalFOVDegrees / this.config.verticalResolution;

    // Calculate number of rays
    const horizontalRays = Math.max(1, Math.floor(horizontalFOVDegrees / horizontalStepSize));
    const verticalRays = Math.max(1, Math.floor(verticalFOVDegrees / verticalStepSize));

    // Generate rays in spherical coordinates
    for (let h = 0; h < horizontalRays; h++) {
      for (let v = 0; v < verticalRays; v++) {
        // Calculate angles in radians
        const horizontalAngle = -this.config.horizontalFOV / 2 + (h * horizontalStepSize * Math.PI / 180);
        const verticalAngle = -this.config.verticalFOV / 2 + (v * verticalStepSize * Math.PI / 180);

        // Create ray direction in sensor local coordinates
        const rayDirection = new Vector3(
          Math.cos(verticalAngle) * Math.sin(horizontalAngle),
          Math.sin(verticalAngle),
          Math.cos(verticalAngle) * Math.cos(horizontalAngle)
        );

        // Transform ray direction to world coordinates
        rayDirection.applyQuaternion(sensorRotation);

        // Set up raycaster
        this.raycaster.set(sensorPosition, rayDirection);

        // Perform raycast
        const intersections = this.raycaster.intersectObjects(this.sceneObjects, true);

        if (intersections.length > 0) {
          const intersection = intersections[0];
          const distance = intersection.distance;

          // Check if within sensor range
          if (distance >= this.config.minRange && distance <= this.config.maxRange) {
            // Add noise to distance measurement
            const noisyDistance = this.addNoise(distance, this.config.accuracy);

            // Calculate intensity based on material and distance
            const intensity = this.calculateIntensity(intersection, distance);
            const noisyIntensity = Math.max(0, Math.min(1, 
              this.addNoise(intensity, this.config.intensityNoise)
            ));

            // Calculate confidence based on distance and environmental factors
            const confidence = this.calculateConfidence(distance, this.config.maxRange);

            // Create LIDAR point
            const point: LIDARPoint = {
              position: intersection.point.clone(),
              distance: noisyDistance,
              intensity: noisyIntensity,
              angle: {
                horizontal: horizontalAngle,
                vertical: verticalAngle
              },
              timestamp: currentTime,
              confidence
            };

            pointCloud.push(point);
          }
        }
      }
    }

    return pointCloud;
  }

  /**
   * Calculate intensity based on material properties and distance
   */
  private calculateIntensity(intersection: any, distance: number): number {
    // Base intensity depends on material reflectance
    let baseIntensity = 0.5; // Default reflectance

    // Try to get material properties
    if (intersection.object && intersection.object.material) {
      const material = intersection.object.material;
      
      // Use material color as a proxy for reflectance
      if (material.color) {
        baseIntensity = (material.color.r + material.color.g + material.color.b) / 3;
      }
      
      // Metallic materials have higher reflectance
      if (material.metalness !== undefined) {
        baseIntensity += material.metalness * 0.3;
      }
      
      // Rough materials have lower reflectance
      if (material.roughness !== undefined) {
        baseIntensity *= (1 - material.roughness * 0.5);
      }
    }

    // Distance attenuation (inverse square law, but clamped)
    const distanceAttenuation = Math.max(0.1, 1 / (1 + distance * distance * 0.01));
    
    // Surface normal influence (perpendicular surfaces reflect more)
    let normalInfluence = 1.0;
    if (intersection.face && intersection.face.normal) {
      const rayDirection = this.raycaster.ray.direction;
      const surfaceNormal = intersection.face.normal.clone();
      surfaceNormal.transformDirection(intersection.object.matrixWorld);
      
      // Dot product gives cosine of angle between ray and normal
      const cosAngle = Math.abs(rayDirection.dot(surfaceNormal));
      normalInfluence = cosAngle;
    }

    return Math.max(0, Math.min(1, baseIntensity * distanceAttenuation * normalInfluence));
  }

  /**
   * Update scan angle for rotating LIDAR
   */
  private updateScanAngle(deltaTime: number): void {
    const angularVelocity = this.config.scanRate * 2 * Math.PI; // rad/s
    this.currentScanAngle += angularVelocity * (deltaTime / 1000); // Convert deltaTime from ms to seconds
    
    // Keep angle in [0, 2π] range
    if (this.currentScanAngle >= 2 * Math.PI) {
      this.currentScanAngle -= 2 * Math.PI;
    }
  }

  /**
   * Calculate overall confidence for the point cloud
   */
  private calculateOverallConfidence(pointCloud: LIDARPoint[]): number {
    if (pointCloud.length === 0) return 0;

    const totalConfidence = pointCloud.reduce((sum, point) => sum + point.confidence, 0);
    return totalConfidence / pointCloud.length;
  }

  /**
   * Add point cloud to history for processing
   */
  private addToHistory(pointCloud: LIDARPoint[]): void {
    this.pointCloudHistory.push([...pointCloud]);
    
    // Limit history size
    if (this.pointCloudHistory.length > this.maxHistorySize) {
      this.pointCloudHistory.shift();
    }
  }

  /**
   * Get point cloud history for analysis
   */
  getPointCloudHistory(): LIDARPoint[][] {
    return [...this.pointCloudHistory];
  }

  /**
   * Get latest point cloud
   */
  getLatestPointCloud(): LIDARPoint[] {
    const reading = this.getReading();
    return reading ? [...reading.pointCloud] : [];
  }

  /**
   * Filter point cloud by distance range
   */
  filterPointsByDistance(minDistance: number, maxDistance: number): LIDARPoint[] {
    const pointCloud = this.getLatestPointCloud();
    return pointCloud.filter(point => 
      point.distance >= minDistance && point.distance <= maxDistance
    );
  }

  /**
   * Filter point cloud by intensity range
   */
  filterPointsByIntensity(minIntensity: number, maxIntensity: number): LIDARPoint[] {
    const pointCloud = this.getLatestPointCloud();
    return pointCloud.filter(point => 
      point.intensity >= minIntensity && point.intensity <= maxIntensity
    );
  }

  /**
   * Get points within a specific angular range
   */
  filterPointsByAngle(
    minHorizontal: number, 
    maxHorizontal: number, 
    minVertical: number, 
    maxVertical: number
  ): LIDARPoint[] {
    const pointCloud = this.getLatestPointCloud();
    return pointCloud.filter(point => 
      point.angle.horizontal >= minHorizontal && 
      point.angle.horizontal <= maxHorizontal &&
      point.angle.vertical >= minVertical && 
      point.angle.vertical <= maxVertical
    );
  }

  /**
   * Detect obstacles using point cloud clustering
   */
  detectObstacles(clusterDistance: number = 0.5): Array<{
    center: Vector3;
    points: LIDARPoint[];
    size: Vector3;
    confidence: number;
  }> {
    const pointCloud = this.getLatestPointCloud();
    const obstacles: Array<{
      center: Vector3;
      points: LIDARPoint[];
      size: Vector3;
      confidence: number;
    }> = [];

    // Simple clustering algorithm
    const visited = new Set<number>();
    
    for (let i = 0; i < pointCloud.length; i++) {
      if (visited.has(i)) continue;
      
      const cluster: LIDARPoint[] = [];
      const queue = [i];
      
      while (queue.length > 0) {
        const currentIndex = queue.shift()!;
        if (visited.has(currentIndex)) continue;
        
        visited.add(currentIndex);
        const currentPoint = pointCloud[currentIndex];
        cluster.push(currentPoint);
        
        // Find nearby points
        for (let j = 0; j < pointCloud.length; j++) {
          if (visited.has(j)) continue;
          
          const distance = currentPoint.position.distanceTo(pointCloud[j].position);
          if (distance <= clusterDistance) {
            queue.push(j);
          }
        }
      }
      
      // Only consider clusters with minimum number of points
      if (cluster.length >= 3) {
        // Calculate cluster properties
        const center = new Vector3();
        let totalConfidence = 0;
        
        cluster.forEach(point => {
          center.add(point.position);
          totalConfidence += point.confidence;
        });
        
        center.divideScalar(cluster.length);
        const avgConfidence = totalConfidence / cluster.length;
        
        // Calculate bounding box
        const min = new Vector3(Infinity, Infinity, Infinity);
        const max = new Vector3(-Infinity, -Infinity, -Infinity);
        
        cluster.forEach(point => {
          min.min(point.position);
          max.max(point.position);
        });
        
        const size = max.clone().sub(min);
        
        obstacles.push({
          center,
          points: cluster,
          size,
          confidence: avgConfidence
        });
      }
    }
    
    return obstacles;
  }

  /**
   * Generate occupancy grid from point cloud
   */
  generateOccupancyGrid(
    gridSize: number = 0.1, 
    gridWidth: number = 100, 
    gridHeight: number = 100
  ): number[][] {
    const pointCloud = this.getLatestPointCloud();
    const grid: number[][] = Array(gridHeight).fill(null).map(() => Array(gridWidth).fill(0));
    
    const halfWidth = gridWidth / 2;
    const halfHeight = gridHeight / 2;
    
    pointCloud.forEach(point => {
      // Convert world coordinates to grid coordinates
      const gridX = Math.floor(point.position.x / gridSize + halfWidth);
      const gridZ = Math.floor(point.position.z / gridSize + halfHeight);
      
      // Check bounds
      if (gridX >= 0 && gridX < gridWidth && gridZ >= 0 && gridZ < gridHeight) {
        // Mark cell as occupied (use intensity as occupancy probability)
        grid[gridZ][gridX] = Math.max(grid[gridZ][gridX], point.intensity);
      }
    });
    
    return grid;
  }

  /**
   * Get sensor statistics
   */
  getStatistics(): {
    totalPoints: number;
    averageDistance: number;
    averageIntensity: number;
    averageConfidence: number;
    pointsPerSecond: number;
    coverageArea: number;
  } {
    const pointCloud = this.getLatestPointCloud();
    
    if (pointCloud.length === 0) {
      // Calculate theoretical coverage area even with no points
      const theoreticalCoverageArea = Math.PI * this.config.maxRange * this.config.maxRange * 
        (this.config.horizontalFOV / (2 * Math.PI)) * 
        (this.config.verticalFOV / Math.PI);
      
      return {
        totalPoints: 0,
        averageDistance: 0,
        averageIntensity: 0,
        averageConfidence: 0,
        pointsPerSecond: 0,
        coverageArea: theoreticalCoverageArea
      };
    }
    
    const totalDistance = pointCloud.reduce((sum, point) => sum + point.distance, 0);
    const totalIntensity = pointCloud.reduce((sum, point) => sum + point.intensity, 0);
    const totalConfidence = pointCloud.reduce((sum, point) => sum + point.confidence, 0);
    
    // Calculate coverage area (approximate)
    const maxDistance = Math.max(...pointCloud.map(p => p.distance));
    const coverageArea = Math.PI * maxDistance * maxDistance * 
      (this.config.horizontalFOV / (2 * Math.PI)) * 
      (this.config.verticalFOV / Math.PI);
    
    return {
      totalPoints: pointCloud.length,
      averageDistance: totalDistance / pointCloud.length,
      averageIntensity: totalIntensity / pointCloud.length,
      averageConfidence: totalConfidence / pointCloud.length,
      pointsPerSecond: pointCloud.length * this.config.updateRate,
      coverageArea
    };
  }

  /**
   * Reset sensor state
   */
  reset(): void {
    this.currentScanAngle = 0;
    this.pointCloudHistory = [];
    this.lastReading = null;
    this.lastUpdateTime = 0;
  }

  /**
   * Dispose of sensor resources
   */
  dispose(): void {
    super.dispose();
    this.sceneObjects = [];
    this.pointCloudHistory = [];
    this.raycaster = null as any;
  }
}