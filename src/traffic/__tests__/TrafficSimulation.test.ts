import { Vector3, Scene } from 'three';
import { TrafficSimulation } from '../TrafficSimulation';
import { TrafficConfig, RoadSignType } from '../types';
import { PathPlanning } from '../../ai/PathPlanning';

// Mock PathPlanning
jest.mock('../../ai/PathPlanning');

describe('TrafficSimulation', () => {
  let trafficSimulation: TrafficSimulation;
  let mockPathPlanning: jest.Mocked<PathPlanning>;
  let scene: Scene;

  beforeEach(() => {
    mockPathPlanning = new PathPlanning() as jest.Mocked<PathPlanning>;
    trafficSimulation = new TrafficSimulation(mockPathPlanning);
    scene = new Scene();
  });

  afterEach(() => {
    trafficSimulation.dispose();
  });

  describe('initialization', () => {
    it('should initialize with default configuration', () => {
      const config = trafficSimulation.getConfig();
      
      expect(config.enabled).toBe(true);
      expect(config.scenario).toBeDefined();
      expect(config.scenario.id).toBe('default');
      expect(config.debugMode).toBe(false);
    });

    it('should initialize with scene', () => {
      expect(() => trafficSimulation.initialize(scene)).not.toThrow();
    });
  });

  describe('start and stop', () => {
    it('should start traffic simulation', () => {
      trafficSimulation.initialize(scene);
      
      expect(() => trafficSimulation.start()).not.toThrow();
      expect(trafficSimulation.isEnabled()).toBe(true);
    });

    it('should stop traffic simulation', () => {
      trafficSimulation.initialize(scene);
      trafficSimulation.start();
      
      expect(() => trafficSimulation.stop()).not.toThrow();
    });

    it('should not start when disabled', () => {
      trafficSimulation.setEnabled(false);
      trafficSimulation.initialize(scene);
      
      trafficSimulation.start();
      // Should not throw but also should not actually start
      expect(trafficSimulation.isEnabled()).toBe(false);
    });
  });

  describe('configuration', () => {
    it('should update configuration', () => {
      const newConfig: Partial<TrafficConfig> = {
        debugMode: true,
        visualizeRules: true,
        performanceMode: true
      };

      trafficSimulation.setConfig(newConfig);
      const config = trafficSimulation.getConfig();

      expect(config.debugMode).toBe(true);
      expect(config.visualizeRules).toBe(true);
      expect(config.performanceMode).toBe(true);
    });

    it('should enable and disable traffic simulation', () => {
      expect(trafficSimulation.isEnabled()).toBe(true);

      trafficSimulation.setEnabled(false);
      expect(trafficSimulation.isEnabled()).toBe(false);

      trafficSimulation.setEnabled(true);
      expect(trafficSimulation.isEnabled()).toBe(true);
    });
  });

  describe('traffic density control', () => {
    it('should set traffic density within valid range', () => {
      trafficSimulation.setTrafficDensity(0.8);
      const config = trafficSimulation.getConfig();
      
      expect(config.scenario.trafficFlow.density).toBe(0.8);
      expect(config.scenario.trafficFlow.spawnRate).toBeCloseTo(0.16, 2);
      expect(config.scenario.trafficFlow.maxVehicles).toBe(24);
    });

    it('should clamp traffic density to valid range', () => {
      trafficSimulation.setTrafficDensity(-0.5);
      expect(trafficSimulation.getConfig().scenario.trafficFlow.density).toBe(0);

      trafficSimulation.setTrafficDensity(1.5);
      expect(trafficSimulation.getConfig().scenario.trafficFlow.density).toBe(1);
    });

    it('should set average speed within valid range', () => {
      trafficSimulation.setAverageSpeed(80);
      const config = trafficSimulation.getConfig();
      
      expect(config.scenario.trafficFlow.averageSpeed).toBe(80);
    });

    it('should clamp average speed to valid range', () => {
      trafficSimulation.setAverageSpeed(5);
      expect(trafficSimulation.getConfig().scenario.trafficFlow.averageSpeed).toBe(10);

      trafficSimulation.setAverageSpeed(150);
      expect(trafficSimulation.getConfig().scenario.trafficFlow.averageSpeed).toBe(120);
    });
  });

  describe('traffic elements management', () => {
    it('should add traffic light', () => {
      const position = new Vector3(10, 0, 10);
      const direction = new Vector3(0, 0, 1);
      
      const lightId = trafficSimulation.addTrafficLight(position, direction);
      
      expect(lightId).toBeDefined();
      expect(typeof lightId).toBe('string');
      
      const trafficLightSystem = trafficSimulation.getTrafficLightSystem();
      const light = trafficLightSystem.getTrafficLight(lightId);
      expect(light).toBeDefined();
    });

    it('should add road sign', () => {
      const position = new Vector3(5, 0, 5);
      
      const signId = trafficSimulation.addRoadSign(RoadSignType.STOP, position);
      
      expect(signId).toBeDefined();
      expect(typeof signId).toBe('string');
      
      const roadSignSystem = trafficSimulation.getRoadSignSystem();
      const sign = roadSignSystem.getRoadSign(signId);
      expect(sign).toBeDefined();
      expect(sign!.type).toBe(RoadSignType.STOP);
    });

    it('should add speed limit sign', () => {
      const position = new Vector3(0, 0, 0);
      const speedLimit = 60;
      
      const signId = trafficSimulation.addRoadSign(
        RoadSignType.SPEED_LIMIT, 
        position, 
        speedLimit
      );
      
      const roadSignSystem = trafficSimulation.getRoadSignSystem();
      const sign = roadSignSystem.getRoadSign(signId);
      expect(sign!.speedLimit).toBe(speedLimit);
    });
  });

  describe('simulation update', () => {
    it('should update when running and enabled', () => {
      trafficSimulation.initialize(scene);
      trafficSimulation.start();
      
      const playerPosition = new Vector3(0, 0, 0);
      
      expect(() => {
        trafficSimulation.update(0.016, playerPosition);
      }).not.toThrow();
    });

    it('should not update when disabled', () => {
      trafficSimulation.setEnabled(false);
      trafficSimulation.initialize(scene);
      
      const playerPosition = new Vector3(0, 0, 0);
      
      // Should not throw but should not process updates
      expect(() => {
        trafficSimulation.update(0.016, playerPosition);
      }).not.toThrow();
    });

    it('should not update when not running', () => {
      trafficSimulation.initialize(scene);
      // Don't start the simulation
      
      const playerPosition = new Vector3(0, 0, 0);
      
      expect(() => {
        trafficSimulation.update(0.016, playerPosition);
      }).not.toThrow();
    });
  });

  describe('scenario loading', () => {
    it('should load custom scenario', () => {
      const customScenario = {
        id: 'custom',
        name: 'Custom Test Scenario',
        description: 'Test scenario for unit tests',
        trafficLights: [
          {
            id: 'test_light',
            position: new Vector3(20, 0, 20),
            state: 'red' as any,
            timer: 0,
            duration: { red: 20, yellow: 3, green: 15 },
            direction: new Vector3(1, 0, 0)
          }
        ],
        roadSigns: [
          {
            id: 'test_sign',
            type: RoadSignType.YIELD,
            position: new Vector3(15, 0, 15),
            rotation: new Vector3(0, 0, 0)
          }
        ],
        trafficRules: [],
        trafficFlow: {
          density: 0.3,
          averageSpeed: 40,
          spawnRate: 0.05,
          despawnDistance: 150,
          maxVehicles: 8
        },
        spawnPoints: [new Vector3(-50, 0, 0)],
        routes: [[new Vector3(-50, 0, 0), new Vector3(50, 0, 0)]]
      };

      trafficSimulation.loadScenario(customScenario);
      const config = trafficSimulation.getConfig();

      expect(config.scenario.id).toBe('custom');
      expect(config.scenario.trafficLights.length).toBe(1);
      expect(config.scenario.roadSigns.length).toBe(1);
      expect(config.scenario.trafficFlow.density).toBe(0.3);
    });
  });

  describe('traffic statistics', () => {
    it('should provide traffic statistics', () => {
      trafficSimulation.initialize(scene);
      trafficSimulation.start();
      
      // Add some traffic elements
      trafficSimulation.addTrafficLight(new Vector3(10, 0, 0), new Vector3(0, 0, 1));
      trafficSimulation.addRoadSign(RoadSignType.STOP, new Vector3(20, 0, 0));
      
      const stats = trafficSimulation.getTrafficStatistics();
      
      expect(stats).toBeDefined();
      expect(typeof stats.totalVehicles).toBe('number');
      expect(typeof stats.averageSpeed).toBe('number');
      expect(typeof stats.violations).toBe('number');
      expect(stats.trafficLights).toBe(3); // 2 default + 1 added
      expect(stats.roadSigns).toBe(3); // 2 default + 1 added
    });

    it('should handle statistics with no vehicles', () => {
      const stats = trafficSimulation.getTrafficStatistics();
      
      expect(stats.totalVehicles).toBe(0);
      expect(stats.averageSpeed).toBe(0);
      expect(stats.violations).toBe(0);
    });
  });

  describe('system access', () => {
    it('should provide access to subsystems', () => {
      expect(trafficSimulation.getNPCVehicleSystem()).toBeDefined();
      expect(trafficSimulation.getTrafficLightSystem()).toBeDefined();
      expect(trafficSimulation.getRoadSignSystem()).toBeDefined();
      expect(trafficSimulation.getTrafficRulesEngine()).toBeDefined();
    });
  });

  describe('performance mode', () => {
    it('should handle performance mode optimization', () => {
      trafficSimulation.setConfig({ performanceMode: true });
      trafficSimulation.initialize(scene);
      trafficSimulation.start();
      
      const playerPosition = new Vector3(0, 0, 0);
      
      // Should not throw even with performance optimizations
      expect(() => {
        trafficSimulation.update(0.016, playerPosition);
      }).not.toThrow();
    });
  });

  describe('disposal', () => {
    it('should dispose cleanly', () => {
      trafficSimulation.initialize(scene);
      trafficSimulation.start();
      
      expect(() => trafficSimulation.dispose()).not.toThrow();
      
      // Should be stopped after disposal
      const stats = trafficSimulation.getTrafficStatistics();
      expect(stats.totalVehicles).toBe(0);
    });
  });
});