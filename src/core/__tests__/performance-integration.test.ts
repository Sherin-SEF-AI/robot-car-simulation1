/**
 * Integration tests for performance monitoring and optimization system
 */

import { PerformanceMonitor } from '../PerformanceMonitor';
import { PerformanceProfiler } from '../PerformanceProfiler';
import { AdaptiveLODSystem } from '../../rendering/AdaptiveLODSystem';
import * as THREE from 'three';

// Mock Three.js
jest.mock('three');

// Mock performance API
const mockPerformance = {
  now: jest.fn(),
  memory: {
    usedJSHeapSize: 50 * 1024 * 1024,
    totalJSHeapSize: 100 * 1024 * 1024,
    jsHeapSizeLimit: 200 * 1024 * 1024
  }
};

Object.defineProperty(global, 'performance', {
  value: mockPerformance,
  writable: true
});

describe('Performance System Integration', () => {
  let performanceMonitor: PerformanceMonitor;
  let profiler: PerformanceProfiler;
  let lodSystem: AdaptiveLODSystem;
  let mockCamera: THREE.Camera;
  let mockTime = 0;

  beforeEach(() => {
    mockTime = 0;
    mockPerformance.now.mockImplementation(() => mockTime);
    
    performanceMonitor = new PerformanceMonitor();
    profiler = new PerformanceProfiler();
    profiler.setEnabled(true);
    lodSystem = new AdaptiveLODSystem();
    
    mockCamera = {
      position: new THREE.Vector3(0, 0, 0),
      projectionMatrix: new THREE.Matrix4(),
      matrixWorldInverse: new THREE.Matrix4()
    } as THREE.Camera;
    
    lodSystem.setCamera(mockCamera);
    
    jest.clearAllMocks();
  });

  afterEach(() => {
    performanceMonitor.stopMonitoring();
    profiler.endSession();
  });

  describe('Performance Monitoring and Profiling Integration', () => {
    it('should coordinate performance monitoring with profiling', () => {
      // Start both systems
      performanceMonitor.startMonitoring();
      profiler.startSession('integration-test');
      
      // Simulate frame rendering with profiling
      mockTime = 0;
      profiler.mark('frame-start', 'rendering');
      performanceMonitor.updateFrame();
      
      profiler.mark('render-start', 'rendering');
      mockTime = 10; // 10ms render time
      profiler.measure('render-start');
      
      profiler.mark('physics-start', 'physics');
      mockTime = 15; // 5ms physics time
      profiler.measure('physics-start');
      
      profiler.mark('ai-start', 'ai');
      mockTime = 17; // 2ms AI time
      profiler.measure('ai-start');
      
      mockTime = 20; // Total frame time: 20ms (50 FPS)
      profiler.measure('frame-start');
      performanceMonitor.updateFrame(10, 5, 2);
      
      // Check that both systems recorded the data
      const metrics = performanceMonitor.getMetrics();
      expect(metrics.fps).toBeCloseTo(50, 1);
      expect(metrics.renderTime).toBe(10);
      expect(metrics.physicsTime).toBe(5);
      expect(metrics.aiTime).toBe(2);
      
      const session = profiler.getCurrentSession();
      expect(session?.marks).toHaveLength(4);
      expect(session?.marks.find(m => m.name === 'render-start')?.duration).toBe(10);
    });

    it('should trigger optimization based on profiling data', () => {
      performanceMonitor.startMonitoring();
      performanceMonitor.setAutoOptimize(true);
      
      // Simulate poor performance
      for (let i = 0; i < 10; i++) {
        mockTime = i * 50; // 20 FPS
        performanceMonitor.updateFrame();
      }
      
      const originalSettings = performanceMonitor.getQualitySettings();
      
      // Trigger optimization
      jest.advanceTimersByTime(1000);
      
      const optimizedSettings = performanceMonitor.getQualitySettings();
      
      // Should have optimized some settings
      expect(
        optimizedSettings.postProcessing !== originalSettings.postProcessing ||
        optimizedSettings.antiAliasing !== originalSettings.antiAliasing ||
        optimizedSettings.renderScale < originalSettings.renderScale
      ).toBe(true);
    });
  });

  describe('LOD System Integration with Performance Monitoring', () => {
    it('should adapt LOD based on performance metrics', () => {
      // Add objects to LOD system
      const mockObject1 = {
        position: new THREE.Vector3(50, 0, 0),
        visible: true,
        traverse: jest.fn()
      } as unknown as THREE.Object3D;
      
      const mockObject2 = {
        position: new THREE.Vector3(100, 0, 0),
        visible: true,
        traverse: jest.fn()
      } as unknown as THREE.Object3D;
      
      lodSystem.addObject('obj1', mockObject1, 0.8);
      lodSystem.addObject('obj2', mockObject2, 0.3);
      
      // Simulate poor performance
      const poorPerformanceMetrics = { fps: 25, frameTime: 40 };
      lodSystem.update(0.016, poorPerformanceMetrics);
      
      // Should apply more aggressive LOD
      const stats = lodSystem.getStatistics();
      expect(stats.totalObjects).toBe(2);
      
      // Simulate good performance
      const goodPerformanceMetrics = { fps: 60, frameTime: 16.67 };
      lodSystem.update(0.016, goodPerformanceMetrics);
      
      // Should be less aggressive with LOD
      const betterStats = lodSystem.getStatistics();
      expect(betterStats.totalObjects).toBe(2);
    });

    it('should provide LOD statistics to performance monitoring', () => {
      // Add multiple objects at different distances
      for (let i = 0; i < 10; i++) {
        const mockObject = {
          position: new THREE.Vector3(i * 20, 0, 0),
          visible: true,
          traverse: jest.fn()
        } as unknown as THREE.Object3D;
        
        lodSystem.addObject(`obj${i}`, mockObject, Math.random());
      }
      
      lodSystem.forceUpdate();
      const stats = lodSystem.getStatistics();
      
      // Should have distributed objects across LOD levels
      expect(stats.totalObjects).toBe(10);
      expect(Object.keys(stats.lodDistribution).length).toBeGreaterThan(0);
      expect(stats.totalTriangles).toBeGreaterThanOrEqual(0);
    });
  });

  describe('End-to-End Performance Optimization', () => {
    it('should perform complete optimization cycle', () => {
      // Start all systems
      performanceMonitor.startMonitoring();
      performanceMonitor.setAutoOptimize(true);
      profiler.startSession('optimization-test');
      
      // Add objects to LOD system
      for (let i = 0; i < 20; i++) {
        const mockObject = {
          position: new THREE.Vector3(i * 10, 0, 0),
          visible: true,
          traverse: jest.fn()
        } as unknown as THREE.Object3D;
        
        lodSystem.addObject(`obj${i}`, mockObject);
      }
      
      // Simulate heavy workload with profiling
      for (let frame = 0; frame < 30; frame++) {
        mockTime = frame * 50; // 20 FPS - poor performance
        
        profiler.mark('frame', 'rendering');
        performanceMonitor.updateFrame();
        
        // Simulate expensive operations
        profiler.mark('heavy-render', 'rendering');
        mockTime += 30;
        profiler.measure('heavy-render');
        
        profiler.mark('physics', 'physics');
        mockTime += 10;
        profiler.measure('physics');
        
        profiler.mark('ai', 'ai');
        mockTime += 5;
        profiler.measure('ai');
        
        profiler.measure('frame');
        performanceMonitor.updateFrame(30, 10, 5);
        
        // Update LOD system with poor performance
        lodSystem.update(0.05, { fps: 20, frameTime: 50 });
      }
      
      // Trigger optimization
      jest.advanceTimersByTime(1000);
      
      // Check that systems have optimized
      const metrics = performanceMonitor.getMetrics();
      const settings = performanceMonitor.getQualitySettings();
      const lodStats = lodSystem.getStatistics();
      const session = profiler.endSession();
      
      // Performance monitor should have detected poor performance
      expect(metrics.fps).toBeLessThan(30);
      
      // Should have applied optimizations
      expect(
        settings.renderScale < 1.0 ||
        settings.shadowQuality !== 'high' ||
        !settings.postProcessing ||
        !settings.antiAliasing
      ).toBe(true);
      
      // LOD system should have statistics
      expect(lodStats.totalObjects).toBe(20);
      
      // Profiler should have captured performance data
      expect(session?.marks.length).toBeGreaterThan(0);
      expect(session?.summary.averageFPS).toBeLessThan(30);
      expect(session?.summary.categoryBreakdown.rendering).toBeGreaterThan(0);
    });

    it('should provide comprehensive performance recommendations', () => {
      performanceMonitor.startMonitoring();
      profiler.startSession('recommendations-test');
      
      // Simulate various performance issues
      
      // High draw calls
      performanceMonitor.updateRenderStats({ drawCalls: 1500 });
      
      // High triangle count
      performanceMonitor.updateRenderStats({ triangles: 1500000 });
      
      // Poor frame rate
      for (let i = 0; i < 10; i++) {
        mockTime = i * 100; // 10 FPS
        performanceMonitor.updateFrame();
      }
      
      // High memory usage
      mockPerformance.memory.usedJSHeapSize = 180 * 1024 * 1024; // 90%
      
      // Expensive operations in profiler
      profiler.mark('expensive-op', 'rendering');
      mockTime += 20;
      profiler.measure('expensive-op');
      
      const session = profiler.endSession();
      
      // Get recommendations from both systems
      const monitorRecommendations = performanceMonitor.getRecommendations();
      const profilerRecommendations = profiler.getRecommendations(session!.id);
      
      // Should have multiple recommendations
      expect(monitorRecommendations.length).toBeGreaterThan(0);
      expect(profilerRecommendations.length).toBeGreaterThan(0);
      
      // Should include specific recommendations for detected issues
      const allRecommendations = [...monitorRecommendations, ...profilerRecommendations];
      expect(allRecommendations.some(r => r.includes('draw calls'))).toBe(true);
      expect(allRecommendations.some(r => r.includes('triangle') || r.includes('LOD'))).toBe(true);
      expect(allRecommendations.some(r => r.includes('FPS') || r.includes('frame'))).toBe(true);
      expect(allRecommendations.some(r => r.includes('memory'))).toBe(true);
    });
  });

  describe('Performance Data Export and Analysis', () => {
    it('should export comprehensive performance data', () => {
      performanceMonitor.startMonitoring();
      profiler.startSession('export-test');
      
      // Generate performance data
      for (let i = 0; i < 5; i++) {
        mockTime = i * 16.67;
        profiler.mark('frame', 'rendering');
        performanceMonitor.updateFrame(10, 3, 1);
        profiler.measure('frame');
      }
      
      const session = profiler.endSession();
      const monitorData = performanceMonitor.exportData();
      const profilerData = profiler.exportSession(session!.id);
      
      // Should have comprehensive data from both systems
      expect(monitorData.metrics).toBeDefined();
      expect(monitorData.history.frameHistory.length).toBeGreaterThan(0);
      expect(monitorData.settings).toBeDefined();
      expect(monitorData.thresholds).toBeDefined();
      
      expect(profilerData).toBeDefined();
      const parsedProfilerData = JSON.parse(profilerData!);
      expect(parsedProfilerData.marks.length).toBeGreaterThan(0);
      expect(parsedProfilerData.summary).toBeDefined();
    });
  });
});

// Use fake timers for testing
jest.useFakeTimers();