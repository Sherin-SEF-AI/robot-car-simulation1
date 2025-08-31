import { Vector3 } from 'three';
import { ObstacleAvoidance, ObstacleAvoidanceConfig } from '../ObstacleAvoidance';
import { ObstacleDetection, DetectedObstacle } from '../ObstacleDetection';
import { PathPlanning } from '../PathPlanning';

/**
 * Example demonstrating how to integrate the ObstacleAvoidance system
 * with vehicle control, sensor data, and path planning.
 */
export class ObstacleAvoidanceExample {
  private obstacleAvoidance: ObstacleAvoidance;
  private obstacleDetection: ObstacleDetection;
  private pathPlanning: PathPlanning;

  constructor() {
    // Configure obstacle avoidance system
    const avoidanceConfig: Partial<ObstacleAvoidanceConfig> = {
      maxAvoidanceForce: 8.0,
      lookAheadTime: 2.5,
      safetyMargin: 1.5,
      emergencyBrakeDistance: 4.0,
      potentialFieldStrength: 6.0,
      goalAttractionStrength: 2.5,
      pathFollowingStrength: 3.5,
      maxSteeringAngle: Math.PI / 3, // 60 degrees
      emergencyBrakeThreshold: 0.7
    };

    this.obstacleAvoidance = new ObstacleAvoidance(avoidanceConfig);
    this.obstacleDetection = new ObstacleDetection();
    this.pathPlanning = new PathPlanning();

    this.setupExampleRoadNetwork();
  }

  /**
   * Set up a simple road network for demonstration
   */
  private setupExampleRoadNetwork(): void {
    // Add nodes
    this.pathPlanning.addNode({
      id: 'start',
      position: new Vector3(0, 0, 0),
      connections: [],
      type: 'road'
    });

    this.pathPlanning.addNode({
      id: 'middle',
      position: new Vector3(20, 0, 0),
      connections: [],
      type: 'intersection'
    });

    this.pathPlanning.addNode({
      id: 'goal',
      position: new Vector3(40, 0, 0),
      connections: [],
      type: 'road'
    });

    // Add edges
    this.pathPlanning.addEdge({
      id: 'start-middle',
      from: 'start',
      to: 'middle',
      distance: 20,
      cost: 20,
      bidirectional: true
    });

    this.pathPlanning.addEdge({
      id: 'middle-goal',
      from: 'middle',
      to: 'goal',
      distance: 20,
      cost: 20,
      bidirectional: true
    });
  }

  /**
   * Simulate a complete obstacle avoidance scenario
   */
  simulateScenario(): {
    vehicleState: {
      position: Vector3;
      velocity: Vector3;
      heading: Vector3;
    };
    detectedObstacles: DetectedObstacle[];
    avoidanceResult: any;
    pathToGoal: Vector3[];
  } {
    // Current vehicle state
    const vehiclePosition = new Vector3(5, 0, 0);
    const vehicleVelocity = new Vector3(0, 0, 12); // 12 m/s forward
    const vehicleHeading = new Vector3(0, 0, 1);

    // Goal position
    const goalPosition = new Vector3(40, 0, 0);

    // Plan initial path to goal
    const pathResult = this.pathPlanning.findPath(vehiclePosition, goalPosition);
    const pathPoints = pathResult.path;

    // Simulate sensor data detecting obstacles
    const mockSensorReadings = [
      {
        sensorId: 'ultrasonic_front_left',
        sensorType: 'ultrasonic',
        timestamp: Date.now(),
        isValid: true,
        confidence: 0.9,
        distance: 15.0,
        maxRange: 20.0,
        minRange: 0.2,
        angle: -0.2 // Slightly left
      },
      {
        sensorId: 'camera_front',
        sensorType: 'camera',
        timestamp: Date.now(),
        isValid: true,
        confidence: 0.85,
        imageData: null,
        resolution: { width: 640, height: 480 },
        fieldOfView: Math.PI / 3,
        detectedObjects: [
          {
            id: 'vehicle_ahead',
            type: 'vehicle' as const,
            confidence: 0.9,
            boundingBox: { x: 300, y: 200, width: 80, height: 60 },
            distance: 18.0,
            relativePosition: new Vector3(2, 0, 18)
          }
        ]
      }
    ];

    // Process sensor data to detect obstacles
    const detectedObstacles = this.obstacleDetection.processSensorData(
      mockSensorReadings as any,
      vehiclePosition,
      vehicleVelocity
    );

    // Calculate obstacle avoidance
    const avoidanceResult = this.obstacleAvoidance.calculateAvoidance(
      vehiclePosition,
      vehicleVelocity,
      vehicleHeading,
      detectedObstacles,
      goalPosition,
      pathPoints
    );

    return {
      vehicleState: {
        position: vehiclePosition,
        velocity: vehicleVelocity,
        heading: vehicleHeading
      },
      detectedObstacles,
      avoidanceResult,
      pathToGoal: pathPoints
    };
  }

  /**
   * Demonstrate emergency braking scenario
   */
  simulateEmergencyBraking(): any {
    const vehiclePosition = new Vector3(0, 0, 0);
    const vehicleVelocity = new Vector3(0, 0, 25); // High speed
    const vehicleHeading = new Vector3(0, 0, 1);

    // Create imminent collision scenario
    const dangerousObstacle: DetectedObstacle = {
      position: new Vector3(0, 0, 12), // Directly ahead, close
      size: new Vector3(2, 2, 4),
      type: 'static',
      confidence: 0.95,
      detectionTime: Date.now(),
      sensorSource: 'ultrasonic_front',
      threat: 'high'
    };

    const avoidanceResult = this.obstacleAvoidance.calculateAvoidance(
      vehiclePosition,
      vehicleVelocity,
      vehicleHeading,
      [dangerousObstacle]
    );

    return {
      scenario: 'Emergency Braking',
      vehicleSpeed: vehicleVelocity.length(),
      obstacleDistance: dangerousObstacle.position.distanceTo(vehiclePosition),
      emergencyBrakeActivated: avoidanceResult.emergencyBrake,
      brakeForce: avoidanceResult.brakeForce,
      timeToCollision: avoidanceResult.predictedCollisions[0]?.timeToCollision || 'N/A',
      avoidanceActive: avoidanceResult.avoidanceActive
    };
  }

  /**
   * Demonstrate dynamic obstacle avoidance
   */
  simulateDynamicAvoidance(): any {
    const vehiclePosition = new Vector3(0, 0, 0);
    const vehicleVelocity = new Vector3(0, 0, 15);
    const vehicleHeading = new Vector3(0, 0, 1);

    // Moving obstacle crossing path
    const movingObstacle: DetectedObstacle = {
      position: new Vector3(8, 0, 20),
      size: new Vector3(2, 2, 4),
      type: 'dynamic',
      velocity: new Vector3(-3, 0, 0), // Moving left across path
      confidence: 0.88,
      detectionTime: Date.now(),
      sensorSource: 'camera_front',
      threat: 'medium'
    };

    const avoidanceResult = this.obstacleAvoidance.calculateAvoidance(
      vehiclePosition,
      vehicleVelocity,
      vehicleHeading,
      [movingObstacle],
      new Vector3(40, 0, 0) // Goal position
    );

    return {
      scenario: 'Dynamic Obstacle Avoidance',
      obstacleVelocity: movingObstacle.velocity,
      predictedCollisions: avoidanceResult.predictedCollisions.map(collision => ({
        timeToCollision: collision.timeToCollision,
        severity: collision.severity,
        collisionPoint: collision.collisionPoint
      })),
      steeringForce: avoidanceResult.steeringForce,
      brakeForce: avoidanceResult.brakeForce,
      avoidanceActive: avoidanceResult.avoidanceActive
    };
  }

  /**
   * Get system status and configuration
   */
  getSystemStatus(): any {
    return {
      obstacleAvoidance: {
        status: this.obstacleAvoidance.getStatus(),
        config: this.obstacleAvoidance.getConfig()
      },
      obstacleDetection: {
        config: this.obstacleDetection.getConfig(),
        detectedObstacles: this.obstacleDetection.getDetectedObstacles().length
      }
    };
  }

  /**
   * Reset all systems
   */
  reset(): void {
    this.obstacleAvoidance.reset();
    this.obstacleDetection.clearObstacles();
  }
}

// Example usage
export function runObstacleAvoidanceDemo(): void {
  console.log('=== Obstacle Avoidance System Demo ===\n');

  const example = new ObstacleAvoidanceExample();

  // Run basic scenario
  console.log('1. Basic Obstacle Avoidance Scenario:');
  const basicScenario = example.simulateScenario();
  console.log('Vehicle Position:', basicScenario.vehicleState.position);
  console.log('Detected Obstacles:', basicScenario.detectedObstacles.length);
  console.log('Avoidance Active:', basicScenario.avoidanceResult.avoidanceActive);
  console.log('Steering Force:', basicScenario.avoidanceResult.steeringForce.length().toFixed(2));
  console.log('Brake Force:', basicScenario.avoidanceResult.brakeForce.toFixed(2));
  console.log('');

  // Run emergency braking scenario
  console.log('2. Emergency Braking Scenario:');
  const emergencyScenario = example.simulateEmergencyBraking();
  console.log('Scenario:', emergencyScenario.scenario);
  console.log('Vehicle Speed:', emergencyScenario.vehicleSpeed, 'm/s');
  console.log('Obstacle Distance:', emergencyScenario.obstacleDistance.toFixed(2), 'm');
  console.log('Emergency Brake:', emergencyScenario.emergencyBrakeActivated);
  console.log('Brake Force:', emergencyScenario.brakeForce);
  console.log('Time to Collision:', emergencyScenario.timeToCollision);
  console.log('');

  // Run dynamic avoidance scenario
  console.log('3. Dynamic Obstacle Avoidance:');
  const dynamicScenario = example.simulateDynamicAvoidance();
  console.log('Scenario:', dynamicScenario.scenario);
  console.log('Obstacle Velocity:', dynamicScenario.obstacleVelocity);
  console.log('Predicted Collisions:', dynamicScenario.predictedCollisions.length);
  console.log('Steering Force Magnitude:', dynamicScenario.steeringForce.length().toFixed(2));
  console.log('Avoidance Active:', dynamicScenario.avoidanceActive);
  console.log('');

  // Show system status
  console.log('4. System Status:');
  const status = example.getSystemStatus();
  console.log('Emergency Brake Active:', status.obstacleAvoidance.status.emergencyBrakeActive);
  console.log('Max Avoidance Force:', status.obstacleAvoidance.config.maxAvoidanceForce);
  console.log('Look Ahead Time:', status.obstacleAvoidance.config.lookAheadTime, 's');
  console.log('Safety Margin:', status.obstacleAvoidance.config.safetyMargin, 'm');

  console.log('\n=== Demo Complete ===');
}