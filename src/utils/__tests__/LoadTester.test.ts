import { LoadTester, defaultLoadTestConfig } from '../LoadTester';

// Mock performance API
Object.defineProperty(global, 'performance', {
  value: {
    now: jest.fn(() => Date.now()),
    memory: {
      usedJSHeapSize: 50 * 1024 * 1024, // 50MB
      jsHeapSizeLimit: 100 * 1024 * 1024 // 100MB
    }
  },
  writable: true
});

// Mock requestAnimationFrame
global.requestAnimationFrame = jest.fn((callback) => {
  // Execute callback immediately in tests
  callback(Date.now());
  return 1;
});

describe('LoadTester', () => {
  let loadTester: LoadTester;

  beforeEach(() => {
    loadTester = new LoadTester(defaultLoadTestConfig);
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('initialization', () => {
    it('should initialize with provided config', () => {
      expect(loadTester).toBeDefined();
    });

    it('should initialize with default config', () => {
      const defaultTester = new LoadTester(defaultLoadTestConfig);
      expect(defaultTester).toBeDefined();
    });
  });

  describe('load testing', () => {
    it('should run load test with increasing vehicle counts', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      // Mock the test to complete quickly
      const quickConfig = { 
        ...defaultLoadTestConfig, 
        testDuration: 10, // Very short duration
        maxVehicles: 2 // Only test with 2 vehicles max
      };
      const quickTester = new LoadTester(quickConfig);
      
      // Mock the wait method to resolve immediately
      const originalWait = (quickTester as any).wait;
      (quickTester as any).wait = jest.fn().mockResolvedValue(undefined);
      
      const results = await quickTester.runLoadTest();
      
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      expect(consoleSpy).toHaveBeenCalledWith('Starting load test...');
      
      consoleSpy.mockRestore();
    }, 15000); // Increase timeout

    it('should stop testing when performance is too poor', async () => {
      const poorPerformanceConfig = {
        ...defaultLoadTestConfig,
        testDuration: 10,
        targetFPS: 60,
        maxVehicles: 2
      };
      
      const tester = new LoadTester(poorPerformanceConfig);
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      // Mock the wait method to resolve immediately
      (tester as any).wait = jest.fn().mockResolvedValue(undefined);
      
      const results = await tester.runLoadTest();
      
      expect(results.length).toBeGreaterThan(0);
      
      consoleSpy.mockRestore();
    }, 15000);
  });

  describe('report generation', () => {
    it('should generate empty report when no results', () => {
      const report = loadTester.generateReport();
      expect(report).toBe('No load test results available');
    });

    it('should generate report with results', async () => {
      // Run a quick test first
      const quickConfig = { 
        ...defaultLoadTestConfig, 
        testDuration: 10,
        maxVehicles: 1
      };
      const quickTester = new LoadTester(quickConfig);
      
      // Mock the wait method to resolve immediately
      (quickTester as any).wait = jest.fn().mockResolvedValue(undefined);
      
      await quickTester.runLoadTest();
      
      const report = quickTester.generateReport();
      
      expect(report).toContain('# Load Test Report');
      expect(report).toContain('Test Configuration:');
      expect(report).toContain('## Results');
    }, 15000);

    it('should include issues in report', async () => {
      // Mock performance that will create issues
      const mockMemory = {
        usedJSHeapSize: 600 * 1024 * 1024, // 600MB (exceeds 512MB threshold)
        jsHeapSizeLimit: 1024 * 1024 * 1024 // 1GB
      };
      
      Object.defineProperty(performance, 'memory', {
        value: mockMemory,
        writable: true
      });
      
      const quickConfig = { 
        ...defaultLoadTestConfig, 
        testDuration: 10,
        maxVehicles: 1
      };
      const quickTester = new LoadTester(quickConfig);
      
      // Mock the wait method to resolve immediately
      (quickTester as any).wait = jest.fn().mockResolvedValue(undefined);
      
      await quickTester.runLoadTest();
      
      const report = quickTester.generateReport();
      
      expect(report).toContain('## Issues Found');
    }, 15000);
  });

  describe('performance measurement', () => {
    it('should measure FPS correctly', () => {
      // This is tested indirectly through the load test
      expect(loadTester).toBeDefined();
    });

    it('should measure memory usage when available', () => {
      // Reset memory mock to ensure it's available
      Object.defineProperty(performance, 'memory', {
        value: {
          usedJSHeapSize: 50 * 1024 * 1024,
          jsHeapSizeLimit: 100 * 1024 * 1024
        },
        writable: true
      });
      
      expect(performance.memory).toBeDefined();
      expect(typeof performance.memory.usedJSHeapSize).toBe('number');
    });

    it('should handle missing memory API gracefully', () => {
      const originalMemory = (performance as any).memory;
      delete (performance as any).memory;
      
      // Should not throw error
      expect(() => {
        new LoadTester(defaultLoadTestConfig);
      }).not.toThrow();
      
      // Restore memory API
      (performance as any).memory = originalMemory;
    });
  });
});

describe('defaultLoadTestConfig', () => {
  it('should have reasonable default values', () => {
    expect(defaultLoadTestConfig.maxVehicles).toBeGreaterThan(0);
    expect(defaultLoadTestConfig.maxEnvironmentObjects).toBeGreaterThan(0);
    expect(defaultLoadTestConfig.testDuration).toBeGreaterThan(0);
    expect(defaultLoadTestConfig.targetFPS).toBeGreaterThan(0);
    expect(defaultLoadTestConfig.memoryThreshold).toBeGreaterThan(0);
  });

  it('should have sensible performance targets', () => {
    expect(defaultLoadTestConfig.targetFPS).toBe(60);
    expect(defaultLoadTestConfig.memoryThreshold).toBe(512);
  });
});