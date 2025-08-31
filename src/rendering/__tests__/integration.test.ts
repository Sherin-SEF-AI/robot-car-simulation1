import * as THREE from 'three';
import { Renderer } from '../Renderer';
import { LightingSystem } from '../LightingSystem';
import { PostProcessing } from '../PostProcessing';
import { LODManager, LODObject } from '../LODSystem';
import { MaterialManager } from '../MaterialManager';

// Mock Three.js for integration tests
jest.mock('three', () => {
  const originalThree = jest.requireActual('three');
  
  const mockRenderer = {
    setPixelRatio: jest.fn(),
    setSize: jest.fn(),
    render: jest.fn(),
    dispose: jest.fn(),
    getContext: jest.fn(() => ({
      getExtension: jest.fn(() => true),
      isContextLost: jest.fn(() => false)
    })),
    clear: jest.fn(),
    info: {
      render: { calls: 5, triangles: 500 },
      memory: { geometries: 2, textures: 1 },
      programs: [1]
    },
    shadowMap: { enabled: false, type: null },
    outputColorSpace: null,
    toneMapping: null,
    toneMappingExposure: 1,
    capabilities: {
      getMaxAnisotropy: jest.fn(() => 16),
      floatFragmentTextures: true
    },
    getSize: jest.fn(() => ({ width: 800, height: 600 })),
    getPixelRatio: jest.fn(() => 1),
    setRenderTarget: jest.fn()
  };

  const mockGeometry = { dispose: jest.fn() };
  const mockMaterial = { dispose: jest.fn(), clone: jest.fn().mockReturnThis(), defines: {} };
  const mockTexture = { dispose: jest.fn(), image: { width: 256, height: 256 } };
  const mockMesh = { geometry: mockGeometry, material: mockMaterial, visible: true };

  const mockLight = {
    intensity: 1,
    position: { set: jest.fn(), copy: jest.fn() },
    target: { position: { set: jest.fn(), copy: jest.fn() } },
    castShadow: false,
    shadow: {
      mapSize: { width: 0, height: 0 },
      camera: {
        near: 0.1, far: 100, left: -50, right: 50, top: 50, bottom: -50,
        position: { copy: jest.fn() },
        lookAt: jest.fn(),
        updateProjectionMatrix: jest.fn()
      },
      bias: 0, normalBias: 0
    },
    color: { setHex: jest.fn() }
  };

  return {
    ...originalThree,
    WebGLRenderer: jest.fn(() => mockRenderer),
    Scene: jest.fn(() => ({
      add: jest.fn(),
      remove: jest.fn()
    })),
    PerspectiveCamera: jest.fn(() => ({
      getWorldPosition: jest.fn((target) => target.set(0, 0, 10))
    })),
    AmbientLight: jest.fn(() => mockLight),
    DirectionalLight: jest.fn(() => mockLight),
    Mesh: jest.fn(() => mockMesh),
    BoxGeometry: jest.fn(() => mockGeometry),
    MeshStandardMaterial: jest.fn(() => mockMaterial),
    TextureLoader: jest.fn(() => ({
      load: jest.fn((url, onLoad) => setTimeout(() => onLoad(mockTexture), 0))
    })),
    Vector3: jest.fn(() => ({
      set: jest.fn().mockReturnThis(),
      copy: jest.fn().mockReturnThis(),
      distanceTo: jest.fn(() => 15),
      subVectors: jest.fn().mockReturnThis(),
      normalize: jest.fn().mockReturnThis(),
      add: jest.fn().mockReturnThis(),
      multiplyScalar: jest.fn().mockReturnThis()
    })),
    WebGLRenderTarget: jest.fn(() => ({
      setSize: jest.fn(),
      dispose: jest.fn(),
      texture: mockTexture
    })),
    ShaderMaterial: jest.fn(() => ({
      uniforms: { 
        tDiffuse: { value: null }, 
        resolution: { value: new THREE.Vector2() },
        threshold: { value: 0.8 },
        strength: { value: 0.3 },
        exposure: { value: 1.0 }
      },
      dispose: jest.fn()
    })),
    PlaneGeometry: jest.fn(() => mockGeometry),
    OrthographicCamera: jest.fn(),
    Object3D: class MockObject3D {
      add = jest.fn();
      remove = jest.fn();
      getWorldPosition = jest.fn((target) => target.set(0, 0, 0));
      visible = true;
    },
    PCFSoftShadowMap: 'PCFSoftShadowMap',
    SRGBColorSpace: 'SRGBColorSpace',
    ACESFilmicToneMapping: 'ACESFilmicToneMapping',
    RepeatWrapping: 'RepeatWrapping',
    LinearFilter: 'LinearFilter',
    LinearMipmapLinearFilter: 'LinearMipmapLinearFilter',
    FrontSide: 'FrontSide'
  };
});

describe('Rendering System Integration', () => {
  let renderer: Renderer;
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let lightingSystem: LightingSystem;
  let postProcessing: PostProcessing;
  let lodManager: LODManager;
  let materialManager: MaterialManager;

  beforeEach(async () => {
    // Mock window properties
    Object.defineProperty(window, 'devicePixelRatio', { writable: true, value: 1 });
    Object.defineProperty(window, 'innerWidth', { writable: true, value: 800 });
    Object.defineProperty(window, 'innerHeight', { writable: true, value: 600 });

    // Mock document.createElement for canvas
    const mockCanvas = {
      width: 2,
      height: 2,
      style: {
        display: '',
        width: '',
        height: ''
      },
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      getContext: jest.fn(() => ({
        fillStyle: '',
        fillRect: jest.fn()
      }))
    };
    
    const originalCreateElement = document.createElement;
    document.createElement = jest.fn((tagName) => {
      if (tagName === 'canvas') {
        return mockCanvas as any;
      }
      return originalCreateElement.call(document, tagName);
    });

    // Initialize core components
    renderer = new Renderer();
    await renderer.initialize();
    
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera();
    
    // Initialize subsystems
    lightingSystem = new LightingSystem(scene);
    postProcessing = new PostProcessing(renderer.getRenderer(), scene, camera);
    lodManager = new LODManager();
    materialManager = new MaterialManager(renderer.getRenderer());
    
    jest.clearAllMocks();
  });

  afterEach(() => {
    renderer?.dispose();
    lightingSystem?.dispose();
    postProcessing?.dispose();
    lodManager?.dispose();
    materialManager?.dispose();
  });

  describe('Complete Rendering Pipeline', () => {
    it('should render scene with all systems working together', async () => {
      // Create a test object with LOD
      const lodObject = new LODObject({
        levels: [
          { distance: 0, geometry: new THREE.BoxGeometry() },
          { distance: 20, geometry: new THREE.BoxGeometry() }
        ]
      });
      
      scene.add(lodObject);
      lodManager.addLODObject(lodObject);
      lodManager.setCamera(camera);

      // Create material
      const material = await materialManager.createMaterial('test-material', {
        type: 'standard',
        color: 0xff0000
      });

      // Update systems
      lodManager.update();
      lightingSystem.setTimeOfDay(12); // Noon lighting

      // Render with post-processing
      postProcessing.enable();
      postProcessing.render();

      // Verify rendering occurred
      const webglRenderer = renderer.getRenderer();
      expect(webglRenderer.render).toHaveBeenCalled();
      expect(webglRenderer.setRenderTarget).toHaveBeenCalled();
    });

    it('should handle performance optimization across systems', async () => {
      // Create multiple LOD objects to test performance
      const lodObjects: LODObject[] = [];
      for (let i = 0; i < 10; i++) {
        const lodObject = new LODObject({
          levels: [
            { distance: 0, geometry: new THREE.BoxGeometry() },
            { distance: 15, geometry: new THREE.BoxGeometry() },
            { distance: 30, visible: false }
          ]
        });
        lodObjects.push(lodObject);
        lodManager.addLODObject(lodObject);
      }

      // Create materials for performance testing
      for (let i = 0; i < 5; i++) {
        await materialManager.createMaterial(`material-${i}`, {
          type: 'standard',
          color: 0x000000 + i * 0x111111
        });
      }

      lodManager.setCamera(camera);
      lodManager.update();
      materialManager.optimizeMaterialsForPerformance();

      // Check that systems are working together
      const lodStats = lodManager.getStats();
      const materialStats = materialManager.getStats();
      
      expect(lodStats.totalObjects).toBe(10);
      expect(materialStats.materialCount).toBe(5);

      // Cleanup
      lodObjects.forEach(obj => obj.dispose());
    });

    it('should handle dynamic lighting changes', () => {
      // Test day/night cycle
      lightingSystem.setTimeOfDay(6); // Dawn
      lightingSystem.setTimeOfDay(12); // Noon
      lightingSystem.setTimeOfDay(18); // Dusk
      lightingSystem.setTimeOfDay(0); // Midnight

      // Add dynamic lights
      const pointLight = lightingSystem.addPointLight(new THREE.Vector3(5, 5, 5), 0xff0000, 2);
      const spotLight = lightingSystem.addSpotLight(
        new THREE.Vector3(0, 10, 0),
        new THREE.Vector3(0, 0, 0),
        0x00ff00,
        1.5
      );

      expect(scene.add).toHaveBeenCalledWith(pointLight);
      expect(scene.add).toHaveBeenCalledWith(spotLight);
    });

    it('should handle post-processing effects', () => {
      // Test different post-processing configurations
      postProcessing.setBloomThreshold(0.5);
      postProcessing.setBloomStrength(0.8);
      postProcessing.setExposure(1.2);

      postProcessing.enable();
      postProcessing.render();

      postProcessing.disable();
      postProcessing.render();

      // Should render without errors
      expect(renderer.getRenderer().render).toHaveBeenCalled();
    });

    it('should handle window resize across all systems', () => {
      const newWidth = 1024;
      const newHeight = 768;

      // Resize all systems
      renderer.resize(newWidth, newHeight);
      postProcessing.resize(newWidth, newHeight);

      const webglRenderer = renderer.getRenderer();
      expect(webglRenderer.setSize).toHaveBeenCalledWith(newWidth, newHeight);
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle rendering errors gracefully', () => {
      const webglRenderer = renderer.getRenderer();
      (webglRenderer.render as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Rendering failed');
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      // Should not crash the application
      expect(() => renderer.render(scene, camera)).not.toThrow();
      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it('should handle material loading failures', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      // Create a new MaterialManager with failing loader
      const failingMaterialManager = new MaterialManager(renderer.getRenderer());
      
      // Override the loader's load method to fail
      const originalLoad = (failingMaterialManager as any).loader.load;
      (failingMaterialManager as any).loader.load = jest.fn((url, onLoad, onProgress, onError) => {
        setTimeout(() => onError(new Error('Failed to load')), 0);
      });

      const material = await failingMaterialManager.createMaterial('failing-material', {
        type: 'standard',
        map: 'nonexistent.jpg'
      });
      
      failingMaterialManager.dispose();

      expect(material).toBeDefined(); // Should still create material with fallback
      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it('should handle LOD system edge cases', () => {
      // Test with empty LOD object
      const emptyLOD = new LODObject({ levels: [] });
      lodManager.addLODObject(emptyLOD);
      
      expect(() => lodManager.update()).not.toThrow();
      
      emptyLOD.dispose();
    });
  });

  describe('Memory Management Integration', () => {
    it('should properly dispose all resources', async () => {
      // Create resources
      const lodObject = new LODObject({
        levels: [{ distance: 0, geometry: new THREE.BoxGeometry() }]
      });
      
      const material = await materialManager.createMaterial('disposable', {
        type: 'basic',
        color: 0xff0000
      });

      const texture = await materialManager.loadTexture({ url: 'test.jpg' });

      // Add to managers
      lodManager.addLODObject(lodObject);

      // Dispose everything
      lodObject.dispose();
      lodManager.dispose();
      materialManager.dispose();
      postProcessing.dispose();
      lightingSystem.dispose();
      renderer.dispose();

      // Verify disposal calls - these are mocked functions
      expect(mockMaterial.dispose).toHaveBeenCalled();
      expect(mockTexture.dispose).toHaveBeenCalled();
    });

    it('should track memory usage accurately', async () => {
      // Create multiple resources
      for (let i = 0; i < 3; i++) {
        await materialManager.loadTexture({ url: `texture${i}.jpg` });
        await materialManager.createMaterial(`material${i}`, {
          type: 'standard',
          color: 0x000000 + i * 0x111111
        });
      }

      const stats = materialManager.getStats();
      expect(stats.textureCount).toBe(3);
      expect(stats.materialCount).toBe(3);
      expect(stats.textureMemoryUsage).toBeGreaterThan(0);
    });
  });

  describe('Performance Monitoring Integration', () => {
    it('should provide comprehensive rendering statistics', () => {
      // Render a few frames
      for (let i = 0; i < 5; i++) {
        renderer.render(scene, camera);
      }

      const renderStats = renderer.getStats();
      const lodStats = lodManager.getStats();
      const materialStats = materialManager.getStats();

      expect(renderStats.drawCalls).toBeGreaterThanOrEqual(0);
      expect(renderStats.triangles).toBeGreaterThanOrEqual(0);
      expect(lodStats.totalObjects).toBeGreaterThanOrEqual(0);
      expect(materialStats.textureCount).toBeGreaterThanOrEqual(0);
    });

    it('should handle high-frequency updates efficiently', () => {
      const startTime = performance.now();
      
      // Simulate rapid updates
      for (let i = 0; i < 100; i++) {
        lodManager.update();
        renderer.render(scene, camera);
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      // Should complete within reasonable time (less than 1 second for 100 updates)
      expect(duration).toBeLessThan(1000);
    });
  });
});