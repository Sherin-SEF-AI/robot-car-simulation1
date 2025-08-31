import { Vector3, Scene, PerspectiveCamera } from 'three';
import { AutonomousController, AutonomousConfig, NavigationCommand } from '../AutonomousController';
import { ControlMode } from '../VehicleController';

// Mock the AI systems
jest.mock('../../ai/PathPlanning');
jest.mock('../../ai/ObstacleAvoidance');
jest.mock('../../ai/ObstacleDetection');
jest.mock('../../ai/BehaviorTree');
jest.mock('../../ai/ComputerVision');

describe('AutonomousController', () => {
  let controller: AutonomousController;
  let mockScene: Scene;
  let mockCamera: PerspectiveCamera;

  beforeEach(() => {
    controller = new AutonomousController();
    mockScene = new Scene();
    mockCamera = new PerspectiveCamera();
  });

  afterEach(() => {
    controller.dispose();
  });

  describe('Initialization', () => {
    it('should initialize with default configuration', () => {
      const config = controller.getConfig();
      
      expect(config.maxSpeed).toBe(15.0);
      expect(config.cruiseSpeed).toBe(10.0);
      expect(config.pathPlanningEnabled).toBe(true);
      expect(config.obstacleAvoidanceEnabled).toBe(true);
      expect(config.laneFollowingEnabled).toBe(true);
      expect(config.trafficRuleComplianceEnabled).toBe(true);
      expect(config.parkingAssistEnabled).toBe(true);
    });

    it('should initialize with custom configuration', () => {
      const customConfig: Partial<AutonomousConfig> = {
        maxSpeed: 20.0,
        cruiseSpeed: 15.0,
        debugMode: true,
        laneFollowingEnabled: false
      };

      const customController = new AutonomousController(customConfig);
      const config = customController.getConfig();
      
      expect(config.maxSpeed).toBe(20.0);
      expect(config.cruiseSpeed).toBe(15.0);
      expect(config.debugMode).toBe(true);
      expect(config.laneFollowingEnabled).toBe(false);
      
      customController.dispose();
    });

    it('should set autonomous mode by default', () => {
      expect(controller.getMode()).toBe(ControlMode.AUTONOMOUS);
    });

    it('should initialize successfully', async () => {
      await expect(controller.initialize()).resolves.toBeUndefined();
    });
  });

  describe('Control Updates', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should return zero input when disabled', () => {
      controller.setEnabled(false);
      
      const input = controller.update(0.016);
      
      expect(input.throttle).toBe(0);
      expect(input.brake).toBe(0);
      expect(input.steering).toBe(0);
    });

    it('should return zero input when not in autonomous mode', () => {
      controller.setMode(ControlMode.MANUAL);
      
      const input = controller.update(0.016);
      
      expect(input.throttle).toBe(0);
      expect(input.brake).toBe(0);
      expect(input.steering).toBe(0);
    });

    it('should update autonomous decision at specified frequency', () => {
      const spy = jest.spyOn(controller as any, 'updateAutonomousDecision');
      
      // Update multiple times quickly
      for (let i = 0; i < 5; i++) {
        controller.update(0.016);
      }
      
      // Should not call decision update every frame
      expect(spy).toHaveBeenCalledTimes(1);
      
      spy.mockRestore();
    });

    it('should provide valid control output', () => {
      const input = controller.update(0.016);
      
      expect(input.throttle).toBeGreaterThanOrEqual(0);
      expect(input.throttle).toBeLessThanOrEqual(1);
      expect(input.brake).toBeGreaterThanOrEqual(0);
      expect(input.brake).toBeLessThanOrEqual(1);
      expect(input.steering).toBeGreaterThanOrEqual(-1);
      expect(input.steering).toBeLessThanOrEqual(1);
    });
  });

  describe('Navigation Commands', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should execute goto command', () => {
      const target = new Vector3(10, 0, 20);
      const command: NavigationCommand = {
        type: 'goto',
        target
      };

      const result = controller.executeNavigationCommand(command);
      
      expect(result).toBe(true);
      expect(controller.getCurrentTarget()).toEqual(target);
      expect(controller.isNavigationActive()).toBe(true);
    });

    it('should execute follow path command', () => {
      const path = [
        new Vector3(0, 0, 5),
        new Vector3(5, 0, 10),
        new Vector3(10, 0, 15)
      ];
      const command: NavigationCommand = {
        type: 'follow_path',
        path
      };

      const result = controller.executeNavigationCommand(command);
      
      expect(result).toBe(true);
      expect(controller.getCurrentPath()).toEqual(path);
      expect(controller.isNavigationActive()).toBe(true);
    });

    it('should execute park command', () => {
      const parkingSpot = new Vector3(5, 0, 10);
      const command: NavigationCommand = {
        type: 'park',
        parkingSpot
      };

      const result = controller.executeNavigationCommand(command);
      
      expect(result).toBe(true);
      expect(controller.getCurrentTarget()).toEqual(parkingSpot);
      expect(controller.isNavigationActive()).toBe(true);
    });

    it('should execute stop command', () => {
      // First start navigation
      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(10, 0, 10)
      });
      
      expect(controller.isNavigationActive()).toBe(true);

      // Then stop
      const result = controller.executeNavigationCommand({ type: 'stop' });
      
      expect(result).toBe(true);
      expect(controller.isNavigationActive()).toBe(false);
      expect(controller.getCurrentTarget()).toBeUndefined();
    });

    it('should execute resume command', () => {
      // Set up navigation then stop
      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(10, 0, 10)
      });
      controller.executeNavigationCommand({ type: 'stop' });
      
      expect(controller.isNavigationActive()).toBe(false);

      // Resume
      const result = controller.executeNavigationCommand({ type: 'resume' });
      
      expect(result).toBe(true);
      expect(controller.isNavigationActive()).toBe(true);
    });

    it('should fail resume command when no target exists', () => {
      const result = controller.executeNavigationCommand({ type: 'resume' });
      
      expect(result).toBe(false);
      expect(controller.isNavigationActive()).toBe(false);
    });

    it('should handle invalid navigation commands', () => {
      const command = { type: 'invalid' } as any;
      
      const result = controller.executeNavigationCommand(command);
      
      expect(result).toBe(false);
    });

    it('should fail follow path with empty path', () => {
      const command: NavigationCommand = {
        type: 'follow_path',
        path: []
      };

      const result = controller.executeNavigationCommand(command);
      
      expect(result).toBe(false);
    });
  });

  describe('Status and Monitoring', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should provide controller status', () => {
      const status = controller.getStatus();
      
      expect(status.mode).toBe(ControlMode.AUTONOMOUS);
      expect(status.connected).toBe(true);
      expect(status.calibrated).toBe(true);
    });

    it('should provide autonomous-specific status', () => {
      const status = controller.getAutonomousStatus();
      
      expect(status.mode).toBeDefined();
      expect(status.pathProgress).toBeGreaterThanOrEqual(0);
      expect(status.pathProgress).toBeLessThanOrEqual(1);
      expect(status.obstaclesDetected).toBeGreaterThanOrEqual(0);
      expect(typeof status.emergencyBrakeActive).toBe('boolean');
    });

    it('should update status during navigation', () => {
      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(10, 0, 10)
      });

      controller.update(0.016);
      
      const status = controller.getAutonomousStatus();
      expect(status.mode).toBe('navigating');
    });

    it('should track detected obstacles', () => {
      controller.update(0.016);
      
      const obstacles = controller.getDetectedObstacles();
      expect(Array.isArray(obstacles)).toBe(true);
    });
  });

  describe('Computer Vision Integration', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should process vision data', () => {
      expect(() => {
        controller.processVisionData(mockCamera, mockScene);
      }).not.toThrow();
    });

    it('should provide last vision result', () => {
      controller.processVisionData(mockCamera, mockScene);
      
      const visionResult = controller.getLastVisionResult();
      // Result might be undefined if vision processing is disabled
      if (visionResult) {
        expect(visionResult.detectedObjects).toBeDefined();
        expect(visionResult.trafficSigns).toBeDefined();
      }
    });

    it('should skip vision processing when features disabled', () => {
      controller.updateConfig({
        laneFollowingEnabled: false,
        trafficRuleComplianceEnabled: false
      });

      controller.processVisionData(mockCamera, mockScene);
      
      const visionResult = controller.getLastVisionResult();
      expect(visionResult).toBeUndefined();
    });
  });

  describe('Configuration Management', () => {
    it('should update configuration', () => {
      const newConfig: Partial<AutonomousConfig> = {
        maxSpeed: 25.0,
        emergencyBrakeDistance: 8.0,
        debugMode: true
      };

      controller.updateConfig(newConfig);
      const config = controller.getConfig();
      
      expect(config.maxSpeed).toBe(25.0);
      expect(config.emergencyBrakeDistance).toBe(8.0);
      expect(config.debugMode).toBe(true);
    });

    it('should preserve unchanged configuration values', () => {
      const originalConfig = controller.getConfig();
      
      controller.updateConfig({ maxSpeed: 25.0 });
      const newConfig = controller.getConfig();
      
      expect(newConfig.maxSpeed).toBe(25.0);
      expect(newConfig.cruiseSpeed).toBe(originalConfig.cruiseSpeed);
      expect(newConfig.pathPlanningEnabled).toBe(originalConfig.pathPlanningEnabled);
    });
  });

  describe('Error Handling', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should handle navigation command errors gracefully', () => {
      // Mock an error in path planning
      const spy = jest.spyOn(controller as any, 'navigateToTarget')
        .mockImplementation(() => { throw new Error('Path planning failed'); });

      const result = controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(10, 0, 10)
      });
      
      expect(result).toBe(false);
      
      spy.mockRestore();
    });

    it('should handle decision update errors', () => {
      // Mock an error in decision making
      const spy = jest.spyOn(controller as any, 'createBehaviorContext')
        .mockImplementation(() => { throw new Error('Context creation failed'); });

      expect(() => {
        controller.update(0.016);
      }).not.toThrow();

      const status = controller.getAutonomousStatus();
      expect(status.mode).toBe('error');
      
      spy.mockRestore();
    });

    it('should apply emergency brake on error', () => {
      // Mock an error in decision making
      const spy = jest.spyOn(controller as any, 'createBehaviorContext')
        .mockImplementation(() => { throw new Error('Context creation failed'); });

      const input = controller.update(0.016);
      
      expect(input.throttle).toBe(0);
      expect(input.brake).toBe(1.0);
      expect(input.steering).toBe(0);
      
      spy.mockRestore();
    });
  });

  describe('Performance', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should complete update cycle within reasonable time', () => {
      const startTime = performance.now();
      
      for (let i = 0; i < 100; i++) {
        controller.update(0.016);
      }
      
      const endTime = performance.now();
      const totalTime = endTime - startTime;
      
      // Should complete 100 updates in less than 100ms
      expect(totalTime).toBeLessThan(100);
    });

    it('should maintain decision frequency', () => {
      const updates: number[] = [];
      const originalMethod = (controller as any).updateAutonomousDecision;
      
      (controller as any).updateAutonomousDecision = jest.fn(() => {
        updates.push(performance.now());
        originalMethod.call(controller, 0.016);
      });

      // Update for 200ms at 60fps
      for (let i = 0; i < 12; i++) {
        controller.update(0.016);
        // Simulate time passing
        jest.advanceTimersByTime(16);
      }

      // Should have made fewer decision updates than frame updates
      expect(updates.length).toBeLessThan(12);
      expect(updates.length).toBeGreaterThan(0);
    });
  });

  describe('Integration', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should integrate all systems for autonomous driving', () => {
      // Set up navigation
      controller.executeNavigationCommand({
        type: 'goto',
        target: new Vector3(20, 0, 30)
      });

      // Process vision data
      controller.processVisionData(mockCamera, mockScene);

      // Update control
      const input = controller.update(0.016);

      // Should provide valid control output
      expect(input).toBeDefined();
      expect(controller.isNavigationActive()).toBe(true);
      
      const status = controller.getAutonomousStatus();
      expect(status.mode).toBe('navigating');
    });

    it('should handle complete autonomous driving scenario', () => {
      // Start navigation
      controller.executeNavigationCommand({
        type: 'follow_path',
        path: [
          new Vector3(0, 0, 10),
          new Vector3(10, 0, 20),
          new Vector3(20, 0, 30)
        ]
      });

      // Simulate driving for several frames
      for (let i = 0; i < 10; i++) {
        controller.processVisionData(mockCamera, mockScene);
        const input = controller.update(0.016);
        
        expect(input.throttle).toBeGreaterThanOrEqual(0);
        expect(input.brake).toBeGreaterThanOrEqual(0);
        expect(input.steering).toBeGreaterThanOrEqual(-1);
        expect(input.steering).toBeLessThanOrEqual(1);
      }

      expect(controller.isNavigationActive()).toBe(true);
    });
  });
});