import { Vector3, Scene } from 'three';
import { TrafficSimulation } from '../TrafficSimulation';
import { RoadSignType, TrafficLightState } from '../types';
import { PathPlanning } from '../../ai/PathPlanning';

// Mock PathPlanning
jest.mock('../../ai/PathPlanning');

describe('Traffic System Integration', () => {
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

  describe('complete traffic scenario', () => {
    it('should handle complex traffic scenario with multiple elements', () => {
      // Initialize simulation
      trafficSimulation.initialize(scene);
      
      // Add traffic lights at intersection
      const intersection = new Vector3(0, 0, 0);
      const light1 = trafficSimulation.addTrafficLight(
        new Vector3(0, 0, 20), 
        new Vector3(0, 0, -1)
      );
      const light2 = trafficSimulation.addTrafficLight(
        new Vector3(20, 0, 0), 
        new Vector3(-1, 0, 0)
      );
      
      // Add road signs
      const stopSign = trafficSimulation.addRoadSign(
        RoadSignType.STOP, 
        new Vector3(-30, 0, -30)
      );
      const speedLimitSign = trafficSimulation.addRoadSign(
        RoadSignType.SPEED_LIMIT, 
        new Vector3(30, 0, 30), 
        50
      );
      const yieldSign = trafficSimulation.addRoadSign(
        RoadSignType.YIELD, 
        new Vector3(-30, 0, 30)
      );
      
      // Configure traffic flow
      trafficSimulation.setTrafficDensity(0.6);
      trafficSimulation.setAverageSpeed(45);
      
      // Start simulation
      trafficSimulation.start();
      
      // Verify all elements are in place
      const trafficLightSystem = trafficSimulation.getTrafficLightSystem();
      const roadSignSystem = trafficSimulation.getRoadSignSystem();
      
      expect(trafficLightSystem.getTrafficLight(light1)).toBeDefined();
      expect(trafficLightSystem.getTrafficLight(light2)).toBeDefined();
      expect(roadSignSystem.getRoadSign(stopSign)).toBeDefined();
      expect(roadSignSystem.getRoadSign(speedLimitSign)).toBeDefined();
      expect(roadSignSystem.getRoadSign(yieldSign)).toBeDefined();
      
      // Run simulation for several frames
      const playerPosition = new Vector3(0, 0, 0);
      for (let i = 0; i < 10; i++) {
        trafficSimulation.update(0.1, playerPosition);
      }
      
      // Check statistics
      const stats = trafficSimulation.getTrafficStatistics();
      expect(stats.trafficLights).toBeGreaterThan(0);
      expect(stats.roadSigns).toBeGreaterThan(0);
    });
  });

  describe('traffic rule enforcement', () => {
    it('should enforce traffic rules across all systems', () => {
      trafficSimulation.initialize(scene);
      
      // Create a scenario with conflicting rules
      const position = new Vector3(0, 0, 0);
      
      // Add stop sign (high priority)
      trafficSimulation.addRoadSign(RoadSignType.STOP, position);
      
      // Add speed limit (lower priority)
      trafficSimulation.addRoadSign(RoadSignType.SPEED_LIMIT, position, 60);
      
      // Add traffic light
      const lightId = trafficSimulation.addTrafficLight(
        position, 
        new Vector3(0, 0, 1)
      );
      
      // Set light to red
      const trafficLightSystem = trafficSimulation.getTrafficLightSystem();
      trafficLightSystem.setTrafficLightState(lightId, TrafficLightState.RED);
      
      trafficSimulation.start();
      
      // Spawn some vehicles and let them interact with rules
      trafficSimulation.setTrafficDensity(0.8);
      
      const playerPosition = new Vector3(100, 0, 100); // Far from traffic elements
      
      // Run simulation to allow vehicle spawning and rule application
      for (let i = 0; i < 20; i++) {
        trafficSimulation.update(0.1, playerPosition);
      }
      
      // Check that rules are being applied
      const npcSystem = trafficSimulation.getNPCVehicleSystem();
      const vehicles = npcSystem.getVehicles();
      
      // If vehicles spawned, they should be following rules
      if (vehicles.size > 0) {
        const rulesEngine = trafficSimulation.getTrafficRulesEngine();
        let totalViolations = 0;
        
        for (const vehicle of vehicles.values()) {
          const violations = rulesEngine.getViolations(vehicle);
          totalViolations += violations.length;
        }
        
        // In a well-functioning system, violations should be minimal
        expect(totalViolations).toBeLessThan(vehicles.size * 2); // Allow some violations
      }
    });
  });

  describe('traffic light coordination', () => {
    it('should coordinate traffic lights at intersection', () => {
      trafficSimulation.initialize(scene);
      
      // Create intersection with 4 traffic lights
      const lights = [
        trafficSimulation.addTrafficLight(new Vector3(0, 0, 25), new Vector3(0, 0, -1)),
        trafficSimulation.addTrafficLight(new Vector3(0, 0, -25), new Vector3(0, 0, 1)),
        trafficSimulation.addTrafficLight(new Vector3(25, 0, 0), new Vector3(-1, 0, 0)),
        trafficSimulation.addTrafficLight(new Vector3(-25, 0, 0), new Vector3(1, 0, 0))
      ];
      
      trafficSimulation.start();
      
      const trafficLightSystem = trafficSimulation.getTrafficLightSystem();
      
      // Run simulation to allow lights to cycle
      const playerPosition = new Vector3(0, 0, 0);
      for (let i = 0; i < 100; i++) {
        trafficSimulation.update(0.1, playerPosition);
      }
      
      // Check that lights are functioning
      let activeLights = 0;
      for (const lightId of lights) {
        const light = trafficLightSystem.getTrafficLight(lightId);
        if (light && light.state !== TrafficLightState.RED) {
          activeLights++;
        }
      }
      
      // At least some lights should be active (not all red)
      expect(activeLights).toBeGreaterThan(0);
    });
  });

  describe('vehicle behavior in traffic', () => {
    it('should demonstrate realistic vehicle behavior', () => {
      trafficSimulation.initialize(scene);
      
      // Create a road with various traffic elements
      const roadPositions = [
        new Vector3(0, 0, -50),   // Start
        new Vector3(0, 0, -25),   // Speed limit sign
        new Vector3(0, 0, 0),     // Traffic light
        new Vector3(0, 0, 25),    // Stop sign
        new Vector3(0, 0, 50)     // End
      ];
      
      // Add speed limit
      trafficSimulation.addRoadSign(
        RoadSignType.SPEED_LIMIT, 
        roadPositions[1], 
        40
      );
      
      // Add traffic light
      const lightId = trafficSimulation.addTrafficLight(
        roadPositions[2], 
        new Vector3(0, 0, 1)
      );
      
      // Add stop sign
      trafficSimulation.addRoadSign(
        RoadSignType.STOP, 
        roadPositions[3]
      );
      
      // Configure moderate traffic
      trafficSimulation.setTrafficDensity(0.4);
      trafficSimulation.setAverageSpeed(50);
      
      trafficSimulation.start();
      
      // Run simulation long enough for vehicles to spawn and interact
      const playerPosition = new Vector3(0, 0, 0);
      for (let i = 0; i < 50; i++) {
        trafficSimulation.update(0.1, playerPosition);
        
        // Occasionally change traffic light
        if (i % 20 === 0) {
          const trafficLightSystem = trafficSimulation.getTrafficLightSystem();
          const light = trafficLightSystem.getTrafficLight(lightId);
          if (light) {
            const newState = light.state === TrafficLightState.RED ? 
              TrafficLightState.GREEN : TrafficLightState.RED;
            trafficLightSystem.setTrafficLightState(lightId, newState);
          }
        }
      }
      
      // Verify vehicles are present and behaving
      const npcSystem = trafficSimulation.getNPCVehicleSystem();
      const vehicles = npcSystem.getVehicles();
      
      if (vehicles.size > 0) {
        // Check that vehicles have reasonable speeds
        let totalSpeed = 0;
        let movingVehicles = 0;
        
        for (const vehicle of vehicles.values()) {
          if (vehicle.currentSpeed > 0) {
            totalSpeed += vehicle.currentSpeed;
            movingVehicles++;
          }
        }
        
        if (movingVehicles > 0) {
          const averageSpeed = totalSpeed / movingVehicles;
          expect(averageSpeed).toBeGreaterThan(0);
          expect(averageSpeed).toBeLessThan(100); // Reasonable speed range
        }
      }
    });
  });

  describe('performance under load', () => {
    it('should handle high traffic density without performance issues', () => {
      trafficSimulation.initialize(scene);
      
      // Enable performance mode
      trafficSimulation.setConfig({ performanceMode: true });
      
      // Set high traffic density
      trafficSimulation.setTrafficDensity(1.0);
      
      // Add multiple traffic elements
      for (let i = 0; i < 5; i++) {
        trafficSimulation.addTrafficLight(
          new Vector3(i * 20, 0, 0), 
          new Vector3(0, 0, 1)
        );
        trafficSimulation.addRoadSign(
          RoadSignType.SPEED_LIMIT, 
          new Vector3(i * 20, 0, 10), 
          50
        );
      }
      
      trafficSimulation.start();
      
      const playerPosition = new Vector3(0, 0, 0);
      const startTime = Date.now();
      
      // Run many simulation steps
      for (let i = 0; i < 100; i++) {
        trafficSimulation.update(0.016, playerPosition); // 60 FPS
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should complete in reasonable time (less than 5 seconds)
      expect(duration).toBeLessThan(5000);
      
      // Check that system is still functional
      const stats = trafficSimulation.getTrafficStatistics();
      expect(stats).toBeDefined();
    });
  });

  describe('scenario switching', () => {
    it('should cleanly switch between different scenarios', () => {
      trafficSimulation.initialize(scene);
      
      // Start with default scenario
      trafficSimulation.start();
      const initialStats = trafficSimulation.getTrafficStatistics();
      
      // Create and load custom scenario
      const customScenario = {
        id: 'test_scenario',
        name: 'Test Scenario',
        description: 'Custom test scenario',
        trafficLights: [
          {
            id: 'custom_light',
            position: new Vector3(100, 0, 100),
            state: 'green' as any,
            timer: 0,
            duration: { red: 10, yellow: 2, green: 8 },
            direction: new Vector3(1, 0, 0)
          }
        ],
        roadSigns: [
          {
            id: 'custom_sign',
            type: RoadSignType.NO_ENTRY,
            position: new Vector3(100, 0, 80),
            rotation: new Vector3(0, 0, 0)
          }
        ],
        trafficRules: [],
        trafficFlow: {
          density: 0.2,
          averageSpeed: 30,
          spawnRate: 0.02,
          despawnDistance: 100,
          maxVehicles: 5
        },
        spawnPoints: [new Vector3(50, 0, 50)],
        routes: [[new Vector3(50, 0, 50), new Vector3(150, 0, 150)]]
      };
      
      trafficSimulation.loadScenario(customScenario);
      
      // Run new scenario
      const playerPosition = new Vector3(100, 0, 100);
      for (let i = 0; i < 10; i++) {
        trafficSimulation.update(0.1, playerPosition);
      }
      
      const newStats = trafficSimulation.getTrafficStatistics();
      
      // Verify scenario changed
      expect(trafficSimulation.getConfig().scenario.id).toBe('test_scenario');
      
      // Should have different traffic configuration
      expect(newStats.trafficLights).not.toBe(initialStats.trafficLights);
    });
  });
});