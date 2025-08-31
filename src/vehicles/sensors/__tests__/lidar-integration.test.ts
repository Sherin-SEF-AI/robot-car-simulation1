import { Vector3, Quaternion, Scene, BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import { LIDARSensor } from '../LIDARSensor';
import { SensorArray } from '../SensorArray';
import { LIDARVisualization } from '../../../rendering/LIDARVisualization';
import { LIDARConfig } from '../types';

describe('LIDAR Integration Tests', () => {
  let scene: Scene;
  let sensorArray: SensorArray;
  let visualization: LIDARVisualization;
  let testObjects: Mesh[];

  beforeEach(() => {
    scene = new Scene();
    visualization = new LIDARVisualization(scene);

    // Create test environment
    testObjects = [];
    const geometry = new BoxGeometry(2, 2, 2);
    const material = new MeshBasicMaterial({ color: 0x00ff00 });

    // Create a simple environment with obstacles
    const positions = [
      new Vector3(10, 0, 0),
      new Vector3(-10, 0, 0),
      new Vector3(0, 0, 15),
      new Vector3(5, 0, 5),
      new Vector3(-5, 0, -5)
    ];

    positions.forEach((pos, index) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.copy(pos);
      mesh.name = `obstacle-${index}`;
      testObjects.push(mesh);
      scene.add(mesh);
    });

    // Create sensor array with LIDAR
    const lidarConfig: LIDARConfig = {
      id: 'main-lidar',
      type: 'lidar',
      enabled: true,
      updateRate: 20,
      position: new Vector3(0, 1, 0), // 1m above vehicle center
      rotation: new Quaternion(),
      maxRange: 50,
      minRange: 0.5,
      horizontalFOV: 2 * Math.PI, // 360 degrees
      verticalFOV: Math.PI / 3, // 60 degrees
      horizontalResolution: 0.5, // 0.5 points per degree
      verticalResolution: 1, // 1 point per degree
      scanRate: 10,
      accuracy: 0.02,
      intensityNoise: 0.1,
      enableVisualization: true,
      visualizationColor: '#ff0000'
    };

    sensorArray = new SensorArray({
      sensors: [lidarConfig],
      fusionEnabled: true,
      fusionUpdateRate: 10
    });
  });

  afterEach(() => {
    sensorArray.dispose();
    visualization.dispose();
  });

  describe('LIDAR Sensor Array Integration', () => {
    it('should initialize LIDAR sensor in array', async () => {
      await sensorArray.initialize();
      
      expect(sensorArray.hasSensorType('lidar')).toBe(true);
      expect(sensorArray.getSensorCountByType('lidar')).toBe(1);
      
      const lidarSensor = sensorArray.getLIDARSensor('main-lidar');
      expect(lidarSensor).toBeTruthy();
      expect(lidarSensor?.isActive()).toBe(true);
    });

    it('should set scene objects for LIDAR sensors', async () => {
      await sensorArray.initialize();
      
      sensorArray.setSceneObjects(testObjects);
      
      // Update sensor array
      const fusionData = sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      // Should get LIDAR readings
      const lidarReadings = sensorArray.getReadingsByType('lidar');
      expect(lidarReadings.length).toBe(1);
      
      const lidarReading = lidarReadings[0] as any;
      expect(lidarReading.pointCloud.length).toBeGreaterThan(0);
    });

    it('should detect all obstacles in environment', async () => {
      await sensorArray.initialize();
      sensorArray.setSceneObjects(testObjects);
      
      // Update multiple times to get stable readings
      for (let i = 0; i < 5; i++) {
        sensorArray.update(
          new Vector3(0, 0, 0),
          new Quaternion(),
          new Vector3(0, 0, 0),
          0.1
        );
      }

      const lidarSensor = sensorArray.getLIDARSensor('main-lidar');
      expect(lidarSensor).toBeTruthy();
      
      const obstacles = lidarSensor!.detectObstacles(3.0);
      expect(obstacles.length).toBeGreaterThan(0);
      
      // Should detect obstacles at expected distances
      const distances = obstacles.map(obs => obs.center.length());
      expect(distances.some(d => Math.abs(d - 10) < 2)).toBe(true); // 10m obstacles
      expect(distances.some(d => Math.abs(d - 15) < 2)).toBe(true); // 15m obstacle
    });
  });

  describe('LIDAR Visualization Integration', () => {
    it('should visualize LIDAR point cloud', async () => {
      await sensorArray.initialize();
      sensorArray.setSceneObjects(testObjects);
      
      // Update sensor array
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      // Get LIDAR reading
      const lidarReading = sensorArray.getSensorReading('main-lidar') as any;
      expect(lidarReading).toBeTruthy();
      
      // Update visualization
      visualization.updatePointCloud('main-lidar', lidarReading);
      
      // Check that point cloud was created in scene
      const pointCloudObject = scene.getObjectByName('lidar-main-lidar');
      expect(pointCloudObject).toBeTruthy();
      expect(pointCloudObject?.visible).toBe(true);
    });

    it('should update visualization in real-time', async () => {
      await sensorArray.initialize();
      sensorArray.setSceneObjects(testObjects);
      
      // Simulate multiple updates
      for (let i = 0; i < 10; i++) {
        // Move vehicle slightly
        const vehiclePos = new Vector3(i * 0.1, 0, 0);
        
        sensorArray.update(
          vehiclePos,
          new Quaternion(),
          new Vector3(0, 0, 0),
          0.1
        );

        const lidarReading = sensorArray.getSensorReading('main-lidar') as any;
        if (lidarReading) {
          visualization.updatePointCloud('main-lidar', lidarReading);
        }
      }

      // Visualization should still be active
      const pointCloudObject = scene.getObjectByName('lidar-main-lidar');
      expect(pointCloudObject).toBeTruthy();
      expect(pointCloudObject?.visible).toBe(true);
      
      const stats = visualization.getStatistics();
      expect(stats.totalPoints).toBeGreaterThan(0);
    });

    it('should handle different color modes', async () => {
      await sensorArray.initialize();
      sensorArray.setSceneObjects(testObjects);
      
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      const lidarReading = sensorArray.getSensorReading('main-lidar') as any;
      visualization.updatePointCloud('main-lidar', lidarReading);
      
      // Test different color modes
      const colorModes: ('distance' | 'intensity' | 'confidence')[] = ['distance', 'intensity', 'confidence'];
      
      for (const mode of colorModes) {
        visualization.setColorMode(mode);
        
        // Should not throw and point cloud should still be visible
        const pointCloudObject = scene.getObjectByName('lidar-main-lidar');
        expect(pointCloudObject?.visible).toBe(true);
      }
    });
  });

  describe('Performance and Optimization', () => {
    it('should handle high-frequency updates efficiently', async () => {
      await sensorArray.initialize();
      sensorArray.setSceneObjects(testObjects);
      
      const startTime = performance.now();
      
      // Simulate high-frequency updates
      for (let i = 0; i < 100; i++) {
        const vehiclePos = new Vector3(
          Math.sin(i * 0.1) * 5,
          0,
          Math.cos(i * 0.1) * 5
        );
        
        sensorArray.update(
          vehiclePos,
          new Quaternion(),
          new Vector3(0, 0, 0),
          0.01 // 100 Hz
        );

        const lidarReading = sensorArray.getSensorReading('main-lidar') as any;
        if (lidarReading && i % 5 === 0) { // Update visualization every 5th frame
          visualization.updatePointCloud('main-lidar', lidarReading);
        }
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      // Should complete in reasonable time (less than 5 seconds)
      expect(duration).toBeLessThan(5000);
      
      // Visualization should still be working
      const stats = visualization.getStatistics();
      expect(stats.totalPointClouds).toBe(1);
    });

    it('should limit point cloud size for performance', async () => {
      // Create high-resolution LIDAR config
      const highResConfig: LIDARConfig = {
        id: 'high-res-lidar',
        type: 'lidar',
        enabled: true,
        updateRate: 10,
        position: new Vector3(0, 1, 0),
        rotation: new Quaternion(),
        maxRange: 50,
        minRange: 0.5,
        horizontalFOV: 2 * Math.PI,
        verticalFOV: Math.PI / 2,
        horizontalResolution: 2, // Higher resolution
        verticalResolution: 2,
        scanRate: 10,
        accuracy: 0.02,
        intensityNoise: 0.1,
        enableVisualization: true,
        visualizationColor: '#ff0000'
      };

      const highResSensorArray = new SensorArray({
        sensors: [highResConfig],
        fusionEnabled: false,
        fusionUpdateRate: 10
      });

      await highResSensorArray.initialize();
      highResSensorArray.setSceneObjects(testObjects);
      
      // Set max points limit
      visualization.setMaxPoints(10000);
      
      highResSensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      const lidarReading = highResSensorArray.getSensorReading('high-res-lidar') as any;
      if (lidarReading) {
        visualization.updatePointCloud('high-res-lidar', lidarReading);
        
        const stats = visualization.getStatistics();
        expect(stats.totalPoints).toBeLessThanOrEqual(10000);
      }

      highResSensorArray.dispose();
    });
  });

  describe('Multi-LIDAR Setup', () => {
    it('should handle multiple LIDAR sensors', async () => {
      const multiLidarConfigs: LIDARConfig[] = [
        {
          id: 'front-lidar',
          type: 'lidar',
          enabled: true,
          updateRate: 20,
          position: new Vector3(1, 1, 0),
          rotation: new Quaternion(),
          maxRange: 30,
          minRange: 0.5,
          horizontalFOV: Math.PI, // 180 degrees front
          verticalFOV: Math.PI / 4,
          horizontalResolution: 1,
          verticalResolution: 1,
          scanRate: 10,
          accuracy: 0.02,
          intensityNoise: 0.1,
          enableVisualization: true,
          visualizationColor: '#ff0000'
        },
        {
          id: 'rear-lidar',
          type: 'lidar',
          enabled: true,
          updateRate: 20,
          position: new Vector3(-1, 1, 0),
          rotation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI),
          maxRange: 30,
          minRange: 0.5,
          horizontalFOV: Math.PI, // 180 degrees rear
          verticalFOV: Math.PI / 4,
          horizontalResolution: 1,
          verticalResolution: 1,
          scanRate: 10,
          accuracy: 0.02,
          intensityNoise: 0.1,
          enableVisualization: true,
          visualizationColor: '#00ff00'
        }
      ];

      const multiSensorArray = new SensorArray({
        sensors: multiLidarConfigs,
        fusionEnabled: true,
        fusionUpdateRate: 10
      });

      await multiSensorArray.initialize();
      multiSensorArray.setSceneObjects(testObjects);
      
      expect(multiSensorArray.getSensorCountByType('lidar')).toBe(2);
      
      // Update sensors
      multiSensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      // Get readings from both sensors
      const frontReading = multiSensorArray.getSensorReading('front-lidar') as any;
      const rearReading = multiSensorArray.getSensorReading('rear-lidar') as any;
      
      expect(frontReading).toBeTruthy();
      expect(rearReading).toBeTruthy();
      
      // Update visualizations
      visualization.updatePointCloud('front-lidar', frontReading);
      visualization.updatePointCloud('rear-lidar', rearReading);
      
      // Should have two point clouds in scene
      expect(scene.getObjectByName('lidar-front-lidar')).toBeTruthy();
      expect(scene.getObjectByName('lidar-rear-lidar')).toBeTruthy();
      
      const stats = visualization.getStatistics();
      expect(stats.totalPointClouds).toBe(2);

      multiSensorArray.dispose();
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle sensor initialization failure gracefully', async () => {
      // Create invalid config
      const invalidConfig: LIDARConfig = {
        id: 'invalid-lidar',
        type: 'lidar',
        enabled: true,
        updateRate: -1, // Invalid update rate
        position: new Vector3(0, 0, 0),
        rotation: new Quaternion(),
        maxRange: -10, // Invalid range
        minRange: 100, // Min > Max
        horizontalFOV: 0,
        verticalFOV: 0,
        horizontalResolution: 0,
        verticalResolution: 0,
        scanRate: 0,
        accuracy: -1,
        intensityNoise: -1,
        enableVisualization: true,
        visualizationColor: '#ff0000'
      };

      const invalidSensorArray = new SensorArray({
        sensors: [invalidConfig],
        fusionEnabled: false,
        fusionUpdateRate: 10
      });

      // Should not throw during initialization
      await expect(invalidSensorArray.initialize()).resolves.not.toThrow();
      
      invalidSensorArray.dispose();
    });

    it('should handle empty scene gracefully', async () => {
      await sensorArray.initialize();
      sensorArray.setSceneObjects([]); // Empty scene
      
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      const lidarReading = sensorArray.getSensorReading('main-lidar') as any;
      expect(lidarReading).toBeTruthy();
      expect(lidarReading.pointCloud.length).toBe(0);
      expect(lidarReading.isValid).toBe(false);
      
      // Visualization should handle empty point cloud
      visualization.updatePointCloud('main-lidar', lidarReading);
      
      const pointCloudObject = scene.getObjectByName('lidar-main-lidar');
      expect(pointCloudObject?.visible).toBe(false);
    });

    it('should handle sensor disable/enable during operation', async () => {
      await sensorArray.initialize();
      sensorArray.setSceneObjects(testObjects);
      
      // Initial update
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      let lidarReading = sensorArray.getSensorReading('main-lidar') as any;
      expect(lidarReading).toBeTruthy();
      
      // Disable sensor
      sensorArray.setSensorEnabled('main-lidar', false);
      
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      lidarReading = sensorArray.getSensorReading('main-lidar') as any;
      expect(lidarReading).toBeTruthy(); // Should still have last reading
      
      // Re-enable sensor
      sensorArray.setSensorEnabled('main-lidar', true);
      
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(0, 0, 0),
        0.1
      );

      lidarReading = sensorArray.getSensorReading('main-lidar') as any;
      expect(lidarReading).toBeTruthy();
      expect(lidarReading.pointCloud.length).toBeGreaterThan(0);
    });
  });
});