import { Vector3 } from 'three';
import { SensorFusion } from '../SensorFusion';
import { UltrasonicReading, GPSReading, CameraReading, DetectedObject } from '../types';

describe('SensorFusion', () => {
  let fusion: SensorFusion;

  beforeEach(() => {
    fusion = new SensorFusion();
  });

  describe('initialization', () => {
    it('should initialize with empty readings', () => {
      const readings = fusion.getAllReadings();
      expect(readings).toHaveLength(0);
    });

    it('should have no fusion data initially', () => {
      const fusionData = fusion.getLatestFusion();
      expect(fusionData).toBeNull();
    });
  });

  describe('sensor reading management', () => {
    it('should add sensor readings', () => {
      const ultrasonicReading: UltrasonicReading = {
        timestamp: Date.now(),
        sensorId: 'ultrasonic-1',
        sensorType: 'ultrasonic',
        isValid: true,
        confidence: 0.9,
        distance: 2.5,
        maxRange: 5.0,
        minRange: 0.1,
        angle: Math.PI / 6
      };

      fusion.addReading(ultrasonicReading);
      
      const readings = fusion.getAllReadings();
      expect(readings).toHaveLength(1);
      expect(readings[0]).toEqual(ultrasonicReading);
    });

    it('should get reading by ID', () => {
      const gpsReading: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-1',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.8,
        position: new Vector3(100, 0, 200),
        accuracy: 2.0,
        altitude: 0,
        heading: 0,
        speed: 10,
        satelliteCount: 8
      };

      fusion.addReading(gpsReading);
      
      const retrieved = fusion.getReadingById('gps-1');
      expect(retrieved).toEqual(gpsReading);
    });

    it('should check for sensor type availability', () => {
      const ultrasonicReading: UltrasonicReading = {
        timestamp: Date.now(),
        sensorId: 'ultrasonic-1',
        sensorType: 'ultrasonic',
        isValid: true,
        confidence: 0.9,
        distance: 2.5,
        maxRange: 5.0,
        minRange: 0.1,
        angle: Math.PI / 6
      };

      expect(fusion.hasSensorType('ultrasonic')).toBe(false);
      
      fusion.addReading(ultrasonicReading);
      
      expect(fusion.hasSensorType('ultrasonic')).toBe(true);
      expect(fusion.hasSensorType('gps')).toBe(false);
    });
  });

  describe('position fusion', () => {
    it('should fuse GPS position data', () => {
      const gpsReading: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-1',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.9,
        position: new Vector3(100, 0, 200),
        accuracy: 1.0,
        altitude: 0,
        heading: 0,
        speed: 0,
        satelliteCount: 10
      };

      fusion.addReading(gpsReading);
      
      const vehiclePosition = new Vector3(99, 0, 201); // Slightly different
      const vehicleVelocity = new Vector3(0, 0, 0);
      
      const fusionData = fusion.fuse(vehiclePosition, vehicleVelocity);
      
      expect(fusionData.position).toBeInstanceOf(Vector3);
      expect(fusionData.positionConfidence).toBeGreaterThan(0);
      expect(fusionData.positionConfidence).toBeLessThanOrEqual(1);
    });

    it('should calculate position confidence', () => {
      const highConfidenceGPS: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-high',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.95,
        position: new Vector3(100, 0, 200),
        accuracy: 0.5,
        altitude: 0,
        heading: 0,
        speed: 0,
        satelliteCount: 12
      };

      const lowConfidenceGPS: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-low',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.3,
        position: new Vector3(100, 0, 200),
        accuracy: 5.0,
        altitude: 0,
        heading: 0,
        speed: 0,
        satelliteCount: 4
      };

      // Test high confidence
      fusion.addReading(highConfidenceGPS);
      let fusionData = fusion.fuse(new Vector3(100, 0, 200), new Vector3());
      const highConfidence = fusionData.positionConfidence;

      // Clear and test low confidence
      fusion.clearReadings();
      fusion.addReading(lowConfidenceGPS);
      fusionData = fusion.fuse(new Vector3(100, 0, 200), new Vector3());
      const lowConfidence = fusionData.positionConfidence;

      expect(highConfidence).toBeGreaterThan(lowConfidence);
    });
  });

  describe('velocity fusion', () => {
    it('should fuse GPS velocity data', () => {
      const gpsReading: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-1',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.8,
        position: new Vector3(100, 0, 200),
        accuracy: 2.0,
        altitude: 0,
        heading: Math.PI / 2, // East
        speed: 15, // 15 m/s
        satelliteCount: 8
      };

      fusion.addReading(gpsReading);
      
      const vehicleVelocity = new Vector3(14, 0, 1); // Slightly different
      const fusionData = fusion.fuse(new Vector3(), vehicleVelocity);
      
      expect(fusionData.velocity).toBeInstanceOf(Vector3);
      expect(fusionData.velocityConfidence).toBeGreaterThan(0);
      expect(fusionData.velocityConfidence).toBeLessThanOrEqual(1);
    });

    it('should handle stationary vehicle', () => {
      const gpsReading: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-1',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.8,
        position: new Vector3(100, 0, 200),
        accuracy: 2.0,
        altitude: 0,
        heading: 0,
        speed: 0, // Stationary
        satelliteCount: 8
      };

      fusion.addReading(gpsReading);
      
      const vehicleVelocity = new Vector3(0, 0, 0);
      const fusionData = fusion.fuse(new Vector3(), vehicleVelocity);
      
      expect(fusionData.velocity.length()).toBeCloseTo(0, 1);
    });
  });

  describe('obstacle fusion', () => {
    it('should fuse ultrasonic obstacle data', () => {
      const ultrasonicReading: UltrasonicReading = {
        timestamp: Date.now(),
        sensorId: 'ultrasonic-front',
        sensorType: 'ultrasonic',
        isValid: true,
        confidence: 0.9,
        distance: 3.0,
        maxRange: 5.0,
        minRange: 0.1,
        angle: Math.PI / 6
      };

      fusion.addReading(ultrasonicReading);
      
      const fusionData = fusion.fuse(new Vector3(), new Vector3());
      
      expect(fusionData.nearestObstacles).toBeInstanceOf(Array);
      if (fusionData.nearestObstacles.length > 0) {
        const obstacle = fusionData.nearestObstacles[0];
        expect(obstacle.distance).toBe(3.0);
        expect(obstacle.confidence).toBeGreaterThan(0);
        expect(obstacle.sensorSource).toBe('ultrasonic-front');
      }
    });

    it('should fuse camera obstacle data', () => {
      const detectedObject: DetectedObject = {
        id: 'obj-1',
        type: 'obstacle',
        confidence: 0.8,
        boundingBox: { x: 100, y: 100, width: 50, height: 30 },
        distance: 10.0,
        relativePosition: new Vector3(0, 0, 10)
      };

      const cameraReading: CameraReading = {
        timestamp: Date.now(),
        sensorId: 'camera-front',
        sensorType: 'camera',
        isValid: true,
        confidence: 0.85,
        imageData: null,
        resolution: { width: 640, height: 480 },
        fieldOfView: Math.PI / 3,
        detectedObjects: [detectedObject]
      };

      fusion.addReading(cameraReading);
      
      const fusionData = fusion.fuse(new Vector3(), new Vector3());
      
      expect(fusionData.nearestObstacles).toBeInstanceOf(Array);
      if (fusionData.nearestObstacles.length > 0) {
        const obstacle = fusionData.nearestObstacles[0];
        expect(obstacle.distance).toBe(10.0);
        expect(obstacle.sensorSource).toBe('camera-front');
      }
    });

    it('should merge similar obstacles from different sensors', () => {
      // Ultrasonic detection
      const ultrasonicReading: UltrasonicReading = {
        timestamp: Date.now(),
        sensorId: 'ultrasonic-1',
        sensorType: 'ultrasonic',
        isValid: true,
        confidence: 0.9,
        distance: 5.0,
        maxRange: 10.0,
        minRange: 0.1,
        angle: 0
      };

      // Camera detection of similar obstacle
      const detectedObject: DetectedObject = {
        id: 'obj-1',
        type: 'obstacle',
        confidence: 0.7,
        boundingBox: { x: 100, y: 100, width: 50, height: 30 },
        distance: 5.2, // Similar distance
        relativePosition: new Vector3(0, 0, 5.2)
      };

      const cameraReading: CameraReading = {
        timestamp: Date.now(),
        sensorId: 'camera-1',
        sensorType: 'camera',
        isValid: true,
        confidence: 0.8,
        imageData: null,
        resolution: { width: 640, height: 480 },
        fieldOfView: Math.PI / 3,
        detectedObjects: [detectedObject]
      };

      fusion.addReading(ultrasonicReading);
      fusion.addReading(cameraReading);
      
      const fusionData = fusion.fuse(new Vector3(), new Vector3());
      
      // Should merge similar obstacles
      expect(fusionData.nearestObstacles.length).toBeGreaterThan(0);
      
      // Check if obstacles are properly merged and sorted by distance
      const sortedObstacles = fusionData.nearestObstacles.sort((a, b) => a.distance - b.distance);
      expect(sortedObstacles[0].distance).toBeLessThanOrEqual(sortedObstacles[sortedObstacles.length - 1]?.distance || Infinity);
    });
  });

  describe('detected object fusion', () => {
    it('should fuse detected objects from cameras', () => {
      const detectedObjects: DetectedObject[] = [
        {
          id: 'vehicle-1',
          type: 'vehicle',
          confidence: 0.9,
          boundingBox: { x: 50, y: 50, width: 100, height: 60 },
          distance: 20.0,
          relativePosition: new Vector3(5, 0, 20)
        },
        {
          id: 'pedestrian-1',
          type: 'pedestrian',
          confidence: 0.8,
          boundingBox: { x: 200, y: 100, width: 30, height: 80 },
          distance: 15.0,
          relativePosition: new Vector3(-2, 0, 15)
        }
      ];

      const cameraReading: CameraReading = {
        timestamp: Date.now(),
        sensorId: 'camera-main',
        sensorType: 'camera',
        isValid: true,
        confidence: 0.85,
        imageData: null,
        resolution: { width: 640, height: 480 },
        fieldOfView: Math.PI / 3,
        detectedObjects
      };

      fusion.addReading(cameraReading);
      
      const fusionData = fusion.fuse(new Vector3(), new Vector3());
      
      expect(fusionData.detectedObjects).toBeInstanceOf(Array);
      expect(fusionData.detectedObjects.length).toBeGreaterThan(0);
      
      // Check object properties
      fusionData.detectedObjects.forEach(obj => {
        expect(obj.confidence).toBeGreaterThan(0);
        expect(obj.distance).toBeGreaterThan(0);
        expect(['vehicle', 'pedestrian', 'obstacle', 'road_sign', 'traffic_light', 'lane_marking']).toContain(obj.type);
      });
    });

    it('should merge similar objects from multiple cameras', () => {
      const object1: DetectedObject = {
        id: 'vehicle-1',
        type: 'vehicle',
        confidence: 0.8,
        boundingBox: { x: 100, y: 100, width: 80, height: 50 },
        distance: 25.0,
        relativePosition: new Vector3(0, 0, 25)
      };

      const object2: DetectedObject = {
        id: 'vehicle-2',
        type: 'vehicle',
        confidence: 0.7,
        boundingBox: { x: 110, y: 105, width: 75, height: 45 },
        distance: 24.5, // Similar distance
        relativePosition: new Vector3(0.5, 0, 24.5) // Similar position
      };

      const camera1Reading: CameraReading = {
        timestamp: Date.now(),
        sensorId: 'camera-left',
        sensorType: 'camera',
        isValid: true,
        confidence: 0.9,
        imageData: null,
        resolution: { width: 640, height: 480 },
        fieldOfView: Math.PI / 3,
        detectedObjects: [object1]
      };

      const camera2Reading: CameraReading = {
        timestamp: Date.now(),
        sensorId: 'camera-right',
        sensorType: 'camera',
        isValid: true,
        confidence: 0.85,
        imageData: null,
        resolution: { width: 640, height: 480 },
        fieldOfView: Math.PI / 3,
        detectedObjects: [object2]
      };

      fusion.addReading(camera1Reading);
      fusion.addReading(camera2Reading);
      
      const fusionData = fusion.fuse(new Vector3(), new Vector3());
      
      // Should merge similar objects
      expect(fusionData.detectedObjects.length).toBeGreaterThan(0);
      
      // Merged object should have higher confidence
      const mergedVehicles = fusionData.detectedObjects.filter(obj => obj.type === 'vehicle');
      if (mergedVehicles.length > 0) {
        expect(mergedVehicles[0].confidence).toBeGreaterThan(0.7);
      }
    });
  });

  describe('environmental data', () => {
    it('should provide environmental data', () => {
      const fusionData = fusion.fuse(new Vector3(), new Vector3());
      
      expect(fusionData.environmentData).toHaveProperty('visibility');
      expect(fusionData.environmentData).toHaveProperty('lighting');
      expect(fusionData.environmentData).toHaveProperty('weather');
      
      expect(fusionData.environmentData.visibility).toBeGreaterThanOrEqual(0);
      expect(fusionData.environmentData.visibility).toBeLessThanOrEqual(1);
      expect(fusionData.environmentData.lighting).toBeGreaterThanOrEqual(0);
      expect(fusionData.environmentData.lighting).toBeLessThanOrEqual(1);
      expect(typeof fusionData.environmentData.weather).toBe('string');
    });

    it('should derive environmental data from camera sensors', () => {
      const cameraReading: CameraReading = {
        timestamp: Date.now(),
        sensorId: 'camera-env',
        sensorType: 'camera',
        isValid: true,
        confidence: 0.6, // Lower confidence indicates poor conditions
        imageData: null,
        resolution: { width: 640, height: 480 },
        fieldOfView: Math.PI / 3,
        detectedObjects: []
      };

      fusion.addReading(cameraReading);
      
      const fusionData = fusion.fuse(new Vector3(), new Vector3());
      
      // Environmental data should reflect camera confidence
      expect(fusionData.environmentData.visibility).toBeLessThanOrEqual(1);
      expect(fusionData.environmentData.lighting).toBeLessThanOrEqual(1);
    });
  });

  describe('fusion history', () => {
    it('should maintain fusion history', () => {
      const gpsReading: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-1',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.8,
        position: new Vector3(100, 0, 200),
        accuracy: 2.0,
        altitude: 0,
        heading: 0,
        speed: 0,
        satelliteCount: 8
      };

      fusion.addReading(gpsReading);
      
      // Generate multiple fusion data points
      for (let i = 0; i < 5; i++) {
        fusion.fuse(new Vector3(100 + i, 0, 200), new Vector3());
      }
      
      const history = fusion.getHistory();
      expect(history.length).toBe(5);
      
      // Check that timestamps are increasing
      for (let i = 1; i < history.length; i++) {
        expect(history[i].timestamp).toBeGreaterThanOrEqual(history[i - 1].timestamp);
      }
    });

    it('should limit history size', () => {
      const gpsReading: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-1',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.8,
        position: new Vector3(100, 0, 200),
        accuracy: 2.0,
        altitude: 0,
        heading: 0,
        speed: 0,
        satelliteCount: 8
      };

      fusion.addReading(gpsReading);
      
      // Generate more fusion data than the limit (typically 100)
      for (let i = 0; i < 150; i++) {
        fusion.fuse(new Vector3(100 + i, 0, 200), new Vector3());
      }
      
      const history = fusion.getHistory();
      expect(history.length).toBeLessThanOrEqual(100);
    });
  });

  describe('data management', () => {
    it('should clear all readings', () => {
      const ultrasonicReading: UltrasonicReading = {
        timestamp: Date.now(),
        sensorId: 'ultrasonic-1',
        sensorType: 'ultrasonic',
        isValid: true,
        confidence: 0.9,
        distance: 2.5,
        maxRange: 5.0,
        minRange: 0.1,
        angle: Math.PI / 6
      };

      fusion.addReading(ultrasonicReading);
      expect(fusion.getAllReadings()).toHaveLength(1);
      
      fusion.clearReadings();
      expect(fusion.getAllReadings()).toHaveLength(0);
    });

    it('should get latest fusion data', () => {
      const gpsReading: GPSReading = {
        timestamp: Date.now(),
        sensorId: 'gps-1',
        sensorType: 'gps',
        isValid: true,
        confidence: 0.8,
        position: new Vector3(100, 0, 200),
        accuracy: 2.0,
        altitude: 0,
        heading: 0,
        speed: 0,
        satelliteCount: 8
      };

      fusion.addReading(gpsReading);
      
      const fusionData1 = fusion.fuse(new Vector3(), new Vector3());
      const fusionData2 = fusion.fuse(new Vector3(1, 0, 0), new Vector3());
      
      const latest = fusion.getLatestFusion();
      expect(latest).toEqual(fusionData2);
      expect(latest!.timestamp).toBeGreaterThanOrEqual(fusionData1.timestamp);
    });
  });
});