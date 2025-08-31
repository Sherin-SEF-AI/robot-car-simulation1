import { Vector3 } from 'three';
import { ObstacleAvoidance, ObstacleAvoidanceConfig, AvoidanceResult } from '../ObstacleAvoidance';
import { DetectedObstacle } from '../ObstacleDetection';

describe('ObstacleAvoidance', () => {
  let obstacleAvoidance: ObstacleAvoidance;
  let defaultConfig: Partial<ObstacleAvoidanceConfig>;

  beforeEach(() => {
    defaultConfig = {
      maxAvoidanceForce: 10.0,
      lookAheadTime: 3.0,
      safetyMargin: 2.0,
      emergencyBrakeDistance: 5.0,
      potentialFieldStrength: 5.0,
      goalAttractionStrength: 2.0,
      pathFollowingStrength: 3.0,
      maxSteeringAngle: Math.PI / 4,
      emergencyBrakeThreshold: 0.8
    };
    obstacleAvoidance = new ObstacleAvoidance(defaultConfig);
  });

  describe('constructor', () => {
    it('should initialize with default configuration', () => {
      const avoidance = new ObstacleAvoidance();
      const config = avoidance.getConfig();
      
      expect(config.maxAvoidanceForce).toBe(10.0);
      expect(config.lookAheadTime).toBe(3.0);
      expect(config.safetyMargin).toBe(2.0);
    });

    it('should accept custom configuration', () => {
      const customConfig = { maxAvoidanceForce: 15.0, lookAheadTime: 5.0 };
      const avoidance = new ObstacleAvoidance(customConfig);
      const config = avoidance.getConfig();
      
      expect(config.maxAvoidanceForce).toBe(15.0);
      expect(config.lookAheadTime).toBe(5.0);
    });
  });

  describe('calculateAvoidance', () => {
    it('should return no avoidance when no obstacles present', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);
      const obstacles: DetectedObstacle[] = [];

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        obstacles
      );

      expect(result.avoidanceActive).toBe(false);
      expect(result.emergencyBrake).toBe(false);
      expect(result.brakeForce).toBe(0);
      expect(result.predictedCollisions).toHaveLength(0);
    });

    it('should detect collision with static obstacle ahead', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const obstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 20),
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.9,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'medium'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [obstacle]
      );

      expect(result.avoidanceActive).toBe(true);
      expect(result.predictedCollisions.length).toBeGreaterThan(0);
      expect(result.predictedCollisions[0].willCollide).toBe(true);
    });

    it('should activate emergency brake for imminent collision', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 20); // High speed
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const obstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 5), // Very close
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.9,
        detectionTime: Date.now(),
        sensorSource: 'ultrasonic',
        threat: 'high'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [obstacle]
      );

      expect(result.emergencyBrake).toBe(true);
      expect(result.brakeForce).toBe(1.0);
      expect(obstacleAvoidance.isEmergencyBrakeActive()).toBe(true);
    });

    it('should generate steering force to avoid obstacle', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const obstacle: DetectedObstacle = {
        position: new Vector3(3, 0, 8), // Closer and to the right
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.8,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'medium'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [obstacle]
      );

      expect(result.avoidanceActive).toBe(true);
      expect(result.steeringForce.length()).toBeGreaterThan(0);
      // Should steer left to avoid obstacle on the right
      expect(result.steeringForce.y).toBeLessThan(0);
    });

    it('should handle moving obstacles', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const movingObstacle: DetectedObstacle = {
        position: new Vector3(5, 0, 20),
        size: new Vector3(2, 2, 2),
        type: 'dynamic',
        velocity: new Vector3(-2, 0, 0), // Moving left
        confidence: 0.8,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'medium'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [movingObstacle]
      );

      expect(result.avoidanceActive).toBe(true);
      expect(result.predictedCollisions.length).toBeGreaterThan(0);
    });

    it('should follow goal attraction when provided', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 5);
      const vehicleHeading = new Vector3(0, 0, 1);
      const goalPosition = new Vector3(10, 0, 50);

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [],
        goalPosition
      );

      expect(result.avoidanceActive).toBe(true);
      expect(result.steeringForce.length()).toBeGreaterThan(0);
    });

    it('should follow path when provided', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 5);
      const vehicleHeading = new Vector3(0, 0, 1);
      const pathPoints = [
        new Vector3(0, 0, 10),
        new Vector3(5, 0, 20),
        new Vector3(10, 0, 30)
      ];

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [],
        undefined,
        pathPoints
      );

      expect(result.avoidanceActive).toBe(true);
      expect(result.steeringForce.length()).toBeGreaterThan(0);
    });
  });

  describe('collision prediction', () => {
    it('should predict collision time accurately', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10); // 10 m/s forward
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const obstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 30), // 30m ahead
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.9,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'medium'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [obstacle]
      );

      expect(result.predictedCollisions).toHaveLength(1);
      const prediction = result.predictedCollisions[0];
      expect(prediction.timeToCollision).toBeCloseTo(2.7, 1); // ~2.7 seconds (30m - 3m obstacle+safety) / 10 m/s
    });

    it('should not predict collision when moving away', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, -10); // Moving backward
      const vehicleHeading = new Vector3(0, 0, -1);
      
      const obstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 20), // Ahead but moving away
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.9,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'low'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [obstacle]
      );

      expect(result.predictedCollisions).toHaveLength(0);
    });

    it('should handle collision with moving obstacle', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const movingObstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 40),
        size: new Vector3(2, 2, 2),
        type: 'dynamic',
        velocity: new Vector3(0, 0, -5), // Moving toward vehicle
        confidence: 0.9,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'high'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [movingObstacle]
      );

      expect(result.predictedCollisions).toHaveLength(1);
      const prediction = result.predictedCollisions[0];
      // Relative speed is 15 m/s (10 + 5), distance is ~37m (40 - 3m obstacle+safety)
      expect(prediction.timeToCollision).toBeCloseTo(2.5, 0);
    });
  });

  describe('potential field forces', () => {
    it('should generate repulsion force from nearby obstacle', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 5);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const nearbyObstacle: DetectedObstacle = {
        position: new Vector3(3, 0, 5), // Close and to the right
        size: new Vector3(1, 1, 1),
        type: 'static',
        confidence: 0.9,
        detectionTime: Date.now(),
        sensorSource: 'ultrasonic',
        threat: 'high'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [nearbyObstacle]
      );

      expect(result.avoidanceActive).toBe(true);
      expect(result.steeringForce.length()).toBeGreaterThan(0);
      // Should generate leftward steering to avoid obstacle on right
      expect(result.steeringForce.y).toBeLessThan(0);
    });

    it('should increase repulsion for high-threat obstacles', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 5);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const highThreatObstacle: DetectedObstacle = {
        position: new Vector3(3, 0, 8), // Closer for more noticeable difference
        size: new Vector3(1, 1, 1),
        type: 'static',
        confidence: 0.9,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'high'
      };

      const lowThreatObstacle: DetectedObstacle = {
        ...highThreatObstacle,
        threat: 'low'
      };

      const highThreatResult = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [highThreatObstacle]
      );

      const lowThreatResult = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [lowThreatObstacle]
      );

      // High threat should produce more steering force than low threat
      expect(highThreatResult.steeringForce.length()).toBeGreaterThan(
        lowThreatResult.steeringForce.length()
      );
    });
  });

  describe('emergency braking', () => {
    it('should activate emergency brake for high severity collision', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 15);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const dangerousObstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 8), // Very close
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.95,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'high'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [dangerousObstacle]
      );

      expect(result.emergencyBrake).toBe(true);
      expect(result.brakeForce).toBe(1.0);
    });

    it('should apply gradual braking for medium threat', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const mediumThreatObstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 25),
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.8,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'medium'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [mediumThreatObstacle]
      );

      expect(result.emergencyBrake).toBe(false);
      expect(result.brakeForce).toBeGreaterThan(0);
      expect(result.brakeForce).toBeLessThan(1.0);
    });
  });

  describe('steering smoothing', () => {
    it('should smooth steering commands over time', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 5);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const obstacle: DetectedObstacle = {
        position: new Vector3(3, 0, 10),
        size: new Vector3(1, 1, 1),
        type: 'static',
        confidence: 0.8,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'medium'
      };

      // First calculation
      const result1 = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [obstacle]
      );

      // Second calculation with slightly different position
      const result2 = obstacleAvoidance.calculateAvoidance(
        new Vector3(0, 0, 1),
        vehicleVelocity,
        vehicleHeading,
        [obstacle]
      );

      // Steering should be smoothed (not drastically different)
      const steeringDifference = result1.steeringForce.distanceTo(result2.steeringForce);
      const maxSteering = Math.max(result1.steeringForce.length(), result2.steeringForce.length());
      expect(steeringDifference).toBeLessThan(maxSteering + 0.1); // Allow for some variation
    });
  });

  describe('configuration management', () => {
    it('should update configuration correctly', () => {
      const newConfig = { maxAvoidanceForce: 20.0, lookAheadTime: 5.0 };
      obstacleAvoidance.updateConfig(newConfig);
      
      const config = obstacleAvoidance.getConfig();
      expect(config.maxAvoidanceForce).toBe(20.0);
      expect(config.lookAheadTime).toBe(5.0);
      expect(config.safetyMargin).toBe(2.0); // Should keep original value
    });

    it('should provide system status', () => {
      const status = obstacleAvoidance.getStatus();
      
      expect(status).toHaveProperty('emergencyBrakeActive');
      expect(status).toHaveProperty('lastUpdateTime');
      expect(status).toHaveProperty('historyLength');
      expect(typeof status.emergencyBrakeActive).toBe('boolean');
      expect(typeof status.lastUpdateTime).toBe('number');
      expect(typeof status.historyLength).toBe('number');
    });

    it('should reset system state', () => {
      // Trigger emergency brake first
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 20);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const dangerousObstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 5),
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.9,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'high'
      };

      obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [dangerousObstacle]
      );

      expect(obstacleAvoidance.isEmergencyBrakeActive()).toBe(true);

      // Reset and check
      obstacleAvoidance.reset();
      expect(obstacleAvoidance.isEmergencyBrakeActive()).toBe(false);
      
      const status = obstacleAvoidance.getStatus();
      expect(status.historyLength).toBe(0);
      expect(status.lastUpdateTime).toBe(0);
    });
  });

  describe('edge cases', () => {
    it('should handle stationary vehicle', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 0); // Not moving
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const obstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 5),
        size: new Vector3(1, 1, 1),
        type: 'static',
        confidence: 0.8,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'medium'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [obstacle]
      );

      expect(result.predictedCollisions).toHaveLength(0);
      expect(result.emergencyBrake).toBe(false);
    });

    it('should handle empty obstacle array', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        []
      );

      expect(result.avoidanceActive).toBe(false);
      expect(result.predictedCollisions).toHaveLength(0);
      expect(result.brakeForce).toBe(0);
    });

    it('should handle very distant obstacles', () => {
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleVelocity = new Vector3(0, 0, 10);
      const vehicleHeading = new Vector3(0, 0, 1);
      
      const distantObstacle: DetectedObstacle = {
        position: new Vector3(0, 0, 1000), // Very far away
        size: new Vector3(2, 2, 2),
        type: 'static',
        confidence: 0.8,
        detectionTime: Date.now(),
        sensorSource: 'camera',
        threat: 'low'
      };

      const result = obstacleAvoidance.calculateAvoidance(
        vehiclePosition,
        vehicleVelocity,
        vehicleHeading,
        [distantObstacle]
      );

      expect(result.avoidanceActive).toBe(false);
      expect(result.predictedCollisions).toHaveLength(0);
    });
  });
});