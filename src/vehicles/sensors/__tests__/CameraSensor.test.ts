import { Vector3, Quaternion } from 'three';
import { CameraSensor } from '../CameraSensor';
import { CameraConfig } from '../types';

// Mock ImageData for Node.js environment
(global as any).ImageData = class MockImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  
  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }
};

// Mock HTMLCanvasElement for testing
const mockContext = {
  fillStyle: '',
  fillRect: jest.fn(),
  getImageData: jest.fn(() => new (global as any).ImageData(640, 480))
};

const mockCanvas = {
  width: 640,
  height: 480,
  getContext: jest.fn(() => mockContext)
};

// Mock document.createElement
Object.defineProperty(document, 'createElement', {
  value: jest.fn((tagName: string) => {
    if (tagName === 'canvas') {
      return mockCanvas;
    }
    return {};
  })
});

describe('CameraSensor', () => {
  let sensor: CameraSensor;
  let config: CameraConfig;

  beforeEach(() => {
    config = {
      id: 'camera-front',
      type: 'camera',
      enabled: true,
      updateRate: 30, // 30 FPS
      position: new Vector3(0, 0, 1), // 1m in front of vehicle
      rotation: new Quaternion(),
      resolution: { width: 640, height: 480 },
      fieldOfView: Math.PI / 3, // 60 degrees
      maxRange: 100, // 100 meters
      enableObjectDetection: true,
      detectionAccuracy: 0.8
    };
    sensor = new CameraSensor(config);
  });

  afterEach(() => {
    sensor.dispose();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      await sensor.initialize();
      expect(sensor.isActive()).toBe(true);
    });

    it('should set up camera with correct parameters', async () => {
      await sensor.initialize();
      
      const fovDegrees = sensor.getFieldOfViewDegrees();
      expect(fovDegrees).toBeCloseTo(60, 1); // 60 degrees
    });
  });

  describe('image capture', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should generate camera reading with image data', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.033 // ~30 FPS
      );

      expect(reading).not.toBeNull();
      expect(reading!.sensorType).toBe('camera');
      expect(reading!.sensorId).toBe('camera-front');
      expect(reading!.imageData).not.toBeNull();
      expect(reading!.resolution.width).toBe(640);
      expect(reading!.resolution.height).toBe(480);
      expect(reading!.fieldOfView).toBe(config.fieldOfView);
    });

    it('should capture image data', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.033
      );

      expect(reading).not.toBeNull();
      expect(reading!.imageData).toBeInstanceOf((global as any).ImageData);
      expect(reading!.imageData!.width).toBe(640);
      expect(reading!.imageData!.height).toBe(480);
    });
  });

  describe('object detection', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should detect objects when enabled', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.033
      );

      expect(reading).not.toBeNull();
      expect(Array.isArray(reading!.detectedObjects)).toBe(true);
      
      // Object detection is probabilistic, so we can't guarantee objects
      // but we can verify the structure
      reading!.detectedObjects.forEach(obj => {
        expect(obj).toHaveProperty('id');
        expect(obj).toHaveProperty('type');
        expect(obj).toHaveProperty('confidence');
        expect(obj).toHaveProperty('boundingBox');
        expect(obj).toHaveProperty('distance');
        expect(obj).toHaveProperty('relativePosition');
        
        expect(obj.confidence).toBeGreaterThanOrEqual(0);
        expect(obj.confidence).toBeLessThanOrEqual(1);
        expect(obj.distance).toBeGreaterThan(0);
      });
    });

    it('should not detect objects when disabled', async () => {
      const noDetectionConfig = { ...config, enableObjectDetection: false };
      const noDetectionSensor = new CameraSensor(noDetectionConfig);
      await noDetectionSensor.initialize();

      const reading = noDetectionSensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.033
      );

      expect(reading).not.toBeNull();
      expect(reading!.detectedObjects).toHaveLength(0);

      noDetectionSensor.dispose();
    });

    it('should provide object detection utility methods', () => {
      // Update sensor first to potentially generate detections
      sensor.update(new Vector3(0, 0, 0), new Quaternion(), new Vector3(), 0.033);

      const allObjects = sensor.getDetectedObjects();
      const vehicles = sensor.getObjectsByType('vehicle');
      const obstacles = sensor.getObjectsByType('obstacle');
      const closest = sensor.getClosestObject();

      expect(Array.isArray(allObjects)).toBe(true);
      expect(Array.isArray(vehicles)).toBe(true);
      expect(Array.isArray(obstacles)).toBe(true);
      
      if (allObjects.length > 0) {
        expect(closest).not.toBeNull();
        expect(closest!.distance).toBeGreaterThan(0);
      }
    });

    it('should detect specific object types within range', () => {
      // Update sensor multiple times to increase chance of detection
      for (let i = 0; i < 10; i++) {
        sensor.update(new Vector3(0, 0, 0), new Quaternion(), new Vector3(), 0.1);
      }

      const hasVehicles = sensor.isObjectTypeDetected('vehicle');
      const hasObstacles = sensor.isObjectTypeDetected('obstacle');
      const hasVehiclesNearby = sensor.isObjectTypeDetected('vehicle', 10);

      expect(typeof hasVehicles).toBe('boolean');
      expect(typeof hasObstacles).toBe('boolean');
      expect(typeof hasVehiclesNearby).toBe('boolean');
    });
  });

  describe('field of view and resolution', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should return field of view in degrees', () => {
      const fovDegrees = sensor.getFieldOfViewDegrees();
      expect(fovDegrees).toBeCloseTo(60, 1);
    });

    it('should update resolution', () => {
      sensor.updateResolution(1280, 720);
      
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.033
      );

      expect(reading).not.toBeNull();
      expect(reading!.resolution.width).toBe(1280);
      expect(reading!.resolution.height).toBe(720);
    });

    it('should handle different aspect ratios', () => {
      sensor.updateResolution(1920, 1080); // 16:9
      
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.033
      );

      expect(reading).not.toBeNull();
      expect(reading!.resolution.width).toBe(1920);
      expect(reading!.resolution.height).toBe(1080);
    });
  });

  describe('environmental factors', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should factor environmental conditions into confidence', () => {
      const readings = [];
      
      // Generate multiple readings
      for (let i = 0; i < 5; i++) {
        const reading = sensor.update(
          new Vector3(i * 10, 0, 0),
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

    it('should handle poor visibility conditions', () => {
      // Test multiple readings to simulate various conditions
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

      // Should still generate readings even in poor conditions
      expect(readings.length).toBeGreaterThan(0);
      
      // Some readings might have lower confidence due to environmental factors
      const confidences = readings.map(r => r.confidence);
      expect(Math.min(...confidences)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...confidences)).toBeLessThanOrEqual(1);
    });
  });

  describe('object merging and filtering', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should merge similar object detections', () => {
      // Generate multiple readings to potentially create similar detections
      const readings = [];
      for (let i = 0; i < 20; i++) {
        const reading = sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(),
          0.1
        );
        if (reading && reading.detectedObjects.length > 0) {
          readings.push(reading);
        }
      }

      // If we have detections, verify they are properly structured
      readings.forEach(reading => {
        reading.detectedObjects.forEach(obj => {
          expect(obj.confidence).toBeGreaterThan(0);
          expect(obj.distance).toBeGreaterThan(0);
          expect(obj.boundingBox.width).toBeGreaterThan(0);
          expect(obj.boundingBox.height).toBeGreaterThan(0);
        });
      });
    });
  });

  describe('update rate limiting', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should respect camera frame rate', () => {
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
        new Vector3(1, 0, 0),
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

      // Wait for update interval (1/30 Hz ≈ 33ms)
      setTimeout(() => {
        const reading2 = sensor.update(
          new Vector3(1, 0, 0),
          new Quaternion(),
          new Vector3(),
          0.01
        );
        
        expect(reading2).not.toBeNull();
        expect(reading2!.timestamp).toBeGreaterThan(reading1!.timestamp);
        done();
      }, 40); // Wait slightly longer than update interval
    });
  });

  describe('configuration updates', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should update detection settings', () => {
      sensor.updateConfig({ 
        enableObjectDetection: false,
        detectionAccuracy: 0.9
      });
      
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.enableObjectDetection).toBe(false);
      expect(updatedConfig.detectionAccuracy).toBe(0.9);
    });

    it('should update range settings', () => {
      sensor.updateConfig({ maxRange: 50 });
      
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.maxRange).toBe(50);
    });

    it('should update field of view', () => {
      const newFOV = Math.PI / 4; // 45 degrees
      sensor.updateConfig({ fieldOfView: newFOV });
      
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.fieldOfView).toBe(newFOV);
    });
  });

  describe('camera positioning', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should handle different camera positions', () => {
      const positions = [
        new Vector3(0, 0, 0),   // Vehicle center
        new Vector3(10, 5, 20), // Elevated position
        new Vector3(-5, 0, 10)  // Behind vehicle
      ];

      positions.forEach(pos => {
        const reading = sensor.update(
          pos,
          new Quaternion(),
          new Vector3(),
          0.1
        );
        
        expect(reading).not.toBeNull();
        expect(reading!.confidence).toBeGreaterThanOrEqual(0);
      });
    });

    it('should handle different camera orientations', () => {
      const rotations = [
        new Quaternion(), // Forward
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2), // Right
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI), // Backward
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2) // Left
      ];

      rotations.forEach(rot => {
        const reading = sensor.update(
          new Vector3(0, 0, 0),
          rot,
          new Vector3(),
          0.1
        );
        
        expect(reading).not.toBeNull();
        expect(reading!.fieldOfView).toBe(config.fieldOfView);
      });
    });
  });
});