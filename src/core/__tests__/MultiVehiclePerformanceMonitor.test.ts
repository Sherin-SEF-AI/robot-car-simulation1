import { MultiVehiclePerformanceMonitor, PerformanceThresholds, OptimizationSettings } from '../MultiVehiclePerformanceMonitor';
import { Vehicle } from '../../vehicles/Vehicle';

// Mock Vehicle
jest.mock('../../vehicles/Vehicle');

describe('MultiVehiclePerformanceMonitor', () => {
  let monitor: MultiVehiclePerformanceMonitor;
  let mockVehicles: jest.Mocked<Vehicle>[];

  beforeEach(() => {
    monitor = new MultiVehiclePerformanceMonitor();
    
    // Create mock vehicles
    mockVehicles = [];
    for (let i = 0; i < 5; i++) {
      const vehicle = {
        getId: jest.fn().mockReturnValue(`vehicle_${i}`),
        getPosition: jest.fn().mockReturnValue({ x: i * 10, y: 0, z: 0 }),
        getSpeed: jest.fn().mockReturnValue(10 + i)
      } as any;
      mockVehicles.push(vehicle);
    }
  });

  describe('Initialization', () => {
    it('should initialize with default settings', () => {
      const settings = monitor.getSettings();
      const thresholds = monitor.getThresholds();

      expect(settings.enableCulling).toBe(true);
      expect(settings.enableLOD).toBe(true);
      expect(settings.targetFrameRate).toBe(60);
      expect(thresholds.minFrameRate).toBe(30);
    });

    it('should initialize with custom settings', () => {
      const customSettings: Partial<OptimizationSettings> = {
        targetFrameRate: 30,
        maxVehicleUpdatesPerFrame: 3
      };
      
      const customThresholds: Partial<PerformanceThresholds> = {
        minFrameRate: 20,
        cullDistance: 50
      };

      const customMonitor = new MultiVehiclePerformanceMonitor(customThresholds, customSettings);
      
      expect(customMonitor.getSettings().targetFrameRate).toBe(30);
      expect(customMonitor.getThresholds().minFrameRate).toBe(20);
    });
  });

  describe('Frame Timing', () => {
    it('should track frame timing correctly', () => {
      monitor.startFrame();
      
      // Simulate some work
      const start = performance.now();
      while (performance.now() - start < 10) {
        // Busy wait for 10ms
      }
      
      monitor.endFrame();
      
      const metrics = monitor.getMetrics();
      expect(metrics.frameTime).toBeGreaterThan(8);
      expect(metrics.frameRate).toBeLessThan(125); // 1000/8 = 125
    });

    it('should calculate average frame rate over multiple frames', () => {
      // Simulate multiple frames
      for (let i = 0; i < 10; i++) {
        monitor.startFrame();
        
        // Simulate consistent 16ms frames (60 FPS)
        const start = performance.now();
        while (performance.now() - start < 16) {
          // Busy wait
        }
        
        monitor.endFrame();
      }

      const metrics = monitor.getMetrics();
      expect(metrics.frameRate).toBeGreaterThan(50); // Should be around 60 FPS
      expect(metrics.frameRate).toBeLessThan(70);
    });
  });

  describe('Vehicle Update Timing', () => {
    it('should track vehicle update timing', () => {
      monitor.startVehicleUpdate();
      
      // Simulate vehicle update work
      const start = performance.now();
      while (performance.now() - start < 5) {
        // Busy wait for 5ms
      }
      
      monitor.endVehicleUpdate();
      
      const metrics = monitor.getMetrics();
      expect(metrics.vehicleUpdateTime).toBeGreaterThan(4);
    });

    it('should calculate average vehicle update time', () => {
      // Simulate multiple updates
      for (let i = 0; i < 5; i++) {
        monitor.startVehicleUpdate();
        
        const start = performance.now();
        while (performance.now() - start < 3) {
          // Busy wait for 3ms
        }
        
        monitor.endVehicleUpdate();
      }

      const metrics = monitor.getMetrics();
      expect(metrics.averageVehicleUpdateTime).toBeGreaterThan(2);
      expect(metrics.averageVehicleUpdateTime).toBeLessThan(6);
    });
  });

  describe('Physics and Render Timing', () => {
    it('should track physics update timing', () => {
      monitor.startPhysicsUpdate();
      
      const start = performance.now();
      while (performance.now() - start < 2) {
        // Busy wait for 2ms
      }
      
      monitor.endPhysicsUpdate();
      
      const metrics = monitor.getMetrics();
      expect(metrics.physicsUpdateTime).toBeGreaterThan(1);
    });

    it('should track render timing', () => {
      monitor.startRender();
      
      const start = performance.now();
      while (performance.now() - start < 8) {
        // Busy wait for 8ms
      }
      
      monitor.endRender();
      
      const metrics = monitor.getMetrics();
      expect(metrics.renderTime).toBeGreaterThan(7);
    });
  });

  describe('Vehicle Count Tracking', () => {
    it('should update vehicle count', () => {
      monitor.updateVehicleCount(10);
      
      const metrics = monitor.getMetrics();
      expect(metrics.vehicleCount).toBe(10);
    });
  });

  describe('Vehicle Update Optimization', () => {
    it('should prioritize vehicles by distance and speed', () => {
      const cameraPosition = { x: 0, y: 0, z: 0 };
      
      const optimizedVehicles = monitor.optimizeVehicleUpdates(mockVehicles, cameraPosition);
      
      // Should return vehicles (limited by maxVehicleUpdatesPerFrame)
      expect(optimizedVehicles.length).toBeLessThanOrEqual(5);
      expect(optimizedVehicles.length).toBeGreaterThan(0);
    });

    it('should handle empty vehicle list', () => {
      const cameraPosition = { x: 0, y: 0, z: 0 };
      
      const optimizedVehicles = monitor.optimizeVehicleUpdates([], cameraPosition);
      
      expect(optimizedVehicles).toEqual([]);
    });

    it('should cycle through all vehicles over multiple frames', () => {
      const cameraPosition = { x: 0, y: 0, z: 0 };
      const allVehicleIds = new Set<string>();
      
      // Run multiple update cycles
      for (let i = 0; i < 10; i++) {
        const optimizedVehicles = monitor.optimizeVehicleUpdates(mockVehicles, cameraPosition);
        optimizedVehicles.forEach(vehicle => {
          allVehicleIds.add(vehicle.getId());
        });
      }
      
      // Should have processed all vehicles
      expect(allVehicleIds.size).toBe(mockVehicles.length);
    });
  });

  describe('Culling System', () => {
    it('should cull distant vehicles', () => {
      const cameraPosition = { x: 0, y: 0, z: 0 };
      
      // Position some vehicles far away
      mockVehicles[3].getPosition.mockReturnValue({ x: 200, y: 0, z: 0 });
      mockVehicles[4].getPosition.mockReturnValue({ x: 300, y: 0, z: 0 });
      
      const culledVehicles = monitor.cullVehicles(mockVehicles, cameraPosition);
      
      expect(culledVehicles.size).toBeGreaterThan(0);
      expect(culledVehicles.has('vehicle_3')).toBe(true);
      expect(culledVehicles.has('vehicle_4')).toBe(true);
    });

    it('should not cull when culling is disabled', () => {
      const settings = monitor.getSettings();
      settings.enableCulling = false;
      monitor.updateSettings(settings);
      
      const cameraPosition = { x: 0, y: 0, z: 0 };
      const culledVehicles = monitor.cullVehicles(mockVehicles, cameraPosition);
      
      expect(culledVehicles.size).toBe(0);
    });
  });

  describe('LOD System', () => {
    it('should return appropriate LOD level based on distance', () => {
      const cameraPosition = { x: 0, y: 0, z: 0 };
      
      // Close vehicle
      mockVehicles[0].getPosition.mockReturnValue({ x: 5, y: 0, z: 0 });
      const closeLOD = monitor.getLODLevel(mockVehicles[0], cameraPosition);
      
      // Far vehicle
      mockVehicles[1].getPosition.mockReturnValue({ x: 80, y: 0, z: 0 });
      const farLOD = monitor.getLODLevel(mockVehicles[1], cameraPosition);
      
      expect(closeLOD).toBeLessThan(farLOD);
    });

    it('should return 0 when LOD is disabled', () => {
      const settings = monitor.getSettings();
      settings.enableLOD = false;
      monitor.updateSettings(settings);
      
      const cameraPosition = { x: 0, y: 0, z: 0 };
      const lodLevel = monitor.getLODLevel(mockVehicles[0], cameraPosition);
      
      expect(lodLevel).toBe(0);
    });
  });

  describe('Performance Assessment', () => {
    it('should assess performance correctly', () => {
      // Simulate good performance
      monitor.startFrame();
      monitor.endFrame(); // Very fast frame
      
      expect(monitor.isPerformanceAcceptable()).toBe(true);
      expect(monitor.getPerformanceGrade()).toBe('excellent');
    });

    it('should detect poor performance', () => {
      // Simulate very poor performance with multiple slow frames
      for (let i = 0; i < 10; i++) {
        monitor.startFrame();
        
        // Simulate extremely slow frame (200ms = 5 FPS)
        const start = performance.now();
        while (performance.now() - start < 200) {
          // Busy wait
        }
        
        monitor.endFrame();
      }
      
      const grade = monitor.getPerformanceGrade();
      expect(['poor', 'fair']).toContain(grade); // Should be poor or fair
    });
  });

  describe('Adaptive Optimization', () => {
    it('should enable adaptive optimization', () => {
      const settings = monitor.getSettings();
      settings.adaptiveQuality = true;
      monitor.updateSettings(settings);
      
      expect(monitor.getSettings().adaptiveQuality).toBe(true);
    });

    it('should adjust settings based on performance', () => {
      const settings = monitor.getSettings();
      settings.adaptiveQuality = true;
      monitor.updateSettings(settings);
      
      // Simulate poor performance
      for (let i = 0; i < 10; i++) {
        monitor.startFrame();
        
        // Simulate slow frame (100ms = 10 FPS)
        const start = performance.now();
        while (performance.now() - start < 100) {
          // Busy wait
        }
        
        monitor.endFrame();
      }
      
      // Settings should have been adjusted for better performance
      const newSettings = monitor.getSettings();
      expect(newSettings.maxVehicleUpdatesPerFrame).toBeLessThanOrEqual(settings.maxVehicleUpdatesPerFrame);
    });
  });

  describe('Performance Callbacks', () => {
    it('should call performance callbacks', () => {
      const callback = jest.fn();
      monitor.onPerformanceUpdate(callback);
      
      monitor.startFrame();
      monitor.endFrame();
      
      expect(callback).toHaveBeenCalledWith(expect.objectContaining({
        frameRate: expect.any(Number),
        frameTime: expect.any(Number)
      }));
    });

    it('should remove performance callbacks', () => {
      const callback = jest.fn();
      monitor.onPerformanceUpdate(callback);
      monitor.removePerformanceCallback(callback);
      
      monitor.startFrame();
      monitor.endFrame();
      
      expect(callback).not.toHaveBeenCalled();
    });
  });

  describe('Performance Report', () => {
    it('should generate performance report', () => {
      monitor.startFrame();
      monitor.endFrame();
      
      const report = monitor.getPerformanceReport();
      
      expect(report).toHaveProperty('grade');
      expect(report).toHaveProperty('metrics');
      expect(report).toHaveProperty('recommendations');
      expect(Array.isArray(report.recommendations)).toBe(true);
    });

    it('should provide recommendations for poor performance', () => {
      // Simulate many vehicles
      monitor.updateVehicleCount(20);
      
      const report = monitor.getPerformanceReport();
      
      expect(report.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('Reset and Cleanup', () => {
    it('should reset performance history', () => {
      // Generate some history
      for (let i = 0; i < 5; i++) {
        monitor.startFrame();
        monitor.endFrame();
      }
      
      monitor.reset();
      
      const metrics = monitor.getMetrics();
      expect(metrics.frameRate).toBe(0);
      expect(metrics.frameTime).toBe(0);
    });
  });

  describe('Settings and Thresholds Management', () => {
    it('should update settings', () => {
      const newSettings: Partial<OptimizationSettings> = {
        maxVehicleUpdatesPerFrame: 8,
        targetFrameRate: 30
      };
      
      monitor.updateSettings(newSettings);
      
      const settings = monitor.getSettings();
      expect(settings.maxVehicleUpdatesPerFrame).toBe(8);
      expect(settings.targetFrameRate).toBe(30);
    });

    it('should update thresholds', () => {
      const newThresholds: Partial<PerformanceThresholds> = {
        minFrameRate: 25,
        cullDistance: 150
      };
      
      monitor.updateThresholds(newThresholds);
      
      const thresholds = monitor.getThresholds();
      expect(thresholds.minFrameRate).toBe(25);
      expect(thresholds.cullDistance).toBe(150);
    });
  });
});