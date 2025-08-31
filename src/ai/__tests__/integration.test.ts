import { Vector3, Scene } from 'three';
import { PathPlanning } from '../PathPlanning';
import { WaypointSystem } from '../WaypointSystem';
import { ObstacleDetection } from '../ObstacleDetection';
import { ObstacleAvoidance } from '../ObstacleAvoidance';
import { PathVisualization } from '../PathVisualization';
import { PathNode, RoadEdge } from '../types';
import { SensorReading } from '../../vehicles/sensors/types';

describe('AI System Integration', () => {
  let pathPlanning: PathPlanning;
  let waypointSystem: WaypointSystem;
  let obstacleDetection: ObstacleDetection;
  let obstacleAvoidance: ObstacleAvoidance;
  let pathVisualization: PathVisualization;
  let scene: Scene;

  beforeEach(() => {
    pathPlanning = new PathPlanning();
    waypointSystem = new WaypointSystem(pathPlanning);
    obstacleDetection = new ObstacleDetection();
    obstacleAvoidance = new ObstacleAvoidance();
    scene = new Scene();
    pathVisualization = new PathVisualization(scene);

    // Set up a test road network
    setupTestRoadNetwork();
  });

  afterEach(() => {
    pathVisualization.dispose();
  });

  function setupTestRoadNetwork() {
    const nodes: PathNode[] = [
      { id: 'start', position: new Vector3(0, 0, 0), connections: [], type: 'road' },
      { id: 'junction1', position: new Vector3(10, 0, 0), connections: [], type: 'intersection' },
      { id: 'junction2', position: new Vector3(20, 0, 0), connections: [], type: 'intersection' },
      { id: 'junction3', position: new Vector3(10, 0, 10), connections: [], type: 'intersection' },
      { id: 'end', position: new Vector3(30, 0, 0), connections: [], type: 'road' }
    ];

    const edges: RoadEdge[] = [
      { id: 'start-j1', from: 'start', to: 'junction1', distance: 10, cost: 10, bidirectional: true },
      { id: 'j1-j2', from: 'junction1', to: 'junction2', distance: 10, cost: 10, bidirectional: true },
      { id: 'j2-end', from: 'junction2', to: 'end', distance: 10, cost: 10, bidirectional: true },
      { id: 'j1-j3', from: 'junction1', to: 'junction3', distance: 10, cost: 10, bidirectional: true },
      { id: 'j3-j2', from: 'junction3', to: 'junction2', distance: 14.14, cost: 14.14, bidirectional: true }
    ];

    nodes.forEach(node => pathPlanning.addNode(node));
    edges.forEach(edge => pathPlanning.addEdge(edge));
  }

  describe('Pathfinding with Waypoints', () => {
    it('should plan path through multiple waypoints', () => {
      // Add waypoints
      waypointSystem.addWaypoint(new Vector3(15, 0, 0)); // Near junction2
      waypointSystem.addWaypoint(new Vector3(25, 0, 0)); // Near end
      
      waypointSystem.start();

      const vehiclePos = new Vector3(5, 0, 0); // Near start
      const update = waypointSystem.update(vehiclePos);

      expect(update.targetPosition).toBeDefined();
      expect(update.path.length).toBeGreaterThan(0);
      expect(update.currentWaypoint).toBeDefined();
    });

    it('should handle waypoint completion and advance', () => {
      waypointSystem.addWaypoint(new Vector3(15, 0, 0));
      waypointSystem.addWaypoint(new Vector3(25, 0, 0));
      waypointSystem.start();

      // Move to first waypoint
      let update = waypointSystem.update(new Vector3(15, 0, 0));
      expect(update.currentWaypoint?.completed).toBe(true);

      // Should advance to second waypoint
      const status = waypointSystem.getStatus();
      expect(status.currentIndex).toBe(1);
    });

    it('should complete navigation when all waypoints reached', () => {
      waypointSystem.addWaypoint(new Vector3(15, 0, 0));
      waypointSystem.start();

      // Complete the waypoint
      const update = waypointSystem.update(new Vector3(15, 0, 0));
      expect(update.isComplete).toBe(true);
    });
  });

  describe('Obstacle Detection and Avoidance Integration', () => {
    it('should detect obstacles from sensor data', () => {
      const sensorReadings: SensorReading[] = [
        {
          sensorId: 'ultrasonic_front',
          type: 'ultrasonic',
          timestamp: Date.now(),
          data: {
            distance: 8.0,
            direction: { x: 0, y: 0, z: 1 }
          }
        },
        {
          sensorId: 'camera_front',
          type: 'camera',
          timestamp: Date.now(),
          data: {
            detectedObjects: [
              {
                position: { x: 1, y: 0, z: 12 },
                size: { x: 2, y: 2, z: 4 },
                confidence: 0.9
              }
            ]
          }
        }
      ];

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 5);

      const obstacles = obstacleDetection.processSensorData(
        sensorReadings,
        vehiclePos,
        vehicleVel
      );

      expect(obstacles.length).toBeGreaterThan(0);
      
      // Update pathfinding with obstacles
      pathPlanning.updateObstacles(obstacles);
      
      const path = pathPlanning.findPath(
        new Vector3(0, 0, 0),
        new Vector3(30, 0, 0)
      );

      expect(path.success).toBe(true);
    });

    it('should integrate obstacle detection with waypoint navigation', () => {
      // Add waypoint
      waypointSystem.addWaypoint(new Vector3(25, 0, 0));
      waypointSystem.start();

      // Detect obstacle blocking direct path
      const sensorReadings: SensorReading[] = [
        {
          sensorId: 'ultrasonic_front',
          type: 'ultrasonic',
          timestamp: Date.now(),
          data: {
            distance: 15.0,
            direction: { x: 1, y: 0, z: 0 }
          }
        }
      ];

      const vehiclePos = new Vector3(5, 0, 0);
      const vehicleVel = new Vector3(1, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        sensorReadings,
        vehiclePos,
        vehicleVel
      );

      // Update pathfinding with obstacles
      pathPlanning.updateObstacles(obstacles);

      // Get navigation update
      const update = waypointSystem.update(vehiclePos);

      expect(update.targetPosition).toBeDefined();
      expect(update.path.length).toBeGreaterThan(0);
    });

    it('should integrate obstacle detection with avoidance system', () => {
      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);

      // Simulate sensor detecting obstacle
      const sensorReadings: SensorReading[] = [
        {
          sensorId: 'ultrasonic_front',
          type: 'ultrasonic',
          timestamp: Date.now(),
          data: {
            distance: 12.0,
            direction: { x: 0, y: 0, z: 1 }
          }
        }
      ];

      // Detect obstacles
      const obstacles = obstacleDetection.processSensorData(
        sensorReadings,
        vehiclePos,
        vehicleVel
      );

      expect(obstacles.length).toBeGreaterThan(0);

      // Calculate avoidance
      const avoidanceResult = obstacleAvoidance.calculateAvoidance(
        vehiclePos,
        vehicleVel,
        vehicleHeading,
        obstacles
      );

      expect(avoidanceResult.avoidanceActive).toBe(true);
      expect(avoidanceResult.predictedCollisions.length).toBeGreaterThan(0);
    });

    it('should coordinate pathfinding, obstacle detection, and avoidance', () => {
      // Set up navigation goal
      waypointSystem.addWaypoint(new Vector3(25, 0, 0));
      waypointSystem.start();

      const vehiclePos = new Vector3(5, 0, 0);
      const vehicleVel = new Vector3(0, 0, 8);
      const vehicleHeading = new Vector3(0, 0, 1);

      // Get navigation path
      const navigationUpdate = waypointSystem.update(vehiclePos);

      // Simulate obstacle detection
      const sensorReadings: SensorReading[] = [
        {
          sensorId: 'camera_front',
          type: 'camera',
          timestamp: Date.now(),
          data: {
            detectedObjects: [
              {
                position: { x: 2, y: 0, z: 10 },
                size: { x: 2, y: 2, z: 3 },
                confidence: 0.85
              }
            ]
          }
        }
      ];

      const obstacles = obstacleDetection.processSensorData(
        sensorReadings,
        vehiclePos,
        vehicleVel
      );

      // Calculate avoidance with path following
      const avoidanceResult = obstacleAvoidance.calculateAvoidance(
        vehiclePos,
        vehicleVel,
        vehicleHeading,
        obstacles,
        navigationUpdate.targetPosition,
        navigationUpdate.path
      );

      expect(avoidanceResult.avoidanceActive).toBe(true);
      expect(avoidanceResult.steeringForce.length()).toBeGreaterThan(0);
      
      // Should balance obstacle avoidance with path following
      expect(avoidanceResult.predictedCollisions.length).toBeGreaterThan(0);
    });

    it('should handle emergency braking scenarios', () => {
      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 20); // High speed
      const vehicleHeading = new Vector3(0, 0, 1);

      // Detect imminent collision
      const sensorReadings: SensorReading[] = [
        {
          sensorId: 'ultrasonic_front',
          type: 'ultrasonic',
          timestamp: Date.now(),
          data: {
            distance: 8.0, // Very close
            direction: { x: 0, y: 0, z: 1 }
          }
        }
      ];

      const obstacles = obstacleDetection.processSensorData(
        sensorReadings,
        vehiclePos,
        vehicleVel
      );

      const avoidanceResult = obstacleAvoidance.calculateAvoidance(
        vehiclePos,
        vehicleVel,
        vehicleHeading,
        obstacles
      );

      expect(avoidanceResult.emergencyBrake).toBe(true);
      expect(avoidanceResult.brakeForce).toBe(1.0);
      expect(obstacleAvoidance.isEmergencyBrakeActive()).toBe(true);
    });
  });

  describe('Path Visualization Integration', () => {
    it('should visualize complete navigation scenario', () => {
      // Set up waypoints
      const waypoints = [
        { id: 'wp1', position: new Vector3(15, 0, 0), radius: 2, type: 'navigation' as const, completed: false },
        { id: 'wp2', position: new Vector3(25, 0, 0), radius: 2, type: 'checkpoint' as const, completed: false }
      ];

      // Set up obstacles
      const obstacles = [
        {
          position: new Vector3(12, 0, 0),
          size: new Vector3(2, 2, 2),
          type: 'static' as const
        }
      ];

      // Plan path
      const pathResult = pathPlanning.findPath(
        new Vector3(5, 0, 0),
        new Vector3(25, 0, 0)
      );

      // Update visualization
      const vizData = pathPlanning.getVisualizationData();
      vizData.obstacles = obstacles;

      pathVisualization.updateVisualization(vizData, waypoints);

      expect(pathVisualization.isVisible()).toBe(true);
      expect(scene.children.length).toBeGreaterThan(0);
    });

    it('should update visualization as navigation progresses', () => {
      waypointSystem.addWaypoint(new Vector3(15, 0, 0));
      waypointSystem.addWaypoint(new Vector3(25, 0, 0));
      waypointSystem.start();

      let vehiclePos = new Vector3(5, 0, 0);
      
      // Initial visualization
      let update = waypointSystem.update(vehiclePos);
      let vizData = pathPlanning.getVisualizationData();
      pathVisualization.updateVisualization(vizData, waypointSystem.getWaypoints());

      const initialChildCount = scene.children.length;
      expect(initialChildCount).toBeGreaterThan(0);

      // Move vehicle and update
      vehiclePos = new Vector3(15, 0, 0); // Reach first waypoint
      update = waypointSystem.update(vehiclePos);
      vizData = pathPlanning.getVisualizationData();
      pathVisualization.updateVisualization(vizData, waypointSystem.getWaypoints());

      // Visualization should be updated
      expect(scene.children.length).toBeGreaterThan(0);
    });
  });

  describe('Performance and Stress Testing', () => {
    it('should handle multiple simultaneous operations efficiently', () => {
      const startTime = performance.now();

      // Add many waypoints
      for (let i = 0; i < 10; i++) {
        waypointSystem.addWaypoint(new Vector3(i * 3, 0, 0));
      }

      // Generate many obstacles
      const obstacles = [];
      for (let i = 0; i < 20; i++) {
        obstacles.push({
          position: new Vector3(Math.random() * 30, 0, Math.random() * 30),
          size: new Vector3(1, 1, 1),
          type: 'static' as const
        });
      }

      pathPlanning.updateObstacles(obstacles);

      // Start navigation
      waypointSystem.start();

      // Perform multiple path calculations
      for (let i = 0; i < 5; i++) {
        const vehiclePos = new Vector3(i * 2, 0, 0);
        waypointSystem.update(vehiclePos);
      }

      const endTime = performance.now();
      const executionTime = endTime - startTime;

      // Should complete within reasonable time (adjust threshold as needed)
      expect(executionTime).toBeLessThan(1000); // 1 second
    });

    it('should maintain accuracy with complex road networks', () => {
      // Clear existing network and create complex one
      pathPlanning.clearNetwork();

      // Create grid network
      const gridSize = 5;
      for (let x = 0; x < gridSize; x++) {
        for (let z = 0; z < gridSize; z++) {
          const nodeId = `node_${x}_${z}`;
          pathPlanning.addNode({
            id: nodeId,
            position: new Vector3(x * 10, 0, z * 10),
            connections: [],
            type: 'road'
          });
        }
      }

      // Connect adjacent nodes
      for (let x = 0; x < gridSize; x++) {
        for (let z = 0; z < gridSize; z++) {
          const currentId = `node_${x}_${z}`;
          
          // Connect to right neighbor
          if (x < gridSize - 1) {
            const rightId = `node_${x + 1}_${z}`;
            pathPlanning.addEdge({
              id: `${currentId}_${rightId}`,
              from: currentId,
              to: rightId,
              distance: 10,
              cost: 10,
              bidirectional: true
            });
          }

          // Connect to forward neighbor
          if (z < gridSize - 1) {
            const forwardId = `node_${x}_${z + 1}`;
            pathPlanning.addEdge({
              id: `${currentId}_${forwardId}`,
              from: currentId,
              to: forwardId,
              distance: 10,
              cost: 10,
              bidirectional: true
            });
          }
        }
      }

      // Test pathfinding across the grid
      const pathResult = pathPlanning.findPath(
        new Vector3(0, 0, 0),
        new Vector3(40, 0, 40)
      );

      expect(pathResult.success).toBe(true);
      expect(pathResult.path.length).toBeGreaterThan(0);
      expect(pathResult.totalDistance).toBeGreaterThan(0);
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle sensor failures gracefully', () => {
      // Simulate sensor with invalid data
      const invalidSensorReadings: SensorReading[] = [
        {
          sensorId: 'broken_sensor',
          type: 'ultrasonic',
          timestamp: Date.now(),
          data: {} // Missing required data
        }
      ];

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      expect(() => {
        obstacleDetection.processSensorData(
          invalidSensorReadings,
          vehiclePos,
          vehicleVel
        );
      }).not.toThrow();

      const obstacles = obstacleDetection.getDetectedObstacles();
      expect(obstacles).toHaveLength(0);
    });

    it('should recover from pathfinding failures', () => {
      // Clear network to force pathfinding failure
      pathPlanning.clearNetwork();

      waypointSystem.addWaypoint(new Vector3(10, 0, 0));
      waypointSystem.start();

      const update = waypointSystem.update(new Vector3(0, 0, 0));

      // Should handle gracefully
      expect(update.targetPosition).toBeDefined();
      expect(update.path).toHaveLength(0); // No path found
      expect(update.isComplete).toBe(false);
    });

    it('should handle visualization errors gracefully', () => {
      // Test with invalid visualization data
      const invalidVizData = {
        pathPoints: [],
        nodePositions: [],
        obstacles: [],
        currentTarget: undefined
      };

      expect(() => {
        pathVisualization.updateVisualization(invalidVizData);
      }).not.toThrow();

      expect(pathVisualization.isVisible()).toBe(true);
    });
  });
});