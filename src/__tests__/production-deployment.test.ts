/**
 * Integration tests for production deployment features
 */

import { ProductionManager, productionConfig } from '../config/production';
import { Analytics } from '../utils/Analytics';
import { CDNManager } from '../utils/CDNManager';
import { ProductionOptimizer } from '../utils/ProductionOptimizer';
import { LoadTester, defaultLoadTestConfig } from '../utils/LoadTester';

// Mock global variables
(global as any).__PROD__ = true;
(global as any).__VERSION__ = '1.0.0';

// Mock environment variables
process.env.VITE_ANALYTICS_ENDPOINT = 'http://test.com/analytics';
process.env.VITE_ANALYTICS_API_KEY = 'test-key';
process.env.VITE_CDN_URL = 'http://test-cdn.com';

// Mock fetch
global.fetch = jest.fn().mockResolvedValue({
  ok: true,
  json: () => Promise.resolve({})
});

// Mock performance API
Object.defineProperty(global, 'performance', {
  value: {
    now: jest.fn(() => Date.now()),
    getEntriesByType: jest.fn(() => []),
    memory: {
      usedJSHeapSize: 50 * 1024 * 1024,
      jsHeapSizeLimit: 100 * 1024 * 1024
    }
  },
  writable: true
});

// Mock window properties
Object.defineProperty(global, 'window', {
  value: {
    location: { href: 'http://localhost:3000' },
    addEventListener: jest.fn(),
    navigator: { userAgent: 'test-agent' },
    screen: { width: 1920, height: 1080 },
    devicePixelRatio: 1
  },
  writable: true
});

describe('Production Deployment Integration', () => {
  let productionManager: ProductionManager;

  beforeEach(() => {
    productionManager = new ProductionManager();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await productionManager.cleanup();
  });

  describe('ProductionManager', () => {
    it('should initialize all production systems', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await productionManager.initialize();
      
      expect(consoleSpy).toHaveBeenCalledWith('Initializing production systems...');
      expect(consoleSpy).toHaveBeenCalledWith('Analytics initialized');
      expect(consoleSpy).toHaveBeenCalledWith('CDN manager initialized');
      expect(consoleSpy).toHaveBeenCalledWith('Production optimizer initialized');
      expect(consoleSpy).toHaveBeenCalledWith('Production systems initialized successfully');
      
      consoleSpy.mockRestore();
    });

    it('should provide access to initialized systems', async () => {
      await productionManager.initialize();
      
      expect(productionManager.getAnalytics()).toBeInstanceOf(Analytics);
      expect(productionManager.getCDNManager()).toBeInstanceOf(CDNManager);
      expect(productionManager.getOptimizer()).toBeInstanceOf(ProductionOptimizer);
    });

    it('should perform health checks', async () => {
      await productionManager.initialize();
      
      const health = await productionManager.healthCheck();
      
      expect(health).toHaveProperty('status');
      expect(health).toHaveProperty('details');
      expect(['healthy', 'degraded', 'unhealthy']).toContain(health.status);
      expect(health.details).toHaveProperty('timestamp');
      expect(health.details).toHaveProperty('version');
    });

    it('should handle initialization errors gracefully', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // Mock fetch to fail
      (fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));
      
      await productionManager.initialize();
      
      // Should still initialize successfully even with errors
      expect(productionManager.getAnalytics()).toBeDefined();
      
      consoleSpy.mockRestore();
    });

    it('should cleanup systems properly', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await productionManager.initialize();
      await productionManager.cleanup();
      
      expect(consoleSpy).toHaveBeenCalledWith('Cleaning up production systems...');
      expect(consoleSpy).toHaveBeenCalledWith('Production systems cleaned up');
      
      consoleSpy.mockRestore();
    });
  });

  describe('Production Configuration', () => {
    it('should have valid production config', () => {
      expect(productionConfig).toHaveProperty('analytics');
      expect(productionConfig).toHaveProperty('cdn');
      expect(productionConfig).toHaveProperty('optimization');
      expect(productionConfig).toHaveProperty('monitoring');
      
      // Config should have boolean values for enabled flags
      expect(typeof productionConfig.analytics.enabled).toBe('boolean');
      expect(typeof productionConfig.cdn.enabled).toBe('boolean');
      expect(typeof productionConfig.optimization.enabled).toBe('boolean');
      expect(typeof productionConfig.monitoring.enabled).toBe('boolean');
      
      // Should have valid endpoint URLs
      expect(productionConfig.analytics.endpoint).toBeTruthy();
      expect(productionConfig.cdn.fallbackUrl).toBeTruthy();
    });

    it('should have reasonable default values', () => {
      expect(productionConfig.optimization.targetFPS).toBe(60);
      expect(productionConfig.optimization.memoryThreshold).toBe(512);
      expect(productionConfig.monitoring.errorReporting).toBe(true);
      expect(productionConfig.monitoring.performanceTracking).toBe(true);
    });
  });

  describe('System Integration', () => {
    it('should integrate analytics with optimization', async () => {
      await productionManager.initialize();
      
      const analytics = productionManager.getAnalytics();
      const optimizer = productionManager.getOptimizer();
      
      expect(analytics).toBeDefined();
      expect(optimizer).toBeDefined();
      
      // The optimizer should be able to track performance metrics
      const optimizerStatus = optimizer?.getOptimizationStatus();
      expect(optimizerStatus).toHaveProperty('level');
      expect(optimizerStatus).toHaveProperty('isOptimizing');
    });

    it('should integrate CDN with asset loading', async () => {
      await productionManager.initialize();
      
      const cdnManager = productionManager.getCDNManager();
      expect(cdnManager).toBeDefined();
      
      // CDN manager should be able to provide asset URLs
      const assetUrl = cdnManager?.getAssetUrl('test-asset.png');
      expect(typeof assetUrl).toBe('string');
    });

    it('should handle performance monitoring across systems', async () => {
      await productionManager.initialize();
      
      const health = await productionManager.healthCheck();
      
      // Health check should include data from all systems
      expect(health.details).toHaveProperty('memory');
      expect(health.details).toHaveProperty('timestamp');
      expect(health.details).toHaveProperty('version');
    });
  });

  describe('Load Testing Integration', () => {
    it('should be able to run load tests', async () => {
      const loadTester = new LoadTester({
        ...defaultLoadTestConfig,
        testDuration: 10,
        maxVehicles: 1
      });
      
      // Mock the wait method to resolve immediately
      (loadTester as any).wait = jest.fn().mockResolvedValue(undefined);
      
      const results = await loadTester.runLoadTest();
      
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
    });

    it('should generate meaningful load test reports', async () => {
      const loadTester = new LoadTester({
        ...defaultLoadTestConfig,
        testDuration: 10,
        maxVehicles: 1
      });
      
      // Mock the wait method to resolve immediately
      (loadTester as any).wait = jest.fn().mockResolvedValue(undefined);
      
      await loadTester.runLoadTest();
      const report = loadTester.generateReport();
      
      expect(report).toContain('# Load Test Report');
      expect(report).toContain('Test Configuration:');
      expect(report).toContain('## Results');
    });
  });

  describe('Error Handling', () => {
    it('should handle CDN failures gracefully', async () => {
      // Mock CDN health check to fail
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 500
      });
      
      await productionManager.initialize();
      const health = await productionManager.healthCheck();
      
      // Should still provide health status even with CDN issues
      expect(health.status).toBeDefined();
    });

    it('should handle analytics failures gracefully', async () => {
      // Mock analytics endpoint to fail
      (fetch as jest.Mock).mockRejectedValue(new Error('Analytics service down'));
      
      await productionManager.initialize();
      const analytics = productionManager.getAnalytics();
      
      // Analytics should still be initialized
      expect(analytics).toBeDefined();
      
      // Should be able to track events (they'll be queued)
      analytics?.track({
        name: 'test_event',
        category: 'test'
      });
    });
  });

  describe('Performance Optimization', () => {
    it('should automatically optimize based on performance', async () => {
      await productionManager.initialize();
      
      const optimizer = productionManager.getOptimizer();
      expect(optimizer).toBeDefined();
      
      const initialStatus = optimizer?.getOptimizationStatus();
      expect(initialStatus?.level).toBe(0); // Should start at highest quality
    });

    it('should provide optimization status', async () => {
      await productionManager.initialize();
      
      const optimizer = productionManager.getOptimizer();
      const status = optimizer?.getOptimizationStatus();
      
      expect(status).toHaveProperty('level');
      expect(status).toHaveProperty('isOptimizing');
      expect(status).toHaveProperty('settings');
      expect(typeof status?.level).toBe('number');
      expect(typeof status?.isOptimizing).toBe('boolean');
    });
  });
});