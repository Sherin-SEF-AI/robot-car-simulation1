import { SimulationEngine, SimulationState } from '../SimulationEngine';
import { SceneManager } from '../SceneManager';
import { StateManager } from '../StateManager';

// Mock Three.js WebGLRenderer to avoid WebGL context issues
jest.mock('three', () => {
  const originalThree = jest.requireActual('three');
  return {
    ...originalThree,
    WebGLRenderer: jest.fn().mockImplementation(() => ({
      setSize: jest.fn(),
      setPixelRatio: jest.fn(),
      render: jest.fn(),
      dispose: jest.fn(),
      shadowMap: {
        enabled: false,
        type: null
      },
      outputColorSpace: null
    }))
  };
});

describe('SimulationEngine', () => {
  let canvas: HTMLCanvasElement;
  let engine: SimulationEngine;

  beforeEach(() => {
    // Create mock canvas
    canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    Object.defineProperty(canvas, 'clientWidth', { value: 800 });
    Object.defineProperty(canvas, 'clientHeight', { value: 600 });
    
    // Mock performance.now for consistent timing
    jest.spyOn(performance, 'now').mockReturnValue(1000);
    
    // Mock requestAnimationFrame to be immediate for testing
    global.requestAnimationFrame = jest.fn((callback) => {
      setTimeout(callback, 0);
      return 1;
    });
    
    global.cancelAnimationFrame = jest.fn();
    
    engine = new SimulationEngine(canvas);
  });

  afterEach(() => {
    engine.dispose();
    jest.restoreAllMocks();
  });

  describe('initialization', () => {
    it('should start in uninitialized state', () => {
      expect(engine.state).toBe(SimulationState.UNINITIALIZED);
    });

    it('should initialize successfully', async () => {
      await engine.initialize();
      
      expect(engine.state).toBe(SimulationState.READY);
    });

    it('should handle initialization errors', async () => {
      // Mock scene manager to throw error
      jest.spyOn(engine.scene, 'initialize').mockRejectedValue(new Error('Init failed'));
      
      await expect(engine.initialize()).rejects.toThrow('Failed to initialize simulation engine');
      expect(engine.state).toBe(SimulationState.ERROR);
    });

    it('should emit state change events during initialization', async () => {
      const stateChangedCallback = jest.fn();
      engine.stateManager.on('simulation:stateChanged', stateChangedCallback);
      
      await engine.initialize();
      
      // Check that state change events were emitted
      expect(stateChangedCallback).toHaveBeenCalledTimes(2);
      
      // Check the first call (UNINITIALIZED -> INITIALIZING)
      expect(stateChangedCallback).toHaveBeenNthCalledWith(1,
        expect.objectContaining({
          oldState: SimulationState.UNINITIALIZED,
          newState: SimulationState.INITIALIZING
        })
      );
      
      // Check the second call (INITIALIZING -> READY)
      expect(stateChangedCallback).toHaveBeenNthCalledWith(2,
        expect.objectContaining({
          oldState: SimulationState.INITIALIZING,
          newState: SimulationState.READY
        })
      );
    });
  });

  describe('simulation control', () => {
    beforeEach(async () => {
      await engine.initialize();
    });

    it('should start simulation from ready state', () => {
      engine.start();
      
      expect(engine.state).toBe(SimulationState.RUNNING);
      expect(global.requestAnimationFrame).toHaveBeenCalled();
    });

    it('should start simulation from paused state', () => {
      engine.start();
      engine.pause();
      engine.start();
      
      expect(engine.state).toBe(SimulationState.RUNNING);
    });

    it('should throw error when starting from invalid state', () => {
      expect(() => engine.start()).not.toThrow();
      
      // Try to start again while running
      expect(() => engine.start()).toThrow('Cannot start simulation from state: running');
    });

    it('should pause running simulation', () => {
      engine.start();
      engine.pause();
      
      expect(engine.state).toBe(SimulationState.PAUSED);
      expect(global.cancelAnimationFrame).toHaveBeenCalled();
    });

    it('should throw error when pausing from invalid state', () => {
      expect(() => engine.pause()).toThrow('Cannot pause simulation from state: ready');
    });

    it('should reset simulation', () => {
      const mockSceneReset = jest.spyOn(engine.scene, 'reset');
      const mockStateReset = jest.spyOn(engine.stateManager, 'reset');
      
      engine.start();
      engine.reset();
      
      expect(engine.state).toBe(SimulationState.READY);
      expect(global.cancelAnimationFrame).toHaveBeenCalled();
      expect(mockSceneReset).toHaveBeenCalled();
      expect(mockStateReset).toHaveBeenCalled();
    });
  });

  describe('update loop', () => {
    beforeEach(async () => {
      await engine.initialize();
    });

    it('should call update methods when running', () => {
      const mockUpdate = jest.spyOn(engine.scene, 'update');
      const mockRender = jest.spyOn(engine.scene, 'render');
      const mockStateUpdate = jest.spyOn(engine.stateManager, 'update');
      
      engine.start();
      
      // Set up the initial time state
      (engine as any).lastTime = 1000;
      (engine as any).accumulator = 0;
      
      // Manually trigger the update loop once
      const updateMethod = (engine as any).update;
      updateMethod(1016.67); // Exactly one frame at 60fps after start time
      
      expect(mockStateUpdate).toHaveBeenCalledWith(1/60);
      expect(mockUpdate).toHaveBeenCalledWith(1/60);
      expect(mockRender).toHaveBeenCalled();
      
      engine.pause();
    });

    it('should use fixed timestep for updates', () => {
      const mockUpdate = jest.spyOn(engine.scene, 'update');
      
      engine.start();
      
      // Set up the initial time state
      (engine as any).lastTime = 1000;
      (engine as any).accumulator = 0;
      
      // Manually trigger update with specific timing
      const updateMethod = (engine as any).update;
      updateMethod(1016.67); // Exactly one frame at 60fps
      
      expect(mockUpdate).toHaveBeenCalledWith(1/60); // Fixed timestep
      engine.pause();
    });

    it('should limit maximum substeps', () => {
      const mockUpdate = jest.spyOn(engine.scene, 'update');
      
      engine.start();
      
      // Manually trigger update with large delta time
      const updateMethod = (engine as any).update;
      updateMethod(1500); // 500ms delta - should trigger substep limiting
      
      // Should be called maximum 3 times (maxSubSteps)
      expect(mockUpdate).toHaveBeenCalledTimes(3);
      engine.pause();
    });

    it('should not update when not running', () => {
      const mockUpdate = jest.spyOn(engine.scene, 'update');
      
      // Don't start the engine, just try to update
      const updateMethod = (engine as any).update;
      updateMethod(1016);
      
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  describe('configuration', () => {
    it('should use default configuration', () => {
      const defaultEngine = new SimulationEngine(canvas);
      
      expect(defaultEngine['config'].targetFPS).toBe(60);
      expect(defaultEngine['config'].fixedTimeStep).toBe(1/60);
      expect(defaultEngine['config'].maxSubSteps).toBe(3);
      
      defaultEngine.dispose();
    });

    it('should accept custom configuration', () => {
      const customEngine = new SimulationEngine(canvas, {
        targetFPS: 30,
        fixedTimeStep: 1/30,
        maxSubSteps: 5
      });
      
      expect(customEngine['config'].targetFPS).toBe(30);
      expect(customEngine['config'].fixedTimeStep).toBe(1/30);
      expect(customEngine['config'].maxSubSteps).toBe(5);
      
      customEngine.dispose();
    });
  });

  describe('getters', () => {
    it('should provide access to managers', () => {
      expect(engine.scene).toBeDefined();
      expect(engine.stateManager).toBeDefined();
    });

    it('should provide current state', () => {
      expect(engine.state).toBe(SimulationState.UNINITIALIZED);
    });
  });

  describe('disposal', () => {
    it('should dispose properly', async () => {
      const mockSceneDispose = jest.spyOn(engine.scene, 'dispose');
      const mockStateDispose = jest.spyOn(engine.stateManager, 'dispose');
      
      await engine.initialize();
      engine.start();
      engine.dispose();
      
      expect(global.cancelAnimationFrame).toHaveBeenCalled();
      expect(mockSceneDispose).toHaveBeenCalled();
      expect(mockStateDispose).toHaveBeenCalled();
    });

    it('should handle disposal when not running', () => {
      expect(() => engine.dispose()).not.toThrow();
    });
  });

  describe('error handling', () => {
    beforeEach(async () => {
      await engine.initialize();
    });

    it('should handle errors in update loop gracefully', () => {
      const mockUpdate = jest.spyOn(engine.scene, 'update');
      mockUpdate.mockImplementation(() => {
        throw new Error('Update error');
      });
      
      engine.start();
      
      // Manually trigger update that will throw
      const updateMethod = (engine as any).update;
      expect(() => updateMethod(1016)).not.toThrow();
      
      // Engine should continue running despite errors
      expect(engine.state).toBe(SimulationState.RUNNING);
      engine.pause();
    });
  });
});