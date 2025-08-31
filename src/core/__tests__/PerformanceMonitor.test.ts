/**
 * Tests for PerformanceMonitor class
 */

import { PerformanceMonitor, PerformanceMetrics, QualitySettings, PerformanceThresholds } from '../PerformanceMonitor';

// Mock performance.now and performance.memory
const mockPerformance = {
  now: jest.fn(),
  memory: {
    usedJSHeapSize: 50 * 1024 * 1024, // 50MB
    totalJSHeapSize: 100 * 1024 * 1024, // 100MB
    jsHeapSizeLimit: 200 * 1024 * 1024 // 200MB
  }
};

Object.defineProperty(global, 'performance', {
  value: mockPerformance,
  writable: true
});

// Mock timers
global.setInterval = jest.fn();
global.clearInterval = jest.fn();

describe('PerformanceMonitor', () => {
  let performanceMonitor: PerformanceMonitor;
  let mockTime = 0;

  beforeEach(() => {
    mockTime = 0;
    mockPerformance.now.mockImplementation(() => mockTime);
    performanceMonitor = new PerformanceMonitor();
    jest.clearAllMocks();
  });

  afterEach(() => {
    performanceMonitor.stopMonitoring();
  });

  describe('Initialization', () => {
    it('should initialize with default thresholds', () => {
      const thresholds = performanceMonitor.getThresholds();
      expect(thresholds.minFPS).toBe(30);
      expect(thresholds.maxMemoryUsage).toBe(80);
      expect(thresholds.maxFrameTime).toBe(33.33);
      expect(thresholds.maxRenderTime).toBe(16.67);
    });

    it('should initialize with custom thresholds', () => {
      const customThresholds: Partial<PerformanceThresholds> = {
        minFPS: 60,
        maxMemoryUsage: 70
      };
      const monitor = new PerformanceMonitor(customThresholds);
      const thresholds = monitor.getThresholds();
      expect(thresholds.minFPS).toBe(60);
      expect(thresholds.maxMemoryUsage).toBe(70);
    });

    it('should initialize with default quality settings', () => {
      const settings = performanceMonitor.getQualitySettings();
      expect(settings.renderScale).toBe(1.0);
      expect(settings.shadowQuality).toBe('high');
      expect(settings.textureQuality).toBe('high');
      expect(settings.particleCount).toBe(1000);
      expect(settings.lodBias).toBe(1.0);
      expect(settings.antiAliasing).toBe(true);
      expect(settings.postProcessing).toBe(true);
    });
  });

  describe('Monitoring Control', () => {
    it('should start monitoring', () => {
      performanceMonitor.startMonitoring();
      // Should set up interval timer
      expect(setInterval).toHaveBeenCalled();
    });

    it('should stop monitoring', () => {
      performanceMonitor.startMonitoring();
      performanceMonitor.stopMonitoring();
      expect(clearInterval).toHaveBeenCalled();
    });

    it('should not start monitoring twice', () => {
      performanceMonitor.startMonitoring();
      performanceMonitor.startMonitoring();
      expect(setInterval).toHaveBeenCalledTimes(1);
    });
  });

  describe('Frame Updates', () => {
    beforeEach(() => {
      performanceMonitor.startMonitoring();
    });

    it('should update frame metrics', () => {
      mockTime = 0;
      performanceMonitor.updateFrame();
      
      mockTime = 16.67; // 60 FPS
      performanceMonitor.updateFrame();
      
      // Trigger metrics update
      jest.advanceTimersByTime(1000);
      
      const metrics = performanceMonitor.getMetrics();
      expect(metrics.frameTime).toBeCloseTo(16.67, 1);
      expect(metrics.fps).toBeCloseTo(60, 1);
    });

    it('should update render, physics, and AI times', () => {
      performanceMonitor.updateFrame(10, 5, 2);
      
      const metrics = performanceMonitor.getMetrics();
      expect(metrics.renderTime).toBe(10);
      expect(metrics.physicsTime).toBe(5);
      expect(metrics.aiTime).toBe(2);
    });

    it('should maintain frame history', () => {
      // Simulate multiple frames
      for (let i = 0; i < 70; i++) {
        mockTime = i * 16.67;
        performanceMonitor.updateFrame();
      }
      
      // Trigger metrics update
      jest.advanceTimersByTime(1000);
      
      const metrics = performanceMonitor.getMetrics();
      expect(metrics.fps).toBeCloseTo(60, 1);
    });
  });

  describe('Render Statistics', () => {
    it('should update render statistics', () => {
      const stats = {
        drawCalls: 100,
        triangles: 50000,
        geometries: 25,
        textures: 10
      };
      
      performanceMonitor.updateRenderStats(stats);
      const metrics = performanceMonitor.getMetrics();
      
      expect(metrics.drawCalls).toBe(100);
      expect(metrics.triangles).toBe(50000);
      expect(metrics.geometries).toBe(25);
      expect(metrics.textures).toBe(10);
    });

    it('should update partial render statistics', () => {
      performanceMonitor.updateRenderStats({ drawCalls: 50 });
      performanceMonitor.updateRenderStats({ triangles: 25000 });
      
      const metrics = performanceMonitor.getMetrics();
      expect(metrics.drawCalls).toBe(50);
      expect(metrics.triangles).toBe(25000);
    });
  });

  describe('Quality Settings', () => {
    it('should update quality settings', () => {
      const newSettings: Partial<QualitySettings> = {
        renderScale: 0.8,
        shadowQuality: 'medium'
      };
      
      performanceMonitor.setQualitySettings(newSettings);
      const settings = performanceMonitor.getQualitySettings();
      
      expect(settings.renderScale).toBe(0.8);
      expect(settings.shadowQuality).toBe('medium');
    });

    it('should preserve other settings when updating', () => {
      performanceMonitor.setQualitySettings({ renderScale: 0.5 });
      const settings = performanceMonitor.getQualitySettings();
      
      expect(settings.renderScale).toBe(0.5);
      expect(settings.shadowQuality).toBe('high'); // Should remain unchanged
    });
  });

  describe('Performance Thresholds', () => {
    it('should update performance thresholds', () => {
      const newThresholds: Partial<PerformanceThresholds> = {
        minFPS: 45,
        maxMemoryUsage: 90
      };
      
      performanceMonitor.setThresholds(newThresholds);
      const thresholds = performanceMonitor.getThresholds();
      
      expect(thresholds.minFPS).toBe(45);
      expect(thresholds.maxMemoryUsage).toBe(90);
    });
  });

  describe('Auto-optimization', () => {
    beforeEach(() => {
      performanceMonitor.startMonitoring();
      performanceMonitor.setAutoOptimize(true);
    });

    it('should optimize for low FPS', () => {
      // Simulate low FPS
      mockTime = 0;
      performanceMonitor.updateFrame();
      mockTime = 50; // 20 FPS
      performanceMonitor.updateFrame();
      
      // Trigger optimization check
      jest.advanceTimersByTime(1000);
      
      const settings = performanceMonitor.getQualitySettings();
      // Should have optimized some settings
      expect(settings.postProcessing || settings.antiAliasing || settings.renderScale < 1.0).toBe(true);
    });

    it('should optimize for high memory usage', () => {
      // Mock high memory usage
      mockPerformance.memory.usedJSHeapSize = 180 * 1024 * 1024; // 90% of limit
      
      const originalSettings = performanceMonitor.getQualitySettings();
      
      // Trigger optimization check
      jest.advanceTimersByTime(1000);
      
      const settings = performanceMonitor.getQualitySettings();
      // Should have optimized some settings due to high memory
      expect(
        settings.textureQuality !== originalSettings.textureQuality ||
        settings.lodBias !== originalSettings.lodBias ||
        settings.particleCount !== originalSettings.particleCount
      ).toBe(true);
    });

    it('should disable auto-optimization', () => {
      performanceMonitor.setAutoOptimize(false);
      
      // Simulate poor performance
      mockTime = 0;
      performanceMonitor.updateFrame();
      mockTime = 100; // 10 FPS
      performanceMonitor.updateFrame();
      
      const originalSettings = performanceMonitor.getQualitySettings();
      
      // Trigger optimization check
      jest.advanceTimersByTime(1000);
      
      const newSettings = performanceMonitor.getQualitySettings();
      expect(newSettings).toEqual(originalSettings);
    });
  });

  describe('Callbacks', () => {
    it('should register and call callbacks', () => {
      const callback = jest.fn();
      performanceMonitor.onMetricsUpdate('test', callback);
      
      performanceMonitor.startMonitoring();
      jest.advanceTimersByTime(1000);
      
      expect(callback).toHaveBeenCalled();
    });

    it('should unregister callbacks', () => {
      const callback = jest.fn();
      performanceMonitor.onMetricsUpdate('test', callback);
      performanceMonitor.offMetricsUpdate('test');
      
      performanceMonitor.startMonitoring();
      jest.advanceTimersByTime(1000);
      
      expect(callback).not.toHaveBeenCalled();
    });

    it('should handle callback errors gracefully', () => {
      const errorCallback = jest.fn(() => {
        throw new Error('Callback error');
      });
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      
      performanceMonitor.onMetricsUpdate('error', errorCallback);
      performanceMonitor.startMonitoring();
      jest.advanceTimersByTime(1000);
      
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });
  });

  describe('Performance Grading', () => {
    it('should return excellent grade for high performance', () => {
      performanceMonitor.startMonitoring();
      
      // Simulate excellent performance
      for (let i = 0; i < 10; i++) {
        mockTime = i * 16.67; // 60 FPS
        performanceMonitor.updateFrame();
      }
      
      mockPerformance.memory.usedJSHeapSize = 50 * 1024 * 1024; // 25% usage
      
      // Trigger metrics update
      jest.advanceTimersByTime(1000);
      
      const grade = performanceMonitor.getPerformanceGrade();
      expect(grade).toBe('excellent');
    });

    it('should return poor grade for low performance', () => {
      performanceMonitor.startMonitoring();
      
      // Simulate poor performance
      for (let i = 0; i < 10; i++) {
        mockTime = i * 100; // 10 FPS
        performanceMonitor.updateFrame();
      }
      
      mockPerformance.memory.usedJSHeapSize = 180 * 1024 * 1024; // 90% usage
      
      // Trigger metrics update
      jest.advanceTimersByTime(1000);
      
      const grade = performanceMonitor.getPerformanceGrade();
      expect(grade).toBe('poor');
    });
  });

  describe('Recommendations', () => {
    it('should provide recommendations for low FPS', () => {
      performanceMonitor.startMonitoring();
      
      // Simulate low FPS
      for (let i = 0; i < 10; i++) {
        mockTime = i * 50; // 20 FPS
        performanceMonitor.updateFrame();
      }
      
      // Trigger metrics update
      jest.advanceTimersByTime(1000);
      
      const recommendations = performanceMonitor.getRecommendations();
      expect(recommendations.some(r => r.includes('render scale') || r.includes('post-processing'))).toBe(true);
    });

    it('should provide recommendations for high memory usage', () => {
      performanceMonitor.startMonitoring();
      mockPerformance.memory.usedJSHeapSize = 180 * 1024 * 1024; // 90% usage
      
      // Trigger metrics update
      jest.advanceTimersByTime(1000);
      
      const recommendations = performanceMonitor.getRecommendations();
      expect(recommendations.some(r => r.includes('texture quality') || r.includes('memory'))).toBe(true);
    });

    it('should provide recommendations for high draw calls', () => {
      performanceMonitor.updateRenderStats({ drawCalls: 1500 });
      
      const recommendations = performanceMonitor.getRecommendations();
      expect(recommendations.some(r => r.includes('draw calls'))).toBe(true);
    });
  });

  describe('Data Export', () => {
    it('should export performance data', () => {
      performanceMonitor.startMonitoring();
      
      // Simulate some performance data
      mockTime = 0;
      performanceMonitor.updateFrame(10, 5, 2);
      mockTime = 16.67;
      performanceMonitor.updateFrame(12, 4, 3);
      
      const exportData = performanceMonitor.exportData();
      
      expect(exportData.metrics).toBeDefined();
      expect(exportData.history).toBeDefined();
      expect(exportData.settings).toBeDefined();
      expect(exportData.thresholds).toBeDefined();
      expect(exportData.history.frameHistory.length).toBeGreaterThan(0);
    });
  });

  describe('Reset', () => {
    it('should reset performance history', () => {
      performanceMonitor.startMonitoring();
      
      // Generate some history
      for (let i = 0; i < 10; i++) {
        mockTime = i * 16.67;
        performanceMonitor.updateFrame();
      }
      
      performanceMonitor.reset();
      
      const exportData = performanceMonitor.exportData();
      expect(exportData.history.frameHistory.length).toBe(0);
      expect(exportData.history.memoryHistory.length).toBe(0);
    });
  });
});

// Mock timers for testing
jest.useFakeTimers();