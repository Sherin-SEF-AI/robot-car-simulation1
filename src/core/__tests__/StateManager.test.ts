import { StateManager } from '../StateManager';

describe('StateManager', () => {
  let stateManager: StateManager;

  beforeEach(() => {
    stateManager = new StateManager();
  });

  afterEach(() => {
    stateManager.dispose();
  });

  describe('initialization', () => {
    it('should initialize with default state', () => {
      stateManager.initialize();
      
      expect(stateManager.initialized).toBe(true);
      expect(stateManager.getState('simulation.isRunning')).toBe(false);
      expect(stateManager.getState('simulation.currentTime')).toBe(0);
      expect(stateManager.getState('scene.objectCount')).toBe(0);
    });

    it('should emit initialization event', () => {
      const callback = jest.fn();
      stateManager.on('state:initialized', callback);
      
      stateManager.initialize();
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({ timestamp: expect.any(Number) })
      );
    });

    it('should not reinitialize if already initialized', () => {
      const callback = jest.fn();
      stateManager.on('state:initialized', callback);
      
      stateManager.initialize();
      stateManager.initialize();
      
      expect(callback).toHaveBeenCalledTimes(1);
    });
  });

  describe('state management', () => {
    beforeEach(() => {
      stateManager.initialize();
    });

    it('should set and get state values', () => {
      stateManager.setState('test.value', 42);
      
      expect(stateManager.getState('test.value')).toBe(42);
    });

    it('should handle nested state paths', () => {
      stateManager.setState('deep.nested.value', 'test');
      
      expect(stateManager.getState('deep.nested.value')).toBe('test');
      expect(stateManager.getState('deep.nested')).toEqual({ value: 'test' });
    });

    it('should return undefined for non-existent paths', () => {
      expect(stateManager.getState('non.existent.path')).toBeUndefined();
    });

    it('should return entire state when no path provided', () => {
      const state = stateManager.getState();
      
      expect(state).toHaveProperty('simulation');
      expect(state).toHaveProperty('scene');
      expect(state).toHaveProperty('performance');
    });

    it('should emit state change events', () => {
      const callback = jest.fn();
      stateManager.on('state:changed', callback);
      
      stateManager.setState('test.value', 42);
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          path: 'test.value',
          oldValue: undefined,
          newValue: 42,
          timestamp: expect.any(Number)
        })
      );
    });

    it('should emit specific path change events', () => {
      const callback = jest.fn();
      stateManager.on('state:changed:test.value', callback);
      
      stateManager.setState('test.value', 42);
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          oldValue: undefined,
          newValue: 42,
          timestamp: expect.any(Number)
        })
      );
    });

    it('should update state using updater function', () => {
      stateManager.setState('counter', 5);
      
      stateManager.updateState('counter', (current) => current + 1);
      
      expect(stateManager.getState('counter')).toBe(6);
    });
  });

  describe('event system', () => {
    it('should register and call event listeners', () => {
      const callback = jest.fn();
      stateManager.on('test:event', callback);
      
      stateManager.emit('test:event', { data: 'test' });
      
      expect(callback).toHaveBeenCalledWith({ data: 'test' });
    });

    it('should support multiple listeners for same event', () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      
      stateManager.on('test:event', callback1);
      stateManager.on('test:event', callback2);
      
      stateManager.emit('test:event', { data: 'test' });
      
      expect(callback1).toHaveBeenCalled();
      expect(callback2).toHaveBeenCalled();
    });

    it('should remove event listeners', () => {
      const callback = jest.fn();
      stateManager.on('test:event', callback);
      stateManager.off('test:event', callback);
      
      stateManager.emit('test:event', { data: 'test' });
      
      expect(callback).not.toHaveBeenCalled();
    });

    it('should support once listeners', () => {
      const callback = jest.fn();
      stateManager.once('test:event', callback);
      
      stateManager.emit('test:event', { data: 'test' });
      stateManager.emit('test:event', { data: 'test2' });
      
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({ data: 'test' });
    });

    it('should handle errors in event listeners gracefully', () => {
      const errorCallback = jest.fn(() => {
        throw new Error('Test error');
      });
      const normalCallback = jest.fn();
      
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      stateManager.on('test:event', errorCallback);
      stateManager.on('test:event', normalCallback);
      
      stateManager.emit('test:event', { data: 'test' });
      
      expect(consoleSpy).toHaveBeenCalled();
      expect(normalCallback).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });
  });

  describe('utility methods', () => {
    beforeEach(() => {
      stateManager.initialize();
    });

    it('should increment counters', () => {
      stateManager.setState('counter', 5);
      
      stateManager.incrementCounter('counter', 3);
      
      expect(stateManager.getState('counter')).toBe(8);
    });

    it('should increment from zero if counter does not exist', () => {
      stateManager.incrementCounter('newCounter', 5);
      
      expect(stateManager.getState('newCounter')).toBe(5);
    });

    it('should toggle boolean values', () => {
      stateManager.setState('flag', true);
      
      stateManager.toggleBoolean('flag');
      
      expect(stateManager.getState('flag')).toBe(false);
    });

    it('should push to arrays', () => {
      stateManager.setState('list', [1, 2]);
      
      stateManager.pushToArray('list', 3);
      
      expect(stateManager.getState('list')).toEqual([1, 2, 3]);
    });

    it('should create array if it does not exist when pushing', () => {
      stateManager.pushToArray('newList', 'item');
      
      expect(stateManager.getState('newList')).toEqual(['item']);
    });

    it('should remove from arrays using predicate', () => {
      stateManager.setState('list', [1, 2, 3, 4]);
      
      stateManager.removeFromArray('list', (item) => item % 2 === 0);
      
      expect(stateManager.getState('list')).toEqual([1, 3]);
    });
  });

  describe('performance tracking', () => {
    beforeEach(() => {
      stateManager.initialize();
    });

    it('should update performance metrics', () => {
      stateManager.updatePerformanceMetrics(60, 0.016);
      
      expect(stateManager.getState('performance.fps')).toBe(60);
      expect(stateManager.getState('performance.frameTime')).toBe(0.016);
    });
  });

  describe('simulation updates', () => {
    beforeEach(() => {
      stateManager.initialize();
    });

    it('should update simulation time', () => {
      stateManager.update(0.016);
      
      expect(stateManager.getState('simulation.currentTime')).toBe(0.016);
      expect(stateManager.getState('simulation.deltaTime')).toBe(0.016);
    });

    it('should accumulate simulation time', () => {
      stateManager.update(0.016);
      stateManager.update(0.016);
      
      expect(stateManager.getState('simulation.currentTime')).toBeCloseTo(0.032);
    });

    it('should emit update events', () => {
      const callback = jest.fn();
      stateManager.on('state:updated', callback);
      
      stateManager.update(0.016);
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          deltaTime: 0.016,
          currentTime: 0.016,
          timestamp: expect.any(Number)
        })
      );
    });
  });

  describe('reset and cleanup', () => {
    beforeEach(() => {
      stateManager.initialize();
    });

    it('should reset state to initial values', () => {
      stateManager.setState('test.value', 42);
      stateManager.update(1.0);
      
      stateManager.reset();
      
      expect(stateManager.getState('test.value')).toBeUndefined();
      expect(stateManager.getState('simulation.currentTime')).toBe(0);
    });

    it('should emit reset event', () => {
      const callback = jest.fn();
      stateManager.on('state:reset', callback);
      
      stateManager.reset();
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({ timestamp: expect.any(Number) })
      );
    });

    it('should dispose properly', () => {
      const callback = jest.fn();
      stateManager.on('test:event', callback);
      
      stateManager.dispose();
      
      expect(stateManager.initialized).toBe(false);
      expect(stateManager.getEventListenerCount()).toBe(0);
    });
  });

  describe('debug methods', () => {
    it('should count event listeners', () => {
      stateManager.on('event1', jest.fn());
      stateManager.on('event1', jest.fn());
      stateManager.on('event2', jest.fn());
      
      expect(stateManager.getEventListenerCount()).toBe(3);
    });

    it('should list event names', () => {
      stateManager.on('event1', jest.fn());
      stateManager.on('event2', jest.fn());
      
      const eventNames = stateManager.getEventNames();
      expect(eventNames).toContain('event1');
      expect(eventNames).toContain('event2');
    });
  });
});