import { Vector3, Quaternion, PerspectiveCamera, WebGLRenderer, Scene, Raycaster } from 'three';
import { BaseSensor } from './BaseSensor';
import { CameraReading, CameraConfig, DetectedObject } from './types';

/**
 * Camera sensor simulation with basic computer vision capabilities
 */
export class CameraSensor extends BaseSensor<CameraReading, CameraConfig> {
  private camera: PerspectiveCamera;
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private raycaster: Raycaster;
  private detectedObjects: DetectedObject[] = [];

  constructor(config: CameraConfig) {
    super(config);
    
    // Create virtual camera
    this.camera = new PerspectiveCamera(
      (config.fieldOfView * 180) / Math.PI, // Convert to degrees
      config.resolution.width / config.resolution.height,
      0.1,
      config.maxRange
    );
    
    // Create canvas for image capture
    this.canvas = document.createElement('canvas');
    this.canvas.width = config.resolution.width;
    this.canvas.height = config.resolution.height;
    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get 2D context from canvas');
    }
    this.context = context;
    
    this.raycaster = new Raycaster();
  }

  /**
   * Initialize the camera sensor
   */
  async initialize(): Promise<void> {
    // Initialize camera parameters
    this.camera.aspect = this.config.resolution.width / this.config.resolution.height;
    this.camera.updateProjectionMatrix();
    
    this.isInitialized = true;
  }

  /**
   * Update camera sensor reading
   */
  update(
    vehiclePosition: Vector3,
    vehicleRotation: Quaternion,
    vehicleVelocity: Vector3,
    deltaTime: number
  ): CameraReading | null {
    const currentTime = performance.now();
    
    if (!this.shouldUpdate(currentTime)) {
      return this.lastReading;
    }

    // Update camera position and orientation
    const sensorWorldPosition = this.getWorldPosition(vehiclePosition, vehicleRotation);
    const sensorWorldRotation = this.getWorldRotation(vehicleRotation);
    
    this.camera.position.copy(sensorWorldPosition);
    this.camera.quaternion.copy(sensorWorldRotation);
    this.camera.updateMatrixWorld();

    // Capture image data (simulated)
    const imageData = this.captureImage();
    
    // Perform object detection if enabled
    let detectedObjects: DetectedObject[] = [];
    if (this.config.enableObjectDetection) {
      detectedObjects = this.performObjectDetection(sensorWorldPosition, sensorWorldRotation);
    }
    
    // Calculate confidence based on environmental factors
    const environmentalFactors = this.getEnvironmentalFactors(sensorWorldPosition);
    const confidence = environmentalFactors.visibility * environmentalFactors.lighting;

    this.lastReading = {
      timestamp: currentTime,
      sensorId: this.config.id,
      sensorType: 'camera',
      isValid: confidence > 0.1,
      confidence,
      imageData,
      resolution: { ...this.config.resolution },
      fieldOfView: this.config.fieldOfView,
      detectedObjects
    };

    this.detectedObjects = detectedObjects;
    this.lastUpdateTime = currentTime;
    return this.lastReading;
  }

  /**
   * Simulate image capture
   * In a real implementation, this would render the scene from the camera's perspective
   */
  private captureImage(): ImageData | null {
    try {
      // Clear canvas
      this.context.fillStyle = '#87CEEB'; // Sky blue background
      this.context.fillRect(0, 0, this.canvas.width, this.canvas.height);
      
      // Simulate simple scene rendering
      this.renderSimulatedScene();
      
      // Get image data
      return this.context.getImageData(0, 0, this.canvas.width, this.canvas.height);
    } catch (error) {
      // In test environment or when canvas is not available, return mock data
      if (typeof ImageData !== 'undefined') {
        return new ImageData(this.canvas.width, this.canvas.height);
      }
      // Return null if ImageData is not available (Node.js test environment)
      return null;
    }
  }

  /**
   * Render a simplified scene for testing
   */
  private renderSimulatedScene(): void {
    const ctx = this.context;
    
    // Draw ground
    ctx.fillStyle = '#228B22'; // Forest green
    ctx.fillRect(0, this.canvas.height * 0.6, this.canvas.width, this.canvas.height * 0.4);
    
    // Draw road
    ctx.fillStyle = '#696969'; // Dim gray
    ctx.fillRect(this.canvas.width * 0.3, this.canvas.height * 0.6, this.canvas.width * 0.4, this.canvas.height * 0.4);
    
    // Draw lane markings
    ctx.fillStyle = '#FFFFFF'; // White
    const laneWidth = this.canvas.width * 0.02;
    const centerX = this.canvas.width * 0.5;
    ctx.fillRect(centerX - laneWidth / 2, this.canvas.height * 0.6, laneWidth, this.canvas.height * 0.4);
    
    // Draw some obstacles/objects
    this.drawSimulatedObjects();
  }

  /**
   * Draw simulated objects in the scene
   */
  private drawSimulatedObjects(): void {
    const ctx = this.context;
    
    // Simulate some vehicles
    if (Math.random() < 0.3) { // 30% chance of vehicle
      ctx.fillStyle = '#FF0000'; // Red vehicle
      const x = this.canvas.width * (0.2 + Math.random() * 0.6);
      const y = this.canvas.height * (0.4 + Math.random() * 0.2);
      const width = this.canvas.width * 0.08;
      const height = this.canvas.height * 0.06;
      ctx.fillRect(x, y, width, height);
    }
    
    // Simulate obstacles
    if (Math.random() < 0.2) { // 20% chance of obstacle
      ctx.fillStyle = '#8B4513'; // Brown obstacle
      const x = this.canvas.width * (0.1 + Math.random() * 0.8);
      const y = this.canvas.height * (0.5 + Math.random() * 0.1);
      const size = this.canvas.width * 0.03;
      ctx.fillRect(x, y, size, size);
    }
  }

  /**
   * Perform object detection in the camera's field of view
   */
  private performObjectDetection(position: Vector3, rotation: Quaternion): DetectedObject[] {
    const objects: DetectedObject[] = [];
    
    // Simulate object detection with raycasting
    const detectionRays = this.generateDetectionRays();
    
    for (const ray of detectionRays) {
      const worldDirection = ray.direction.clone();
      worldDirection.applyQuaternion(rotation);
      
      this.raycaster.set(position, worldDirection);
      this.raycaster.far = this.config.maxRange;
      
      // Simulate object detection (placeholder)
      const detectedObject = this.simulateObjectDetection(ray, position);
      if (detectedObject) {
        objects.push(detectedObject);
      }
    }
    
    // Filter and merge nearby detections
    return this.filterAndMergeDetections(objects);
  }

  /**
   * Generate rays for object detection across the camera's field of view
   */
  private generateDetectionRays(): Array<{ direction: Vector3; screenX: number; screenY: number }> {
    const rays: Array<{ direction: Vector3; screenX: number; screenY: number }> = [];
    
    // Create a grid of detection rays
    const raysPerRow = 8;
    const raysPerCol = 6;
    
    for (let row = 0; row < raysPerCol; row++) {
      for (let col = 0; col < raysPerRow; col++) {
        const screenX = (col / (raysPerRow - 1)) * 2 - 1; // -1 to 1
        const screenY = (row / (raysPerCol - 1)) * 2 - 1; // -1 to 1
        
        // Convert screen coordinates to world direction
        const direction = new Vector3(screenX, -screenY, 1);
        direction.unproject(this.camera);
        direction.sub(this.camera.position).normalize();
        
        rays.push({
          direction,
          screenX: (screenX + 1) * 0.5 * this.config.resolution.width,
          screenY: (1 - screenY) * 0.5 * this.config.resolution.height
        });
      }
    }
    
    return rays;
  }

  /**
   * Simulate object detection for a single ray
   */
  private simulateObjectDetection(
    ray: { direction: Vector3; screenX: number; screenY: number },
    cameraPosition: Vector3
  ): DetectedObject | null {
    // Simulate random object detection for testing
    if (Math.random() < 0.05) { // 5% chance per ray
      const distance = 5 + Math.random() * 20; // 5-25 meters
      const objectPosition = cameraPosition.clone().add(ray.direction.clone().multiplyScalar(distance));
      
      const objectTypes: Array<DetectedObject['type']> = ['vehicle', 'obstacle', 'pedestrian', 'road_sign'];
      const objectType = objectTypes[Math.floor(Math.random() * objectTypes.length)];
      
      return {
        id: `obj_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: objectType,
        confidence: this.config.detectionAccuracy * (0.7 + Math.random() * 0.3),
        boundingBox: {
          x: ray.screenX - 20,
          y: ray.screenY - 15,
          width: 40,
          height: 30
        },
        distance,
        relativePosition: objectPosition.clone().sub(cameraPosition)
      };
    }
    
    return null;
  }

  /**
   * Filter and merge nearby object detections
   */
  private filterAndMergeDetections(objects: DetectedObject[]): DetectedObject[] {
    if (objects.length === 0) return [];
    
    const merged: DetectedObject[] = [];
    const processed = new Set<number>();
    
    for (let i = 0; i < objects.length; i++) {
      if (processed.has(i)) continue;
      
      const current = objects[i];
      const similar: DetectedObject[] = [current];
      
      // Find similar objects nearby
      for (let j = i + 1; j < objects.length; j++) {
        if (processed.has(j)) continue;
        
        const other = objects[j];
        if (this.areObjectsSimilar(current, other)) {
          similar.push(other);
          processed.add(j);
        }
      }
      
      // Merge similar objects
      const mergedObject = this.mergeObjects(similar);
      merged.push(mergedObject);
      processed.add(i);
    }
    
    return merged;
  }

  /**
   * Check if two detected objects are similar enough to merge
   */
  private areObjectsSimilar(obj1: DetectedObject, obj2: DetectedObject): boolean {
    if (obj1.type !== obj2.type) return false;
    
    const distanceThreshold = 2.0; // meters
    const screenDistanceThreshold = 50; // pixels
    
    const distance3D = obj1.relativePosition.distanceTo(obj2.relativePosition);
    const screenDistance = Math.sqrt(
      Math.pow(obj1.boundingBox.x - obj2.boundingBox.x, 2) +
      Math.pow(obj1.boundingBox.y - obj2.boundingBox.y, 2)
    );
    
    return distance3D < distanceThreshold || screenDistance < screenDistanceThreshold;
  }

  /**
   * Merge multiple object detections into one
   */
  private mergeObjects(objects: DetectedObject[]): DetectedObject {
    if (objects.length === 1) return objects[0];
    
    // Calculate average position and confidence
    const avgPosition = new Vector3();
    let totalConfidence = 0;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    
    for (const obj of objects) {
      avgPosition.add(obj.relativePosition);
      totalConfidence += obj.confidence;
      
      minX = Math.min(minX, obj.boundingBox.x);
      minY = Math.min(minY, obj.boundingBox.y);
      maxX = Math.max(maxX, obj.boundingBox.x + obj.boundingBox.width);
      maxY = Math.max(maxY, obj.boundingBox.y + obj.boundingBox.height);
    }
    
    avgPosition.divideScalar(objects.length);
    const avgConfidence = totalConfidence / objects.length;
    
    return {
      id: objects[0].id,
      type: objects[0].type,
      confidence: Math.min(1.0, avgConfidence * 1.2), // Boost confidence for merged objects
      boundingBox: {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY
      },
      distance: avgPosition.length(),
      relativePosition: avgPosition
    };
  }

  /**
   * Get environmental factors affecting camera performance
   */
  private getEnvironmentalFactors(position: Vector3): { visibility: number; lighting: number } {
    // Simulate environmental conditions
    let visibility = 1.0;
    let lighting = 1.0;
    
    // Simulate weather effects (placeholder)
    // In reality, this would check fog, rain, snow, etc.
    const weatherVisibility = 1.0;
    visibility *= weatherVisibility;
    
    // Simulate lighting conditions (placeholder)
    // In reality, this would check time of day, artificial lighting, etc.
    const ambientLighting = 0.8; // Assume good lighting
    lighting *= ambientLighting;
    
    return { visibility, lighting };
  }

  /**
   * Get detected objects from the last reading
   */
  getDetectedObjects(): DetectedObject[] {
    return [...this.detectedObjects];
  }

  /**
   * Get objects of a specific type
   */
  getObjectsByType(type: DetectedObject['type']): DetectedObject[] {
    return this.detectedObjects.filter(obj => obj.type === type);
  }

  /**
   * Get the closest detected object
   */
  getClosestObject(): DetectedObject | null {
    if (this.detectedObjects.length === 0) return null;
    
    return this.detectedObjects.reduce((closest, current) => 
      current.distance < closest.distance ? current : closest
    );
  }

  /**
   * Check if a specific object type is detected within range
   */
  isObjectTypeDetected(type: DetectedObject['type'], maxDistance?: number): boolean {
    const objects = this.getObjectsByType(type);
    if (maxDistance === undefined) return objects.length > 0;
    
    return objects.some(obj => obj.distance <= maxDistance);
  }

  /**
   * Get the camera's current field of view in degrees
   */
  getFieldOfViewDegrees(): number {
    return (this.config.fieldOfView * 180) / Math.PI;
  }

  /**
   * Update camera resolution
   */
  updateResolution(width: number, height: number): void {
    this.config.resolution = { width, height };
    this.canvas.width = width;
    this.canvas.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}