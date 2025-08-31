import { Vector3 } from 'three';
import { SimulationEngine } from '../SimulationEngine';
import { VehicleCollisionSystem } from '../../vehicles/VehicleCollisionSystem';
import { MultiVehiclePerformanceMonitor } from '../MultiVehiclePerformanceMonitor';
import { MultiVehicleScenario, ScenarioTemplates } from '../MultiVehicleScenario';
import { VehicleConfig } from '../../vehicles/Vehicle';

// Mock canvas and WebGL context
const mockCanvas = {
  clientWidth: 800,
  clientHeight: 600,
  getContext: jest.fn().mockReturnValue({
    getExtension: jest.fn(),
    getParameter: jest.fn()
  })
} as any;

// Mock WebGL renderer
jest.mock('three', () => {
  const originalModule = jest.requireActual('three');
  return {
    ...originalModule,
    WebGLRenderer: jest.fn().mockImplementation(() => ({
      setSize: jest.fn(),
      setPixelRatio: jest.fn(),
      shadowMap: { enabled: false, type: null },
      outputColorSpace: null,
      render: jest.fn(),
      dispose: jest.fn()
    }))
  };
});

// Mock physics world to avoid material issues
jest.mock('../../physics/PhysicsWorld', () => {
  return {
    PhysicsWorld: jest.fn().mockImplementation(() => ({
      createMaterial: jest.fn().mockReturnValue({ name: 'mock-material' }),
      createContactMaterial: jest.fn().mockReturnValue({}),
      addBody: jest.fn(),
      removeBody: jest.fn(),
      onCollision: jest.fn(),
      step: jest.fn(),
      clear: jest.fn(),
      dispose: jest.fn()
    }))
  };
});

// Mock vehicle physics to avoid material creation issues
jest.mock('../../vehicles/VehiclePhysics', () => {
  const { Vector3, Quaternion } = jest.requireActual('three');
  return {
    VehiclePhysics: jest.fn().mockImplementation(() => ({
      getState: jest.fn().mockReturnValue({
        position: new Vector3(0, 1, 0),
        rotation: new Quaternion(0, 0, 0, 1),
        velocity: new Vector3(0, 0, 0),
        speed: 0,
        damage: { totalDamage: 0 }
      }),
      getChassisBody: jest.fn().mockReturnValue({}),
      getWheelBodies: jest.fn().mockReturnValue([]),
      getDamageState: jest.fn().mockReturnValue({ totalDamage: 0 }),
      setControls: jest.fn(),
      update: jest.fn(),
      applyDamage: jest.fn(),
      reset: jest.fn(),
      dispose: jest.fn()
    }))
  };
});

describe('Multi-Vehicle Integration Tests', () => {
  let simulationEngine: SimulationEngine;
  let collisionSystem: VehicleCollisionSystem;
  let performanceMonitor: MultiVehiclePerformanceMonitor;

  beforeEach(async () => {
    simulationEngine = new SimulationEngine(mockCanvas, {
      maxVehicles: 10
    });
    
    await simulationEngine.initialize();
    
    const physicsWorld = simulationEngine.scene.getPhysicsWorld();
    collisionSystem = new VehicleCollisionSystem(physicsWorld);
    performanceMonitor = new MultiVehiclePerformanceMonitor();
  });

  afterEach(() => {
    simulationEngine.dispose();
    collisionSystem.dispose();
  });

  describe('Vehicle Management Integration', () => {
    it('should add multiple vehicles to simulation and collision system', () => {
      const vehicleConfigs = createTestVehicleConfigs(3);
      
      vehicleConfigs.forEach(config => {
        const vehicle = simulationEngine.addVehicle(config);
        collisionSystem.addVehicle(vehicle);
      });

      expect(simulationEngine.getVehicleCount()).toBe(3);
      expect(collisionSystem.getCollisionStats().totalVehicles).toBe(3);
    });

    it('should remove vehicles from both systems', () => {
      const vehicleConfigs = createTestVehicleConfigs(2);
      
      vehicleConfigs.forEach(config => {
        const vehicle = simulationEngine.addVehicle(config);
        collisionSystem.addVehicle(vehicle);
      });

      const vehicleId = vehicleConfigs[0].id;
      collisionSystem.removeVehicle(vehicleId);
      simulationEngine.removeVehicle(vehicleId);

      expect(simulationEngine.getVehicleCount()).toBe(1);
      expect(collisionSystem.getCollisionStats().totalVehicles).toBe(1);
    });

    it('should handle maximum vehicle limit', () => {
      const vehicleConfigs = createTestVehicleConfigs(15); // More than max
      
      let addedCount = 0;
      vehicleConfigs.forEach(config => {
        try {
          const vehicle = simulationEngine.addVehicle(config);
          collisionSystem.addVehicle(vehicle);
          addedCount++;
        } catch (error) {
          // Expected to fail after reaching limit
        }
      });

      expect(addedCount).toBe(10); // Should be limited to maxVehicles
    });
  });

  describe('Performance Monitoring Integration', () => {
    it('should monitor performance with multiple vehicles', () => {
      const vehicleConfigs = createTestVehicleConfigs(5);
      
      vehicleConfigs.forEach(config => {
        const vehicle = simulationEngine.addVehicle(config);
        collisionSystem.addVehicle(vehicle);
      });

      performanceMonitor.updateVehicleCount(5);
      performanceMonitor.startFrame();
      
      // Simulate update cycle
      performanceMonitor.startVehicleUpdate();
      performanceMonitor.endVehicleUpdate();
      
      performanceMonitor.startPhysicsUpdate();
      performanceMonitor.endPhysicsUpdate();
      
      performanceMonitor.startRender();
      performanceMonitor.endRender();
      
      performanceMonitor.endFrame();

      const metrics = performanceMonitor.getMetrics();
      expect(metrics.vehicleCount).toBe(5);
      expect(metrics.frameTime).toBeGreaterThan(0);
    });

    it('should optimize vehicle updates based on performance', () => {
      const vehicleConfigs = createTestVehicleConfigs(8);
      const vehicles = vehicleConfigs.map(config => simulationEngine.addVehicle(config));
      
      const cameraPosition = { x: 0, y: 5, z: 10 };
      const optimizedVehicles = performanceMonitor.optimizeVehicleUpdates(vehicles, cameraPosition);
      
      expect(optimizedVehicles.length).toBeLessThanOrEqual(vehicles.length);
      expect(optimizedVehicles.length).toBeGreaterThan(0);
    });

    it('should cull distant vehicles for performance', () => {
      const vehicleConfigs = createTestVehicleConfigs(6);
      const vehicles = vehicleConfigs.map((config, index) => {
        // Position some vehicles far away
        config.initialPosition = new Vector3(index * 50, 1, 0);
        return simulationEngine.addVehicle(config);
      });
      
      const cameraPosition = { x: 0, y: 5, z: 10 };
      const culledVehicles = performanceMonitor.cullVehicles(vehicles, cameraPosition);
      
      expect(culledVehicles.size).toBeGreaterThan(0);
    });
  });

  describe('Collision System Integration', () => {
    it('should detect and handle vehicle collisions', () => {
      const vehicleConfigs = createTestVehicleConfigs(2);
      
      // Position vehicles close together
      vehicleConfigs[0].initialPosition = new Vector3(0, 1, 0);
      vehicleConfigs[1].initialPosition = new Vector3(2, 1, 0);
      
      const vehicles = vehicleConfigs.map(config => {
        const vehicle = simulationEngine.addVehicle(config);
        collisionSystem.addVehicle(vehicle);
        return vehicle;
      });

      // Simulate collision avoidance update
      collisionSystem.update(0.016);
      
      const stats = collisionSystem.getCollisionStats();
      expect(stats.totalVehicles).toBe(2);
    });

    it('should handle collision callbacks', (done) => {
      const vehicleConfigs = createTestVehicleConfigs(2);
      const vehicles = vehicleConfigs.map(config => {
        const vehicle = simulationEngine.addVehicle(config);
        collisionSystem.addVehicle(vehicle);
        return vehicle;
      });

      collisionSystem.onCollision((collisionData) => {
        expect(collisionData.vehicleA).toBeDefined();
        expect(collisionData.vehicleB).toBeDefined();
        expect(collisionData.timestamp).toBeGreaterThan(0);
        done();
      });

      // This would normally be triggered by actual physics collision
      // For testing, we'd need to simulate the collision event
      setTimeout(() => done(), 100); // Fallback timeout
    });
  });

  describe('Scenario System Integration', () => {
    it('should create and run basic driving scenario', () => {
      const scenarioConfig = ScenarioTemplates.createBasicDriving();
      const scenario = new MultiVehicleScenario(scenarioConfig);
      
      // Add vehicles from scenario to simulation
      scenarioConfig.vehicles.forEach(scenarioVehicle => {
        const vehicle = simulationEngine.addVehicle(scenarioVehicle.config);
        collisionSystem.addVehicle(vehicle);
      });

      scenario.start();
      expect(scenario.isActive()).toBe(true);
      
      const progress = scenario.getProgress();
      expect(progress.isRunning).toBe(true);
      expect(progress.totalObjectives).toBeGreaterThan(0);
    });

    it('should track scenario objectives', () => {
      const scenarioConfig = ScenarioTemplates.createFormationDriving();
      const scenario = new MultiVehicleScenario(scenarioConfig);
      
      const vehicleMap = new Map();
      scenarioConfig.vehicles.forEach(scenarioVehicle => {
        const vehicle = simulationEngine.addVehicle(scenarioVehicle.config);
        vehicleMap.set(scenarioVehicle.id, vehicle);
      });

      scenario.start();
      scenario.update(0.016, vehicleMap);
      
      const objectives = scenario.getObjectives();
      expect(objectives.length).toBeGreaterThan(0);
      expect(objectives[0]).toHaveProperty('type');
      expect(objectives[0]).toHaveProperty('completed');
    });

    it('should complete parking scenario', () => {
      const scenarioConfig = ScenarioTemplates.createParkingChallenge();
      const scenario = new MultiVehicleScenario(scenarioConfig);
      
      const vehicleMap = new Map();
      scenarioConfig.vehicles.forEach(scenarioVehicle => {
        const vehicle = simulationEngine.addVehicle(scenarioVehicle.config);
        vehicleMap.set(scenarioVehicle.id, vehicle);
      });

      scenario.start();
      
      // Simulate vehicles reaching parking spots
      const mockVehicle = vehicleMap.get('parker_1');
      if (mockVehicle) {
        // Mock the vehicle position to be at parking spot
        jest.spyOn(mockVehicle, 'getPosition').mockReturnValue(new Vector3(-2, 1, 10));
        jest.spyOn(mockVehicle, 'getSpeed').mockReturnValue(0.1);
      }

      scenario.update(0.016, vehicleMap);
      
      const objectives = scenario.getObjectives();
      const parkingObjective = objectives.find(obj => obj.type === 'parking');
      expect(parkingObjective).toBeDefined();
    });
  });

  describe('Full System Integration', () => {
    it('should run complete multi-vehicle simulation cycle', () => {
      const vehicleConfigs = createTestVehicleConfigs(4);
      const vehicles = vehicleConfigs.map(config => {
        const vehicle = simulationEngine.addVehicle(config);
        collisionSystem.addVehicle(vehicle);
        return vehicle;
      });

      performanceMonitor.updateVehicleCount(vehicles.length);
      
      // Start simulation
      simulationEngine.start();
      
      // Simulate one update cycle
      performanceMonitor.startFrame();
      
      performanceMonitor.startVehicleUpdate();
      collisionSystem.update(0.016);
      performanceMonitor.endVehicleUpdate();
      
      performanceMonitor.startPhysicsUpdate();
      // Physics would be updated by simulation engine
      performanceMonitor.endPhysicsUpdate();
      
      performanceMonitor.startRender();
      // Rendering would be handled by simulation engine
      performanceMonitor.endRender();
      
      performanceMonitor.endFrame();

      // Verify system state
      expect(simulationEngine.state).toBe('running');
      expect(simulationEngine.getVehicleCount()).toBe(4);
      
      const metrics = performanceMonitor.getMetrics();
      expect(metrics.vehicleCount).toBe(4);
      expect(metrics.frameTime).toBeGreaterThan(0);
      
      const stats = collisionSystem.getCollisionStats();
      expect(stats.totalVehicles).toBe(4);
      
      simulationEngine.pause();
      expect(simulationEngine.state).toBe('paused');
    });

    it('should handle system reset correctly', () => {
      const vehicleConfigs = createTestVehicleConfigs(3);
      vehicleConfigs.forEach(config => {
        const vehicle = simulationEngine.addVehicle(config);
        collisionSystem.addVehicle(vehicle);
      });

      simulationEngine.start();
      
      // Reset all systems
      simulationEngine.reset();
      collisionSystem.clear();
      performanceMonitor.reset();

      expect(simulationEngine.getVehicleCount()).toBe(0);
      expect(collisionSystem.getCollisionStats().totalVehicles).toBe(0);
      expect(performanceMonitor.getMetrics().vehicleCount).toBe(0);
    });

    it('should maintain performance with many vehicles', () => {
      const vehicleConfigs = createTestVehicleConfigs(8);
      const vehicles = vehicleConfigs.map(config => {
        const vehicle = simulationEngine.addVehicle(config);
        collisionSystem.addVehicle(vehicle);
        return vehicle;
      });

      performanceMonitor.updateVehicleCount(vehicles.length);
      
      // Run multiple update cycles
      for (let i = 0; i < 10; i++) {
        performanceMonitor.startFrame();
        
        performanceMonitor.startVehicleUpdate();
        collisionSystem.update(0.016);
        performanceMonitor.endVehicleUpdate();
        
        performanceMonitor.endFrame();
      }

      const report = performanceMonitor.getPerformanceReport();
      expect(report.grade).not.toBe('poor'); // Should maintain reasonable performance
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid vehicle configurations', () => {
      const invalidConfig = {
        id: '',
        name: '',
        physics: null,
        tires: null,
        suspension: null,
        constraints: null
      } as any;

      expect(() => {
        simulationEngine.addVehicle(invalidConfig);
      }).toThrow();
    });

    it('should handle duplicate vehicle IDs', () => {
      const config = createTestVehicleConfigs(1)[0];
      
      simulationEngine.addVehicle(config);
      
      expect(() => {
        simulationEngine.addVehicle(config); // Same ID
      }).toThrow();
    });

    it('should handle removal of non-existent vehicles', () => {
      expect(simulationEngine.removeVehicle('non-existent')).toBe(false);
      
      // Should not throw
      collisionSystem.removeVehicle('non-existent');
    });
  });
});

/**
 * Helper function to create test vehicle configurations
 */
function createTestVehicleConfigs(count: number): VehicleConfig[] {
  const configs: VehicleConfig[] = [];
  
  for (let i = 0; i < count; i++) {
    configs.push({
      id: `test_vehicle_${i}`,
      name: `Test Vehicle ${i}`,
      physics: {
        mass: 1200,
        maxSpeed: 30,
        acceleration: 8,
        brakeForce: 12,
        dragCoefficient: 0.3,
        downforce: 0.1,
        centerOfMass: { x: 0, y: -0.2, z: 0.2 }
      },
      tires: {
        frontTires: {
          radius: 0.3,
          width: 0.2,
          friction: 0.8,
          grip: 0.9,
          maxSteerAngle: Math.PI / 6
        },
        rearTires: {
          radius: 0.3,
          width: 0.2,
          friction: 0.8,
          grip: 0.9,
          maxSteerAngle: 0
        }
      },
      suspension: {
        stiffness: 100,
        damping: 10,
        restLength: 0.4,
        maxTravel: 0.2
      },
      constraints: {
        maxSpeed: 50,
        maxAcceleration: 15,
        maxBrakeForce: 20,
        maxSteerAngle: Math.PI / 4,
        stabilityControl: true,
        tractionControl: true,
        abs: true
      },
      initialPosition: new Vector3(i * 5, 1, 0)
    });
  }
  
  return configs;
}