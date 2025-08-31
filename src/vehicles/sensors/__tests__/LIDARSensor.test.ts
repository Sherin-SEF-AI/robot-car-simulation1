import { Vector3, Quaternion, Scene, BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import { LIDARSensor } from '../LIDARSensor';
import { LIDARConfig, LIDARReading } from '../types';

describe('LIDARSensor', () => {
  let sensor: LIDARSensor;
  let config: LIDARConfig;
  let scene: Scene;
  let testObjects: Mesh[];

  beforeEach(() => {
    // Create test configuration
    config = {
      id: 'test-lidar',
      type: 'lidar',
      enabled: true,
      updateRate: 10, // 10 Hz
      position: new Vector3(0, 0, 0),
      rotation: new Quaternion(),
      maxRange: 100,
      minRange: 0.1,
      horizontalFOV: Math.PI, // 180 degrees
      verticalFOV: Math.PI / 4, // 45 degrees
      horizontalResolution: 1, // 1 point per degree
      verticalResolution: 1, // 1 point per degree
      scanRate: 10, // 10 Hz rotation
      accuracy: 0.01, // 1cm standard deviation
      intensityNoise: 0.05,
      enableVisualization: true,
      visualizationColor: '#ff0000'
    };

    sensor = new LIDARSensor(config);

    // Create test scene with objects
    scene = new Scene();
    testObjects = [];

    // Add test objects at various distances
    const geometry = new BoxGeometry(1, 1, 1);
    const material = new MeshBasicMaterial({ color: 0x00ff00 });

    // Object at 5m distance
    const mesh1 = new Mesh(geometry, material);
    mesh1.position.set(5, 0, 0);
    testObjects.push(mesh1);

    // Object at 10m distance
    const mesh2 = new Mesh(geometry, material);
    mesh2.position.set(0, 0, 10);
    testObjects.push(mesh2);

    // Object at 50m distance
    const mesh3 = new Mesh(geometry, material);
    mesh3.position.set(0, 0, 50);
    testObjects.push(mesh3);

    sensor.setSceneObjects(testObjects);
  });

  afterEach(() => {
    sensor.dispose();
  });

  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      await sensor.initialize();
      expect(sensor.isActive()).toBe(true);
    });

    it('should have correct configuration', () => {
      const sensorConfig = sensor.getConfig();
      expect(sensorConfig.id).toBe('test-lidar');
      expect(sensorConfig.type).toBe('lidar');
      expect(sensorConfig.maxRange).toBe(100);
      expect(sensorConfig.minRange).toBe(0.1);
    });

    it('should start with zero scan angle', async () => {
      await sensor.initialize();
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );
      expect(reading?.scanAngle).toBe(0);
    });
  });

  describe('Point Cloud Generation', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should generate point cloud with valid readings', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      expect(reading!.isValid).toBe(true);
      expect(reading!.pointCloud.length).toBeGreaterThan(0);
      expect(reading!.sensorType).toBe('lidar');
    });

    it('should detect objects within range', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      const points = reading!.pointCloud;
      
      // Should detect objects at 5m, 10m, and 50m
      const distances = points.map(p => p.distance);
      expect(distances.some(d => Math.abs(d - 5) < 1)).toBe(true);
      expect(distances.some(d => Math.abs(d - 10) < 1)).toBe(true);
      expect(distances.some(d => Math.abs(d - 50) < 1)).toBe(true);
    });

    it('should respect range limits', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      const points = reading!.pointCloud;
      
      for (const point of points) {
        expect(point.distance).toBeGreaterThanOrEqual(config.minRange);
        expect(point.distance).toBeLessThanOrEqual(config.maxRange);
      }
    });

    it('should include intensity values', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      const points = reading!.pointCloud;
      
      for (const point of points) {
        expect(point.intensity).toBeGreaterThanOrEqual(0);
        expect(point.intensity).toBeLessThanOrEqual(1);
      }
    });

    it('should include confidence values', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      const points = reading!.pointCloud;
      
      for (const point of points) {
        expect(point.confidence).toBeGreaterThanOrEqual(0);
        expect(point.confidence).toBeLessThanOrEqual(1);
      }
    });

    it('should include angular information', () => {
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      const points = reading!.pointCloud;
      
      for (const point of points) {
        expect(point.angle.horizontal).toBeGreaterThanOrEqual(-config.horizontalFOV / 2);
        expect(point.angle.horizontal).toBeLessThanOrEqual(config.horizontalFOV / 2);
        expect(point.angle.vertical).toBeGreaterThanOrEqual(-config.verticalFOV / 2);
        expect(point.angle.vertical).toBeLessThanOrEqual(config.verticalFOV / 2);
      }
    });
  });

  describe('Scan Angle Updates', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should update scan angle over time', () => {
      const reading1 = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      const reading2 = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading1?.scanAngle).toBeDefined();
      expect(reading2?.scanAngle).toBeDefined();
      expect(reading2!.scanAngle).toBeGreaterThan(reading1!.scanAngle);
    });

    it('should wrap scan angle at 2π', () => {
      // Simulate enough time for multiple rotations
      let lastReading: LIDARReading | null = null;
      
      for (let i = 0; i < 100; i++) {
        lastReading = sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(0, 0, 0),
          0.1
        );
      }

      expect(lastReading?.scanAngle).toBeDefined();
      expect(lastReading!.scanAngle).toBeLessThan(2 * Math.PI);
    });
  });

  describe('Noise and Accuracy', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should apply distance noise', () => {
      const readings: LIDARReading[] = [];
      
      // Take multiple readings of the same scene
      for (let i = 0; i < 10; i++) {
        const reading = sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(0, 0, 0),
          0.1
        );
        if (reading) readings.push(reading);
      }

      expect(readings.length).toBeGreaterThan(0);
      
      // Check that distances vary slightly due to noise
      const firstReading = readings[0];
      const distances = readings.map(r => r.pointCloud[0]?.distance).filter(d => d !== undefined);
      
      if (distances.length > 1) {
        const variance = distances.reduce((sum, d, i, arr) => {
          const mean = arr.reduce((s, v) => s + v, 0) / arr.length;
          return sum + Math.pow(d - mean, 2);
        }, 0) / distances.length;
        
        expect(variance).toBeGreaterThan(0); // Should have some variance due to noise
      }
    });

    it('should apply intensity noise', () => {
      const readings: LIDARReading[] = [];
      
      // Take multiple readings
      for (let i = 0; i < 10; i++) {
        const reading = sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(0, 0, 0),
          0.1
        );
        if (reading) readings.push(reading);
      }

      expect(readings.length).toBeGreaterThan(0);
      
      // Check that intensities vary due to noise
      const intensities = readings.map(r => r.pointCloud[0]?.intensity).filter(i => i !== undefined);
      
      if (intensities.length > 1) {
        const unique = new Set(intensities);
        expect(unique.size).toBeGreaterThan(1); // Should have variation
      }
    });
  });

  describe('Point Cloud Processing', () => {
    beforeEach(async () => {
      await sensor.initialize();
      // Generate a reading first
      sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );
    });

    it('should filter points by distance', () => {
      const allPoints = sensor.getLatestPointCloud();
      const filteredPoints = sensor.filterPointsByDistance(5, 15);
      
      expect(filteredPoints.length).toBeLessThanOrEqual(allPoints.length);
      
      for (const point of filteredPoints) {
        expect(point.distance).toBeGreaterThanOrEqual(5);
        expect(point.distance).toBeLessThanOrEqual(15);
      }
    });

    it('should filter points by intensity', () => {
      const allPoints = sensor.getLatestPointCloud();
      const filteredPoints = sensor.filterPointsByIntensity(0.3, 0.7);
      
      expect(filteredPoints.length).toBeLessThanOrEqual(allPoints.length);
      
      for (const point of filteredPoints) {
        expect(point.intensity).toBeGreaterThanOrEqual(0.3);
        expect(point.intensity).toBeLessThanOrEqual(0.7);
      }
    });

    it('should filter points by angle', () => {
      const allPoints = sensor.getLatestPointCloud();
      const filteredPoints = sensor.filterPointsByAngle(-0.5, 0.5, -0.2, 0.2);
      
      expect(filteredPoints.length).toBeLessThanOrEqual(allPoints.length);
      
      for (const point of filteredPoints) {
        expect(point.angle.horizontal).toBeGreaterThanOrEqual(-0.5);
        expect(point.angle.horizontal).toBeLessThanOrEqual(0.5);
        expect(point.angle.vertical).toBeGreaterThanOrEqual(-0.2);
        expect(point.angle.vertical).toBeLessThanOrEqual(0.2);
      }
    });

    it('should detect obstacles', () => {
      const obstacles = sensor.detectObstacles(2.0); // 2m cluster distance
      
      expect(obstacles.length).toBeGreaterThan(0);
      
      for (const obstacle of obstacles) {
        expect(obstacle.center).toBeInstanceOf(Vector3);
        expect(obstacle.points.length).toBeGreaterThan(0);
        expect(obstacle.size).toBeInstanceOf(Vector3);
        expect(obstacle.confidence).toBeGreaterThanOrEqual(0);
        expect(obstacle.confidence).toBeLessThanOrEqual(1);
      }
    });

    it('should generate occupancy grid', () => {
      const grid = sensor.generateOccupancyGrid(0.5, 20, 20);
      
      expect(grid.length).toBe(20);
      expect(grid[0].length).toBe(20);
      
      // Check that some cells are occupied
      let occupiedCells = 0;
      for (const row of grid) {
        for (const cell of row) {
          expect(cell).toBeGreaterThanOrEqual(0);
          expect(cell).toBeLessThanOrEqual(1);
          if (cell > 0) occupiedCells++;
        }
      }
      
      expect(occupiedCells).toBeGreaterThan(0);
    });
  });

  describe('Statistics and History', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should provide sensor statistics', () => {
      sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      const stats = sensor.getStatistics();
      
      expect(stats.totalPoints).toBeGreaterThanOrEqual(0);
      expect(stats.averageDistance).toBeGreaterThanOrEqual(0);
      expect(stats.averageIntensity).toBeGreaterThanOrEqual(0);
      expect(stats.averageIntensity).toBeLessThanOrEqual(1);
      expect(stats.averageConfidence).toBeGreaterThanOrEqual(0);
      expect(stats.averageConfidence).toBeLessThanOrEqual(1);
      expect(stats.pointsPerSecond).toBeGreaterThan(0);
      expect(stats.coverageArea).toBeGreaterThan(0);
    });

    it('should maintain point cloud history', () => {
      // Generate multiple readings
      for (let i = 0; i < 5; i++) {
        sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(0, 0, 0),
          0.1
        );
      }

      const history = sensor.getPointCloudHistory();
      expect(history.length).toBeGreaterThan(0);
      expect(history.length).toBeLessThanOrEqual(5);
    });

    it('should limit history size', () => {
      // Generate more readings than history limit
      for (let i = 0; i < 15; i++) {
        sensor.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(0, 0, 0),
          0.1
        );
      }

      const history = sensor.getPointCloudHistory();
      expect(history.length).toBeLessThanOrEqual(10); // maxHistorySize
    });
  });

  describe('Configuration Updates', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should update configuration', () => {
      sensor.updateConfig({ maxRange: 50 });
      const updatedConfig = sensor.getConfig();
      expect(updatedConfig.maxRange).toBe(50);
    });

    it('should respect new range limits after update', () => {
      sensor.updateConfig({ maxRange: 20 });
      
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      const points = reading!.pointCloud;
      
      for (const point of points) {
        expect(point.distance).toBeLessThanOrEqual(20);
      }
    });
  });

  describe('Enable/Disable Functionality', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should not update when disabled', () => {
      sensor.setEnabled(false);
      
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeNull();
    });

    it('should resume updates when re-enabled', () => {
      sensor.setEnabled(false);
      sensor.setEnabled(true);
      
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
    });
  });

  describe('Reset and Disposal', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should reset sensor state', () => {
      // Generate some readings first
      sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      sensor.reset();
      
      const history = sensor.getPointCloudHistory();
      expect(history.length).toBe(0);
    });

    it('should dispose properly', () => {
      sensor.dispose();
      expect(sensor.isActive()).toBe(false);
    });
  });

  describe('Edge Cases', () => {
    beforeEach(async () => {
      await sensor.initialize();
    });

    it('should handle empty scene', () => {
      sensor.setSceneObjects([]);
      
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      expect(reading!.pointCloud.length).toBe(0);
      expect(reading!.isValid).toBe(false);
    });

    it('should handle objects outside range', () => {
      // Create object beyond max range
      const geometry = new BoxGeometry(1, 1, 1);
      const material = new MeshBasicMaterial({ color: 0x00ff00 });
      const farMesh = new Mesh(geometry, material);
      farMesh.position.set(0, 0, 200); // Beyond 100m max range
      
      sensor.setSceneObjects([farMesh]);
      
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      expect(reading!.pointCloud.length).toBe(0);
    });

    it('should handle very close objects', () => {
      // Create object closer than min range
      const geometry = new BoxGeometry(0.05, 0.05, 0.05);
      const material = new MeshBasicMaterial({ color: 0x00ff00 });
      const closeMesh = new Mesh(geometry, material);
      closeMesh.position.set(0, 0, 0.05); // Closer than 0.1m min range
      
      sensor.setSceneObjects([closeMesh]);
      
      const reading = sensor.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      expect(reading).toBeTruthy();
      expect(reading!.pointCloud.length).toBe(0);
    });
  });
});