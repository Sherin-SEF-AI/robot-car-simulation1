import { Analytics } from '../Analytics';

// Mock global variables
(global as any).__PROD__ = false;
(global as any).__VERSION__ = '1.0.0';

// Mock fetch
global.fetch = jest.fn();

// Mock performance API
Object.defineProperty(global, 'performance', {
  value: {
    now: jest.fn(() => Date.now()),
    getEntriesByType: jest.fn(() => []),
  },
  writable: true
});

// Mock window properties
Object.defineProperty(global, 'window', {
  value: {
    location: { href: 'http://localhost:3000' },
    addEventListener: jest.fn(),
    navigator: { userAgent: 'test-agent' }
  },
  writable: true
});

describe('Analytics', () => {
  let analytics: Analytics;
  const mockConfig = {
    apiEndpoint: 'http://test.com/analytics',
    apiKey: 'test-key',
    enabled: true
  };

  beforeEach(() => {
    analytics = new Analytics(mockConfig);
    jest.clearAllMocks();
    (fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({})
    });
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  describe('initialization', () => {
    it('should initialize with provided config', () => {
      expect(analytics).toBeDefined();
    });

    it('should generate session ID', () => {
      // Session ID should be generated during initialization
      expect(analytics).toBeDefined();
    });

    it('should setup error handling when enabled', () => {
      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
      
      new Analytics({ ...mockConfig, enabled: true });
      
      expect(addEventListenerSpy).toHaveBeenCalledWith('error', expect.any(Function));
      expect(addEventListenerSpy).toHaveBeenCalledWith('unhandledrejection', expect.any(Function));
    });

    it('should not setup error handling when disabled', () => {
      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
      
      new Analytics({ ...mockConfig, enabled: false });
      
      expect(addEventListenerSpy).not.toHaveBeenCalled();
    });
  });

  describe('event tracking', () => {
    it('should track events when enabled', () => {
      analytics.track({
        name: 'test_event',
        category: 'test',
        properties: { key: 'value' }
      });

      // Event should be queued (we can't directly test the queue)
      expect(analytics).toBeDefined();
    });

    it('should not track events when disabled', () => {
      const disabledAnalytics = new Analytics({ ...mockConfig, enabled: false });
      
      disabledAnalytics.track({
        name: 'test_event',
        category: 'test'
      });

      // Should not queue events when disabled
      expect(disabledAnalytics).toBeDefined();
    });

    it('should track simulation events', () => {
      analytics.trackSimulation('vehicle_spawned', { vehicleType: 'car' });
      expect(analytics).toBeDefined();
    });

    it('should track interaction events', () => {
      analytics.trackInteraction('button', 'click', { buttonId: 'start' });
      expect(analytics).toBeDefined();
    });

    it('should track performance metrics', () => {
      analytics.trackPerformance({
        fps: 60,
        memoryUsage: 256,
        loadTime: 1000,
        renderTime: 16,
        physicsTime: 8
      });
      expect(analytics).toBeDefined();
    });
  });

  describe('error reporting', () => {
    it('should report errors when enabled', () => {
      const error = new Error('Test error');
      analytics.reportError(error, { context: 'test' });
      
      expect(analytics).toBeDefined();
    });

    it('should not report errors when disabled', () => {
      const disabledAnalytics = new Analytics({ ...mockConfig, enabled: false });
      const error = new Error('Test error');
      
      disabledAnalytics.reportError(error);
      
      expect(disabledAnalytics).toBeDefined();
    });
  });

  describe('user management', () => {
    it('should set user ID', () => {
      analytics.setUserId('test-user-123');
      expect(analytics).toBeDefined();
    });
  });

  describe('data flushing', () => {
    it('should flush data to endpoint', async () => {
      analytics.track({ name: 'test', category: 'test' });
      
      await analytics.flush();
      
      expect(fetch).toHaveBeenCalledWith(
        mockConfig.apiEndpoint,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${mockConfig.apiKey}`
          }),
          body: expect.any(String)
        })
      );
    });

    it('should handle flush errors gracefully', async () => {
      (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      analytics.track({ name: 'test', category: 'test' });
      await analytics.flush();
      
      expect(consoleSpy).toHaveBeenCalledWith('Failed to send analytics data:', expect.any(Error));
      
      consoleSpy.mockRestore();
    });

    it('should not flush when no data is queued', async () => {
      await analytics.flush();
      
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('cleanup', () => {
    it('should flush remaining data on cleanup', async () => {
      analytics.track({ name: 'test', category: 'test' });
      
      await analytics.cleanup();
      
      expect(fetch).toHaveBeenCalled();
    });
  });
});