/**
 * Comprehensive integration test suite covering all system components
 * Tests the complete robotic car simulation system end-to-end
 */

import { SimulationEngine } from '../../core/SimulationEngine';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { Renderer } from '../../rendering/Renderer';
import { Vehicle } from '../../vehicles/Vehicle';
import { Environment } from '../../environment/Environment';
import { PathPlanning } from '../../ai/PathPlanning';
import { ObstacleAvoidance } from '../../ai/ObstacleAvoidance';
import { SensorArray } from '../../vehicles/sensors/SensorArray';
import { ChallengeManager } from '../../challenges/ChallengeManager';
import { DataRecorder } from '../../core/DataRecorder';
import { ErrorHandler } from '../../core/ErrorHandler';

// Mock DOM elements for testing
const mockCanvas = {
  getContext: jest.fn(() => ({
    canvas: { width: 800, height: 600 },
    getExtension: jest.fn(),
    createShader: jest.fn(),
    createProgram: jest.fn(),
    useProgram: jest.fn(),
    enableVertexAttribArray: jest.fn(),
    vertexAttribPointer: jest.fn(),
    uniform1f: jest.fn(),
    uniformMatrix4fv: jest.fn(),
    drawArrays: jest.fn(),
    clear: jest.fn(),
    clearColor: jest.fn(),
    enable: jest.fn(),
    depthFunc: jest.fn(),
    viewport: jest.fn()
  })),
  width: 800,
  height: 600,
  addEventListener: jest.fn(),
  removeEventListener: jest.fn()
};

// Mock WebGL context
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  value: jest.fn(() => mockCanvas.getContext())
});

describe('Full System Integration Tests', () => {
  let simulationEngine: SimulationEngine;
  let physicsWorld: PhysicsWorld;
  let renderer: Renderer;
  let environment: Environment;
  let errorHandler: ErrorHandler;

  beforeEach(async () => {
    // Reset all singletons
    jest.clearAllMocks();
    
    // Initialize core systems
    simulationEngine = SimulationEngine.getInstance();
    physicsWorld = PhysicsWorld.getInstance();
    renderer = Renderer.getInstance();
    environment = new Environment();
    errorHandler = ErrorHandler.getInstance();

    // Mock canvas element
    document.body.innerHTML = '<canvas id="simulation-canvas"></canvas>';
    
    await simulationEngine.initialize();
  });

  afterEach(() => {
    simulationEngine.reset();
    document.body.innerHTML = '';
  });

  describe('System Initialization', () => {
    test('should initialize all core systems successfully', async () => {
      expect(simulationEngine).toBeDefined();
      expect(physicsWorld).toBeDefined();
      expect(renderer).toBeDefined();
      expect(environment).toBeDefined();
    });

    test('should handle initialization errors gracefully', async () => {
      const errorSpy = jest.spyOn(errorHandler, 'reportError');
      
      // Simulate WebGL context creation failure
      jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      
      const newEngine = new (SimulationEngine as any)();
      await expect(newEngine.initialize()).rejects.toThrow();
      
      expect(errorSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        expect.stringContaining('WebGL'),
        expect.any(Object)
      );
    });
  });

  describe('Vehicle System Integration', () => {
    test('should create and control vehicles successfully', async () => {
      const vehicleConfig = {
        model: 'default',
        physics: {
          mass: 1000,
          maxSpeed: 50,
          acceleration: 10,
          brakeForce: 20,
          steeringAngle: 30
        },
        sensors: [],
        appearance: {
          color: '#ff0000',
          texture: 'default',
          scale: { x: 1, y: 1, z: 1 }
        }
      };

      const vehicle = simulationEngine.addVehicle(vehicleConfig);
      expect(vehicle).toBeDefined();
      expect(vehicle.id).toBeDefined();

      // Test vehicle controls
      vehicle.controller.setInput('accelerate', 1);
      vehicle.controller.setInput('steer', 0.5);

      // Simulate physics update
      simulationEngine.update(1/60);

      expect(vehicle.physics.velocity.length()).toBeGreaterThan(0);
    });

    test('should handle multiple vehicles without conflicts', async () => {
      const vehicleConfigs = Array.from({ length: 5 }, (_, i) => ({
        model: 'default',
        physics: {
          mass: 1000,
          maxSpeed: 50,
          acceleration: 10,
          brakeForce: 20,
          steeringAngle: 30
        },
        sensors: [],
        appearance: {
          color: `#${i}${i}${i}000`,
          texture: 'default',
          scale: { x: 1, y: 1, z: 1 }
        }
      }));

      const vehicles = vehicleConfigs.map(config => simulationEngine.addVehicle(config));
      
      expect(vehicles).toHaveLength(5);
      vehicles.forEach(vehicle => {
        expect(vehicle.id).toBeDefined();
        expect(vehicle.physics).toBeDefined();
      });

      // Test collision detection between vehicles
      vehicles[0].physics.setPosition({ x: 0, y: 0, z: 0 });
      vehicles[1].physics.setPosition({ x: 1, y: 0, z: 0 });

      simulationEngine.update(1/60);

      // Should detect potential collision
      const collisionSystem = physicsWorld.getCollisionSystem();
      expect(collisionSystem.checkCollision(vehicles[0], vehicles[1])).toBeTruthy();
    });
  });

  describe('AI System Integration', () => {
    test('should integrate pathfinding with obstacle avoidance', async () => {
      const vehicle = simulationEngine.addVehicle({
        model: 'default',
        physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
        sensors: [
          { type: 'ultrasonic', position: { x: 0, y: 0, z: 1 }, range: 10 },
          { type: 'camera', position: { x: 0, y: 0, z: 1 }, fov: 60 }
        ],
        appearance: { color: '#0000ff', texture: 'default', scale: { x: 1, y: 1, z: 1 } }
      });

      const pathPlanning = new PathPlanning();
      const obstacleAvoidance = new ObstacleAvoidance();

      // Set destination
      const start = { x: 0, y: 0, z: 0 };
      const goal = { x: 100, y: 0, z: 0 };

      const path = await pathPlanning.findPath(start, goal, environment.getRoadNetwork());
      expect(path).toBeDefined();
      expect(path.length).toBeGreaterThan(0);

      // Add obstacle
      environment.addObstacle({ x: 50, y: 0, z: 0 }, { x: 5, y: 5, z: 5 });

      // Test obstacle avoidance
      vehicle.physics.setPosition(start);
      vehicle.ai.setPath(path);
      vehicle.ai.enableObstacleAvoidance(true);

      // Simulate movement
      for (let i = 0; i < 100; i++) {
        simulationEngine.update(1/60);
        
        // Check if vehicle is avoiding obstacles
        const sensorData = vehicle.sensors.getAllReadings();
        if (sensorData.some(reading => reading.distance < 5)) {
          expect(vehicle.ai.isAvoidingObstacle()).toBeTruthy();
        }
      }
    });

    test('should handle computer vision integration', async () => {
      const vehicle = simulationEngine.addVehicle({
        model: 'default',
        physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
        sensors: [
          { type: 'camera', position: { x: 0, y: 0, z: 1 }, fov: 60, resolution: { width: 640, height: 480 } }
        ],
        appearance: { color: '#00ff00', texture: 'default', scale: { x: 1, y: 1, z: 1 } }
      });

      // Add lane markings to environment
      environment.addLaneMarkings([
        { start: { x: -10, y: 0, z: 0 }, end: { x: 110, y: 0, z: 0 } },
        { start: { x: -10, y: 3, z: 0 }, end: { x: 110, y: 3, z: 0 } }
      ]);

      // Test lane detection
      const cameraSensor = vehicle.sensors.getSensor('camera');
      const imageData = cameraSensor.captureImage();
      
      const computerVision = vehicle.ai.getComputerVision();
      const lanes = computerVision.detectLanes(imageData);
      
      expect(lanes).toBeDefined();
      expect(lanes.length).toBeGreaterThan(0);
    });
  });

  describe('Environment System Integration', () => {
    test('should handle dynamic weather effects on physics', async () => {
      const vehicle = simulationEngine.addVehicle({
        model: 'default',
        physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
        sensors: [],
        appearance: { color: '#ffff00', texture: 'default', scale: { x: 1, y: 1, z: 1 } }
      });

      // Test dry conditions
      environment.setWeather({ type: 'clear', intensity: 0 });
      vehicle.controller.setInput('accelerate', 1);
      
      simulationEngine.update(1/60);
      const dryAcceleration = vehicle.physics.velocity.length();

      // Test wet conditions
      environment.setWeather({ type: 'rain', intensity: 0.8 });
      vehicle.physics.setVelocity({ x: 0, y: 0, z: 0 });
      vehicle.controller.setInput('accelerate', 1);
      
      simulationEngine.update(1/60);
      const wetAcceleration = vehicle.physics.velocity.length();

      // Wet conditions should reduce acceleration due to lower grip
      expect(wetAcceleration).toBeLessThan(dryAcceleration);
    });

    test('should handle day/night cycle effects', async () => {
      const vehicle = simulationEngine.addVehicle({
        model: 'default',
        physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
        sensors: [
          { type: 'camera', position: { x: 0, y: 0, z: 1 }, fov: 60 }
        ],
        appearance: { color: '#ff00ff', texture: 'default', scale: { x: 1, y: 1, z: 1 } }
      });

      // Test day conditions
      environment.setTimeOfDay(12); // Noon
      const cameraSensor = vehicle.sensors.getSensor('camera');
      const dayImage = cameraSensor.captureImage();
      const dayBrightness = calculateImageBrightness(dayImage);

      // Test night conditions
      environment.setTimeOfDay(0); // Midnight
      const nightImage = cameraSensor.captureImage();
      const nightBrightness = calculateImageBrightness(nightImage);

      expect(dayBrightness).toBeGreaterThan(nightBrightness);
    });
  });

  describe('Challenge System Integration', () => {
    test('should execute parking challenge successfully', async () => {
      const challengeManager = new ChallengeManager();
      const vehicle = simulationEngine.addVehicle({
        model: 'default',
        physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
        sensors: [
          { type: 'ultrasonic', position: { x: 1, y: 0, z: 0 }, range: 5 },
          { type: 'ultrasonic', position: { x: -1, y: 0, z: 0 }, range: 5 }
        ],
        appearance: { color: '#00ffff', texture: 'default', scale: { x: 1, y: 1, z: 1 } }
      });

      const parkingChallenge = challengeManager.createChallenge({
        type: 'parking',
        difficulty: 'medium',
        timeLimit: 120,
        startPosition: { x: 0, y: 0, z: 0 },
        targetPosition: { x: 20, y: 10, z: 0 },
        obstacles: [
          { position: { x: 18, y: 8, z: 0 }, size: { x: 2, y: 4, z: 2 } },
          { position: { x: 22, y: 8, z: 0 }, size: { x: 2, y: 4, z: 2 } }
        ]
      });

      challengeManager.startChallenge(parkingChallenge.id, vehicle.id);

      // Enable autonomous parking
      vehicle.ai.enableAutonomousParking(true);
      vehicle.ai.setParkingTarget(parkingChallenge.targetPosition);

      // Simulate challenge execution
      let challengeComplete = false;
      let timeElapsed = 0;

      while (!challengeComplete && timeElapsed < 120) {
        simulationEngine.update(1/60);
        timeElapsed += 1/60;

        const status = challengeManager.getChallengeStatus(parkingChallenge.id);
        challengeComplete = status.completed;
      }

      expect(challengeComplete).toBeTruthy();
      expect(timeElapsed).toBeLessThan(120);
    });
  });

  describe('Data Recording and Replay Integration', () => {
    test('should record and replay simulation data accurately', async () => {
      const dataRecorder = new DataRecorder();
      const vehicle = simulationEngine.addVehicle({
        model: 'default',
        physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
        sensors: [
          { type: 'gps', position: { x: 0, y: 0, z: 0 } }
        ],
        appearance: { color: '#ffffff', texture: 'default', scale: { x: 1, y: 1, z: 1 } }
      });

      // Start recording
      dataRecorder.startRecording();

      // Simulate vehicle movement
      const positions: Array<{ x: number, y: number, z: number }> = [];
      
      for (let i = 0; i < 60; i++) {
        vehicle.controller.setInput('accelerate', 0.5);
        vehicle.controller.setInput('steer', Math.sin(i * 0.1) * 0.3);
        
        simulationEngine.update(1/60);
        positions.push(vehicle.physics.getPosition());
      }

      // Stop recording
      const recordingData = dataRecorder.stopRecording();
      expect(recordingData).toBeDefined();
      expect(recordingData.frames.length).toBe(60);

      // Reset simulation
      simulationEngine.reset();
      const replayVehicle = simulationEngine.addVehicle({
        model: 'default',
        physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
        sensors: [],
        appearance: { color: '#ffffff', texture: 'default', scale: { x: 1, y: 1, z: 1 } }
      });

      // Replay recorded data
      const replaySystem = simulationEngine.getReplaySystem();
      replaySystem.loadRecording(recordingData);
      replaySystem.play();

      const replayPositions: Array<{ x: number, y: number, z: number }> = [];
      
      for (let i = 0; i < 60; i++) {
        simulationEngine.update(1/60);
        replayPositions.push(replayVehicle.physics.getPosition());
      }

      // Compare original and replay positions
      for (let i = 0; i < positions.length; i++) {
        expect(replayPositions[i].x).toBeCloseTo(positions[i].x, 2);
        expect(replayPositions[i].y).toBeCloseTo(positions[i].y, 2);
        expect(replayPositions[i].z).toBeCloseTo(positions[i].z, 2);
      }
    });
  });

  describe('Error Handling Integration', () => {
    test('should recover from physics instability', async () => {
      const vehicle = simulationEngine.addVehicle({
        model: 'default',
        physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
        sensors: [],
        appearance: { color: '#000000', texture: 'default', scale: { x: 1, y: 1, z: 1 } }
      });

      // Simulate physics instability by setting invalid values
      vehicle.physics.setVelocity({ x: NaN, y: NaN, z: NaN });

      const errorSpy = jest.spyOn(errorHandler, 'reportError');
      
      // Update should detect and handle the error
      simulationEngine.update(1/60);

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('physics'),
        expect.any(String),
        expect.stringContaining('NaN'),
        expect.any(Object)
      );

      // System should recover
      expect(vehicle.physics.getVelocity().x).not.toBeNaN();
      expect(vehicle.physics.getVelocity().y).not.toBeNaN();
      expect(vehicle.physics.getVelocity().z).not.toBeNaN();
    });

    test('should handle WebGL context loss gracefully', async () => {
      const errorSpy = jest.spyOn(errorHandler, 'reportError');
      
      // Simulate WebGL context loss
      const canvas = document.getElementById('simulation-canvas') as HTMLCanvasElement;
      const contextLostEvent = new Event('webglcontextlost');
      canvas.dispatchEvent(contextLostEvent);

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('rendering'),
        expect.any(String),
        expect.stringContaining('WebGL context lost'),
        expect.any(Object)
      );

      // Simulate context restoration
      const contextRestoredEvent = new Event('webglcontextrestored');
      canvas.dispatchEvent(contextRestoredEvent);

      // Renderer should be functional again
      expect(renderer.isContextValid()).toBeTruthy();
    });
  });

  describe('Performance Integration', () => {
    test('should maintain performance with multiple systems active', async () => {
      // Create multiple vehicles with full sensor suites
      const vehicles = Array.from({ length: 10 }, (_, i) => 
        simulationEngine.addVehicle({
          model: 'default',
          physics: { mass: 1000, maxSpeed: 50, acceleration: 10, brakeForce: 20, steeringAngle: 30 },
          sensors: [
            { type: 'lidar', position: { x: 0, y: 0, z: 1 }, range: 50, resolution: 360 },
            { type: 'camera', position: { x: 0, y: 0, z: 1 }, fov: 60 },
            { type: 'ultrasonic', position: { x: 1, y: 0, z: 0 }, range: 10 },
            { type: 'gps', position: { x: 0, y: 0, z: 0 } }
          ],
          appearance: { color: `#${i}${i}${i}${i}${i}${i}`, texture: 'default', scale: { x: 1, y: 1, z: 1 } }
        })
      );

      // Enable AI for all vehicles
      vehicles.forEach(vehicle => {
        vehicle.ai.enableAutonomousMode(true);
        vehicle.ai.setDestination({ x: Math.random() * 100, y: Math.random() * 100, z: 0 });
      });

      // Add complex environment
      environment.setWeather({ type: 'rain', intensity: 0.5 });
      environment.addTrafficLights(5);
      environment.addNPCVehicles(20);

      // Measure performance over time
      const performanceMonitor = simulationEngine.getPerformanceMonitor();
      const frameRates: number[] = [];

      for (let i = 0; i < 300; i++) { // 5 seconds at 60 FPS
        const startTime = performance.now();
        simulationEngine.update(1/60);
        const endTime = performance.now();
        
        const frameTime = endTime - startTime;
        const fps = 1000 / frameTime;
        frameRates.push(fps);
      }

      const averageFPS = frameRates.reduce((sum, fps) => sum + fps, 0) / frameRates.length;
      const minFPS = Math.min(...frameRates);

      // Should maintain reasonable performance
      expect(averageFPS).toBeGreaterThan(30); // At least 30 FPS average
      expect(minFPS).toBeGreaterThan(15); // No frame should drop below 15 FPS
    });
  });
});

// Helper function to calculate image brightness
function calculateImageBrightness(imageData: ImageData): number {
  let totalBrightness = 0;
  const data = imageData.data;
  
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const brightness = (r + g + b) / 3;
    totalBrightness += brightness;
  }
  
  return totalBrightness / (data.length / 4);
}