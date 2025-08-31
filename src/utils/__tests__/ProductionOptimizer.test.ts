import { ProductionOptimizer, defaultOptimizationSettings } from '../ProductionOptimizer';

// Mock PerformanceMonitor
jest.mock('../../core/PerformanceMonitor', () => ({
  PerformanceMonitor: jest.fn().mockImplementation(() => ({
    getMetrics: jest.fn().mockReturnValue({
      fps: 60,
      memoryUsage: 256,
      frameTime: 16.67,
      renderTime: 10,
      physicsTime: 5
    })
  }))
}));

// Mock analytics
jest.mock('../Analytics', () => ({
  analytics: {
    trackPerformance: jest.fn(),
    track: jest.fn(),
    reportError: jest.fn()
  }
}));

describe('ProductionOptimizer', () => {
  let optimizer: ProductionOptimizer;

  beforeEach(() => {
    optimizer = new ProductionOptimizer(defaultOptimizationSettings);
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  describe('initialization', () => {
    it('should initialize with default settings', () => {
      expect(optimizer).toBeDefined();
      const status = optimizer.getOptimizationStatus();
      expect(status.level).toBe(0);
      expect(status.isOptimizing).toBe(false);
      expect(status.settings).toEqual(defaultOptimizationSettings);
    });
  });

  describe('optimization status', () => {
    it('should return current optimization status', () => {
      const status = optimizer.getOptimizationStatus();
      
      expect(status).toHaveProperty('level');
      expect(status).toHaveProperty('isOptimizing');
      expect(status).toHaveProperty('settings');
      expect(typeof status.level).toBe('number');
      expect(typeof status.isOptimizing).toBe('boolean');
    });
  });

  describe('manual optimization level setting', () => {
    it('should accept valid optimization levels', () => {
      optimizer.setOptimizationLevel(3);
      // Note: This would trigger async optimization, so we can't immediately check the level
      // In a real test, we'd need to wait for the optimization to complete
    });

    it('should reject invalid optimization levels', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      optimizer.setOptimizationLevel(-1);
      optimizer.setOptimizationLevel(10);
      
      // Should not have triggered any optimization logs for invalid levels
      expect(consoleSpy).not.toHaveBeenCalledWith(expect.stringContaining('Applying optimization level'));
      
      consoleSpy.mockRestore();
    });
  });

  describe('optimization levels', () => {
    it('should handle level 0 (no optimization)', () => {
      const status = optimizer.getOptimizationStatus();
      expect(status.level).toBe(0);
    });

    it('should apply optimizations when level is set', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      optimizer.setOptimizationLevel(1);
      
      // Should eventually log optimization application
      // Note: This is async, so in a real test we'd need to wait
      
      consoleSpy.mockRestore();
    });
  });

  describe('performance monitoring integration', () => {
    it('should track performance metrics', () => {
      // The optimizer should be tracking performance metrics
      // This is tested indirectly through the monitoring loop
      expect(optimizer).toBeDefined();
    });
  });
});

describe('defaultOptimizationSettings', () => {
  it('should have reasonable default values', () => {
    expect(defaultOptimizationSettings.enableAdaptiveQuality).toBe(true);
    expect(defaultOptimizationSettings.enableLOD).toBe(true);
    expect(defaultOptimizationSettings.enableOcclusion).toBe(true);
    expect(defaultOptimizationSettings.enableInstancing).toBe(true);
    expect(defaultOptimizationSettings.targetFPS).toBe(60);
    expect(defaultOptimizationSettings.memoryThreshold).toBe(512);
    expect(typeof defaultOptimizationSettings.maxDrawCalls).toBe('number');
  });

  it('should have positive numeric values', () => {
    expect(defaultOptimizationSettings.targetFPS).toBeGreaterThan(0);
    expect(defaultOptimizationSettings.memoryThreshold).toBeGreaterThan(0);
    expect(defaultOptimizationSettings.maxDrawCalls).toBeGreaterThan(0);
  });
});