import { Vector3, Quaternion } from 'three';
import { BaseSensor } from '../BaseSensor';
import { SensorReading, SensorConfig } from '../types';

// Mock sensor implementation for testing
interface MockReading extends SensorReading {
  sensorType: 'mock';
  value: number;
}

interface MockConfig extends SensorConfig {
  type: 'mock';
  testValue: number;
}

class MockSensor extends BaseSensor<MockReading, MockConfig> {
  async initialize(): Promise<void> {
    this.isInitialized = true;
  }

  update(
    vehiclePosition: Vector3,
    vehicleRotation: Quaternion,
    vehicleVelocity: Vector3,
    deltaTime: number
  ): MockReading | null {
    const currentTime = performance.now();
    
    if (!this.shouldUpdate(currentTime)) {
      return this.lastReading;
    }

    this.lastReading = {
      timestamp: currentTime,
      sensorId: this.config.id,
      sensorType: 'mock',
      isValid: true,
      confidence: 0.9,
      value: this.config.testValue
    };

    this.lastUpdateTime = currentTime;
    return this.lastReading;
  }
}

describe('BaseSensor', () => {
  let sensor: MockSensor;
  let config: MockConfig;

  beforeEach(() => {
    config = {
      id: 'test-sensor',
      type: 'mock',
      enabled: true,
      updateRate: 10, // 10 Hz
      position: new Vector3(0, 0, 1),
      rotation: new Quaternion(),
      testValue: 42
    };
    sensor = new MockSensor(config);
  });

  afterEach(() => {
    sensor.dispose();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      await sensor.initialize();
      expect(sensor.isActive()).toBe(true);
    });

    it('should not be active before initialization', () => {
      expect(sensor.isActive()).toBe(false);
    });
  });

  describe('configuration', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should return correct sensor ID', () => {
      expect(sensor.getId()).toBe('test-sensor');
    });

    it('should return correct sensor type', () => {
      expect(sensor.getType()).toBe('mock');
    });

    it('should return configuration', () => {
      const returnedConfig = sensor.getConfig();
      expect(returnedConfig.id).toBe(config.id);
      expect(returnedConfig.type).toBe(config.type);
      expect(returnedConfig.testValue).toBe(config.testValue);
    });

    it('should update configuration', () => {
      sensor.updateConfig({ testValue: 100 });
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.testValue).toBe(100);
    });
  });

  describe('enable/disable', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should be enabled by default', () => {
      expect(sensor.isActive()).toBe(true);
    });

    it('should disable sensor', () => {
      sensor.setEnabled(false);
      expect(sensor.isActive()).toBe(false);
    });

    it('should enable sensor', () => {
      sensor.setEnabled(false);
      sensor.setEnabled(true);
      expect(sensor.isActive()).toBe(true);
    });
  });

  describe('readings', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should return null reading initially', () => {
      expect(sensor.getReading()).toBeNull();
    });

    it('should generate reading on update', () => {
      const reading = sensor.update(
        new Vector3(),
        new Quaternion(),
        new Vector3(),
        0.1
      );

      expect(reading).not.toBeNull();
      expect(reading!.sensorId).toBe('test-sensor');
      expect(reading!.sensorType).toBe('mock');
      expect(reading!.value).toBe(42);
    });

    it('should respect update rate', () => {
      // First update should generate reading
      const reading1 = sensor.update(
        new Vector3(),
        new Quaternion(),
        new Vector3(),
        0.01
      );
      expect(reading1).not.toBeNull();

      // Immediate second update should return same reading (rate limiting)
      const reading2 = sensor.update(
        new Vector3(),
        new Quaternion(),
        new Vector3(),
        0.01
      );
      expect(reading2).toBe(reading1);
    });

    it('should not update when disabled', () => {
      sensor.setEnabled(false);
      const reading = sensor.update(
        new Vector3(),
        new Quaternion(),
        new Vector3(),
        0.1
      );
      expect(reading).toBeNull();
    });
  });

  describe('world position calculation', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should calculate world position correctly', () => {
      const vehiclePosition = new Vector3(10, 0, 0);
      const vehicleRotation = new Quaternion();
      
      // Access protected method through any cast for testing
      const worldPosition = (sensor as any).getWorldPosition(vehiclePosition, vehicleRotation);
      
      expect(worldPosition.x).toBeCloseTo(10);
      expect(worldPosition.y).toBeCloseTo(0);
      expect(worldPosition.z).toBeCloseTo(1); // sensor offset
    });

    it('should calculate world rotation correctly', () => {
      const vehicleRotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
      
      // Access protected method through any cast for testing
      const worldRotation = (sensor as any).getWorldRotation(vehicleRotation);
      
      expect(worldRotation).toBeInstanceOf(Quaternion);
    });
  });

  describe('noise generation', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should add noise to values', () => {
      const originalValue = 100;
      const standardDeviation = 5;
      
      // Generate multiple noisy values
      const noisyValues = [];
      for (let i = 0; i < 100; i++) {
        const noisyValue = (sensor as any).addNoise(originalValue, standardDeviation);
        noisyValues.push(noisyValue);
      }
      
      // Check that values are different (noise was added)
      const uniqueValues = new Set(noisyValues);
      expect(uniqueValues.size).toBeGreaterThan(1);
      
      // Check that mean is approximately the original value
      const mean = noisyValues.reduce((sum, val) => sum + val, 0) / noisyValues.length;
      expect(mean).toBeCloseTo(originalValue, 0);
    });

    it('should add noise to Vector3', () => {
      const originalVector = new Vector3(10, 20, 30);
      const standardDeviation = 1;
      
      const noisyVector = (sensor as any).addNoiseToVector3(originalVector, standardDeviation);
      
      expect(noisyVector).toBeInstanceOf(Vector3);
      expect(noisyVector.x).not.toBe(originalVector.x);
      expect(noisyVector.y).not.toBe(originalVector.y);
      expect(noisyVector.z).not.toBe(originalVector.z);
    });
  });

  describe('confidence calculation', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should calculate confidence based on distance', () => {
      const confidence1 = (sensor as any).calculateConfidence(5, 10);
      const confidence2 = (sensor as any).calculateConfidence(9, 10);
      
      expect(confidence1).toBeGreaterThan(confidence2);
      expect(confidence1).toBeLessThanOrEqual(1);
      expect(confidence2).toBeGreaterThanOrEqual(0);
    });

    it('should factor in environmental conditions', () => {
      const baseConfidence = (sensor as any).calculateConfidence(5, 10);
      const degradedConfidence = (sensor as any).calculateConfidence(5, 10, {
        visibility: 0.5,
        interference: 0.3
      });
      
      expect(degradedConfidence).toBeLessThan(baseConfidence);
    });
  });

  describe('disposal', () => {
    it('should clean up resources on disposal', async () => {
      await sensor.initialize();
      
      // Generate a reading
      sensor.update(new Vector3(), new Quaternion(), new Vector3(), 0.1);
      expect(sensor.getReading()).not.toBeNull();
      
      // Dispose
      sensor.dispose();
      
      expect(sensor.isActive()).toBe(false);
      expect(sensor.getReading()).toBeNull();
    });
  });
});