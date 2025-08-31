import { Vector3, Camera, WebGLRenderer, Scene, Raycaster, Color, CanvasTexture } from 'three';
import { LaneInfo, TrafficSign } from './BehaviorTree';
import { CameraSensor } from '../vehicles/sensors/CameraSensor';

export interface ComputerVisionConfig {
  laneDetectionEnabled: boolean;
  objectRecognitionEnabled: boolean;
  trafficSignDetectionEnabled: boolean;
  processingResolution: { width: number; height: number };
  detectionRange: number;
  confidenceThreshold: number;
  debugVisualizationEnabled: boolean;
  machineLearningEnabled: boolean;
  adaptiveBehaviorEnabled: boolean;
  laneDetectionSensitivity: number;
  objectTrackingEnabled: boolean;
}

export interface DetectedLane {
  leftBoundary: Vector3[];
  rightBoundary: Vector3[];
  centerLine: Vector3[];
  width: number;
  confidence: number;
}

export interface DetectedObject {
  id: string;
  type: 'vehicle' | 'pedestrian' | 'obstacle' | 'traffic_sign';
  position: Vector3;
  size: Vector3;
  confidence: number;
  velocity?: Vector3;
  trackingHistory?: Vector3[];
  lastSeen: number;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface VisionProcessingResult {
  laneInfo?: LaneInfo;
  detectedObjects: DetectedObject[];
  trafficSigns: TrafficSign[];
  processingTime: number;
  frameRate: number;
  debugVisualization?: DebugVisualization;
  behaviorAdaptations?: BehaviorAdaptation[];
}

export interface DebugVisualization {
  laneOverlay?: ImageData;
  objectBoundingBoxes: Array<{
    id: string;
    type: string;
    box: { x: number; y: number; width: number; height: number };
    confidence: number;
  }>;
  detectionRays?: Array<{ start: Vector3; end: Vector3; hit: boolean }>;
  processingStats: {
    laneDetectionTime: number;
    objectDetectionTime: number;
    signDetectionTime: number;
    totalTime: number;
  };
}

export interface BehaviorAdaptation {
  type: 'speed_adjustment' | 'lane_change' | 'following_distance' | 'reaction_time';
  confidence: number;
  parameters: { [key: string]: number };
  reason: string;
}

/**
 * Computer vision system for autonomous driving
 * Simulates lane detection, object recognition, and traffic sign detection
 */
export class ComputerVision {
  private config: ComputerVisionConfig;
  private raycaster: Raycaster;
  private lastProcessingTime: number = 0;
  private frameCount: number = 0;
  private frameRate: number = 0;
  private frameRateUpdateTime: number = 0;

  // Simulated lane detection parameters
  private laneWidth: number = 3.5; // meters
  private laneDetectionRange: number = 50.0; // meters
  private raycastPoints: number = 20;

  // Object tracking
  private trackedObjects: Map<string, DetectedObject> = new Map();
  private objectIdCounter: number = 0;

  // Machine learning and adaptation
  private behaviorHistory: BehaviorAdaptation[] = [];
  private learningData: Array<{
    timestamp: number;
    scenario: string;
    action: string;
    outcome: 'success' | 'failure';
  }> = [];

  // Debug visualization
  private debugCanvas?: HTMLCanvasElement;
  private debugContext?: CanvasRenderingContext2D;

  constructor(config: Partial<ComputerVisionConfig> = {}) {
    this.config = {
      laneDetectionEnabled: true,
      objectRecognitionEnabled: true,
      trafficSignDetectionEnabled: true,
      processingResolution: { width: 640, height: 480 },
      detectionRange: 100.0,
      confidenceThreshold: 0.7,
      debugVisualizationEnabled: false,
      machineLearningEnabled: true,
      adaptiveBehaviorEnabled: true,
      laneDetectionSensitivity: 0.8,
      objectTrackingEnabled: true,
      ...config
    };

    this.raycaster = new Raycaster();
    this.initializeDebugVisualization();
  }

  /**
   * Initialize debug visualization canvas
   */
  private initializeDebugVisualization(): void {
    if (this.config.debugVisualizationEnabled && typeof document !== 'undefined') {
      this.debugCanvas = document.createElement('canvas');
      this.debugCanvas.width = this.config.processingResolution.width;
      this.debugCanvas.height = this.config.processingResolution.height;
      this.debugContext = this.debugCanvas.getContext('2d') || undefined;
    }
  }

  /**
   * Process camera data and extract driving information
   */
  processFrame(
    camera: Camera,
    scene: Scene,
    vehiclePosition: Vector3,
    vehicleHeading: Vector3,
    cameraSensor?: CameraSensor
  ): VisionProcessingResult {
    const startTime = performance.now();
    const debugStats = {
      laneDetectionTime: 0,
      objectDetectionTime: 0,
      signDetectionTime: 0,
      totalTime: 0
    };

    const result: VisionProcessingResult = {
      detectedObjects: [],
      trafficSigns: [],
      processingTime: 0,
      frameRate: this.frameRate
    };

    // Lane detection with timing
    if (this.config.laneDetectionEnabled) {
      const laneStart = performance.now();
      result.laneInfo = this.detectLanesAdvanced(vehiclePosition, vehicleHeading, scene, cameraSensor);
      debugStats.laneDetectionTime = performance.now() - laneStart;
    }

    // Object detection with tracking
    if (this.config.objectRecognitionEnabled) {
      const objectStart = performance.now();
      result.detectedObjects = this.detectObjectsAdvanced(vehiclePosition, vehicleHeading, scene, cameraSensor);
      debugStats.objectDetectionTime = performance.now() - objectStart;
    }

    // Traffic sign detection with response generation
    if (this.config.trafficSignDetectionEnabled) {
      const signStart = performance.now();
      result.trafficSigns = this.detectTrafficSignsAdvanced(vehiclePosition, vehicleHeading, scene);
      debugStats.signDetectionTime = performance.now() - signStart;
    }

    // Behavior adaptation
    if (this.config.adaptiveBehaviorEnabled) {
      result.behaviorAdaptations = this.generateBehaviorAdaptations(result, vehiclePosition, vehicleHeading);
    }

    // Debug visualization
    if (this.config.debugVisualizationEnabled) {
      result.debugVisualization = this.generateDebugVisualization(result, debugStats);
    }

    const endTime = performance.now();
    result.processingTime = endTime - startTime;
    debugStats.totalTime = result.processingTime;

    this.updateFrameRate();
    this.lastProcessingTime = endTime;

    // Update machine learning data
    if (this.config.machineLearningEnabled) {
      this.updateLearningData(result, vehiclePosition, vehicleHeading);
    }

    return result;
  }

  /**
   * Advanced lane detection using camera sensor data
   */
  private detectLanesAdvanced(
    vehiclePosition: Vector3, 
    vehicleHeading: Vector3, 
    scene: Scene,
    cameraSensor?: CameraSensor
  ): LaneInfo | undefined {
    // Use camera sensor data if available
    if (cameraSensor) {
      const cameraReading = cameraSensor.getLastReading();
      if (cameraReading && cameraReading.imageData) {
        return this.detectLanesFromImageData(cameraReading.imageData, vehiclePosition, vehicleHeading);
      }
    }

    // Fallback to raycasting method
    return this.detectLanes(vehiclePosition, vehicleHeading, scene);
  }

  /**
   * Detect lanes from camera image data using computer vision algorithms
   */
  private detectLanesFromImageData(
    imageData: ImageData, 
    vehiclePosition: Vector3, 
    vehicleHeading: Vector3
  ): LaneInfo | undefined {
    if (!imageData) return undefined;

    const width = imageData.width;
    const height = imageData.height;
    const data = imageData.data;

    // Edge detection for lane markings
    const edges = this.detectEdges(data, width, height);
    
    // Hough transform to detect lines
    const lines = this.houghLineTransform(edges, width, height);
    
    // Filter and classify lines as lane boundaries
    const laneLines = this.classifyLaneLines(lines, width, height);
    
    if (laneLines.left.length === 0 && laneLines.right.length === 0) {
      return undefined;
    }

    // Convert image coordinates to world coordinates
    const leftBoundary = this.imageLinesToWorldPoints(laneLines.left, vehiclePosition, vehicleHeading);
    const rightBoundary = this.imageLinesToWorldPoints(laneLines.right, vehiclePosition, vehicleHeading);
    const centerLine = this.calculateCenterLine(leftBoundary, rightBoundary);

    // Calculate lane position
    const lanePosition = this.calculateLanePosition(vehiclePosition, centerLine, leftBoundary, rightBoundary);

    return {
      leftBoundary,
      rightBoundary,
      centerLine,
      width: this.laneWidth,
      lanePosition
    };
  }

  /**
   * Detect edges in image data using Sobel operator
   */
  private detectEdges(data: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
    const edges = new Uint8ClampedArray(width * height);
    
    // Sobel kernels
    const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
    const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let gx = 0, gy = 0;
        
        // Apply Sobel kernels
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const idx = ((y + ky) * width + (x + kx)) * 4;
            const gray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
            const kernelIdx = (ky + 1) * 3 + (kx + 1);
            
            gx += gray * sobelX[kernelIdx];
            gy += gray * sobelY[kernelIdx];
          }
        }
        
        const magnitude = Math.sqrt(gx * gx + gy * gy);
        edges[y * width + x] = Math.min(255, magnitude);
      }
    }
    
    return edges;
  }

  /**
   * Hough line transform to detect straight lines
   */
  private houghLineTransform(edges: Uint8ClampedArray, width: number, height: number): Array<{
    rho: number;
    theta: number;
    votes: number;
  }> {
    const lines: Array<{ rho: number; theta: number; votes: number }> = [];
    const threshold = Math.floor(Math.min(width, height) * 0.1);
    
    // Hough space parameters
    const maxRho = Math.sqrt(width * width + height * height);
    const rhoStep = 1;
    const thetaStep = Math.PI / 180;
    const rhoSize = Math.floor(2 * maxRho / rhoStep);
    const thetaSize = Math.floor(Math.PI / thetaStep);
    
    // Accumulator array
    const accumulator = new Array(rhoSize * thetaSize).fill(0);
    
    // Vote for lines
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (edges[y * width + x] > 50) { // Edge threshold
          for (let thetaIdx = 0; thetaIdx < thetaSize; thetaIdx++) {
            const theta = thetaIdx * thetaStep;
            const rho = x * Math.cos(theta) + y * Math.sin(theta);
            const rhoIdx = Math.floor((rho + maxRho) / rhoStep);
            
            if (rhoIdx >= 0 && rhoIdx < rhoSize) {
              accumulator[rhoIdx * thetaSize + thetaIdx]++;
            }
          }
        }
      }
    }
    
    // Find peaks in accumulator
    for (let rhoIdx = 0; rhoIdx < rhoSize; rhoIdx++) {
      for (let thetaIdx = 0; thetaIdx < thetaSize; thetaIdx++) {
        const votes = accumulator[rhoIdx * thetaSize + thetaIdx];
        if (votes > threshold) {
          const rho = (rhoIdx * rhoStep) - maxRho;
          const theta = thetaIdx * thetaStep;
          lines.push({ rho, theta, votes });
        }
      }
    }
    
    // Sort by votes and return top lines
    return lines.sort((a, b) => b.votes - a.votes).slice(0, 10);
  }

  /**
   * Classify detected lines as left or right lane boundaries
   */
  private classifyLaneLines(lines: Array<{ rho: number; theta: number; votes: number }>, width: number, height: number): {
    left: Array<{ rho: number; theta: number; votes: number }>;
    right: Array<{ rho: number; theta: number; votes: number }>;
  } {
    const left: Array<{ rho: number; theta: number; votes: number }> = [];
    const right: Array<{ rho: number; theta: number; votes: number }> = [];
    
    const centerX = width / 2;
    
    for (const line of lines) {
      // Calculate line position at bottom of image
      const y = height - 1;
      const x = (line.rho - y * Math.sin(line.theta)) / Math.cos(line.theta);
      
      // Classify based on position relative to center
      if (x < centerX) {
        left.push(line);
      } else {
        right.push(line);
      }
    }
    
    return { left, right };
  }

  /**
   * Convert image line coordinates to world points
   */
  private imageLinesToWorldPoints(
    lines: Array<{ rho: number; theta: number; votes: number }>,
    vehiclePosition: Vector3,
    vehicleHeading: Vector3
  ): Vector3[] {
    const worldPoints: Vector3[] = [];
    
    if (lines.length === 0) return worldPoints;
    
    // Use the line with most votes
    const bestLine = lines[0];
    
    // Generate points along the line in world coordinates
    for (let i = 0; i < this.raycastPoints; i++) {
      const distance = (i + 1) * (this.laneDetectionRange / this.raycastPoints);
      const forwardPoint = vehiclePosition.clone().add(vehicleHeading.clone().multiplyScalar(distance));
      
      // Apply lane offset based on detected line
      const lateralOffset = this.calculateLateralOffset(bestLine, distance);
      const rightVector = new Vector3(-vehicleHeading.z, 0, vehicleHeading.x).normalize();
      const worldPoint = forwardPoint.add(rightVector.multiplyScalar(lateralOffset));
      
      worldPoints.push(worldPoint);
    }
    
    return worldPoints;
  }

  /**
   * Calculate lateral offset from detected line
   */
  private calculateLateralOffset(line: { rho: number; theta: number; votes: number }, distance: number): number {
    // Simplified calculation - in reality this would be more complex
    const baseOffset = line.rho * 0.01; // Convert to meters
    return baseOffset * (1 + distance * 0.01); // Slight perspective adjustment
  }

  /**
   * Calculate center line from left and right boundaries
   */
  private calculateCenterLine(leftBoundary: Vector3[], rightBoundary: Vector3[]): Vector3[] {
    const centerLine: Vector3[] = [];
    const maxPoints = Math.max(leftBoundary.length, rightBoundary.length);
    
    for (let i = 0; i < maxPoints; i++) {
      const leftPoint = leftBoundary[Math.min(i, leftBoundary.length - 1)];
      const rightPoint = rightBoundary[Math.min(i, rightBoundary.length - 1)];
      
      if (leftPoint && rightPoint) {
        const centerPoint = leftPoint.clone().lerp(rightPoint, 0.5);
        centerLine.push(centerPoint);
      }
    }
    
    return centerLine;
  }

  /**
   * Calculate vehicle's position within the lane
   */
  private calculateLanePosition(
    vehiclePosition: Vector3,
    centerLine: Vector3[],
    leftBoundary: Vector3[],
    rightBoundary: Vector3[]
  ): number {
    if (centerLine.length === 0) return 0;
    
    const nearestCenterPoint = centerLine[0];
    const nearestLeftPoint = leftBoundary[0];
    const nearestRightPoint = rightBoundary[0];
    
    if (!nearestLeftPoint || !nearestRightPoint) return 0;
    
    // Calculate lateral distance from center line
    const toVehicle = vehiclePosition.clone().sub(nearestCenterPoint);
    const toRight = nearestRightPoint.clone().sub(nearestCenterPoint);
    
    // Project vehicle position onto lane width vector
    const laneWidth = nearestLeftPoint.distanceTo(nearestRightPoint);
    const lateralDistance = toVehicle.dot(toRight.normalize());
    
    // Normalize to -1 (left) to 1 (right)
    return Math.max(-1, Math.min(1, (lateralDistance * 2) / laneWidth));
  }

  /**
   * Detect lane boundaries and center line (original method)
   */
  private detectLanes(vehiclePosition: Vector3, vehicleHeading: Vector3, scene: Scene): LaneInfo | undefined {
    const leftBoundary: Vector3[] = [];
    const rightBoundary: Vector3[] = [];
    const centerLine: Vector3[] = [];

    // Create perpendicular vector for lane width detection
    const rightVector = new Vector3(-vehicleHeading.z, 0, vehicleHeading.x).normalize();
    const leftVector = rightVector.clone().negate();

    // Cast rays forward to detect lane boundaries
    for (let i = 0; i < this.raycastPoints; i++) {
      const distance = (i + 1) * (this.laneDetectionRange / this.raycastPoints);
      const forwardPoint = vehiclePosition.clone().add(vehicleHeading.clone().multiplyScalar(distance));

      // Cast rays left and right to find lane boundaries
      const leftBoundaryPoint = this.findLaneBoundary(forwardPoint, leftVector, scene);
      const rightBoundaryPoint = this.findLaneBoundary(forwardPoint, rightVector, scene);

      if (leftBoundaryPoint && rightBoundaryPoint) {
        leftBoundary.push(leftBoundaryPoint);
        rightBoundary.push(rightBoundaryPoint);
        
        // Calculate center line
        const centerPoint = leftBoundaryPoint.clone().lerp(rightBoundaryPoint, 0.5);
        centerLine.push(centerPoint);
      } else {
        // Fallback: use standard lane assumptions
        const leftPoint = forwardPoint.clone().add(leftVector.clone().multiplyScalar(this.laneWidth / 2));
        const rightPoint = forwardPoint.clone().add(rightVector.clone().multiplyScalar(this.laneWidth / 2));
        const centerPoint = forwardPoint.clone();
        
        leftBoundary.push(leftPoint);
        rightBoundary.push(rightPoint);
        centerLine.push(centerPoint);
      }
    }

    if (centerLine.length === 0) {
      return undefined; // No lane data
    }

    // Calculate lane position (-1 to 1, where 0 is center)
    const nearestCenterPoint = centerLine[0];
    const lateralOffset = vehiclePosition.clone().sub(nearestCenterPoint);
    const rightVector2 = new Vector3(-vehicleHeading.z, 0, vehicleHeading.x).normalize();
    const lanePosition = lateralOffset.dot(rightVector2) / (this.laneWidth / 2);

    return {
      leftBoundary,
      rightBoundary,
      centerLine,
      width: this.laneWidth,
      lanePosition: Math.max(-1, Math.min(1, lanePosition))
    };
  }

  /**
   * Find lane boundary using raycasting
   */
  private findLaneBoundary(startPoint: Vector3, direction: Vector3, scene: Scene): Vector3 | null {
    // Cast ray to find road edge or lane marking
    this.raycaster.set(startPoint, direction);
    const intersects = this.raycaster.intersectObjects(scene.children, true);

    for (const intersect of intersects) {
      // Check if this is a road surface or lane marking
      if (this.isRoadSurface(intersect.object)) {
        const distance = startPoint.distanceTo(intersect.point);
        if (distance > 0.5 && distance < this.laneWidth) {
          return intersect.point;
        }
      }
    }

    // Fallback: assume standard lane width
    return startPoint.clone().add(direction.clone().multiplyScalar(this.laneWidth / 2));
  }

  /**
   * Check if an object represents a road surface
   */
  private isRoadSurface(object: any): boolean {
    // Simple heuristic based on object name or material
    const name = object.name?.toLowerCase() || '';
    return name.includes('road') || name.includes('asphalt') || name.includes('lane');
  }

  /**
   * Advanced object detection with tracking
   */
  private detectObjectsAdvanced(
    vehiclePosition: Vector3, 
    vehicleHeading: Vector3, 
    scene: Scene,
    cameraSensor?: CameraSensor
  ): DetectedObject[] {
    let detectedObjects: DetectedObject[] = [];

    // Use camera sensor data if available
    if (cameraSensor) {
      const cameraReading = cameraSensor.getLastReading();
      if (cameraReading && cameraReading.detectedObjects) {
        detectedObjects = this.convertCameraObjects(cameraReading.detectedObjects, vehiclePosition);
      }
    }

    // Supplement with raycasting detection
    const raycastObjects = this.detectObjects(vehiclePosition, vehicleHeading, scene);
    detectedObjects = this.mergeObjectDetections(detectedObjects, raycastObjects);

    // Update object tracking
    if (this.config.objectTrackingEnabled) {
      detectedObjects = this.updateObjectTracking(detectedObjects);
    }

    return detectedObjects;
  }

  /**
   * Convert camera sensor objects to computer vision format
   */
  private convertCameraObjects(cameraObjects: any[], vehiclePosition: Vector3): DetectedObject[] {
    return cameraObjects.map(obj => ({
      id: obj.id || this.generateObjectId(),
      type: obj.type,
      position: vehiclePosition.clone().add(obj.relativePosition),
      size: new Vector3(2, 1.5, 4), // Default size
      confidence: obj.confidence,
      lastSeen: performance.now(),
      boundingBox: obj.boundingBox
    }));
  }

  /**
   * Merge object detections from different sources
   */
  private mergeObjectDetections(cameraObjects: DetectedObject[], raycastObjects: DetectedObject[]): DetectedObject[] {
    const merged: DetectedObject[] = [...cameraObjects];
    const mergeDistance = 3.0; // meters

    for (const raycastObj of raycastObjects) {
      let found = false;
      
      for (const cameraObj of cameraObjects) {
        if (cameraObj.type === raycastObj.type && 
            cameraObj.position.distanceTo(raycastObj.position) < mergeDistance) {
          // Merge confidence and update position
          cameraObj.confidence = Math.max(cameraObj.confidence, raycastObj.confidence);
          cameraObj.position.lerp(raycastObj.position, 0.3); // Weighted average
          found = true;
          break;
        }
      }
      
      if (!found) {
        merged.push({
          ...raycastObj,
          id: this.generateObjectId(),
          lastSeen: performance.now()
        });
      }
    }

    return merged;
  }

  /**
   * Update object tracking with history
   */
  private updateObjectTracking(detectedObjects: DetectedObject[]): DetectedObject[] {
    const currentTime = performance.now();
    const trackingTimeout = 2000; // 2 seconds
    const maxHistoryLength = 10;

    // Update existing tracked objects
    for (const obj of detectedObjects) {
      const tracked = this.trackedObjects.get(obj.id);
      
      if (tracked) {
        // Update tracking history
        if (!tracked.trackingHistory) tracked.trackingHistory = [];
        tracked.trackingHistory.push(obj.position.clone());
        
        if (tracked.trackingHistory.length > maxHistoryLength) {
          tracked.trackingHistory.shift();
        }
        
        // Estimate velocity
        if (tracked.trackingHistory.length >= 2) {
          const prev = tracked.trackingHistory[tracked.trackingHistory.length - 2];
          const curr = tracked.trackingHistory[tracked.trackingHistory.length - 1];
          const deltaTime = (currentTime - tracked.lastSeen) / 1000; // seconds
          
          if (deltaTime > 0) {
            obj.velocity = curr.clone().sub(prev).divideScalar(deltaTime);
          }
        }
        
        // Update tracked object
        tracked.position = obj.position;
        tracked.confidence = obj.confidence;
        tracked.lastSeen = currentTime;
        tracked.velocity = obj.velocity;
        tracked.trackingHistory = tracked.trackingHistory;
      } else {
        // New object
        obj.trackingHistory = [obj.position.clone()];
        obj.lastSeen = currentTime;
      }
      
      this.trackedObjects.set(obj.id, obj);
    }

    // Remove old tracked objects
    for (const [id, obj] of this.trackedObjects.entries()) {
      if (currentTime - obj.lastSeen > trackingTimeout) {
        this.trackedObjects.delete(id);
      }
    }

    return detectedObjects;
  }

  /**
   * Generate unique object ID
   */
  private generateObjectId(): string {
    return `obj_${++this.objectIdCounter}_${Date.now()}`;
  }

  /**
   * Detect objects in the environment (original method)
   */
  private detectObjects(vehiclePosition: Vector3, vehicleHeading: Vector3, scene: Scene): DetectedObject[] {
    const detectedObjects: DetectedObject[] = [];

    // Cast rays in multiple directions to detect objects
    const rayDirections = this.generateRayDirections(vehicleHeading);

    for (const direction of rayDirections) {
      this.raycaster.set(vehiclePosition, direction);
      this.raycaster.far = this.config.detectionRange;
      
      const intersects = this.raycaster.intersectObjects(scene.children, true);

      for (const intersect of intersects) {
        const distance = vehiclePosition.distanceTo(intersect.point);
        
        if (distance > 0.5 && distance < this.config.detectionRange) {
          const objectType = this.classifyObject(intersect.object);
          
          if (objectType && objectType !== 'traffic_sign') { // Handle traffic signs separately
            const size = this.estimateObjectSize(intersect.object);
            const confidence = this.calculateConfidence(distance, objectType);

            if (confidence >= this.config.confidenceThreshold) {
              detectedObjects.push({
                type: objectType,
                position: intersect.point,
                size,
                confidence
              });
            }
          }
        }
      }
    }

    // Also check all scene objects directly for more reliable detection
    scene.traverse((object) => {
      if (object.name && object.position) {
        const distance = vehiclePosition.distanceTo(object.position);
        if (distance > 0.5 && distance < this.config.detectionRange) {
          const objectType = this.classifyObject(object);
          
          if (objectType && objectType !== 'traffic_sign') {
            const size = this.estimateObjectSize(object);
            const confidence = this.calculateConfidence(distance, objectType);

            if (confidence >= this.config.confidenceThreshold) {
              detectedObjects.push({
                type: objectType,
                position: object.position.clone(),
                size,
                confidence
              });
            }
          }
        }
      }
    });

    // Remove duplicate detections
    return this.removeDuplicateObjects(detectedObjects);
  }

  /**
   * Generate ray directions for object detection
   */
  private generateRayDirections(vehicleHeading: Vector3): Vector3[] {
    const directions: Vector3[] = [];
    const baseDirection = vehicleHeading.clone().normalize();
    
    // Forward rays with different angles
    for (let angle = -Math.PI / 4; angle <= Math.PI / 4; angle += Math.PI / 8) {
      const direction = baseDirection.clone();
      direction.applyAxisAngle(new Vector3(0, 1, 0), angle);
      directions.push(direction);
    }

    return directions;
  }

  /**
   * Classify detected object type
   */
  private classifyObject(object: any): DetectedObject['type'] | null {
    const name = object.name?.toLowerCase() || '';
    
    if (name.includes('vehicle') || name.includes('car')) {
      return 'vehicle';
    } else if (name.includes('pedestrian') || name.includes('person')) {
      return 'pedestrian';
    } else if (name.includes('sign')) {
      return 'traffic_sign';
    } else if (name.includes('obstacle') || name.includes('barrier')) {
      return 'obstacle';
    }

    // Default classification based on size and position
    const size = this.estimateObjectSize(object);
    if (size.y > 1.5 && size.x > 1.0) {
      return 'vehicle';
    } else if (size.y > 0.5 && size.y < 2.0) {
      return 'pedestrian';
    } else {
      return 'obstacle';
    }
  }

  /**
   * Estimate object size from bounding box
   */
  private estimateObjectSize(object: any): Vector3 {
    // Simplified size estimation
    if (object.geometry && object.geometry.boundingBox) {
      const box = object.geometry.boundingBox;
      return new Vector3(
        box.max.x - box.min.x,
        box.max.y - box.min.y,
        box.max.z - box.min.z
      );
    }

    // Default size
    return new Vector3(2, 1.5, 4);
  }

  /**
   * Calculate detection confidence
   */
  private calculateConfidence(distance: number, objectType: DetectedObject['type']): number {
    let baseConfidence = 0.9;

    // Reduce confidence with distance
    const distanceFactor = Math.max(0.1, 1.0 - distance / this.config.detectionRange);
    baseConfidence *= distanceFactor;

    // Adjust confidence based on object type
    switch (objectType) {
      case 'vehicle':
        baseConfidence *= 0.95;
        break;
      case 'traffic_sign':
        baseConfidence *= 0.9;
        break;
      case 'pedestrian':
        baseConfidence *= 0.85;
        break;
      case 'obstacle':
        baseConfidence *= 0.8;
        break;
    }

    return baseConfidence;
  }

  /**
   * Remove duplicate object detections
   */
  private removeDuplicateObjects(objects: DetectedObject[]): DetectedObject[] {
    const filtered: DetectedObject[] = [];
    const mergeDistance = 2.0; // meters

    for (const obj of objects) {
      let merged = false;

      for (const existing of filtered) {
        if (existing.type === obj.type && 
            existing.position.distanceTo(obj.position) < mergeDistance) {
          // Merge with existing detection (keep higher confidence)
          if (obj.confidence > existing.confidence) {
            existing.position = obj.position;
            existing.confidence = obj.confidence;
          }
          merged = true;
          break;
        }
      }

      if (!merged) {
        filtered.push(obj);
      }
    }

    return filtered;
  }

  /**
   * Advanced traffic sign detection with vehicle response generation
   */
  private detectTrafficSignsAdvanced(vehiclePosition: Vector3, vehicleHeading: Vector3, scene: Scene): TrafficSign[] {
    const trafficSigns = this.detectTrafficSigns(vehiclePosition, vehicleHeading, scene);
    
    // Enhance signs with response information
    return trafficSigns.map(sign => ({
      ...sign,
      response: this.generateTrafficSignResponse(sign, vehiclePosition, vehicleHeading)
    }));
  }

  /**
   * Generate appropriate vehicle response to traffic sign
   */
  private generateTrafficSignResponse(sign: TrafficSign, vehiclePosition: Vector3, vehicleHeading: Vector3): any {
    const response: any = {
      action: 'none',
      parameters: {},
      urgency: 'low'
    };

    switch (sign.type) {
      case 'stop':
        if (sign.distance < 20) {
          response.action = 'stop';
          response.parameters = {
            stopDistance: Math.max(2, sign.distance - 3),
            stopDuration: 3000 // 3 seconds
          };
          response.urgency = sign.distance < 10 ? 'high' : 'medium';
        }
        break;

      case 'speed_limit':
        if (sign.value && sign.distance < 50) {
          response.action = 'adjust_speed';
          response.parameters = {
            targetSpeed: sign.value,
            adjustmentRate: 0.5 // m/s per second
          };
          response.urgency = 'medium';
        }
        break;

      case 'traffic_light':
        if (sign.distance < 30) {
          switch (sign.state) {
            case 'red':
              response.action = 'stop';
              response.parameters = {
                stopDistance: Math.max(2, sign.distance - 5)
              };
              response.urgency = 'high';
              break;
            case 'yellow':
              response.action = sign.distance < 15 ? 'stop' : 'proceed_with_caution';
              response.parameters = {
                stopDistance: sign.distance < 15 ? Math.max(2, sign.distance - 3) : undefined
              };
              response.urgency = 'high';
              break;
            case 'green':
              response.action = 'proceed';
              response.urgency = 'low';
              break;
          }
        }
        break;

      case 'yield':
        if (sign.distance < 25) {
          response.action = 'yield';
          response.parameters = {
            checkDistance: 15,
            maxWaitTime: 5000 // 5 seconds
          };
          response.urgency = 'medium';
        }
        break;
    }

    return response;
  }

  /**
   * Detect traffic signs (original method)
   */
  private detectTrafficSigns(vehiclePosition: Vector3, vehicleHeading: Vector3, scene: Scene): TrafficSign[] {
    const trafficSigns: TrafficSign[] = [];

    // Check all scene objects directly for traffic signs
    scene.traverse((object) => {
      if (object.name && object.position) {
        const signType = this.identifyTrafficSign(object);
        
        if (signType) {
          const distance = vehiclePosition.distanceTo(object.position);
          
          if (distance < 50.0) { // Traffic sign detection range
            trafficSigns.push({
              type: signType.type,
              position: object.position.clone(),
              value: signType.value,
              state: signType.state,
              distance
            });
          }
        }
      }
    });

    return this.removeDuplicateTrafficSigns(trafficSigns);
  }

  /**
   * Identify traffic sign type
   */
  private identifyTrafficSign(object: any): { type: TrafficSign['type']; value?: number; state?: string } | null {
    const name = object.name?.toLowerCase() || '';
    
    if (name.includes('stop')) {
      return { type: 'stop' };
    } else if (name.includes('speed') || name.includes('limit')) {
      // Extract speed limit value from name if possible
      const match = name.match(/(\d+)/);
      const value = match ? parseInt(match[1]) : 15;
      return { type: 'speed_limit', value };
    } else if (name.includes('traffic') && name.includes('light')) {
      // Simulate traffic light state
      const states = ['red', 'yellow', 'green'];
      const state = states[Math.floor(Math.random() * states.length)];
      return { type: 'traffic_light', state };
    } else if (name.includes('yield')) {
      return { type: 'yield' };
    }

    return null;
  }

  /**
   * Remove duplicate traffic sign detections
   */
  private removeDuplicateTrafficSigns(signs: TrafficSign[]): TrafficSign[] {
    const filtered: TrafficSign[] = [];
    const mergeDistance = 3.0; // meters

    for (const sign of signs) {
      let merged = false;

      for (const existing of filtered) {
        if (existing.type === sign.type && 
            existing.position.distanceTo(sign.position) < mergeDistance) {
          // Keep the closer detection
          if (sign.distance < existing.distance) {
            existing.position = sign.position;
            existing.distance = sign.distance;
            existing.value = sign.value;
            existing.state = sign.state;
          }
          merged = true;
          break;
        }
      }

      if (!merged) {
        filtered.push(sign);
      }
    }

    return filtered.sort((a, b) => a.distance - b.distance);
  }

  /**
   * Update frame rate calculation
   */
  private updateFrameRate(): void {
    this.frameCount++;
    const currentTime = performance.now();
    
    if (currentTime - this.frameRateUpdateTime >= 1000) {
      this.frameRate = this.frameCount;
      this.frameCount = 0;
      this.frameRateUpdateTime = currentTime;
    }
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<ComputerVisionConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): ComputerVisionConfig {
    return { ...this.config };
  }

  /**
   * Generate behavior adaptations based on vision data
   */
  private generateBehaviorAdaptations(
    result: VisionProcessingResult,
    vehiclePosition: Vector3,
    vehicleHeading: Vector3
  ): BehaviorAdaptation[] {
    const adaptations: BehaviorAdaptation[] = [];

    // Speed adjustment based on detected objects
    const nearbyObjects = result.detectedObjects.filter(obj => 
      vehiclePosition.distanceTo(obj.position) < 20
    );

    if (nearbyObjects.length > 0) {
      adaptations.push({
        type: 'speed_adjustment',
        confidence: 0.8,
        parameters: { speedReduction: 0.2 },
        reason: `${nearbyObjects.length} objects detected nearby`
      });
    }

    // Lane change suggestion based on lane position
    if (result.laneInfo && Math.abs(result.laneInfo.lanePosition) > 0.7) {
      adaptations.push({
        type: 'lane_change',
        confidence: 0.6,
        parameters: { 
          direction: result.laneInfo.lanePosition > 0 ? -1 : 1,
          urgency: Math.abs(result.laneInfo.lanePosition)
        },
        reason: 'Vehicle drifting from lane center'
      });
    }

    // Following distance adjustment
    const vehiclesAhead = result.detectedObjects.filter(obj => {
      const toObject = obj.position.clone().sub(vehiclePosition);
      return obj.type === 'vehicle' && toObject.dot(vehicleHeading) > 0 && toObject.length() < 30;
    });

    if (vehiclesAhead.length > 0) {
      const closestDistance = Math.min(...vehiclesAhead.map(v => 
        vehiclePosition.distanceTo(v.position)
      ));
      
      if (closestDistance < 15) {
        adaptations.push({
          type: 'following_distance',
          confidence: 0.9,
          parameters: { 
            targetDistance: 20,
            currentDistance: closestDistance
          },
          reason: 'Vehicle following too closely'
        });
      }
    }

    // Store adaptations for learning
    this.behaviorHistory.push(...adaptations);
    if (this.behaviorHistory.length > 100) {
      this.behaviorHistory.splice(0, 50); // Keep recent history
    }

    return adaptations;
  }

  /**
   * Generate debug visualization data
   */
  private generateDebugVisualization(
    result: VisionProcessingResult,
    debugStats: any
  ): DebugVisualization {
    const visualization: DebugVisualization = {
      objectBoundingBoxes: [],
      processingStats: debugStats
    };

    // Object bounding boxes
    for (const obj of result.detectedObjects) {
      if (obj.boundingBox) {
        visualization.objectBoundingBoxes.push({
          id: obj.id,
          type: obj.type,
          box: obj.boundingBox,
          confidence: obj.confidence
        });
      }
    }

    // Lane overlay (if debug canvas is available)
    if (this.debugContext && result.laneInfo) {
      visualization.laneOverlay = this.generateLaneOverlay(result.laneInfo);
    }

    return visualization;
  }

  /**
   * Generate lane overlay for debug visualization
   */
  private generateLaneOverlay(laneInfo: LaneInfo): ImageData | undefined {
    if (!this.debugContext) return undefined;

    const width = this.config.processingResolution.width;
    const height = this.config.processingResolution.height;

    // Clear canvas
    this.debugContext.clearRect(0, 0, width, height);

    // Draw lane boundaries
    this.debugContext.strokeStyle = 'red';
    this.debugContext.lineWidth = 2;
    this.debugContext.beginPath();
    
    // Draw left boundary
    for (let i = 0; i < laneInfo.leftBoundary.length; i++) {
      const point = this.worldToImageCoordinates(laneInfo.leftBoundary[i]);
      if (i === 0) {
        this.debugContext.moveTo(point.x, point.y);
      } else {
        this.debugContext.lineTo(point.x, point.y);
      }
    }
    this.debugContext.stroke();

    // Draw right boundary
    this.debugContext.strokeStyle = 'blue';
    this.debugContext.beginPath();
    for (let i = 0; i < laneInfo.rightBoundary.length; i++) {
      const point = this.worldToImageCoordinates(laneInfo.rightBoundary[i]);
      if (i === 0) {
        this.debugContext.moveTo(point.x, point.y);
      } else {
        this.debugContext.lineTo(point.x, point.y);
      }
    }
    this.debugContext.stroke();

    // Draw center line
    this.debugContext.strokeStyle = 'green';
    this.debugContext.setLineDash([5, 5]);
    this.debugContext.beginPath();
    for (let i = 0; i < laneInfo.centerLine.length; i++) {
      const point = this.worldToImageCoordinates(laneInfo.centerLine[i]);
      if (i === 0) {
        this.debugContext.moveTo(point.x, point.y);
      } else {
        this.debugContext.lineTo(point.x, point.y);
      }
    }
    this.debugContext.stroke();
    this.debugContext.setLineDash([]);

    return this.debugContext.getImageData(0, 0, width, height);
  }

  /**
   * Convert world coordinates to image coordinates
   */
  private worldToImageCoordinates(worldPoint: Vector3): { x: number; y: number } {
    // Simplified projection - in reality this would use camera projection matrix
    const width = this.config.processingResolution.width;
    const height = this.config.processingResolution.height;
    
    // Simple perspective projection
    const distance = worldPoint.z;
    const fov = Math.PI / 3; // 60 degrees
    const scale = height / (2 * Math.tan(fov / 2));
    
    const x = (worldPoint.x / distance) * scale + width / 2;
    const y = height - (worldPoint.y / distance) * scale - height / 2;
    
    return { x, y };
  }

  /**
   * Update machine learning data
   */
  private updateLearningData(
    result: VisionProcessingResult,
    vehiclePosition: Vector3,
    vehicleHeading: Vector3
  ): void {
    const scenario = this.classifyScenario(result);
    
    this.learningData.push({
      timestamp: performance.now(),
      scenario,
      action: 'process_frame',
      outcome: 'success'
    });

    // Keep recent learning data
    if (this.learningData.length > 1000) {
      this.learningData.splice(0, 500);
    }
  }

  /**
   * Classify current driving scenario
   */
  private classifyScenario(result: VisionProcessingResult): string {
    const objectCount = result.detectedObjects.length;
    const hasTrafficSigns = result.trafficSigns.length > 0;
    const hasLaneInfo = !!result.laneInfo;

    if (objectCount > 5) return 'heavy_traffic';
    if (hasTrafficSigns) return 'intersection';
    if (hasLaneInfo && result.laneInfo!.lanePosition > 0.5) return 'lane_change_needed';
    if (objectCount > 0) return 'normal_traffic';
    return 'clear_road';
  }

  /**
   * Get tracked objects
   */
  getTrackedObjects(): Map<string, DetectedObject> {
    return new Map(this.trackedObjects);
  }

  /**
   * Get behavior adaptation history
   */
  getBehaviorHistory(): BehaviorAdaptation[] {
    return [...this.behaviorHistory];
  }

  /**
   * Get machine learning data
   */
  getLearningData(): Array<{
    timestamp: number;
    scenario: string;
    action: string;
    outcome: 'success' | 'failure';
  }> {
    return [...this.learningData];
  }

  /**
   * Clear tracking data
   */
  clearTrackingData(): void {
    this.trackedObjects.clear();
    this.behaviorHistory.length = 0;
    this.learningData.length = 0;
  }

  /**
   * Get debug canvas for external rendering
   */
  getDebugCanvas(): HTMLCanvasElement | undefined {
    return this.debugCanvas;
  }

  /**
   * Get processing statistics
   */
  getStats(): {
    lastProcessingTime: number;
    frameRate: number;
    detectionRange: number;
    trackedObjectCount: number;
    behaviorAdaptationCount: number;
    learningDataSize: number;
  } {
    return {
      lastProcessingTime: this.lastProcessingTime,
      frameRate: this.frameRate,
      detectionRange: this.config.detectionRange,
      trackedObjectCount: this.trackedObjects.size,
      behaviorAdaptationCount: this.behaviorHistory.length,
      learningDataSize: this.learningData.length
    };
  }
}