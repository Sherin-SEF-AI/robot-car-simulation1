import { SimulationEngine, SimulationState } from '../SimulationEngine';
import * as THREE from 'three';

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

describe('Core Integration Tests', () => {
  let canvas: HTMLCanvasElement;
  let engine: SimulationEngine;

  beforeEach(() => {
    canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    Object.defineProperty(canvas, 'clientWidth', { value: 800 });
    Object.defineProperty(canvas, 'clientHeight', { value: 600 });

    global.requestAnimationFrame = jest.fn();
    global.cancelAnimationFrame = jest.fn();

    engine = new SimulationEngine(canvas);
  });

  afterEach(() => {
    engine.dispose();
  });

  it('should complete full initialization and startup cycle', async () => {
    // Initialize
    await engine.initialize();
    expect(engine.state).toBe(SimulationState.READY);

    // Start
    engine.start();
    expect(engine.state).toBe(SimulationState.RUNNING);

    // Pause
    engine.pause();
    expect(engine.state).toBe(SimulationState.PAUSED);

    // Resume
    engine.start();
    expect(engine.state).toBe(SimulationState.RUNNING);

    // Reset
    engine.reset();
    expect(engine.state).toBe(SimulationState.READY);
  });

  it('should handle scene objects properly', async () => {
    await engine.initialize();

    const testObject = {
      id: 'test-cube',
      object3D: new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({ color: 0xff0000 })
      ),
      update: jest.fn()
    };

    // Add object
    engine.scene.addObject(testObject);
    expect(engine.scene.getObject('test-cube')).toBe(testObject);

    // Start simulation and verify object updates
    engine.start();
    
    // Manually trigger update
    (engine as any).lastTime = 1000;
    (engine as any).accumulator = 0;
    const updateMethod = (engine as any).update;
    updateMethod(1016.67);

    expect(testObject.update).toHaveBeenCalledWith(1/60);

    // Remove object
    engine.scene.removeObject('test-cube');
    expect(engine.scene.getObject('test-cube')).toBeUndefined();

    engine.pause();
  });

  it('should manage state properly across components', async () => {
    await engine.initialize();

    // Test state management
    engine.stateManager.setState('test.value', 42);
    expect(engine.stateManager.getState('test.value')).toBe(42);

    // Test event system
    const eventCallback = jest.fn();
    engine.stateManager.on('test:event', eventCallback);
    engine.stateManager.emit('test:event', { data: 'test' });
    expect(eventCallback).toHaveBeenCalledWith({ data: 'test' });

    // Test state updates during simulation
    engine.start();
    
    // Manually trigger update
    (engine as any).lastTime = 1000;
    (engine as any).accumulator = 0;
    const updateMethod = (engine as any).update;
    updateMethod(1016.67);

    expect(engine.stateManager.getState('simulation.currentTime')).toBeCloseTo(1/60);

    engine.pause();
  });

  it('should handle errors gracefully', async () => {
    await engine.initialize();

    // Test scene manager error handling
    const testObject = {
      id: 'error-object',
      object3D: new THREE.Mesh(),
      update: jest.fn(() => {
        throw new Error('Update error');
      })
    };

    engine.scene.addObject(testObject);
    engine.start();

    // Manually trigger update that will cause error
    (engine as any).lastTime = 1000;
    (engine as any).accumulator = 0;
    const updateMethod = (engine as any).update;
    
    // Should not throw despite object update error
    expect(() => updateMethod(1016.67)).not.toThrow();
    expect(engine.state).toBe(SimulationState.RUNNING);

    engine.pause();
  });

  it('should clean up resources properly', async () => {
    await engine.initialize();

    const testObject = {
      id: 'cleanup-test',
      object3D: new THREE.Mesh(),
      dispose: jest.fn()
    };

    engine.scene.addObject(testObject);
    engine.start();

    // Dispose should clean up everything
    engine.dispose();

    expect(testObject.dispose).toHaveBeenCalled();
    expect(global.cancelAnimationFrame).toHaveBeenCalled();
  });
});