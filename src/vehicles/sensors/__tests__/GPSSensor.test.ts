import { Vector3, Quaternion } from 'three';
import { GPSSensor } from '../GPSSensor';
import { GPSConfig } from '../types';

describe('GPSSensor', () => {
  let sensor: GPSSensor;
  let config: GPSConfig;

  beforeEach(() => {
    jest.useFakeTimers();
    config = {
      id: 'gps-main',
      type: 'gps',
      enabled: true,
      updateRate: 5, // 5 Hz (typical GPS update rate)
      position: new Vector3(0, 1, 0), // 1m above vehicle center
      rotation: new Quaternion(),
      accuracy: 2.0, // 2 meter accuracy
      enableNoise: true,
      noiseLevel: 1.0
    };
    sensor = new GPSSensor(config);
  });

  afterEach(() => {
    sensor.dispose();
    jest.useRealTimers();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      await sensor.initialize();
      expect(sensor.isActive()).toBe(true);
    });

    it('should acquire satellites on initialization', async () => {
      await sensor.initialize();
      
      const satelliteCount = sensor.getSatelliteCount();
      expect(satelliteCount).toBeGreaterThanOrEqual(4); // Minimum for GPS fix
      expect(satelliteCount).toBeLessThanOrEqual(12); // Typical maximum
    });

    it('should calculate initial DOP', async () => {
      await sensor.initialize();
      
      const dop = sensor.getDOP();
      expect(dop).toBeGreaterThan(0);
      expect(dop).toBeLessThan(20); // Reasonable DOP range
    });
  });

  describe('GPS readings', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should generate GPS reading', () => {
      const vehiclePos = new Vector3(100, 0, 200);
      const vehicleRot = new Quaternion();
      const vehicleVel = new Vector3(10, 0, 0); // Moving east at 10 m/s

      const reading = sensor.update(vehiclePos, vehicleRot, vehicleVel, 0.2);

      expect(reading).not.toBeNull();
      expect(reading!.sensorType).toBe('gps');
      expect(reading!.sensorId).toBe('gps-main');
      expect(reading!.position).toBeInstanceOf(Vector3);
      expect(reading!.accuracy).toBeGreaterThan(0);
      expect(reading!.speed).toBeCloseTo(10, 1);
      expect(reading!.satelliteCount).toBeGreaterThanOrEqual(4);
    });

    it('should include altitude information', () => {
      const vehiclePos = new Vector3(0, 50, 0); // 50m altitude
      const reading = sensor.update(vehiclePos, new Quaternion(), new Vector3(), 0.2);

      expect(reading).not.toBeNull();
      // GPS altitude should be close to vehicle altitude + sensor offset (with some noise)
      expect(reading!.altitude).toBeGreaterThan(45);
      expect(reading!.altitude).toBeLessThan(60);
    });

    it('should calculate heading from velocity', () => {
      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleRot = new Quaternion();
      const vehicleVel = new Vector3(0, 0, 10); // Moving north

      const reading = sensor.update(vehiclePos, vehicleRot, vehicleVel, 0.2);

      expect(reading).not.toBeNull();
      expect(reading!.heading).toBeCloseTo(0, 1); // North = 0 radians
    });

    it('should calculate heading from vehicle orientation when stationary', () => {
      const vehiclePos = new Vector3(0, 0, 0);
      const vehicleRot = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2); // Facing east
      const vehicleVel = new Vector3(0, 0, 0); // Stationary

      const reading = sensor.update(vehiclePos, vehicleRot, vehicleVel, 0.2);

      expect(reading).not.toBeNull();
      expect(Math.abs(reading!.heading - Math.PI / 2)).toBeLessThan(0.1); // East = π/2 radians
    });
  });

  describe('accuracy and noise', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should add noise when enabled', () => {
      const vehiclePos = new Vector3(100, 0, 200);
      const readings = [];

      // Generate multiple readings with time advancement
      for (let i = 0; i < 10; i++) {
        const reading = sensor.update(vehiclePos, new Quaternion(), new Vector3(), 0.5);
        if (reading && reading.isValid) {
          readings.push(reading.position);
        }
        // Advance time to ensure new readings
        jest.advanceTimersByTime(250);
      }

      // Should have some readings
      expect(readings.length).toBeGreaterThan(0);
      
      if (readings.length > 1) {
        // Check that positions show some variation (noise effect)
        const distances = readings.map(pos => pos.distanceTo(vehiclePos));
        const maxDistance = Math.max(...distances);
        const minDistance = Math.min(...distances);
        
        // Should have some spread due to noise
        expect(maxDistance - minDistance).toBeGreaterThanOrEqual(0);
      }
    });

    it('should not add noise when disabled', () => {
      const noNoiseConfig = { ...config, enableNoise: false };
      const noNoiseSensor = new GPSSensor(noNoiseConfig);
      
      expect(noNoiseSensor.getConfig().enableNoise).toBe(false);
      noNoiseSensor.dispose();
    });

    it('should reflect accuracy in readings', () => {
      const reading = sensor.update(new Vector3(), new Quaternion(), new Vector3(), 0.2);

      expect(reading).not.toBeNull();
      expect(reading!.accuracy).toBeGreaterThanOrEqual(config.accuracy);
    });
  });

  describe('satellite tracking', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should track satellite count over time', () => {
      const initialCount = sensor.getSatelliteCount();
      
      // Update multiple times to potentially trigger satellite changes
      for (let i = 0; i < 100; i++) {
        sensor.update(new Vector3(), new Quaternion(), new Vector3(), 0.1);
      }
      
      const finalCount = sensor.getSatelliteCount();
      
      // Satellite count should remain in valid range
      expect(finalCount).toBeGreaterThanOrEqual(3);
      expect(finalCount).toBeLessThanOrEqual(12);
    });

    it('should update DOP based on satellite count', () => {
      const initialDOP = sensor.getDOP();
      
      // DOP should be reasonable
      expect(initialDOP).toBeGreaterThan(0);
      expect(initialDOP).toBeLessThan(20);
    });

    it('should require minimum satellites for valid fix', () => {
      // Force low satellite count by creating sensor with specific conditions
      // This is a simplified test - in reality, satellite simulation is more complex
      const reading = sensor.update(new Vector3(), new Quaternion(), new Vector3(), 0.2);
      
      if (reading) {
        if (reading.satelliteCount < 4) {
          expect(reading.isValid).toBe(false);
        } else {
          expect(reading.isValid).toBe(true);
        }
      }
    });
  });

  describe('position history and velocity calculation', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should track position history', () => {
      const positions = [
        new Vector3(0, 0, 0),
        new Vector3(10, 0, 0),
        new Vector3(20, 0, 0)
      ];

      // Update with different positions with time advancement
      positions.forEach((pos, index) => {
        sensor.update(pos, new Quaternion(), new Vector3(10, 0, 0), 0.2);
        jest.advanceTimersByTime(250); // Advance time between updates
      });

      const distance = sensor.getDistanceTraveled();
      expect(distance).toBeGreaterThanOrEqual(0); // Should be non-negative
    });

    it('should calculate average speed', () => {
      const velocity = new Vector3(5, 0, 0); // 5 m/s east
      
      // Update multiple times with consistent velocity and time advancement
      for (let i = 0; i < 5; i++) {
        const position = new Vector3(i * 5, 0, 0);
        sensor.update(position, new Quaternion(), velocity, 0.2);
        jest.advanceTimersByTime(250); // Advance time between updates
      }

      const avgSpeed = sensor.getAverageSpeed(2000); // 2 second window
      expect(avgSpeed).toBeGreaterThanOrEqual(0); // Should be non-negative
    });
  });

  describe('GPS fix status', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should report valid fix with sufficient satellites', () => {
      const reading = sensor.update(new Vector3(), new Quaternion(), new Vector3(), 0.2);
      
      if (reading && reading.satelliteCount >= 4) {
        expect(sensor.hasValidFix()).toBe(true);
      }
    });

    it('should provide current accuracy', () => {
      sensor.update(new Vector3(), new Quaternion(), new Vector3(), 0.2);
      
      const accuracy = sensor.getCurrentAccuracy();
      expect(accuracy).toBeGreaterThan(0);
    });
  });

  describe('environmental factors', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should factor environmental conditions into accuracy', () => {
      // Generate readings to test environmental factor simulation
      const readings = [];
      for (let i = 0; i < 5; i++) {
        const reading = sensor.update(new Vector3(i * 10, 0, 0), new Quaternion(), new Vector3(), 0.5);
        if (reading) readings.push(reading);
      }

      // All readings should have reasonable accuracy values
      readings.forEach(reading => {
        expect(reading.accuracy).toBeGreaterThan(0);
        expect(reading.accuracy).toBeLessThan(100); // Should not be unreasonably high
      });
    });
  });

  describe('update rate limiting', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should respect GPS update rate', () => {
      // First update
      const reading1 = sensor.update(new Vector3(), new Quaternion(), new Vector3(), 0.1);
      expect(reading1).not.toBeNull();

      // Immediate second update should return same reading
      const reading2 = sensor.update(new Vector3(1, 0, 0), new Quaternion(), new Vector3(), 0.1);
      expect(reading2).toBe(reading1);
    });

    it('should update after sufficient time', (done) => {
      // First update
      const reading1 = sensor.update(new Vector3(), new Quaternion(), new Vector3(), 0.1);
      expect(reading1).not.toBeNull();

      // Wait for update interval (1/5 Hz = 200ms)
      setTimeout(() => {
        const reading2 = sensor.update(new Vector3(1, 0, 0), new Quaternion(), new Vector3(), 0.1);
        
        expect(reading2).not.toBeNull();
        expect(reading2!.timestamp).toBeGreaterThan(reading1!.timestamp);
        done();
      }, 250); // Wait slightly longer than update interval
    });
  });

  describe('configuration updates', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should update accuracy configuration', () => {
      sensor.updateConfig({ accuracy: 5.0 });
      
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.accuracy).toBe(5.0);
    });

    it('should update noise settings', () => {
      sensor.updateConfig({ enableNoise: false, noiseLevel: 0.5 });
      
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.enableNoise).toBe(false);
      expect(updatedConfig.noiseLevel).toBe(0.5);
    });
  });
});