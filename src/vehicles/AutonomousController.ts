import { Vector3, Camera, Scene } from 'three';
import { VehicleController, ControlMode, InputDevice, ControllerStatus, InputState } from './VehicleController';
import { VehicleControlInput } from './Vehicle';
import { PathPlanning, PathPlanningResult } from '../ai/PathPlanning';
import { ObstacleAvoidance, AvoidanceResult } from '../ai/ObstacleAvoidance';
import { ObstacleDetection, DetectedObstacle } from '../ai/ObstacleDetection';
import { AutonomousBehaviorTree, BehaviorContext, BehaviorOutput } from '../ai/BehaviorTree';
import { ComputerVision, VisionProcessingResult } from '../ai/ComputerVision';

export interface AutonomousConfig {
  maxSpeed: number;
  cruiseSpeed: number;
  emergencyBrakeDistance: number;
  pathPlanningEnabled: boolean;
  obstacleAvoidanceEnabled: boolean;
  laneFollowingEnabled: boolean;
  trafficRuleComplianceEnabled: boolean;
  parkingAssistEnabled: boolean;
  debugMode: boolean;
}

export interface AutonomousStatus {
  mode: 'idle' | 'navigating' | 'parking' | 'emergency' | 'error';
  currentTarget?: Vector3;
  pathProgress: number;
  obstaclesDetected: number;
  emergencyBrakeActive: boolean;
  lastDecisionTime: number;
  behaviorTreeStatus: string;
}

export interface NavigationCommand {
  type: 'goto' | 'follow_path' | 'park' | 'stop' | 'resume';
  target?: Vector3;
  path?: Vector3[];
  parkingSpot?: Vector3;
}

/**
 * Autonomous vehicle controller that integrates AI systems for self-driving
 */
export class AutonomousController extends VehicleController {
  private config: AutonomousConfig;
  private status: AutonomousStatus;
  
  // AI Systems
  private pathPlanning: PathPlanning;
  private obstacleAvoidance: ObstacleAvoidance;
  private obstacleDetection: ObstacleDetection;
  private behaviorTree: AutonomousBehaviorTree;
  private computerVision: ComputerVision;
  
  // Navigation state
  private currentPath: Vector3[] = [];
  private currentTarget?: Vector3;
  private navigationActive: boolean = false;
  
  // Sensor data
  private lastVisionResult?: VisionProcessingResult;
  private detectedObstacles: DetectedObstacle[] = [];
  
  // Performance monitoring
  private lastUpdateTime: number = 0;
  private decisionFrequency: number = 10; // Hz
  private lastDecisionTime: number = 0;

  constructor(config: Partial<AutonomousConfig> = {}) {
    super({
      deadZone: 0.0, // No dead zone for autonomous control
      sensitivity: 1.0,
      smoothing: 0.2, // Moderate smoothing for stable control
      invertSteering: false,
      invertThrottle: false
    });

    this.config = {
      maxSpeed: 15.0, // m/s
      cruiseSpeed: 10.0, // m/s
      emergencyBrakeDistance: 5.0,
      pathPlanningEnabled: true,
      obstacleAvoidanceEnabled: true,
      laneFollowingEnabled: true,
      trafficRuleComplianceEnabled: true,
      parkingAssistEnabled: true,
      debugMode: false,
      ...config
    };

    this.status = {
      mode: 'idle',
      pathProgress: 0,
      obstaclesDetected: 0,
      emergencyBrakeActive: false,
      lastDecisionTime: 0,
      behaviorTreeStatus: 'idle'
    };

    // Initialize AI systems
    this.pathPlanning = new PathPlanning();
    this.obstacleAvoidance = new ObstacleAvoidance({
      maxAvoidanceForce: 8.0,
      lookAheadTime: 3.0,
      safetyMargin: 2.0,
      emergencyBrakeDistance: this.config.emergencyBrakeDistance
    });
    this.obstacleDetection = new ObstacleDetection({
      detectionRange: 30.0,
      updateFrequency: 20,
      confidenceThreshold: 0.6
    });
    this.behaviorTree = new AutonomousBehaviorTree();
    this.computerVision = new ComputerVision({
      laneDetectionEnabled: this.config.laneFollowingEnabled,
      trafficSignDetectionEnabled: this.config.trafficRuleComplianceEnabled
    });

    this.mode = ControlMode.AUTONOMOUS;
  }

  /**
   * Initialize the autonomous controller
   */
  async initialize(): Promise<void> {
    this.lastUpdateTime = performance.now();
    this.lastDecisionTime = this.lastUpdateTime;
    
    // Initialize road network for path planning
    this.initializeRoadNetwork();
    
    if (this.config.debugMode) {
      console.log('AutonomousController initialized');
    }
  }

  /**
   * Update autonomous control system
   */
  update(deltaTime: number): VehicleControlInput {
    if (!this.isEnabled || this.mode !== ControlMode.AUTONOMOUS) {
      return { throttle: 0, brake: 0, steering: 0 };
    }

    const currentTime = performance.now();
    
    // Update at decision frequency
    if (currentTime - this.lastDecisionTime >= 1000 / this.decisionFrequency) {
      this.updateAutonomousDecision(deltaTime);
      this.lastDecisionTime = currentTime;
    }

    this.lastUpdateTime = currentTime;
    
    return this.smoothedInput;
  }

  /**
   * Main autonomous decision making update
   */
  private updateAutonomousDecision(deltaTime: number): void {
    try {
      // Update obstacle detection
      this.detectedObstacles = this.obstacleDetection.detectObstacles(
        this.getCurrentVehicleState().position,
        this.getCurrentVehicleState().velocity,
        [] // Scene objects would be passed here in real implementation
      );

      // Update status
      this.status.obstaclesDetected = this.detectedObstacles.length;

      // Create behavior context
      const context = this.createBehaviorContext(deltaTime);

      // Execute behavior tree
      const behaviorOutput = this.behaviorTree.execute(context);
      
      // Update status
      this.status.behaviorTreeStatus = behaviorOutput.debugInfo || 'running';
      this.status.emergencyBrakeActive = behaviorOutput.emergencyBrake;

      // Apply behavior output to vehicle controls
      this.applyBehaviorOutput(behaviorOutput);

      // Update navigation status
      this.updateNavigationStatus();

    } catch (error) {
      console.error('Autonomous decision update error:', error);
      this.status.mode = 'error';
      this.smoothedInput = { throttle: 0, brake: 1.0, steering: 0 };
    }
  }

  /**
   * Create behavior context for decision making
   */
  private createBehaviorContext(deltaTime: number): BehaviorContext {
    const vehicleState = this.getCurrentVehicleState();
    
    return {
      vehiclePosition: vehicleState.position,
      vehicleVelocity: vehicleState.velocity,
      vehicleHeading: vehicleState.heading,
      currentSpeed: vehicleState.velocity.length(),
      targetPosition: this.currentTarget,
      pathPoints: this.currentPath,
      obstacles: this.detectedObstacles,
      trafficSigns: this.lastVisionResult?.trafficSigns || [],
      laneInfo: this.lastVisionResult?.laneInfo,
      deltaTime
    };
  }

  /**
   * Apply behavior tree output to vehicle controls
   */
  private applyBehaviorOutput(output: BehaviorOutput): void {
    // Apply emergency brake if needed
    if (output.emergencyBrake) {
      this.smoothedInput = {
        throttle: 0,
        brake: 1.0,
        steering: 0
      };
      this.status.mode = 'emergency';
      return;
    }

    // Apply normal control output
    this.smoothedInput = {
      throttle: Math.max(0, Math.min(1, output.throttle)),
      brake: Math.max(0, Math.min(1, output.brake)),
      steering: Math.max(-1, Math.min(1, output.steering))
    };

    // Update mode based on behavior
    if (this.navigationActive && this.currentPath.length > 0) {
      this.status.mode = 'navigating';
    } else {
      this.status.mode = 'idle';
    }
  }

  /**
   * Process navigation command
   */
  executeNavigationCommand(command: NavigationCommand): boolean {
    try {
      switch (command.type) {
        case 'goto':
          return this.navigateToTarget(command.target!);
        
        case 'follow_path':
          return this.followPath(command.path!);
        
        case 'park':
          return this.parkAtLocation(command.parkingSpot!);
        
        case 'stop':
          return this.stopNavigation();
        
        case 'resume':
          return this.resumeNavigation();
        
        default:
          console.warn('Unknown navigation command:', command.type);
          return false;
      }
    } catch (error) {
      console.error('Navigation command execution error:', error);
      return false;
    }
  }

  /**
   * Navigate to a specific target position
   */
  private navigateToTarget(target: Vector3): boolean {
    if (!this.config.pathPlanningEnabled) {
      // Direct navigation without path planning
      this.currentTarget = target;
      this.currentPath = [target];
      this.navigationActive = true;
      return true;
    }

    const vehicleState = this.getCurrentVehicleState();
    const pathResult = this.pathPlanning.findPath(vehicleState.position, target);

    if (pathResult.success) {
      this.currentTarget = target;
      this.currentPath = pathResult.path;
      this.navigationActive = true;
      this.status.pathProgress = 0;
      
      if (this.config.debugMode) {
        console.log(`Navigation started to ${target.x.toFixed(1)}, ${target.z.toFixed(1)}`);
        console.log(`Path length: ${pathResult.totalDistance.toFixed(1)}m`);
      }
      
      return true;
    } else {
      console.warn('Path planning failed:', pathResult.error);
      return false;
    }
  }

  /**
   * Follow a predefined path
   */
  private followPath(path: Vector3[]): boolean {
    if (path.length === 0) {
      console.warn('Cannot follow empty path');
      return false;
    }

    this.currentPath = [...path];
    this.currentTarget = path[path.length - 1];
    this.navigationActive = true;
    this.status.pathProgress = 0;
    
    if (this.config.debugMode) {
      console.log(`Following path with ${path.length} waypoints`);
    }
    
    return true;
  }

  /**
   * Park at a specific location
   */
  private parkAtLocation(parkingSpot: Vector3): boolean {
    if (!this.config.parkingAssistEnabled) {
      console.warn('Parking assist is disabled');
      return false;
    }

    const parkingNode = this.behaviorTree.getParkingNode();
    if (parkingNode) {
      parkingNode.setParkingTarget(parkingSpot);
      this.currentTarget = parkingSpot;
      this.navigationActive = true;
      this.status.mode = 'parking';
      
      if (this.config.debugMode) {
        console.log(`Parking initiated at ${parkingSpot.x.toFixed(1)}, ${parkingSpot.z.toFixed(1)}`);
      }
      
      return true;
    }

    return false;
  }

  /**
   * Stop current navigation
   */
  private stopNavigation(): boolean {
    this.navigationActive = false;
    this.currentPath = [];
    this.currentTarget = undefined;
    this.status.mode = 'idle';
    this.status.pathProgress = 0;
    
    if (this.config.debugMode) {
      console.log('Navigation stopped');
    }
    
    return true;
  }

  /**
   * Resume navigation if target exists
   */
  private resumeNavigation(): boolean {
    if (this.currentTarget) {
      this.navigationActive = true;
      this.status.mode = 'navigating';
      
      if (this.config.debugMode) {
        console.log('Navigation resumed');
      }
      
      return true;
    }
    
    return false;
  }

  /**
   * Update navigation progress and status
   */
  private updateNavigationStatus(): void {
    if (!this.navigationActive || !this.currentTarget) {
      return;
    }

    const vehicleState = this.getCurrentVehicleState();
    const distanceToTarget = vehicleState.position.distanceTo(this.currentTarget);

    // Check if we've reached the target
    if (distanceToTarget < 2.0) {
      this.navigationActive = false;
      this.status.mode = 'idle';
      this.status.pathProgress = 1.0;
      
      if (this.config.debugMode) {
        console.log('Target reached');
      }
    } else if (this.currentPath.length > 0) {
      // Calculate progress along path
      const totalPathLength = this.calculatePathLength(this.currentPath);
      const remainingLength = this.calculateRemainingPathLength(vehicleState.position, this.currentPath);
      this.status.pathProgress = Math.max(0, Math.min(1, 1 - remainingLength / totalPathLength));
    }
  }

  /**
   * Calculate total path length
   */
  private calculatePathLength(path: Vector3[]): number {
    let length = 0;
    for (let i = 1; i < path.length; i++) {
      length += path[i - 1].distanceTo(path[i]);
    }
    return length;
  }

  /**
   * Calculate remaining path length from current position
   */
  private calculateRemainingPathLength(position: Vector3, path: Vector3[]): number {
    if (path.length === 0) return 0;

    // Find closest point on path
    let closestIndex = 0;
    let closestDistance = Infinity;

    for (let i = 0; i < path.length; i++) {
      const distance = position.distanceTo(path[i]);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = i;
      }
    }

    // Calculate remaining length from closest point
    let remainingLength = closestDistance;
    for (let i = closestIndex; i < path.length - 1; i++) {
      remainingLength += path[i].distanceTo(path[i + 1]);
    }

    return remainingLength;
  }

  /**
   * Process computer vision data
   */
  processVisionData(camera: Camera, scene: Scene): void {
    if (!this.config.laneFollowingEnabled && !this.config.trafficRuleComplianceEnabled) {
      return;
    }

    const vehicleState = this.getCurrentVehicleState();
    this.lastVisionResult = this.computerVision.processFrame(
      camera,
      scene,
      vehicleState.position,
      vehicleState.heading
    );
  }

  // Mock vehicle state for testing
  private mockVehicleState = {
    position: new Vector3(0, 0, 0),
    velocity: new Vector3(0, 0, 5),
    heading: new Vector3(0, 0, 1)
  };

  /**
   * Get current vehicle state (would be provided by vehicle system)
   */
  private getCurrentVehicleState(): {
    position: Vector3;
    velocity: Vector3;
    heading: Vector3;
  } {
    // This would be provided by the vehicle system in real implementation
    // For now, return mock values that can be updated for testing
    return {
      position: this.mockVehicleState.position.clone(),
      velocity: this.mockVehicleState.velocity.clone(),
      heading: this.mockVehicleState.heading.clone()
    };
  }

  /**
   * Update mock vehicle state for testing
   */
  updateMockVehicleState(position?: Vector3, velocity?: Vector3, heading?: Vector3): void {
    if (position) this.mockVehicleState.position = position.clone();
    if (velocity) this.mockVehicleState.velocity = velocity.clone();
    if (heading) this.mockVehicleState.heading = heading.clone();
  }

  /**
   * Initialize road network for path planning
   */
  private initializeRoadNetwork(): void {
    // This would load road network data from the environment
    // For now, create a simple test network
    if (this.config.debugMode) {
      console.log('Initializing road network...');
    }
  }

  /**
   * Get raw input (not used in autonomous mode)
   */
  protected getRawInput(): InputState {
    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      device: InputDevice.KEYBOARD,
      timestamp: performance.now()
    };
  }

  /**
   * Get controller status
   */
  getStatus(): ControllerStatus {
    return {
      mode: this.mode,
      device: InputDevice.KEYBOARD,
      connected: true,
      calibrated: true,
      lastInputTime: this.lastUpdateTime
    };
  }

  /**
   * Get autonomous-specific status
   */
  getAutonomousStatus(): AutonomousStatus {
    return { ...this.status };
  }

  /**
   * Calibrate controller (not needed for autonomous)
   */
  async calibrate(): Promise<void> {
    // No calibration needed for autonomous controller
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<AutonomousConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Update subsystem configurations
    if (newConfig.emergencyBrakeDistance !== undefined) {
      this.obstacleAvoidance.updateConfig({
        emergencyBrakeDistance: newConfig.emergencyBrakeDistance
      });
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): AutonomousConfig {
    return { ...this.config };
  }

  /**
   * Get current path for visualization
   */
  getCurrentPath(): Vector3[] {
    return [...this.currentPath];
  }

  /**
   * Get current target
   */
  getCurrentTarget(): Vector3 | undefined {
    return this.currentTarget?.clone();
  }

  /**
   * Check if navigation is active
   */
  isNavigationActive(): boolean {
    return this.navigationActive;
  }

  /**
   * Get detected obstacles
   */
  getDetectedObstacles(): DetectedObstacle[] {
    return [...this.detectedObstacles];
  }

  /**
   * Get last vision processing result
   */
  getLastVisionResult(): VisionProcessingResult | undefined {
    return this.lastVisionResult;
  }

  /**
   * Dispose of autonomous controller
   */
  dispose(): void {
    super.dispose();
    this.navigationActive = false;
    this.currentPath = [];
    this.currentTarget = undefined;
  }
}