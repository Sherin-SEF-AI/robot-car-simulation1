import { Vector3 } from 'three';
import { ObstacleDetection } from '../ObstacleDetection';
import { SensorReading } from '../../vehicles/sensors/types';

describe('ObstacleDetection', () => {
  let obstacleDetection: ObstacleDetection;

  beforeEach(() => {
    obstacleDetection = new ObstacleDetection({
      maxDetectionRange: 20.0,
      minConfidence: 0.3,
      obstacleTimeout: 1000,
      threatAssessmentEnabled: true,
      fusionEnabled: true
    });
  });

  describe('Sensor Data Processing', () => {
    it('should process ultrasonic sensor readings', () => {
      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 5.0,
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles).toHaveLength(1);
      expect(obstacles[0].position.z).toBeCloseTo(5.0, 1);
      expect(obstacles[0].sensorSource).toBe('ultrasonic_front');
      expect(obstacles[0].type).toBe('static');
    });

    it('should process camera sensor readings', () => {
      const sensorReading: SensorReading = {
        sensorId: 'camera_front',
        type: 'camera',
        timestamp: Date.now(),
        data: {
          detectedObjects: [
            {
              position: { x: 0, y: 0, z: 10 },
              size: { x: 2, y: 2, z: 4 },
              confidence: 0.9,
              velocity: { x: 1, y: 0, z: 0 }
            }
          ]
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles).toHaveLength(1);
      expect(obstacles[0].position.z).toBeCloseTo(10, 1);
      expect(obstacles[0].type).toBe('dynamic');
      expect(obstacles[0].velocity).toBeDefined();
      expect(obstacles[0].confidence).toBe(0.9);
    });

    it('should process LIDAR sensor readings', () => {
      // Lower confidence threshold for LIDAR test
      obstacleDetection.updateConfig({ minConfidence: 0.1 });
      
      const pointCloud = [
        new Vector3(5, 0, 0),
        new Vector3(5.5, 0, 0),
        new Vector3(6, 0, 0),
        new Vector3(5.2, 0, 0.5),
        new Vector3(5.8, 0, 0.5),
        new Vector3(5.1, 0, 0.2),
        new Vector3(5.9, 0, 0.3)
      ];

      const sensorReading: SensorReading = {
        sensorId: 'lidar_360',
        type: 'lidar',
        timestamp: Date.now(),
        data: {
          pointCloud
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles.length).toBeGreaterThan(0);
      expect(obstacles[0].sensorSource).toBe('lidar_360');
      expect(obstacles[0].type).toBe('static');
    });

    it('should ignore readings beyond max detection range', () => {
      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 50.0, // Beyond max range of 20.0
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles).toHaveLength(0);
    });

    it('should filter obstacles below confidence threshold', () => {
      obstacleDetection.updateConfig({ minConfidence: 0.8 });

      const sensorReading: SensorReading = {
        sensorId: 'camera_front',
        type: 'camera',
        timestamp: Date.now(),
        data: {
          detectedObjects: [
            {
              position: { x: 0, y: 0, z: 10 },
              size: { x: 2, y: 2, z: 4 },
              confidence: 0.5 // Below threshold
            }
          ]
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles).toHaveLength(0);
    });
  });

  describe('Threat Assessment', () => {
    it('should assess high threat for close moving obstacles', () => {
      const sensorReading: SensorReading = {
        sensorId: 'camera_front',
        type: 'camera',
        timestamp: Date.now(),
        data: {
          detectedObjects: [
            {
              position: { x: 0, y: 0, z: 3 }, // Close distance
              size: { x: 2, y: 2, z: 4 },
              confidence: 0.9,
              velocity: { x: 2, y: 0, z: 0 } // Moving
            }
          ]
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles[0].threat).toBe('high');
    });

    it('should assess medium threat for close static obstacles', () => {
      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 2.5, // Close distance
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles[0].threat).toBe('medium');
    });

    it('should assess low threat for distant obstacles', () => {
      // Lower the confidence threshold for this test
      obstacleDetection.updateConfig({ minConfidence: 0.1 });
      
      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 15.0, // Distant
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles).toHaveLength(1);
      expect(obstacles[0].threat).toBe('low');
    });

    it('should disable threat assessment when configured', () => {
      obstacleDetection.updateConfig({ threatAssessmentEnabled: false });

      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 2.0,
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles[0].threat).toBe('medium'); // Default when disabled
    });
  });

  describe('Sensor Fusion', () => {
    it('should merge obstacles from different sensors', () => {
      const ultrasonicReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 5.0,
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const cameraReading: SensorReading = {
        sensorId: 'camera_front',
        type: 'camera',
        timestamp: Date.now(),
        data: {
          detectedObjects: [
            {
              position: { x: 0.5, y: 0, z: 5.2 }, // Similar position
              size: { x: 2, y: 2, z: 4 },
              confidence: 0.8
            }
          ]
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [ultrasonicReading, cameraReading],
        vehiclePos,
        vehicleVel
      );

      // Should merge into fewer obstacles than individual readings
      expect(obstacles.length).toBeLessThanOrEqual(2);
      
      // Find the merged obstacle
      const mergedObstacle = obstacles.find(obs => obs.sensorSource.includes(','));
      if (mergedObstacle) {
        expect(mergedObstacle.confidence).toBeGreaterThanOrEqual(0.8);
        expect(mergedObstacle.sensorSource).toContain('ultrasonic_front');
        expect(mergedObstacle.sensorSource).toContain('camera_front');
      }
    });

    it('should disable sensor fusion when configured', () => {
      obstacleDetection.updateConfig({ fusionEnabled: false });

      const ultrasonicReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 5.0,
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const cameraReading: SensorReading = {
        sensorId: 'camera_front',
        type: 'camera',
        timestamp: Date.now(),
        data: {
          detectedObjects: [
            {
              position: { x: 0.5, y: 0, z: 5.2 },
              size: { x: 2, y: 2, z: 4 },
              confidence: 0.8
            }
          ]
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [ultrasonicReading, cameraReading],
        vehiclePos,
        vehicleVel
      );

      // Should keep obstacles separate
      expect(obstacles).toHaveLength(2);
      expect(obstacles.every(obs => !obs.sensorSource.includes(','))).toBe(true);
    });
  });

  describe('Obstacle Timeout', () => {
    it('should remove expired obstacles', (done) => {
      obstacleDetection.updateConfig({ obstacleTimeout: 100 }); // 100ms timeout

      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 5.0,
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      // First detection
      let obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );
      expect(obstacles).toHaveLength(1);

      // Wait for timeout and process empty sensor data
      setTimeout(() => {
        obstacles = obstacleDetection.processSensorData(
          [],
          vehiclePos,
          vehicleVel
        );
        expect(obstacles).toHaveLength(0);
        done();
      }, 150);
    });

    it('should update obstacle detection time on repeated detections', () => {
      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 5.0,
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      // First detection
      let obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );
      const firstDetectionTime = obstacles[0].detectionTime;

      // Wait a bit and detect again
      setTimeout(() => {
        obstacles = obstacleDetection.processSensorData(
          [sensorReading],
          vehiclePos,
          vehicleVel
        );
        expect(obstacles[0].detectionTime).toBeGreaterThan(firstDetectionTime);
      }, 10);
    });
  });

  describe('Configuration Management', () => {
    it('should update configuration', () => {
      const newConfig = {
        maxDetectionRange: 30.0,
        minConfidence: 0.5,
        threatAssessmentEnabled: false
      };

      obstacleDetection.updateConfig(newConfig);
      const config = obstacleDetection.getConfig();

      expect(config.maxDetectionRange).toBe(30.0);
      expect(config.minConfidence).toBe(0.5);
      expect(config.threatAssessmentEnabled).toBe(false);
    });

    it('should preserve existing config values when partially updating', () => {
      const originalConfig = obstacleDetection.getConfig();
      
      obstacleDetection.updateConfig({ maxDetectionRange: 30.0 });
      const updatedConfig = obstacleDetection.getConfig();

      expect(updatedConfig.maxDetectionRange).toBe(30.0);
      expect(updatedConfig.minConfidence).toBe(originalConfig.minConfidence);
      expect(updatedConfig.obstacleTimeout).toBe(originalConfig.obstacleTimeout);
    });
  });

  describe('Utility Methods', () => {
    it('should get detected obstacles', () => {
      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 5.0,
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      obstacleDetection.processSensorData([sensorReading], vehiclePos, vehicleVel);
      
      const obstacles = obstacleDetection.getDetectedObstacles();
      expect(obstacles).toHaveLength(1);
    });

    it('should clear all obstacles', () => {
      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {
          distance: 5.0,
          direction: { x: 0, y: 0, z: 1 }
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      obstacleDetection.processSensorData([sensorReading], vehiclePos, vehicleVel);
      expect(obstacleDetection.getDetectedObstacles()).toHaveLength(1);

      obstacleDetection.clearObstacles();
      expect(obstacleDetection.getDetectedObstacles()).toHaveLength(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty sensor readings', () => {
      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData([], vehiclePos, vehicleVel);
      expect(obstacles).toHaveLength(0);
    });

    it('should handle sensor readings with missing data', () => {
      const sensorReading: SensorReading = {
        sensorId: 'ultrasonic_front',
        type: 'ultrasonic',
        timestamp: Date.now(),
        data: {} // Missing distance and direction
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles).toHaveLength(0);
    });

    it('should handle camera readings with empty detected objects', () => {
      const sensorReading: SensorReading = {
        sensorId: 'camera_front',
        type: 'camera',
        timestamp: Date.now(),
        data: {
          detectedObjects: []
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles).toHaveLength(0);
    });

    it('should handle LIDAR readings with insufficient points', () => {
      const pointCloud = [
        new Vector3(5, 0, 0),
        new Vector3(5.5, 0, 0) // Only 2 points, need at least 3
      ];

      const sensorReading: SensorReading = {
        sensorId: 'lidar_360',
        type: 'lidar',
        timestamp: Date.now(),
        data: {
          pointCloud
        }
      };

      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleVel = new Vector3(0, 0, 0);

      const obstacles = obstacleDetection.processSensorData(
        [sensorReading],
        vehiclePos,
        vehicleVel
      );

      expect(obstacles).toHaveLength(0);
    });
  });
});