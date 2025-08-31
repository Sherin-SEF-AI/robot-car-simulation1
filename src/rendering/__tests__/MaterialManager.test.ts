import * as THREE from 'three';
import { MaterialManager, TextureConfig, MaterialConfig } from '../MaterialManager';

// Mock Three.js classes
jest.mock('three', () => {
  const originalThree = jest.requireActual('three');
  
  const mockTexture = {
    wrapS: 'RepeatWrapping',
    wrapT: 'RepeatWrapping',
    magFilter: 'LinearFilter',
    minFilter: 'LinearMipmapLinearFilter',
    flipY: true,
    generateMipmaps: true,
    anisotropy: 1,
    dispose: jest.fn(),
    image: { width: 512, height: 512 }
  };

  const mockMaterial = {
    dispose: jest.fn(),
    clone: jest.fn().mockReturnThis(),
    defines: {}
  };

  const mockRenderer = {
    getContext: jest.fn(() => ({
      getExtension: jest.fn((ext) => {
        const supportedExtensions = [
          'WEBGL_compressed_texture_s3tc',
          'EXT_texture_filter_anisotropic'
        ];
        return supportedExtensions.includes(ext) ? {} : null;
      })
    })),
    capabilities: {
      getMaxAnisotropy: jest.fn(() => 16),
      floatFragmentTextures: true
    }
  };

  return {
    ...originalThree,
    TextureLoader: jest.fn(() => ({
      load: jest.fn((url, onLoad, onProgress, onError) => {
        // Simulate successful loading
        setTimeout(() => onLoad(mockTexture), 0);
      })
    })),
    CanvasTexture: jest.fn(() => mockTexture),
    MeshBasicMaterial: jest.fn(() => mockMaterial),
    MeshLambertMaterial: jest.fn(() => mockMaterial),
    MeshPhongMaterial: jest.fn(() => mockMaterial),
    MeshStandardMaterial: jest.fn(() => mockMaterial),
    MeshPhysicalMaterial: jest.fn(() => mockMaterial),
    RepeatWrapping: 'RepeatWrapping',
    LinearFilter: 'LinearFilter',
    LinearMipmapLinearFilter: 'LinearMipmapLinearFilter',
    NearestFilter: 'NearestFilter',
    FrontSide: 'FrontSide'
  };
});

describe('MaterialManager', () => {
  let materialManager: MaterialManager;
  let mockRenderer: THREE.WebGLRenderer;

  beforeEach(() => {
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

    mockRenderer = {
      getContext: jest.fn(() => ({
        getExtension: jest.fn((ext) => {
          const supportedExtensions = [
            'WEBGL_compressed_texture_s3tc',
            'EXT_texture_filter_anisotropic'
          ];
          return supportedExtensions.includes(ext) ? {} : null;
        })
      })),
      capabilities: {
        getMaxAnisotropy: jest.fn(() => 16),
        floatFragmentTextures: true
      }
    } as any;
    materialManager = new MaterialManager(mockRenderer);
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (materialManager) {
      materialManager.dispose();
    }
  });

  describe('Constructor', () => {
    it('should initialize with renderer and detect compression support', () => {
      expect(materialManager).toBeInstanceOf(MaterialManager);
      expect(mockRenderer.getContext).toHaveBeenCalled();
    });

    it('should log compression support', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      new MaterialManager(mockRenderer);
      
      expect(consoleSpy).toHaveBeenCalledWith('Texture compression support:', expect.any(Object));
      consoleSpy.mockRestore();
    });
  });

  describe('Texture Loading', () => {
    it('should load texture with default config', async () => {
      const config: TextureConfig = { url: 'test.jpg' };
      const texture = await materialManager.loadTexture(config);
      
      expect(texture).toBeDefined();
      expect(THREE.TextureLoader).toHaveBeenCalled();
    });

    it('should load texture with custom config', async () => {
      const config: TextureConfig = {
        url: 'test.jpg',
        wrapS: 'RepeatWrapping',
        wrapT: 'RepeatWrapping',
        magFilter: 'LinearFilter',
        minFilter: 'LinearFilter',
        anisotropy: 8,
        flipY: false,
        generateMipmaps: false
      };
      
      const texture = await materialManager.loadTexture(config);
      
      expect(texture.wrapS).toBe('RepeatWrapping');
      expect(texture.flipY).toBe(false);
      expect(texture.generateMipmaps).toBe(false);
    });

    it('should cache loaded textures', async () => {
      const config: TextureConfig = { url: 'test.jpg' };
      
      const texture1 = await materialManager.loadTexture(config);
      const texture2 = await materialManager.loadTexture(config);
      
      expect(texture1).toBe(texture2); // Should return same cached instance
    });

    it('should return fallback texture on load error', async () => {
      // Mock loader to simulate error
      const mockLoader = (THREE.TextureLoader as jest.Mock).mock.results[0].value;
      mockLoader.load = jest.fn((url, onLoad, onProgress, onError) => {
        setTimeout(() => onError(new Error('Load failed')), 0);
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const config: TextureConfig = { url: 'nonexistent.jpg' };
      
      const texture = await materialManager.loadTexture(config);
      
      expect(texture).toBeDefined();
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load texture: nonexistent.jpg', expect.any(Error));
      
      consoleSpy.mockRestore();
    });

    it('should try compressed texture formats when supported', async () => {
      const config: TextureConfig = { url: 'test.jpg' };
      await materialManager.loadTexture(config);
      
      const mockLoader = (THREE.TextureLoader as jest.Mock).mock.results[0].value;
      expect(mockLoader.load).toHaveBeenCalledWith(
        'test_dxt.jpg', // Should try DXT compressed version first
        expect.any(Function),
        undefined,
        expect.any(Function)
      );
    });
  });

  describe('Material Creation', () => {
    it('should create basic material', async () => {
      const config: MaterialConfig = {
        type: 'basic',
        color: 0xff0000
      };
      
      const material = await materialManager.createMaterial('test-basic', config);
      
      expect(THREE.MeshBasicMaterial).toHaveBeenCalledWith(
        expect.objectContaining({
          color: 0xff0000
        })
      );
      expect(material).toBeDefined();
    });

    it('should create standard material with textures', async () => {
      const config: MaterialConfig = {
        type: 'standard',
        color: 0x00ff00,
        map: 'diffuse.jpg',
        normalMap: 'normal.jpg',
        roughness: 0.7,
        metalness: 0.3
      };
      
      const material = await materialManager.createMaterial('test-standard', config);
      
      expect(THREE.MeshStandardMaterial).toHaveBeenCalledWith(
        expect.objectContaining({
          color: 0x00ff00,
          roughness: 0.7,
          metalness: 0.3
        })
      );
    });

    it('should create physical material', async () => {
      const config: MaterialConfig = {
        type: 'physical',
        color: 0x0000ff
      };
      
      const material = await materialManager.createMaterial('test-physical', config);
      
      expect(THREE.MeshPhysicalMaterial).toHaveBeenCalled();
    });

    it('should create lambert material', async () => {
      const config: MaterialConfig = {
        type: 'lambert',
        color: 0xffff00
      };
      
      const material = await materialManager.createMaterial('test-lambert', config);
      
      expect(THREE.MeshLambertMaterial).toHaveBeenCalled();
    });

    it('should create phong material', async () => {
      const config: MaterialConfig = {
        type: 'phong',
        color: 0xff00ff
      };
      
      const material = await materialManager.createMaterial('test-phong', config);
      
      expect(THREE.MeshPhongMaterial).toHaveBeenCalled();
    });

    it('should throw error for unsupported material type', async () => {
      const config: MaterialConfig = {
        type: 'unsupported' as any
      };
      
      await expect(materialManager.createMaterial('test-unsupported', config))
        .rejects.toThrow('Unsupported material type: unsupported');
    });

    it('should cache created materials', async () => {
      const config: MaterialConfig = { type: 'basic' };
      
      const material1 = await materialManager.createMaterial('test-cached', config);
      const material2 = await materialManager.createMaterial('test-cached', config);
      
      expect(material1).toBe(material2);
    });
  });

  describe('Material Retrieval', () => {
    it('should get cached material', async () => {
      const config: MaterialConfig = { type: 'basic' };
      await materialManager.createMaterial('test-get', config);
      
      const material = materialManager.getMaterial('test-get');
      expect(material).toBeDefined();
    });

    it('should return undefined for non-existent material', () => {
      const material = materialManager.getMaterial('non-existent');
      expect(material).toBeUndefined();
    });
  });

  describe('Instanced Materials', () => {
    it('should create instanced material from base material', async () => {
      const config: MaterialConfig = { type: 'standard' };
      const baseMaterial = await materialManager.createMaterial('base', config);
      
      const instancedMaterial = materialManager.createInstancedMaterial(baseMaterial);
      
      expect(baseMaterial.clone).toHaveBeenCalled();
      expect(instancedMaterial).toBeDefined();
    });

    it('should add instancing defines to standard materials', async () => {
      const config: MaterialConfig = { type: 'standard' };
      const baseMaterial = await materialManager.createMaterial('base', config);
      
      const instancedMaterial = materialManager.createInstancedMaterial(baseMaterial);
      
      expect(instancedMaterial.defines.USE_INSTANCING).toBe('');
    });
  });

  describe('Performance Optimization', () => {
    it('should optimize materials for performance', async () => {
      const config: MaterialConfig = { type: 'standard', roughness: 0.0, metalness: 1.0 };
      await materialManager.createMaterial('test-optimize', config);
      
      materialManager.optimizeMaterialsForPerformance();
      
      // Should not throw and should complete successfully
      expect(true).toBe(true);
    });

    it('should handle materials without float texture support', async () => {
      // Mock capabilities to not support float textures
      mockRenderer.capabilities.floatFragmentTextures = false;
      
      const config: MaterialConfig = { type: 'standard', roughness: 0.0, metalness: 1.0 };
      const material = await materialManager.createMaterial('test-no-float', config) as THREE.MeshStandardMaterial;
      
      materialManager.optimizeMaterialsForPerformance();
      
      expect(material.roughness).toBeGreaterThanOrEqual(0.1);
      expect(material.metalness).toBeLessThanOrEqual(0.9);
    });
  });

  describe('Statistics', () => {
    it('should return accurate stats', async () => {
      const textureConfig: TextureConfig = { url: 'test.jpg' };
      const materialConfig: MaterialConfig = { type: 'basic' };
      
      await materialManager.loadTexture(textureConfig);
      await materialManager.createMaterial('test-stats', materialConfig);
      
      const stats = materialManager.getStats();
      
      expect(stats.textureCount).toBe(1);
      expect(stats.materialCount).toBe(1);
      expect(stats.textureMemoryUsage).toBeGreaterThan(0);
    });

    it('should calculate texture memory usage correctly', async () => {
      const textureConfig: TextureConfig = { url: 'test.jpg' };
      await materialManager.loadTexture(textureConfig);
      
      const stats = materialManager.getStats();
      
      // 512x512 RGBA = 1,048,576 bytes
      expect(stats.textureMemoryUsage).toBe(512 * 512 * 4);
    });
  });

  describe('Dispose', () => {
    it('should dispose all textures and materials', async () => {
      const textureConfig: TextureConfig = { url: 'test.jpg' };
      const materialConfig: MaterialConfig = { type: 'basic' };
      
      const texture = await materialManager.loadTexture(textureConfig);
      const material = await materialManager.createMaterial('test-dispose', materialConfig);
      
      materialManager.dispose();
      
      expect(texture.dispose).toHaveBeenCalled();
      expect(material.dispose).toHaveBeenCalled();
      
      const stats = materialManager.getStats();
      expect(stats.textureCount).toBe(0);
      expect(stats.materialCount).toBe(0);
    });
  });
});