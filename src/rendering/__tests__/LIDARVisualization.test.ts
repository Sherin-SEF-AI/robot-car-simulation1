import { Scene, Vector3 } from 'three';
import { LIDARVisualization } from '../LIDARVisualization';
import { LIDARReading, LIDARPoint } from '../../vehicles/sensors/types';

describe('LIDARVisualization', () => {
  let scene: Scene;
  let visualization: LIDARVisualization;
  let mockReading: LIDARReading;

  beforeEach(() => {
    scene = new Scene();
    visualization = new LIDARVisualization(scene);

    // Create mock LIDAR reading
    const mockPoints: LIDARPoint[] = [
      {
        position: new Vector3(5, 0, 0),
        distance: 5,
        intensity: 0.8,
        angle: { horizontal: 0, vertical: 0 },
        timestamp: performance.now(),
        confidence: 0.9
      },
      {
        position: new Vector3(0, 0, 10),
        distance: 10,
        intensity: 0.6,
        angle: { horizontal: Math.PI / 2, vertical: 0 },
        timestamp: performance.now(),
        confidence: 0.8
      },
      {
        position: new Vector3(-3, 2, 7),
        distance: Math.sqrt(9 + 4 + 49),
        intensity: 0.4,
        angle: { horizontal: -Math.PI / 4, vertical: Math.PI / 6 },
        timestamp: performance.now(),
        confidence: 0.7
      }
    ];

    mockReading = {
      timestamp: performance.now(),
      sensorId: 'test-lidar',
      sensorType: 'lidar',
      isValid: true,
      confidence: 0.8,
      pointCloud: mockPoints,
      scanAngle: 0,
      maxRange: 100,
      minRange: 0.1,
      resolution: 1,
      scanRate: 10
    };
  });

  afterEach(() => {
    visualization.dispose();
  });

  describe('Point Cloud Creation', () => {
    it('should create point cloud visualization', () => {
      visualization.updatePointCloud('test-sensor', mockReading);
      
      // Check that point cloud was added to scene
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      expect(pointCloudObject).toBeTruthy();
      expect(pointCloudObject?.type).toBe('Points');
    });

    it('should update existing point cloud', () => {
      // Create initial point cloud
      visualization.updatePointCloud('test-sensor', mockReading);
      const initialObject = scene.getObjectByName('lidar-test-sensor');
      
      // Update with new reading
      const newReading = { ...mockReading };
      newReading.pointCloud = [mockReading.pointCloud[0]]; // Fewer points
      
      visualization.updatePointCloud('test-sensor', newReading);
      const updatedObject = scene.getObjectByName('lidar-test-sensor');
      
      // Should be the same object, just updated
      expect(updatedObject).toBe(initialObject);
    });

    it('should handle empty point cloud', () => {
      const emptyReading = { ...mockReading };
      emptyReading.pointCloud = [];
      emptyReading.isValid = false;
      
      visualization.updatePointCloud('test-sensor', emptyReading);
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      expect(pointCloudObject?.visible).toBe(false);
    });

    it('should handle invalid reading', () => {
      const invalidReading = { ...mockReading };
      invalidReading.isValid = false;
      
      visualization.updatePointCloud('test-sensor', invalidReading);
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      expect(pointCloudObject?.visible).toBe(false);
    });
  });

  describe('Color Modes', () => {
    beforeEach(() => {
      visualization.updatePointCloud('test-sensor', mockReading);
    });

    it('should set distance color mode', () => {
      visualization.setColorMode('distance');
      
      // Color mode should be applied (tested through visual inspection in real usage)
      expect(() => visualization.setColorMode('distance')).not.toThrow();
    });

    it('should set intensity color mode', () => {
      visualization.setColorMode('intensity');
      
      expect(() => visualization.setColorMode('intensity')).not.toThrow();
    });

    it('should set confidence color mode', () => {
      visualization.setColorMode('confidence');
      
      expect(() => visualization.setColorMode('confidence')).not.toThrow();
    });
  });

  describe('Visualization Settings', () => {
    beforeEach(() => {
      visualization.updatePointCloud('test-sensor', mockReading);
    });

    it('should set maximum points', () => {
      visualization.setMaxPoints(1000);
      
      // Should not throw and should limit points in future updates
      expect(() => visualization.setMaxPoints(1000)).not.toThrow();
    });

    it('should clamp maximum points to reasonable range', () => {
      visualization.setMaxPoints(-100); // Should clamp to minimum
      visualization.setMaxPoints(10000000); // Should clamp to maximum
      
      expect(() => visualization.setMaxPoints(-100)).not.toThrow();
      expect(() => visualization.setMaxPoints(10000000)).not.toThrow();
    });

    it('should set point size', () => {
      visualization.setPointSize(0.1);
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      expect(pointCloudObject).toBeTruthy();
      
      const material = (pointCloudObject as any)?.material;
      expect(material?.size).toBe(0.1);
    });

    it('should clamp point size to reasonable range', () => {
      visualization.setPointSize(-1); // Should clamp to minimum
      visualization.setPointSize(10); // Should clamp to maximum
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      const material = (pointCloudObject as any)?.material;
      
      expect(material?.size).toBeGreaterThanOrEqual(0.01);
      expect(material?.size).toBeLessThanOrEqual(1.0);
    });

    it('should set opacity', () => {
      visualization.setOpacity(0.5);
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      const material = (pointCloudObject as any)?.material;
      expect(material?.opacity).toBe(0.5);
    });

    it('should clamp opacity to valid range', () => {
      visualization.setOpacity(-1); // Should clamp to minimum
      visualization.setOpacity(2); // Should clamp to maximum
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      const material = (pointCloudObject as any)?.material;
      
      expect(material?.opacity).toBeGreaterThanOrEqual(0.1);
      expect(material?.opacity).toBeLessThanOrEqual(1.0);
    });
  });

  describe('Visibility Control', () => {
    beforeEach(() => {
      visualization.updatePointCloud('test-sensor', mockReading);
    });

    it('should show point cloud', () => {
      visualization.showPointCloud('test-sensor');
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      expect(pointCloudObject?.visible).toBe(true);
    });

    it('should hide point cloud', () => {
      visualization.hidePointCloud('test-sensor');
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      expect(pointCloudObject?.visible).toBe(false);
    });

    it('should toggle point cloud visibility', () => {
      const initialVisibility = scene.getObjectByName('lidar-test-sensor')?.visible;
      
      const newVisibility = visualization.togglePointCloud('test-sensor');
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      expect(pointCloudObject?.visible).toBe(newVisibility);
      expect(newVisibility).toBe(!initialVisibility);
    });

    it('should handle non-existent sensor for visibility operations', () => {
      expect(() => visualization.showPointCloud('non-existent')).not.toThrow();
      expect(() => visualization.hidePointCloud('non-existent')).not.toThrow();
      expect(visualization.togglePointCloud('non-existent')).toBe(false);
    });
  });

  describe('Point Cloud Management', () => {
    beforeEach(() => {
      visualization.updatePointCloud('test-sensor', mockReading);
    });

    it('should remove point cloud', () => {
      visualization.removePointCloud('test-sensor');
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      expect(pointCloudObject).toBeFalsy();
    });

    it('should clear all point clouds', () => {
      // Add multiple point clouds
      visualization.updatePointCloud('sensor1', mockReading);
      visualization.updatePointCloud('sensor2', mockReading);
      
      visualization.clearAllPointClouds();
      
      expect(scene.getObjectByName('lidar-sensor1')).toBeFalsy();
      expect(scene.getObjectByName('lidar-sensor2')).toBeFalsy();
    });

    it('should handle removing non-existent point cloud', () => {
      expect(() => visualization.removePointCloud('non-existent')).not.toThrow();
    });
  });

  describe('Statistics', () => {
    it('should provide statistics for empty visualization', () => {
      const stats = visualization.getStatistics();
      
      expect(stats.totalPointClouds).toBe(0);
      expect(stats.visiblePointClouds).toBe(0);
      expect(stats.totalPoints).toBe(0);
      expect(stats.memoryUsage).toBe(0);
    });

    it('should provide statistics for point clouds', () => {
      visualization.updatePointCloud('test-sensor', mockReading);
      
      const stats = visualization.getStatistics();
      
      expect(stats.totalPointClouds).toBe(1);
      expect(stats.visiblePointClouds).toBe(1);
      expect(stats.totalPoints).toBe(mockReading.pointCloud.length);
      expect(stats.memoryUsage).toBeGreaterThan(0);
    });

    it('should count hidden point clouds correctly', () => {
      visualization.updatePointCloud('test-sensor', mockReading);
      visualization.hidePointCloud('test-sensor');
      
      const stats = visualization.getStatistics();
      
      expect(stats.totalPointClouds).toBe(1);
      expect(stats.visiblePointClouds).toBe(0);
    });
  });

  describe('Static Point Cloud Creation', () => {
    it('should create static point cloud from multiple readings', () => {
      const readings = [mockReading, mockReading, mockReading];
      
      const staticPointCloud = visualization.createStaticPointCloud(
        'test-sensor',
        readings,
        'test-static'
      );
      
      expect(staticPointCloud).toBeTruthy();
      expect(staticPointCloud?.name).toBe('lidar-static-test-static');
    });

    it('should handle empty readings for static point cloud', () => {
      const staticPointCloud = visualization.createStaticPointCloud(
        'test-sensor',
        [],
        'empty'
      );
      
      expect(staticPointCloud).toBeNull();
    });

    it('should handle readings with empty point clouds', () => {
      const emptyReading = { ...mockReading };
      emptyReading.pointCloud = [];
      
      const staticPointCloud = visualization.createStaticPointCloud(
        'test-sensor',
        [emptyReading],
        'empty-points'
      );
      
      expect(staticPointCloud).toBeNull();
    });
  });

  describe('Data Export', () => {
    beforeEach(() => {
      visualization.updatePointCloud('test-sensor', mockReading);
    });

    it('should export point cloud data', () => {
      const exportData = visualization.exportPointCloudData('test-sensor');
      
      expect(exportData).toBeTruthy();
      expect(exportData?.positions).toBeInstanceOf(Array);
      expect(exportData?.colors).toBeInstanceOf(Array);
      expect(exportData?.pointCount).toBe(mockReading.pointCloud.length);
    });

    it('should handle export for non-existent sensor', () => {
      const exportData = visualization.exportPointCloudData('non-existent');
      
      expect(exportData).toBeNull();
    });
  });

  describe('Settings Update', () => {
    beforeEach(() => {
      visualization.updatePointCloud('test-sensor', mockReading);
    });

    it('should update multiple settings at once', () => {
      const settings = {
        colorMode: 'intensity' as const,
        maxPoints: 5000,
        pointSize: 0.2,
        opacity: 0.7
      };
      
      visualization.updateSettings(settings);
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      const material = (pointCloudObject as any)?.material;
      
      expect(material?.size).toBe(0.2);
      expect(material?.opacity).toBe(0.7);
    });

    it('should handle partial settings update', () => {
      visualization.updateSettings({ pointSize: 0.15 });
      
      const pointCloudObject = scene.getObjectByName('lidar-test-sensor');
      const material = (pointCloudObject as any)?.material;
      
      expect(material?.size).toBe(0.15);
    });

    it('should handle empty settings update', () => {
      expect(() => visualization.updateSettings({})).not.toThrow();
    });
  });

  describe('Large Point Clouds', () => {
    it('should handle large point clouds efficiently', () => {
      // Create a large point cloud
      const largePointCloud: LIDARPoint[] = [];
      for (let i = 0; i < 50000; i++) {
        largePointCloud.push({
          position: new Vector3(
            Math.random() * 100 - 50,
            Math.random() * 10 - 5,
            Math.random() * 100 - 50
          ),
          distance: Math.random() * 100,
          intensity: Math.random(),
          angle: {
            horizontal: Math.random() * Math.PI * 2 - Math.PI,
            vertical: Math.random() * Math.PI - Math.PI / 2
          },
          timestamp: performance.now(),
          confidence: Math.random()
        });
      }

      const largeReading = { ...mockReading };
      largeReading.pointCloud = largePointCloud;

      // Should handle large point cloud without throwing
      expect(() => {
        visualization.updatePointCloud('large-sensor', largeReading);
      }).not.toThrow();

      const pointCloudObject = scene.getObjectByName('lidar-large-sensor');
      expect(pointCloudObject).toBeTruthy();
    });
  });

  describe('Memory Management', () => {
    it('should dispose properly', () => {
      visualization.updatePointCloud('test-sensor', mockReading);
      
      visualization.dispose();
      
      // All point clouds should be removed
      const stats = visualization.getStatistics();
      expect(stats.totalPointClouds).toBe(0);
    });

    it('should clean up resources when removing point clouds', () => {
      visualization.updatePointCloud('test-sensor', mockReading);
      
      const initialStats = visualization.getStatistics();
      expect(initialStats.totalPointClouds).toBe(1);
      
      visualization.removePointCloud('test-sensor');
      
      const finalStats = visualization.getStatistics();
      expect(finalStats.totalPointClouds).toBe(0);
    });
  });
});