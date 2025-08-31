/**
 * Tests for PerformanceProfiler class
 */

import { PerformanceProfiler, globalProfiler, startProfiling, stopProfiling, mark, measure } from '../PerformanceProfiler';

// Mock performance.now
const mockPerformance = {
  now: jest.fn()
};

Object.defineProperty(global, 'performance', {
  value: mockPerformance,
  writable: true
});

describe('PerformanceProfiler', () => {
  let profiler: PerformanceProfiler;
  let mockTime = 0;

  beforeEach(() => {
    mockTime = 0;
    mockPerformance.now.mockImplementation(() => mockTime);
    profiler = new PerformanceProfiler();
    jest.clearAllMocks();
  });

  describe('Session Management', () => {
    it('should start a profiling session', () => {
      const sessionId = profiler.startSession('test-session');
      expect(sessionId).toBe('test-session');
      
      const currentSession = profiler.getCurrentSession();
      expect(currentSession).toBeDefined();
      expect(currentSession?.id).toBe('test-session');
    });

    it('should generate session ID if not provided', () => {
      const sessionId = profiler.startSession();
      expect(sessionId).toMatch(/^session_\d+$/);
    });

    it('should end a profiling session', () => {
      profiler.startSession('test-session');
      mockTime = 1000;
      
      const session = profiler.endSession();
      expect(session).toBeDefined();
      expect(session?.id).toBe('test-session');
      expect(session?.endTime).toBe(1000);
      expect(session?.summary.totalDuration).toBe(1000);
    });

    it('should return null when ending without active session', () => {
      const session = profiler.endSession();
      expect(session).toBeNull();
    });

    it('should store completed sessions', () => {
      profiler.startSession('session1');
      profiler.endSession();
      
      profiler.startSession('session2');
      profiler.endSession();
      
      const sessions = profiler.getSessions();
      expect(sessions).toHaveLength(2);
      expect(sessions[0].id).toBe('session1');
      expect(sessions[1].id).toBe('session2');
    });

    it('should limit stored sessions', () => {
      // Create more than max sessions (10)
      for (let i = 0; i < 12; i++) {
        profiler.startSession(`session${i}`);
        profiler.endSession();
      }
      
      const sessions = profiler.getSessions();
      expect(sessions).toHaveLength(10);
      expect(sessions[0].id).toBe('session2'); // First two should be removed
    });
  });

  describe('Performance Marking', () => {
    beforeEach(() => {
      profiler.startSession('test');
    });

    it('should mark start of measurement', () => {
      mockTime = 100;
      profiler.mark('test-operation', 'rendering');
      
      // Mark should be stored but not completed
      const session = profiler.getCurrentSession();
      expect(session?.marks).toHaveLength(0); // Not completed yet
    });

    it('should measure duration', () => {
      mockTime = 100;
      profiler.mark('test-operation', 'rendering');
      
      mockTime = 150;
      const duration = profiler.measure('test-operation');
      
      expect(duration).toBe(50);
      
      const session = profiler.getCurrentSession();
      expect(session?.marks).toHaveLength(1);
      expect(session?.marks[0].name).toBe('test-operation');
      expect(session?.marks[0].duration).toBe(50);
      expect(session?.marks[0].category).toBe('rendering');
    });

    it('should handle measuring without start mark', () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      
      const duration = profiler.measure('nonexistent');
      expect(duration).toBe(0);
      expect(consoleWarn).toHaveBeenCalledWith('No start mark found for: nonexistent');
      
      consoleWarn.mockRestore();
    });

    it('should include metadata in marks', () => {
      const metadata = { objectCount: 100, complexity: 'high' };
      
      mockTime = 100;
      profiler.mark('test-operation', 'rendering', metadata);
      
      mockTime = 150;
      profiler.measure('test-operation');
      
      const session = profiler.getCurrentSession();
      expect(session?.marks[0].metadata).toEqual(metadata);
    });
  });

  describe('Frame Recording', () => {
    beforeEach(() => {
      profiler.startSession('test');
    });

    it('should record frame data', () => {
      mockTime = 0;
      profiler.recordFrame({
        renderTime: 10,
        physicsTime: 5,
        aiTime: 2,
        updateTime: 3,
        memoryUsage: 50
      });
      
      mockTime = 16.67;
      profiler.recordFrame({
        renderTime: 12,
        physicsTime: 4,
        aiTime: 3,
        updateTime: 2,
        memoryUsage: 52
      });
      
      const session = profiler.getCurrentSession();
      expect(session?.frameData).toHaveLength(2);
      expect(session?.frameData[0].renderTime).toBe(10);
      expect(session?.frameData[1].duration).toBe(16.67);
    });

    it('should handle partial frame data', () => {
      profiler.recordFrame({ renderTime: 10 });
      
      const session = profiler.getCurrentSession();
      expect(session?.frameData[0].renderTime).toBe(10);
      expect(session?.frameData[0].physicsTime).toBe(0);
    });
  });

  describe('Session Retrieval', () => {
    it('should get session by ID', () => {
      profiler.startSession('target-session');
      profiler.endSession();
      
      profiler.startSession('other-session');
      profiler.endSession();
      
      const session = profiler.getSession('target-session');
      expect(session?.id).toBe('target-session');
    });

    it('should return null for non-existent session', () => {
      const session = profiler.getSession('nonexistent');
      expect(session).toBeNull();
    });

    it('should clear all sessions', () => {
      profiler.startSession('session1');
      profiler.endSession();
      
      profiler.clearSessions();
      
      const sessions = profiler.getSessions();
      expect(sessions).toHaveLength(0);
    });
  });

  describe('Summary Generation', () => {
    beforeEach(() => {
      profiler.startSession('test');
    });

    it('should generate summary with frame statistics', () => {
      // Record multiple frames
      for (let i = 0; i < 5; i++) {
        mockTime = i * 16.67;
        profiler.recordFrame({ renderTime: 10 + i });
      }
      
      mockTime = 100;
      const session = profiler.endSession();
      
      expect(session?.summary.totalFrames).toBe(5);
      expect(session?.summary.averageFrameTime).toBeCloseTo(16.67, 1);
      expect(session?.summary.averageFPS).toBeCloseTo(60, 1);
      expect(session?.summary.minFrameTime).toBe(0);
      expect(session?.summary.maxFrameTime).toBeCloseTo(16.67, 1);
    });

    it('should generate category breakdown', () => {
      mockTime = 0;
      profiler.mark('render1', 'rendering');
      mockTime = 10;
      profiler.measure('render1');
      
      mockTime = 10;
      profiler.mark('physics1', 'physics');
      mockTime = 15;
      profiler.measure('physics1');
      
      mockTime = 15;
      profiler.mark('render2', 'rendering');
      mockTime = 25;
      profiler.measure('render2');
      
      const session = profiler.endSession();
      
      expect(session?.summary.categoryBreakdown.rendering).toBe(20); // 10 + 10
      expect(session?.summary.categoryBreakdown.physics).toBe(5);
    });

    it('should identify hotspots', () => {
      // Create multiple marks with same name
      for (let i = 0; i < 3; i++) {
        mockTime = i * 20;
        profiler.mark('expensive-operation', 'rendering');
        mockTime = i * 20 + 15;
        profiler.measure('expensive-operation');
      }
      
      const session = profiler.endSession();
      
      expect(session?.summary.hotspots).toHaveLength(1);
      expect(session?.summary.hotspots[0].name).toBe('expensive-operation');
      expect(session?.summary.hotspots[0].totalTime).toBe(45); // 3 * 15ms
      expect(session?.summary.hotspots[0].callCount).toBe(3);
      expect(session?.summary.hotspots[0].averageTime).toBe(15);
    });
  });

  describe('Data Export/Import', () => {
    it('should export session as JSON', () => {
      profiler.startSession('export-test');
      profiler.mark('test', 'general');
      mockTime = 10;
      profiler.measure('test');
      profiler.endSession();
      
      const jsonData = profiler.exportSession('export-test');
      expect(jsonData).toBeDefined();
      
      const parsed = JSON.parse(jsonData!);
      expect(parsed.id).toBe('export-test');
      expect(parsed.marks).toHaveLength(1);
    });

    it('should return null for non-existent session export', () => {
      const jsonData = profiler.exportSession('nonexistent');
      expect(jsonData).toBeNull();
    });

    it('should import session from JSON', () => {
      const sessionData = {
        id: 'imported-session',
        startTime: 0,
        endTime: 100,
        marks: [],
        frameData: [],
        summary: {
          totalDuration: 100,
          averageFrameTime: 16.67,
          minFrameTime: 16.67,
          maxFrameTime: 16.67,
          averageFPS: 60,
          totalFrames: 6,
          categoryBreakdown: {},
          hotspots: []
        }
      };
      
      const success = profiler.importSession(JSON.stringify(sessionData));
      expect(success).toBe(true);
      
      const session = profiler.getSession('imported-session');
      expect(session?.id).toBe('imported-session');
    });

    it('should handle invalid JSON import', () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      
      const success = profiler.importSession('invalid json');
      expect(success).toBe(false);
      expect(consoleError).toHaveBeenCalled();
      
      consoleError.mockRestore();
    });
  });

  describe('Recommendations', () => {
    it('should provide recommendations for low FPS', () => {
      profiler.startSession('test');
      
      // Simulate low FPS frames
      for (let i = 0; i < 5; i++) {
        mockTime = i * 50; // 20 FPS
        profiler.recordFrame({});
      }
      
      profiler.endSession();
      
      const recommendations = profiler.getRecommendations('test');
      expect(recommendations.some(r => r.includes('Low FPS'))).toBe(true);
    });

    it('should provide recommendations for frame time variance', () => {
      profiler.startSession('test');
      
      // Simulate variable frame times
      mockTime = 0;
      profiler.recordFrame({});
      mockTime = 10; // 10ms
      profiler.recordFrame({});
      mockTime = 40; // 30ms jump
      profiler.recordFrame({});
      
      profiler.endSession();
      
      const recommendations = profiler.getRecommendations('test');
      expect(recommendations.some(r => r.includes('frame time variance'))).toBe(true);
    });

    it('should provide category-specific recommendations', () => {
      profiler.startSession('test');
      
      // Create expensive rendering operations
      mockTime = 0;
      profiler.mark('render', 'rendering');
      mockTime = 70; // 70ms rendering
      profiler.measure('render');
      
      mockTime = 70;
      profiler.mark('other', 'general');
      mockTime = 80; // 10ms other
      profiler.measure('other');
      
      profiler.endSession();
      
      const recommendations = profiler.getRecommendations('test');
      expect(recommendations.some(r => r.includes('Rendering takes >60%'))).toBe(true);
    });

    it('should provide hotspot recommendations', () => {
      profiler.startSession('test');
      
      mockTime = 0;
      profiler.mark('expensive-function', 'general');
      mockTime = 10; // 10ms operation
      profiler.measure('expensive-function');
      
      profiler.endSession();
      
      const recommendations = profiler.getRecommendations('test');
      expect(recommendations.some(r => r.includes('expensive-function'))).toBe(true);
    });

    it('should return empty recommendations for non-existent session', () => {
      const recommendations = profiler.getRecommendations('nonexistent');
      expect(recommendations).toEqual([]);
    });
  });

  describe('Enable/Disable', () => {
    it('should disable profiling', () => {
      profiler.setEnabled(false);
      
      const sessionId = profiler.startSession('test');
      expect(sessionId).toBe('');
      
      profiler.mark('test', 'general');
      const duration = profiler.measure('test');
      expect(duration).toBe(0);
    });

    it('should end session when disabling', () => {
      profiler.startSession('test');
      expect(profiler.getCurrentSession()).toBeDefined();
      
      profiler.setEnabled(false);
      expect(profiler.getCurrentSession()).toBeNull();
    });

    it('should check if profiler is enabled', () => {
      expect(profiler.isProfilerEnabled()).toBe(false); // Disabled in test env
      
      profiler.setEnabled(true);
      expect(profiler.isProfilerEnabled()).toBe(true);
    });
  });

  describe('Scoped Profiling', () => {
    beforeEach(() => {
      profiler.setEnabled(true);
      profiler.startSession('test');
    });

    it('should create scoped profiler', () => {
      mockTime = 0;
      const endScope = profiler.scope('scoped-operation', 'rendering');
      
      mockTime = 25;
      endScope();
      
      const session = profiler.getCurrentSession();
      expect(session?.marks).toHaveLength(1);
      expect(session?.marks[0].name).toBe('scoped-operation');
      expect(session?.marks[0].duration).toBe(25);
    });

    it('should return no-op function when disabled', () => {
      profiler.setEnabled(false);
      
      const endScope = profiler.scope('test');
      expect(typeof endScope).toBe('function');
      expect(() => endScope()).not.toThrow();
    });
  });

  describe('Global Profiler Functions', () => {
    it('should use global profiler instance', () => {
      const sessionId = startProfiling('global-test');
      expect(sessionId).toBe('global-test');
      
      mark('global-mark', 'general');
      mockTime = 10;
      const duration = measure('global-mark');
      expect(duration).toBe(10);
      
      const session = stopProfiling();
      expect(session?.id).toBe('global-test');
    });
  });
});