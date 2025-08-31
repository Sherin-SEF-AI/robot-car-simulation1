import * as THREE from 'three';
import { SceneManager, SceneObject } from '../SceneManager';
import { StateManager } from '../StateManager';

// Mock Three.js WebGLRenderer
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

describe('SceneManager', () => {
  let canvas: HTMLCanvasElement;
  let stateManager: StateManager;
  let sceneManager: SceneManager;

  beforeEach(() => {
    // Create mock canvas
    canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    Object.defineProperty(canvas, 'clientWidth', { value: 800 });
    Object.defineProperty(canvas, 'clientHeight', { value: 600 });

    stateManager = new StateManager();
    stateManager.initialize();
    
    sceneManager = new SceneManager(canvas, stateManager);
  });

  afterEach(() => {
    sceneManager.dispose();
    stateManager.dispose();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      await sceneManager.initialize();
      
      expect(sceneManager.initialized).toBe(true);
    });

    it('should emit initialization event', async () => {
      const callback = jest.fn();
      stateManager.on('scene:initialized', callback);
      
      await sceneManager.initialize();
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          objectCount: 0,
          timestamp: expect.any(Number)
        })
      );
    });

    it('should not reinitialize if already initialized', async () => {
      const callback = jest.fn();
      stateManager.on('scene:initialized', callback);
      
      await sceneManager.initialize();
      await sceneManager.initialize();
      
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should set up basic lighting', async () => {
      await sceneManager.initialize();
      
      const scene = sceneManager.threeScene;
      const lights = scene.children.filter(child => child instanceof THREE.Light);
      
      expect(lights.length).toBeGreaterThan(0);
    });

    it('should set up ground plane', async () => {
      await sceneManager.initialize();
      
      const scene = sceneManager.threeScene;
      const ground = scene.getObjectByName('ground');
      
      expect(ground).toBeDefined();
      expect(ground).toBeInstanceOf(THREE.Mesh);
    });
  });

  describe('object management', () => {
    let testObject: SceneObject;

    beforeEach(async () => {
      await sceneManager.initialize();
      
      testObject = {
        id: 'test-object',
        object3D: new THREE.Mesh(
          new THREE.BoxGeometry(1, 1, 1),
          new THREE.MeshBasicMaterial({ color: 0xff0000 })
        ),
        update: jest.fn(),
        dispose: jest.fn()
      };
    });

    it('should add objects to scene', () => {
      sceneManager.addObject(testObject);
      
      expect(sceneManager.getObject('test-object')).toBe(testObject);
      expect(sceneManager.threeScene.children).toContain(testObject.object3D);
    });

    it('should emit object added event', () => {
      const callback = jest.fn();
      stateManager.on('scene:objectAdded', callback);
      
      sceneManager.addObject(testObject);
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'test-object',
          timestamp: expect.any(Number)
        })
      );
    });

    it('should not add duplicate objects', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      sceneManager.addObject(testObject);
      sceneManager.addObject(testObject);
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('already exists')
      );
      
      consoleSpy.mockRestore();
    });

    it('should remove objects from scene', () => {
      sceneManager.addObject(testObject);
      sceneManager.removeObject('test-object');
      
      expect(sceneManager.getObject('test-object')).toBeUndefined();
      expect(sceneManager.threeScene.children).not.toContain(testObject.object3D);
    });

    it('should emit object removed event', () => {
      const callback = jest.fn();
      stateManager.on('scene:objectRemoved', callback);
      
      sceneManager.addObject(testObject);
      sceneManager.removeObject('test-object');
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'test-object',
          timestamp: expect.any(Number)
        })
      );
    });

    it('should call dispose on removed objects', () => {
      sceneManager.addObject(testObject);
      sceneManager.removeObject('test-object');
      
      expect(testObject.dispose).toHaveBeenCalled();
    });

    it('should handle removing non-existent objects', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      sceneManager.removeObject('non-existent');
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('not found')
      );
      
      consoleSpy.mockRestore();
    });

    it('should get all objects', () => {
      const testObject2: SceneObject = {
        id: 'test-object-2',
        object3D: new THREE.Mesh()
      };
      
      sceneManager.addObject(testObject);
      sceneManager.addObject(testObject2);
      
      const allObjects = sceneManager.getAllObjects();
      expect(allObjects).toHaveLength(2);
      expect(allObjects).toContain(testObject);
      expect(allObjects).toContain(testObject2);
    });

    it('should handle state manager events for adding objects', () => {
      stateManager.emit('scene:addObject', { object: testObject });
      
      expect(sceneManager.getObject('test-object')).toBe(testObject);
    });

    it('should handle state manager events for removing objects', () => {
      sceneManager.addObject(testObject);
      stateManager.emit('scene:removeObject', { id: 'test-object' });
      
      expect(sceneManager.getObject('test-object')).toBeUndefined();
    });
  });

  describe('update and render', () => {
    let testObject: SceneObject;

    beforeEach(async () => {
      await sceneManager.initialize();
      
      testObject = {
        id: 'test-object',
        object3D: new THREE.Mesh(),
        update: jest.fn()
      };
      
      sceneManager.addObject(testObject);
    });

    it('should update all objects', () => {
      sceneManager.update(0.016);
      
      expect(testObject.update).toHaveBeenCalledWith(0.016);
    });

    it('should emit update event', () => {
      const callback = jest.fn();
      stateManager.on('scene:updated', callback);
      
      sceneManager.update(0.016);
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          deltaTime: 0.016,
          objectCount: 1,
          timestamp: expect.any(Number)
        })
      );
    });

    it('should render scene', () => {
      const renderSpy = jest.spyOn(sceneManager.threeRenderer, 'render');
      
      sceneManager.render(1.0);
      
      expect(renderSpy).toHaveBeenCalledWith(
        sceneManager.threeScene,
        sceneManager.threeCamera
      );
    });

    it('should emit render event', () => {
      const callback = jest.fn();
      stateManager.on('scene:rendered', callback);
      
      sceneManager.render(0.5);
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          interpolation: 0.5,
          timestamp: expect.any(Number)
        })
      );
    });

    it('should not update when not initialized', () => {
      const uninitializedManager = new SceneManager(canvas, stateManager);
      const callback = jest.fn();
      stateManager.on('scene:updated', callback);
      
      uninitializedManager.update(0.016);
      
      expect(callback).not.toHaveBeenCalled();
      
      uninitializedManager.dispose();
    });

    it('should not render when not initialized', () => {
      const uninitializedManager = new SceneManager(canvas, stateManager);
      const callback = jest.fn();
      stateManager.on('scene:rendered', callback);
      
      uninitializedManager.render(1.0);
      
      expect(callback).not.toHaveBeenCalled();
      
      uninitializedManager.dispose();
    });
  });

  describe('camera management', () => {
    beforeEach(async () => {
      await sceneManager.initialize();
    });

    it('should have properly configured camera', () => {
      const camera = sceneManager.threeCamera;
      
      expect(camera.fov).toBe(75);
      expect(camera.aspect).toBe(800 / 600);
      expect(camera.near).toBe(0.1);
      expect(camera.far).toBe(1000);
    });

    it('should handle resize events', () => {
      // Create a new canvas with different dimensions for this test
      const resizeCanvas = document.createElement('canvas');
      resizeCanvas.width = 1024;
      resizeCanvas.height = 768;
      Object.defineProperty(resizeCanvas, 'clientWidth', { value: 1024, configurable: true });
      Object.defineProperty(resizeCanvas, 'clientHeight', { value: 768, configurable: true });
      
      const resizeManager = new SceneManager(resizeCanvas, stateManager);
      
      const callback = jest.fn();
      stateManager.on('scene:resized', callback);
      
      // Initialize and trigger resize
      resizeManager.initialize().then(() => {
        window.dispatchEvent(new Event('resize'));
        
        expect(callback).toHaveBeenCalledWith(
          expect.objectContaining({
            width: 1024,
            height: 768,
            timestamp: expect.any(Number)
          })
        );
        
        expect(resizeManager.threeCamera.aspect).toBe(1024 / 768);
        resizeManager.dispose();
      });
    });
  });

  describe('reset and cleanup', () => {
    let testObject: SceneObject;

    beforeEach(async () => {
      await sceneManager.initialize();
      
      testObject = {
        id: 'test-object',
        object3D: new THREE.Mesh(),
        dispose: jest.fn()
      };
      
      sceneManager.addObject(testObject);
    });

    it('should reset scene state', () => {
      sceneManager.reset();
      
      expect(sceneManager.getAllObjects()).toHaveLength(0);
      expect(testObject.dispose).toHaveBeenCalled();
    });

    it('should emit reset event', () => {
      const callback = jest.fn();
      stateManager.on('scene:reset', callback);
      
      sceneManager.reset();
      
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({ timestamp: expect.any(Number) })
      );
    });

    it('should reset camera position', () => {
      const camera = sceneManager.threeCamera;
      camera.position.set(10, 10, 10);
      
      sceneManager.reset();
      
      expect(camera.position.x).toBe(0);
      expect(camera.position.y).toBe(5);
      expect(camera.position.z).toBe(10);
    });

    it('should dispose properly', () => {
      const disposeSpy = jest.spyOn(sceneManager.threeRenderer, 'dispose');
      
      sceneManager.dispose();
      
      expect(disposeSpy).toHaveBeenCalled();
      expect(testObject.dispose).toHaveBeenCalled();
      expect(sceneManager.initialized).toBe(false);
    });
  });

  describe('getters', () => {
    beforeEach(async () => {
      await sceneManager.initialize();
    });

    it('should provide access to Three.js objects', () => {
      expect(sceneManager.threeScene).toBeInstanceOf(THREE.Scene);
      expect(sceneManager.threeRenderer).toBeDefined();
      expect(sceneManager.threeCamera).toBeInstanceOf(THREE.PerspectiveCamera);
    });

    it('should report initialization status', () => {
      expect(sceneManager.initialized).toBe(true);
    });
  });
});