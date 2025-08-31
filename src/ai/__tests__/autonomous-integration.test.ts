import { Vector3, Scene, PerspectiveCamera, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import { AutonomousController } from '../../vehicles/AutonomousController';
import { PathPlanning } from '../PathPlanning';
import { ObstacleAvoidance } from '../ObstacleAvoidance';
import { ObstacleDetection } from '../ObstacleDetection';
import { AutonomousBehaviorTree } from '../BehaviorTree';
import { ComputerVision } from '../ComputerVision';

describe('Autonomous Driving Integration', () => {
  let controller: AutonomousController;
  let scene: Scene;
  let camera: PerspectiveCamera;
  let pathPlanning: PathPlanning;
  let obstacleAvoidance: ObstacleAvoidance;
  let obstacleDetection: ObstacleDetection;
  let behaviorTree: AutonomousBehaviorTree;
  let computerVision: ComputerVision;

  beforeEach(async () => {
    // Initialize scene
    scene = new Scene();
    camera = new PerspectiveCamera(75, 1, 0.1, 1000);
    
    // Create test environment
    setupTestEnvironment();
    
    // Initialize AI systems
    pathPlanning = new PathPlanning();
    obstacleAvoidance = new ObstacleAvoidance();
    obstacleDetection = new ObstacleDetection();
    behaviorTree = new AutonomousBehaviorTree();
    computerVision = new ComputerVision();
    
    // Initialize controller
    controller = new AutonomousController({
      debugMode: true,
      maxSpeed: 15.0,
      cruiseSpeed: 10.0
    });
    
    await controller.initialize();
  });

  afterEach(() => {
    controller.dispose();
  });

  function setupTestEnvironment(): void {
    // Create road surface
    const roadGeometry = new BoxGeometry(50, 0.1, 200);
    const roadMaterial = new MeshBasicMaterial({ color: 0x333333 });
    const road = new Mesh(roadGeometry, roadMaterial);
    road.name = 'road_surface';
    road.position.set(0, -0.05, 0);
    scene.add(road);

    // Create lane markings
    const laneMarkingGeometry = new BoxGeometry(0.2, 0.02, 200);
    const laneMarkingMaterial = new MeshBasicMaterial({ color: 0xffffff });
    
    const leftLane = new Mesh(laneMarkingGeometry, laneMarkingMaterial);
    leftLane.name = 'lane_marking_left';
    leftLane.position.set(-3.5, 0, 0);
    scene.add(leftLane);
    
    const rightLane = new Mesh(laneMarkingGeometry, laneMarkingMaterial);
    rightLane.name = 'lane_marking_right';
    rightLane.position.set(3.5, 0, 0);
    scene.add(rightLane);

    // Create obstacles
    const obstacleGeometry = new BoxGeometry(2, 1.5, 4);
    const obstacleMaterial = new MeshBasicMaterial({ color: 0xff0000 });
    const obstacle = new Mesh(obstacleGeometry, obstacleMaterial);
    obstacle.name = 'vehicle_parked';
    obstacle.position.set(2, 0.75, 30);
    scene.add(obstacle);

    // Create traffic signs
    const stopSignGeometry = new BoxGeometry(0.5, 2, 0.1);
    const stopSignMaterial = new MeshBasicMaterial({ color: 0xff0000 });
    const stopSign = new Mesh(stopSignGeometry, stopSignMaterial);
    stopSign.name = 'stop_sign';
    stopSign.position.set(5, 1, 50);
    scene.add(stopSign);

    const speedSignGeometry = new BoxGeometry(0.5, 0.7, 0.1);
    const speedSignMaterial = new MeshBasicMaterial({ color: 0xffffff });
    const speedSign = new Mesh(speedSignGeometry, speedSignMaterial);
    speedSign.name = 'speed_limit_25';
    speedSign.position.set(-5, 2, 80);
    scene.add(speedSign);
  }

  describe('Complete Autonomous Navigation', () => {
    it('should navigate to target while avoiding obstacles', async () => {
      const target = new Vector3(0, 0, 100);
      
      // Start navigation
      const navigationResult = controller.executeNavigationCommand({
        type: 'goto',
        target
      });
      
      expect(navigationResult).toBe(true);
      expect(controller.isNavigationActive()).toBe(true);

      // Simulate autonomous driving for multiple frames
      const maxFrames = 100;
      let frameCount = 0;
      let reachedTarget = false;

      while (frameCount < maxFrames && !reachedTarget) {
        // Process computer vision
        controller.processVisionData(camera, scene);
        
        // Update autonomous control
        const controlInput = controller.update(0.016);
        
        // Verify control output is valid
        expect(controlInput.throttle).toBeGreaterThanOrEqual(0);
        expect(controlInput.throttle).toBeLessThanOrEqual(1);
        expect(controlInput.brake).toBeGreaterThanOrEqual(0);
        expect(controlInput.brake).toBeLessThanOrEqual(1);
        expect(controlInput.steering).toBeGreaterThanOrEqual(-1);
        expect(controlInput.steering).toBeLessThanOrEqual(1);

        // Check if target reached (simplified)
        const status = controller.getAutonomousStatus();
        if (status.pathProgress > 0.9) {
          reachedTarget = true;
        }

        frameCount++;
      }

      // Should make progress toward target
      const finalStatus = controller.getAutonomousStatus();
      expect(finalStatus.pathProgress).toBeGreaterThan(0);
    });

    it('should follow path with waypoints', async () => {
      const path = [
        new Vector3(0, 0, 20),
        new Vector3(5, 0, 40),
        new Vector3(0, 0, 60),
        new Vector3(-5, 0, 80),
        new Vector3(0, 0, 100)
      ];

      const navigationResult = controller.executeNavigationCommand({
        type: 'follow_path',
        path
      });

      expect(navigationResult).toBe(true);

      // Simulate path following
      for (let i = 0; i < 50; i++) {
        controller.processVisionData(camera, scene);
        const controlInput = controller.update(0.016);
        
        // Should provide steering input for path following
        expect(Math.abs(controlInput.steering)).toBeLessThanOrEqual(1);
        
        // Should maintain forward motion
        expect(controlInput.throttle + controlInput.brake).toBeGreaterThan(0);
      }

      const status = controller.getAutonomousStatus();
      expect(status.mode).toBe('navigating');
    });

    it('should handle parking scenario', async () => {
      const parkingSpot = new Vector3(10, 0, 20);

      const navigationResult = controller.executeNavigationCommand({
        type: 'park',
        parkingSpot
      });

      expect(navigationResult).toBe(true);

      // Simulate parking maneuver
      for (let i = 0; i < 30; i++) {
        controller.processVisionData(camera, scene);
        const controlInput = controller.update(0.016);
        
        // Parking should involve careful maneuvering
        expect(Math.abs(controlInput.throttle)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(controlInput.steering)).toBeLessThanOrEqual(1);
      }

      const status = controller.getAutonomousStatus();
      expect(['navigating', 'parking']).toContain(status.mode);
    });
  });

  describe('AI System Integration', () => {
    it('should integrate path planning with obstacle avoidance', () => {
      // Set up path planning
      pathPlanning.addNode({
        id: 'start',
        position: new Vector3(0, 0, 0),
        connections: ['mid'],
        type: 'waypoint'
      });
      
      pathPlanning.addNode({
        id: 'mid',
        position: new Vector3(0, 0, 50),
        connections: ['end'],
        type: 'waypoint'
      });
      
      pathPlanning.addNode({
        id: 'end',
        position: new Vector3(0, 0, 100),
        connections: [],
        type: 'waypoint'
      });

      // Find path
      const pathResult = pathPlanning.findPath(
        new Vector3(0, 0, 0),
        new Vector3(0, 0, 100)
      );

      expect(pathResult.success).toBe(true);
      expect(pathResult.path.length).toBeGreaterThan(0);

      // Test obstacle avoidance with path
      const obstacles = [{
        id: 'test-obstacle',
        position: new Vector3(0, 0, 25),
        size: new Vector3(2, 2, 4),
        velocity: new Vector3(0, 0, 0),
        type: 'static' as const,
        threat: 'medium' as const,
        confidence: 0.9,
        lastSeen: Date.now()
      }];

      const avoidanceResult = obstacleAvoidance.calculateAvoidance(
        new Vector3(0, 0, 0),
        new Vector3(0, 0, 5),
        new Vector3(0, 0, 1),
        obstacles,
        new Vector3(0, 0, 100),
        pathResult.path
      );

      expect(avoidanceResult.avoidanceActive).toBe(true);
      expect(avoidanceResult.steeringForce.length()).toBeGreaterThan(0);
    });

    it('should integrate computer vision with behavior tree', () => {
      const visionResult = computerVision.processFrame(
        camera,
        scene,
        new Vector3(0, 0, 0),
        new Vector3(0, 0, 1)
      );

      // Create behavior context with vision data
      const behaviorContext = {
        vehiclePosition: new Vector3(0, 0, 0),
        vehicleVelocity: new Vector3(0, 0, 5),
        vehicleHeading: new Vector3(0, 0, 1),
        currentSpeed: 5.0,
        obstacles: [],
        trafficSigns: visionResult.trafficSigns,
        laneInfo: visionResult.laneInfo,
        deltaTime: 0.016
      };

      const behaviorOutput = behaviorTree.execute(behaviorContext);

      expect(behaviorOutput).toBeDefined();
      expect(behaviorOutput.status).toBeDefined();
      expect(typeof behaviorOutput.throttle).toBe('number');
      expect(typeof behaviorOutput.brake).toBe('number');
      expect(typeof behaviorOutput.steering).toBe('number');
    });

    it('should handle emergency scenarios', () => {
      // Create emergency scenario with close obstacle
      const emergencyObstacles = [{
        id: 'emergency-obstacle',
        position: new Vector3(0, 0, 2), // Very close
        size: new Vector3(2, 2, 4),
        velocity: new Vector3(0, 0, 0),
        type: 'static' as const,
        threat: 'high' as const,
        confidence: 0.95,
        lastSeen: Date.now()
      }];

      const behaviorContext = {
        vehiclePosition: new Vector3(0, 0, 0),
        vehicleVelocity: new Vector3(0, 0, 10), // High speed
        vehicleHeading: new Vector3(0, 0, 1),
        currentSpeed: 10.0,
        obstacles: emergencyObstacles,
        trafficSigns: [],
        deltaTime: 0.016
      };

      const behaviorOutput = behaviorTree.execute(behaviorContext);

      // Should trigger emergency brake
      expect(behaviorOutput.emergencyBrake).toBe(true);
      expect(behaviorOutput.brake).toBe(1.0);
      expect(behaviorOutput.throttle).toBe(0);
    });
  });

  describe('Traffic Rule Compliance', () => {
    it('should stop for stop signs', async () => {
      // Position vehicle approaching stop sign
      const approachPosition = new Vector3(0, 0, 45);
      
      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(0, 0, 60)
      });

      // Simulate approach to stop sign
      let stoppedForSign = false;
      
      for (let i = 0; i < 20; i++) {
        controller.processVisionData(camera, scene);
        const controlInput = controller.update(0.016);
        
        // Check if vehicle is braking for stop sign
        if (controlInput.brake > 0.5 && controlInput.throttle === 0) {
          stoppedForSign = true;
          break;
        }
      }

      expect(stoppedForSign).toBe(true);
    });

    it('should respect speed limits', async () => {
      // Position vehicle approaching speed limit sign
      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(0, 0, 90)
      });

      let respondedToSpeedLimit = false;

      for (let i = 0; i < 30; i++) {
        controller.processVisionData(camera, scene);
        const controlInput = controller.update(0.016);
        
        // Check if vehicle is slowing down for speed limit
        if (controlInput.brake > 0 && controlInput.throttle === 0) {
          respondedToSpeedLimit = true;
          break;
        }
      }

      // Should respond to speed limit signs
      expect(respondedToSpeedLimit).toBe(true);
    });
  });

  describe('Lane Following', () => {
    it('should follow lane center', async () => {
      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(0, 0, 50)
      });

      let laneFollowingActive = false;
      let steeringCorrections = 0;

      for (let i = 0; i < 20; i++) {
        controller.processVisionData(camera, scene);
        const controlInput = controller.update(0.016);
        
        const visionResult = controller.getLastVisionResult();
        if (visionResult?.laneInfo) {
          laneFollowingActive = true;
          
          // Count steering corrections for lane centering
          if (Math.abs(controlInput.steering) > 0.1) {
            steeringCorrections++;
          }
        }
      }

      expect(laneFollowingActive).toBe(true);
      expect(steeringCorrections).toBeGreaterThan(0);
    });
  });

  describe('Performance and Reliability', () => {
    it('should maintain stable performance over extended operation', async () => {
      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(0, 0, 100)
      });

      const performanceMetrics = {
        updateTimes: [] as number[],
        controlOutputs: [] as any[]
      };

      // Run for extended period
      for (let i = 0; i < 100; i++) {
        const startTime = performance.now();
        
        controller.processVisionData(camera, scene);
        const controlInput = controller.update(0.016);
        
        const endTime = performance.now();
        
        performanceMetrics.updateTimes.push(endTime - startTime);
        performanceMetrics.controlOutputs.push(controlInput);
      }

      // Check performance consistency
      const avgUpdateTime = performanceMetrics.updateTimes.reduce((a, b) => a + b, 0) / performanceMetrics.updateTimes.length;
      const maxUpdateTime = Math.max(...performanceMetrics.updateTimes);
      
      expect(avgUpdateTime).toBeLessThan(10); // Should average less than 10ms
      expect(maxUpdateTime).toBeLessThan(50); // Should never exceed 50ms

      // Check control output stability
      const validOutputs = performanceMetrics.controlOutputs.every(output => 
        output.throttle >= 0 && output.throttle <= 1 &&
        output.brake >= 0 && output.brake <= 1 &&
        output.steering >= -1 && output.steering <= 1
      );
      
      expect(validOutputs).toBe(true);
    });

    it('should handle system errors gracefully', async () => {
      // Simulate various error conditions
      const errorScenarios = [
        () => { throw new Error('Vision processing failed'); },
        () => { throw new Error('Path planning failed'); },
        () => { throw new Error('Behavior tree execution failed'); }
      ];

      for (const errorScenario of errorScenarios) {
        // Mock error
        const originalMethod = controller.processVisionData;
        controller.processVisionData = errorScenario as any;

        // Should not crash
        expect(() => {
          controller.update(0.016);
        }).not.toThrow();

        // Restore method
        controller.processVisionData = originalMethod;
      }
    });
  });

  describe('Real-world Scenarios', () => {
    it('should handle complex intersection scenario', async () => {
      // Create intersection with multiple traffic elements
      const trafficLight = new Mesh(
        new BoxGeometry(0.3, 1, 0.3),
        new MeshBasicMaterial({ color: 0x000000 })
      );
      trafficLight.name = 'traffic_light_intersection';
      trafficLight.position.set(0, 3, 25);
      scene.add(trafficLight);

      const crossingVehicle = new Mesh(
        new BoxGeometry(2, 1.5, 4),
        new MeshBasicMaterial({ color: 0x0000ff })
      );
      crossingVehicle.name = 'vehicle_crossing';
      crossingVehicle.position.set(8, 0.75, 25);
      scene.add(crossingVehicle);

      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(0, 0, 40)
      });

      let handledIntersection = false;

      for (let i = 0; i < 30; i++) {
        controller.processVisionData(camera, scene);
        const controlInput = controller.update(0.016);
        
        // Should show cautious behavior at intersection
        if (controlInput.brake > 0.3 || controlInput.throttle < 0.2) {
          handledIntersection = true;
        }
      }

      expect(handledIntersection).toBe(true);
    });

    it('should handle highway merging scenario', async () => {
      // Create highway-like environment
      const highway = new Mesh(
        new BoxGeometry(20, 0.1, 200),
        new MeshBasicMaterial({ color: 0x444444 })
      );
      highway.name = 'highway_surface';
      highway.position.set(10, -0.05, 0);
      scene.add(highway);

      // Add multiple vehicles
      for (let i = 0; i < 3; i++) {
        const vehicle = new Mesh(
          new BoxGeometry(2, 1.5, 4),
          new MeshBasicMaterial({ color: 0x0000ff })
        );
        vehicle.name = `highway_vehicle_${i}`;
        vehicle.position.set(10 + i * 8, 0.75, 20 + i * 15);
        scene.add(vehicle);
      }

      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(10, 0, 100)
      });

      let performedMerging = false;

      for (let i = 0; i < 40; i++) {
        controller.processVisionData(camera, scene);
        const controlInput = controller.update(0.016);
        
        // Should show lane changing behavior
        if (Math.abs(controlInput.steering) > 0.3) {
          performedMerging = true;
        }
      }

      expect(performedMerging).toBe(true);
    });
  });
});