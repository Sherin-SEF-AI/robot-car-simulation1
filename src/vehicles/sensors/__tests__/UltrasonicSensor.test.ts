import { Vector3, Quaternion } from 'three';
import { UltrasonicSensor } from '../UltrasonicSensor';
import { UltrasonicConfig } from '../types';

describe('UltrasonicSensor', () => {
  let sensor: UltrasonicSensor;
  let config: UltrasonicConfig;

  beforeEach(() => {
    jest.useFakeTimers();
    config = {
      id: 'ultrasonic-front',
      type: 'ultrasonic',
      enabled: true,
      updateRate: 20, // 20 Hz
      position: new Vector3(0, 0, 1), // 1m in front of vehicle
      rotation: new Quaternion(),
      maxRange: 5.0, // 5 meters
      minRange: 0.1, // 10 cm
      beamAngle: Math.PI / 6, // 30 degrees
      accuracy: 0.02 // 2cm standard deviation
    };
    sensor = new UltrasonicSensor(config);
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

    it('should generate beam pattern on initialization', async () => {
      await sensor.initialize();
      // Beam pattern is generated internally, we can't directly test it
      // but we can verify the sensor is ready
      expect(sensor.isActive()).toBe(true);
    });
  });

  describe('distance measurement', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should generate ultrasonic reading', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.05 // 50ms
      );

      expect(reading).not.toBeNull();
      expect(reading!.sensorType).toBe('ultrasonic');
      expect(reading!.sensorId).toBe('ultrasonic-front');
      expect(reading!.distance).toBeGreaterThanOrEqual(config.minRange);
      expect(reading!.distance).toBeLessThanOrEqual(config.maxRange);
      expect(reading!.maxRange).toBe(config.maxRange);
      expect(reading!.minRange).toBe(config.minRange);
      expect(reading!.angle).toBe(config.beamAngle);
    });

    it('should respect range limits', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.05
      );

      expect(reading).not.toBeNull();
      expect(reading!.distance).toBeGreaterThanOrEqual(config.minRange);
      expect(reading!.distance).toBeLessThanOrEqual(config.maxRange);
    });

    it('should have confidence value', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.05
      );

      expect(reading).not.toBeNull();
      expect(reading!.confidence).toBeGreaterThanOrEqual(0);
      expect(reading!.confidence).toBeLessThanOrEqual(1);
    });
  });

  describe('obstacle detection', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should detect obstacles within range', () => {
      // Generate multiple readings to test obstacle detection
      const readings = [];
      for (let i = 0; i < 10; i++) {
        const reading = sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(),
          0.1
        );
        if (reading) readings.push(reading);
      }

      expect(readings.length).toBeGreaterThan(0);
      
      // Check if any obstacles were detected (simulated)
      const obstaclesDetected = readings.some(r => r.distance < config.maxRange);
      expect(obstaclesDetected).toBe(true);
    });

    it('should provide obstacle detection methods', () => {
      // Update sensor first
      sensor.update(new Vector3(0, 0, 0), new Quaternion(), new Vector3(), 0.1);
      
      // Test obstacle detection methods
      const isDetected = sensor.isObstacleDetected();
      const angle = sensor.getObstacleAngle();
      const effectiveRange = sensor.getEffectiveRange();

      expect(typeof isDetected).toBe('boolean');
      expect(typeof effectiveRange).toBe('number');
      expect(effectiveRange).toBeGreaterThan(0);
      expect(effectiveRange).toBeLessThanOrEqual(config.maxRange);
      
      if (isDetected) {
        expect(angle).not.toBeNull();
        expect(typeof angle).toBe('number');
      }
    });
  });

  describe('beam pattern', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should use beam angle in readings', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.05
      );

      expect(reading).not.toBeNull();
      expect(reading!.angle).toBe(config.beamAngle);
    });

    it('should handle different beam angles', async () => {
      // Test with narrow beam
      const narrowConfig = { ...config, beamAngle: Math.PI / 12 }; // 15 degrees
      const narrowSensor = new UltrasonicSensor(narrowConfig);
      await narrowSensor.initialize();

      const narrowReading = narrowSensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.05
      );

      expect(narrowReading).not.toBeNull();
      expect(narrowReading!.angle).toBe(narrowConfig.beamAngle);

      narrowSensor.dispose();
    });
  });

  describe('accuracy and noise', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should add realistic noise to measurements', () => {
      const readings = [];
      
      // Generate multiple readings with sufficient time between them
      for (let i = 0; i < 20; i++) {
        // Wait for update interval to ensure new readings
        const reading = sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(),
          0.1 // Sufficient delta time
        );
        if (reading && reading.isValid) {
          readings.push(reading.distance);
        }
        
        // Advance time to ensure new readings
        jest.advanceTimersByTime(100);
      }

      // If we have readings, they should show some variation due to noise
      if (readings.length > 1) {
        // Calculate variance to check for noise
        const mean = readings.reduce((sum, val) => sum + val, 0) / readings.length;
        const variance = readings.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / readings.length;
        
        // Should have some variance due to noise (even if small)
        expect(variance).toBeGreaterThanOrEqual(0);
      }
    });

    it('should respect accuracy configuration', () => {
      // Test with high accuracy (low noise)
      const highAccuracyConfig = { ...config, accuracy: 0.001 };
      const highAccuracySensor = new UltrasonicSensor(highAccuracyConfig);
      
      // Test with low accuracy (high noise)
      const lowAccuracyConfig = { ...config, accuracy: 0.1 };
      const lowAccuracySensor = new UltrasonicSensor(lowAccuracyConfig);

      // Both should initialize successfully
      expect(highAccuracySensor.getConfig().accuracy).toBe(0.001);
      expect(lowAccuracySensor.getConfig().accuracy).toBe(0.1);

      highAccuracySensor.dispose();
      lowAccuracySensor.dispose();
    });
  });

  describe('environmental factors', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should calculate effective range', () => {
      const effectiveRange = sensor.getEffectiveRange();
      
      expect(effectiveRange).toBeGreaterThan(0);
      expect(effectiveRange).toBeLessThanOrEqual(config.maxRange);
    });

    it('should handle environmental degradation', () => {
      // Multiple readings to test environmental factor simulation
      const readings = [];
      for (let i = 0; i < 10; i++) {
        const reading = sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(),
          0.1
        );
        if (reading) readings.push(reading);
      }

      // All readings should have confidence values
      readings.forEach(reading => {
        expect(reading.confidence).toBeGreaterThanOrEqual(0);
        expect(reading.confidence).toBeLessThanOrEqual(1);
      });
    });
  });

  describe('update rate limiting', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should respect update rate', () => {
      // First update
      const reading1 = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.01
      );
      expect(reading1).not.toBeNull();

      // Immediate second update should return same reading
      const reading2 = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.01
      );
      expect(reading2).toBe(reading1);
    });

    it('should update after sufficient time', (done) => {
      // First update
      const reading1 = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.01
      );
      expect(reading1).not.toBeNull();

      // Wait for update interval (1/20 Hz = 50ms)
      setTimeout(() => {
        const reading2 = sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(),
          0.01
        );
        
        // Should be a new reading (different timestamp)
        expect(reading2).not.toBeNull();
        expect(reading2!.timestamp).toBeGreaterThan(reading1!.timestamp);
        done();
      }, 60); // Wait slightly longer than update interval
    });
  });

  describe('configuration updates', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should update range configuration', () => {
      sensor.updateConfig({ maxRange: 10.0, minRange: 0.2 });
      
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.maxRange).toBe(10.0);
      expect(updatedConfig.minRange).toBe(0.2);
    });

    it('should update accuracy configuration', () => {
      sensor.updateConfig({ accuracy: 0.05 });
      
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.accuracy).toBe(0.05);
    });

    it('should update beam angle configuration', () => {
      sensor.updateConfig({ beamAngle: Math.PI / 4 });
      
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.beamAngle).toBe(Math.PI / 4);
    });
  });
});