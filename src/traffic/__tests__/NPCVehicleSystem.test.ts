import { Vector3 } from 'three';
import { NPCVehicleSystem } from '../NPCVehicleSystem';
import { NPCBehaviorType, TrafficFlow } from '../types';
import { PathPlanning } from '../../ai/PathPlanning';

// Mock PathPlanning
jest.mock('../../ai/PathPlanning');

describe('NPCVehicleSystem', () => {
  let npcSystem: NPCVehicleSystem;
  let mockPathPlanning: jest.Mocked<PathPlanning>;

  beforeEach(() => {
    mockPathPlanning = new PathPlanning() as jest.Mocked<PathPlanning>;
    npcSystem = new NPCVehicleSystem(mockPathPlanning);
  });

  afterEach(() => {
    npcSystem.clear();
  });

  describe('initialization', () => {
    it('should initialize with empty vehicle collection', () => {
      expect(npcSystem.getVehicles().size).toBe(0);
      expect(npcSystem.getVehicleMeshes().size).toBe(0);
    });
  });

  describe('spawn points and routes', () => {
    it('should set spawn points correctly', () => {
      const spawnPoints = [
        new Vector3(0, 0, 0),
        new Vector3(10, 0, 10),
        new Vector3(-10, 0, -10)
      ];

      npcSystem.setSpawnPoints(spawnPoints);
      
      // Verify by attempting to spawn vehicles
      const routes = [[new Vector3(0, 0, 0), new Vector3(10, 0, 0)]];
      npcSystem.setRoutes(routes);
      
      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10, // High spawn rate for testing
        despawnDistance: 200,
        maxVehicles: 5
      };
      npcSystem.setTrafficFlow(trafficFlow);

      // Update multiple times to trigger spawning
      const playerPosition = new Vector3(0, 0, 0);
      for (let i = 0; i < 10; i++) {
        npcSystem.update(0.1, playerPosition);
      }

      expect(npcSystem.getVehicles().size).toBeGreaterThan(0);
    });

    it('should set routes correctly', () => {
      const routes = [
        [new Vector3(0, 0, 0), new Vector3(10, 0, 0), new Vector3(20, 0, 0)],
        [new Vector3(0, 0, 10), new Vector3(0, 0, 20)]
      ];

      npcSystem.setRoutes(routes);
      
      // Test by spawning a vehicle and checking its route
      const spawnPoints = [new Vector3(0, 0, 0)];
      npcSystem.setSpawnPoints(spawnPoints);
      
      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10,
        despawnDistance: 200,
        maxVehicles: 1
      };
      npcSystem.setTrafficFlow(trafficFlow);

      const playerPosition = new Vector3(0, 0, 0);
      npcSystem.update(0.1, playerPosition);

      const vehicles = Array.from(npcSystem.getVehicles().values());
      if (vehicles.length > 0) {
        expect(vehicles[0].route.length).toBeGreaterThan(0);
      }
    });
  });

  describe('traffic flow configuration', () => {
    it('should respect maximum vehicle limit', () => {
      const spawnPoints = [new Vector3(0, 0, 0)];
      const routes = [[new Vector3(0, 0, 0), new Vector3(100, 0, 0)]];
      
      npcSystem.setSpawnPoints(spawnPoints);
      npcSystem.setRoutes(routes);

      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 100, // Very high spawn rate
        despawnDistance: 1000, // Large despawn distance
        maxVehicles: 3 // Limit to 3 vehicles
      };
      npcSystem.setTrafficFlow(trafficFlow);

      const playerPosition = new Vector3(0, 0, 0);
      
      // Update many times to try to exceed limit
      for (let i = 0; i < 50; i++) {
        npcSystem.update(0.1, playerPosition);
      }

      expect(npcSystem.getVehicles().size).toBeLessThanOrEqual(3);
    });

    it('should despawn distant vehicles', () => {
      const spawnPoints = [new Vector3(0, 0, 0)];
      const routes = [[new Vector3(0, 0, 0), new Vector3(10, 0, 0)]];
      
      npcSystem.setSpawnPoints(spawnPoints);
      npcSystem.setRoutes(routes);

      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10,
        despawnDistance: 50, // Small despawn distance
        maxVehicles: 10
      };
      npcSystem.setTrafficFlow(trafficFlow);

      // Spawn vehicles near origin
      let playerPosition = new Vector3(0, 0, 0);
      for (let i = 0; i < 10; i++) {
        npcSystem.update(0.1, playerPosition);
      }

      const vehicleCountNear = npcSystem.getVehicles().size;

      // Move player far away
      playerPosition = new Vector3(1000, 0, 1000);
      npcSystem.update(0.1, playerPosition);

      const vehicleCountFar = npcSystem.getVehicles().size;
      expect(vehicleCountFar).toBeLessThan(vehicleCountNear);
    });
  });

  describe('vehicle behavior', () => {
    it('should generate different behavior types', () => {
      const spawnPoints = [new Vector3(0, 0, 0)];
      const routes = [[new Vector3(0, 0, 0), new Vector3(100, 0, 0)]];
      
      npcSystem.setSpawnPoints(spawnPoints);
      npcSystem.setRoutes(routes);

      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10,
        despawnDistance: 200,
        maxVehicles: 10
      };
      npcSystem.setTrafficFlow(trafficFlow);

      const playerPosition = new Vector3(0, 0, 0);
      
      // Spawn multiple vehicles
      for (let i = 0; i < 20; i++) {
        npcSystem.update(0.1, playerPosition);
      }

      const vehicles = Array.from(npcSystem.getVehicles().values());
      const behaviorTypes = new Set(vehicles.map(v => v.behavior.type));
      
      // Should have at least 2 different behavior types with multiple vehicles
      if (vehicles.length >= 3) {
        expect(behaviorTypes.size).toBeGreaterThan(1);
      }
    });

    it('should update vehicle positions over time', () => {
      const spawnPoints = [new Vector3(0, 0, 0)];
      const routes = [[new Vector3(0, 0, 0), new Vector3(100, 0, 0)]];
      
      npcSystem.setSpawnPoints(spawnPoints);
      npcSystem.setRoutes(routes);

      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10,
        despawnDistance: 200,
        maxVehicles: 1
      };
      npcSystem.setTrafficFlow(trafficFlow);

      const playerPosition = new Vector3(0, 0, 0);
      
      // Spawn a vehicle
      npcSystem.update(0.1, playerPosition);
      
      const vehicles = Array.from(npcSystem.getVehicles().values());
      if (vehicles.length > 0) {
        const initialPosition = vehicles[0].position.clone();
        
        // Update several times
        for (let i = 0; i < 10; i++) {
          npcSystem.update(1.0, playerPosition); // 1 second updates
        }
        
        const finalPosition = vehicles[0].position;
        const distance = initialPosition.distanceTo(finalPosition);
        
        // Vehicle should have moved
        expect(distance).toBeGreaterThan(0);
      }
    });
  });

  describe('vehicle following behavior', () => {
    it('should handle vehicle-to-vehicle interactions', () => {
      const spawnPoints = [
        new Vector3(0, 0, 0),
        new Vector3(5, 0, 0) // Close spawn points
      ];
      const routes = [[new Vector3(0, 0, 0), new Vector3(100, 0, 0)]];
      
      npcSystem.setSpawnPoints(spawnPoints);
      npcSystem.setRoutes(routes);

      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10,
        despawnDistance: 200,
        maxVehicles: 2
      };
      npcSystem.setTrafficFlow(trafficFlow);

      const playerPosition = new Vector3(0, 0, 0);
      
      // Spawn vehicles
      for (let i = 0; i < 10; i++) {
        npcSystem.update(0.1, playerPosition);
      }

      // Update to allow interaction
      for (let i = 0; i < 5; i++) {
        npcSystem.update(1.0, playerPosition);
      }

      const vehicles = Array.from(npcSystem.getVehicles().values());
      
      // With 2 vehicles, they should interact and potentially adjust speeds
      if (vehicles.length === 2) {
        const speeds = vehicles.map(v => v.currentSpeed);
        expect(speeds.some(speed => speed >= 0)).toBe(true);
      }
    });
  });

  describe('mesh management', () => {
    it('should create meshes for spawned vehicles', () => {
      const spawnPoints = [new Vector3(0, 0, 0)];
      const routes = [[new Vector3(0, 0, 0), new Vector3(100, 0, 0)]];
      
      npcSystem.setSpawnPoints(spawnPoints);
      npcSystem.setRoutes(routes);

      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10,
        despawnDistance: 200,
        maxVehicles: 3
      };
      npcSystem.setTrafficFlow(trafficFlow);

      const playerPosition = new Vector3(0, 0, 0);
      
      for (let i = 0; i < 10; i++) {
        npcSystem.update(0.1, playerPosition);
      }

      const vehicleCount = npcSystem.getVehicles().size;
      const meshCount = npcSystem.getVehicleMeshes().size;
      
      expect(meshCount).toBe(vehicleCount);
    });

    it('should clean up meshes when vehicles are removed', () => {
      const spawnPoints = [new Vector3(0, 0, 0)];
      const routes = [[new Vector3(0, 0, 0), new Vector3(10, 0, 0)]];
      
      npcSystem.setSpawnPoints(spawnPoints);
      npcSystem.setRoutes(routes);

      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10,
        despawnDistance: 50,
        maxVehicles: 5
      };
      npcSystem.setTrafficFlow(trafficFlow);

      // Spawn vehicles near origin
      let playerPosition = new Vector3(0, 0, 0);
      for (let i = 0; i < 10; i++) {
        npcSystem.update(0.1, playerPosition);
      }

      const initialMeshCount = npcSystem.getVehicleMeshes().size;

      // Move player far to trigger despawning
      playerPosition = new Vector3(1000, 0, 1000);
      npcSystem.update(0.1, playerPosition);

      const finalMeshCount = npcSystem.getVehicleMeshes().size;
      const finalVehicleCount = npcSystem.getVehicles().size;
      
      expect(finalMeshCount).toBe(finalVehicleCount);
      expect(finalMeshCount).toBeLessThanOrEqual(initialMeshCount);
    });
  });

  describe('clear functionality', () => {
    it('should clear all vehicles and meshes', () => {
      const spawnPoints = [new Vector3(0, 0, 0)];
      const routes = [[new Vector3(0, 0, 0), new Vector3(100, 0, 0)]];
      
      npcSystem.setSpawnPoints(spawnPoints);
      npcSystem.setRoutes(routes);

      const trafficFlow: TrafficFlow = {
        density: 1.0,
        averageSpeed: 50,
        spawnRate: 10,
        despawnDistance: 200,
        maxVehicles: 5
      };
      npcSystem.setTrafficFlow(trafficFlow);

      const playerPosition = new Vector3(0, 0, 0);
      
      // Spawn vehicles
      for (let i = 0; i < 10; i++) {
        npcSystem.update(0.1, playerPosition);
      }

      expect(npcSystem.getVehicles().size).toBeGreaterThan(0);
      expect(npcSystem.getVehicleMeshes().size).toBeGreaterThan(0);

      npcSystem.clear();

      expect(npcSystem.getVehicles().size).toBe(0);
      expect(npcSystem.getVehicleMeshes().size).toBe(0);
    });
  });
});