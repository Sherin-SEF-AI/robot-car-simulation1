import { Vector3, Quaternion } from 'three';
import { SensorArray } from '../SensorArray';
import { SensorArrayConfig, UltrasonicConfig, GPSConfig, CameraConfig } from '../types';

describe('Sensor System Integration', () => {
  let sensorArray: SensorArray;
  let config: SensorArrayConfig;

  beforeEach(() => {
    // Create a comprehensive sensor configuration
    const ultrasonicFront: UltrasonicConfig = {
      id: 'ultrasonic-front',
      type: 'ultrasonic',
      enabled: true,
      updateRate: 20,
      position: new Vector3(0, 0, 1.5), // Front bumper
      rotation: new Quaternion(),
      maxRange: 5.0,
      minRange: 0.1,
      beamAngle: Math.PI / 6,
      accuracy: 0.02
    };

    const ultrasonicRear: UltrasonicConfig = {
      id: 'ultrasonic-rear',
      type: 'ultrasonic',
      enabled: true,
      updateRate: 20,
      position: new Vector3(0, 0, -1.5), // Rear bumper
      rotation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI),
      maxRange: 3.0,
      minRange: 0.1,
      beamAngle: Math.PI / 4,
      accuracy: 0.03
    };

    const gpsMain: GPSConfig = {
      id: 'gps-main',
      type: 'gps',
      enabled: true,
      updateRate: 5,
      position: new Vector3(0, 1.5, 0), // Roof mounted
      rotation: new Quaternion(),
      accuracy: 2.0,
      enableNoise: true,
      noiseLevel: 1.0
    };

    const cameraFront: CameraConfig = {
      id: 'camera-front',
      type: 'camera',
      enabled: true,
      updateRate: 30,
      position: new Vector3(0, 0.5, 1.2), // Dashboard
      rotation: new Quaternion(),
      resolution: { width: 1280, height: 720 },
      fieldOfView: Math.PI / 3,
      maxRange: 100,
      enableObjectDetection: true,
      detectionAccuracy: 0.85
    };

    config = {
      sensors: [ultrasonicFront, ultrasonicRear, gpsMain, cameraFront],
      fusionEnabled: true,
      fusionUpdateRate: 10
    };

    sensorArray = new SensorArray(config);
  });

  afterEach(() => {
    sensorArray.dispose();
  });

  describe('complete sensor system workflow', () => {
    it('should initialize all sensors and perform complete update cycle', async () => {
      // Initialize sensor array
      await sensorArray.initialize();
      
      // Verify initialization
      const diagnostics = sensorArray.getDiagnostics();
      expect(diagnostics.totalSensors).toBe(4);
      expect(diagnostics.activeSensors).toBe(4);
      expect(diagnostics.fusionEnabled).toBe(true);

      // Simulate vehicle movement
      const vehiclePositions = [
        new Vector3(0, 0, 0),
        new Vector3(5, 0, 0),
        new Vector3(10, 0, 5),
        new Vector3(15, 0, 10)
      ];

      const vehicleVelocities = [
        new Vector3(0, 0, 0),
        new Vector3(5, 0, 0),
        new Vector3(5, 0, 2.5),
        new Vector3(5, 0, 5)
      ];

      // Update sensor array multiple times
      for (let i = 0; i < vehiclePositions.length; i++) {
        const fusionData = sensorArray.update(
          vehiclePositions[i],
          new Quaternion(),
          vehicleVelocities[i],
          0.2 // 200ms delta time
        );

        // Verify fusion data is generated
        if (i > 0) { // First update might not generate fusion data due to rate limiting
          expect(fusionData).not.toBeNull();
          expect(fusionData!.position).toBeInstanceOf(Vector3);
          expect(fusionData!.velocity).toBeInstanceOf(Vector3);
          expect(fusionData!.positionConfidence).toBeGreaterThan(0);
          expect(fusionData!.velocityConfidence).toBeGreaterThan(0);
        }
      }

      // Verify all sensors have readings
      const allReadings = sensorArray.getAllReadings();
      expect(allReadings.length).toBeGreaterThan(0);

      // Verify each sensor type has readings
      const ultrasonicReadings = sensorArray.getReadingsByType('ultrasonic');
      const gpsReadings = sensorArray.getReadingsByType('gps');
      const cameraReadings = sensorArray.getReadingsByType('camera');

      expect(ultrasonicReadings.length).toBeGreaterThan(0);
      expect(gpsReadings.length).toBeGreaterThan(0);
      expect(cameraReadings.length).toBeGreaterThan(0);

      // Verify fusion history
      const fusionHistory = sensorArray.getFusionHistory();
      expect(fusionHistory.length).toBeGreaterThan(0);
    });

    it('should handle sensor failures gracefully', async () => {
      await sensorArray.initialize();

      // Disable GPS sensor to simulate failure
      sensorArray.setSensorEnabled('gps-main', false);

      // Update should still work with remaining sensors
      const fusionData = sensorArray.update(
        new Vector3(10, 0, 10),
        new Quaternion(),
        new Vector3(5, 0, 0),
        0.2
      );

      // Should still get fusion data from remaining sensors
      expect(fusionData).not.toBeNull();
      expect(fusionData!.position).toBeInstanceOf(Vector3);

      // GPS readings should not be present
      const gpsReadings = sensorArray.getReadingsByType('gps');
      expect(gpsReadings.length).toBe(0);

      // Other sensors should still work
      const ultrasonicReadings = sensorArray.getReadingsByType('ultrasonic');
      const cameraReadings = sensorArray.getReadingsByType('camera');
      expect(ultrasonicReadings.length).toBeGreaterThan(0);
      expect(cameraReadings.length).toBeGreaterThan(0);
    });

    it('should demonstrate sensor data fusion accuracy', async () => {
      await sensorArray.initialize();

      // Simulate precise GPS position
      const precisePosition = new Vector3(100, 0, 200);
      
      // Update multiple times to build fusion confidence
      for (let i = 0; i < 10; i++) {
        sensorArray.update(
          precisePosition,
          new Quaternion(),
          new Vector3(0, 0, 0), // Stationary
          0.2
        );
      }

      const fusionData = sensorArray.getFusionData();
      expect(fusionData).not.toBeNull();

      // Fused position should be close to actual position
      const positionError = fusionData!.position.distanceTo(precisePosition);
      expect(positionError).toBeLessThan(5.0); // Within 5 meters

      // Confidence should be reasonable
      expect(fusionData!.positionConfidence).toBeGreaterThan(0.5);
    });

    it('should handle dynamic sensor addition and removal', async () => {
      await sensorArray.initialize();

      // Add a new ultrasonic sensor
      const newUltrasonicConfig: UltrasonicConfig = {
        id: 'ultrasonic-left',
        type: 'ultrasonic',
        enabled: true,
        updateRate: 15,
        position: new Vector3(-1, 0, 0), // Left side
        rotation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2),
        maxRange: 4.0,
        minRange: 0.1,
        beamAngle: Math.PI / 4,
        accuracy: 0.025
      };

      const addSuccess = await sensorArray.addSensor(newUltrasonicConfig);
      expect(addSuccess).toBe(true);
      expect(sensorArray.getTotalSensorCount()).toBe(5);

      // Update with new sensor
      const fusionData = sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.2
      );

      expect(fusionData).not.toBeNull();

      // Remove a sensor
      const removeSuccess = sensorArray.removeSensor('ultrasonic-rear');
      expect(removeSuccess).toBe(true);
      expect(sensorArray.getTotalSensorCount()).toBe(4);

      // Update should still work
      const fusionData2 = sensorArray.update(
        new Vector3(1, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.2
      );

      expect(fusionData2).not.toBeNull();
    });

    it('should provide comprehensive sensor diagnostics', async () => {
      await sensorArray.initialize();

      // Generate some sensor data
      for (let i = 0; i < 5; i++) {
        sensorArray.update(
          new Vector3(i * 2, 0, i),
          new Quaternion(),
          new Vector3(2, 0, 1),
          0.2
        );
      }

      // Get comprehensive diagnostics
      const diagnostics = sensorArray.getDiagnostics();
      const health = sensorArray.getSensorHealth();
      const exportData = sensorArray.exportData();

      // Verify diagnostics
      expect(diagnostics.totalSensors).toBe(4);
      expect(diagnostics.activeSensors).toBe(4);
      expect(diagnostics.sensorTypes).toContain('ultrasonic');
      expect(diagnostics.sensorTypes).toContain('gps');
      expect(diagnostics.sensorTypes).toContain('camera');
      expect(diagnostics.fusionEnabled).toBe(true);
      expect(diagnostics.lastFusionUpdate).not.toBeNull();

      // Verify health status
      expect(Object.keys(health)).toHaveLength(4);
      Object.values(health).forEach(status => {
        expect(status.active).toBe(true);
        expect(status.lastReading).not.toBeNull();
      });

      // Verify export data
      expect(exportData.config.sensors).toHaveLength(4);
      expect(exportData.readings.length).toBeGreaterThan(0);
      expect(exportData.fusionHistory.length).toBeGreaterThan(0);
    });

    it('should demonstrate obstacle detection and avoidance data', async () => {
      await sensorArray.initialize();

      // Simulate scenario with obstacles
      const scenarios = [
        {
          position: new Vector3(0, 0, 0),
          description: 'Starting position'
        },
        {
          position: new Vector3(2, 0, 0),
          description: 'Moving forward'
        },
        {
          position: new Vector3(4, 0, 0),
          description: 'Approaching obstacle range'
        }
      ];

      for (const scenario of scenarios) {
        const fusionData = sensorArray.update(
          scenario.position,
          new Quaternion(),
          new Vector3(2, 0, 0),
          0.2
        );

        if (fusionData) {
          // Check for obstacle data
          expect(Array.isArray(fusionData.nearestObstacles)).toBe(true);
          expect(Array.isArray(fusionData.detectedObjects)).toBe(true);

          // Log scenario results for verification
          console.log(`${scenario.description}:`, {
            obstacles: fusionData.nearestObstacles.length,
            objects: fusionData.detectedObjects.length,
            confidence: fusionData.positionConfidence
          });
        }
      }
    });

    it('should handle high-frequency updates efficiently', async () => {
      await sensorArray.initialize();

      const startTime = performance.now();
      const updateCount = 100;

      // Perform many rapid updates
      for (let i = 0; i < updateCount; i++) {
        sensorArray.update(
          new Vector3(i * 0.1, 0, 0),
          new Quaternion(),
          new Vector3(1, 0, 0),
          0.01 // 10ms delta time (100 Hz)
        );
      }

      const endTime = performance.now();
      const totalTime = endTime - startTime;
      const avgTimePerUpdate = totalTime / updateCount;

      // Should handle updates efficiently (less than 5ms per update on average)
      expect(avgTimePerUpdate).toBeLessThan(5);

      // Verify data integrity after rapid updates
      const finalDiagnostics = sensorArray.getDiagnostics();
      expect(finalDiagnostics.activeSensors).toBe(4);

      const finalReadings = sensorArray.getAllReadings();
      expect(finalReadings.length).toBeGreaterThan(0);
    });
  });

  describe('real-world simulation scenarios', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should simulate parking scenario', async () => {
      // Simulate backing into a parking space
      const parkingSequence = [
        { pos: new Vector3(0, 0, 0), vel: new Vector3(0, 0, -1), desc: 'Start backing' },
        { pos: new Vector3(0, 0, -1), vel: new Vector3(0, 0, -1), desc: 'Backing slowly' },
        { pos: new Vector3(0, 0, -2), vel: new Vector3(0, 0, -0.5), desc: 'Approaching wall' },
        { pos: new Vector3(0, 0, -2.5), vel: new Vector3(0, 0, 0), desc: 'Stopped' }
      ];

      for (const step of parkingSequence) {
        const fusionData = sensorArray.update(
          step.pos,
          new Quaternion(),
          step.vel,
          0.5
        );

        if (fusionData) {
          // Rear ultrasonic should detect obstacles when backing up
          const rearObstacles = fusionData.nearestObstacles.filter(obs => 
            obs.sensorSource.includes('rear')
          );

          console.log(`${step.desc}: Rear obstacles detected: ${rearObstacles.length}`);
        }
      }
    });

    it('should simulate highway driving scenario', async () => {
      // Simulate highway driving with lane changes
      const highwaySequence = [
        { pos: new Vector3(0, 0, 0), vel: new Vector3(0, 0, 25), desc: 'Highway speed' },
        { pos: new Vector3(0, 0, 50), vel: new Vector3(2, 0, 25), desc: 'Lane change start' },
        { pos: new Vector3(3, 0, 100), vel: new Vector3(0, 0, 25), desc: 'Lane change complete' },
        { pos: new Vector3(3, 0, 150), vel: new Vector3(0, 0, 30), desc: 'Accelerating' }
      ];

      for (const step of highwaySequence) {
        const fusionData = sensorArray.update(
          step.pos,
          new Quaternion(),
          step.vel,
          0.2
        );

        if (fusionData) {
          // GPS should provide accurate position and speed
          const gpsReadings = sensorArray.getReadingsByType('gps');
          if (gpsReadings.length > 0) {
            const gpsReading = gpsReadings[0] as any;
            console.log(`${step.desc}: GPS Speed: ${gpsReading.speed?.toFixed(1)} m/s`);
          }

          // Camera should detect objects at highway distances
          const detectedVehicles = fusionData.detectedObjects.filter(obj => 
            obj.type === 'vehicle'
          );
          console.log(`${step.desc}: Vehicles detected: ${detectedVehicles.length}`);
        }
      }
    });

    it('should simulate urban driving with multiple obstacles', async () => {
      // Simulate urban environment with pedestrians, vehicles, and obstacles
      const urbanSequence = [
        { pos: new Vector3(0, 0, 0), vel: new Vector3(0, 0, 10), desc: 'Urban street' },
        { pos: new Vector3(0, 0, 20), vel: new Vector3(0, 0, 8), desc: 'Slowing for intersection' },
        { pos: new Vector3(0, 0, 35), vel: new Vector3(0, 0, 0), desc: 'Stopped at light' },
        { pos: new Vector3(0, 0, 35), vel: new Vector3(0, 0, 5), desc: 'Proceeding through intersection' }
      ];

      for (const step of urbanSequence) {
        const fusionData = sensorArray.update(
          step.pos,
          new Quaternion(),
          step.vel,
          0.3
        );

        if (fusionData) {
          // Multiple sensor types should contribute to urban awareness
          const allObstacles = fusionData.nearestObstacles;
          const allObjects = fusionData.detectedObjects;

          console.log(`${step.desc}:`, {
            obstacles: allObstacles.length,
            objects: allObjects.length,
            visibility: fusionData.environmentData.visibility.toFixed(2)
          });

          // Verify environmental data is reasonable for urban setting
          expect(fusionData.environmentData.visibility).toBeGreaterThan(0);
          expect(fusionData.environmentData.lighting).toBeGreaterThan(0);
        }
      }
    });
  });
});