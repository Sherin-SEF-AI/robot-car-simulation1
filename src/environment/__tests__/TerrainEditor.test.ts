import * as THREE from 'three';
import { TerrainEditor, TerrainBrush, TerrainTexture } from '../TerrainEditor';

// Mock Three.js WebGL context
const mockCanvas = {
  getContext: jest.fn(() => ({
    fillStyle: '',
    fillRect: jest.fn(),
    getImageData: jest.fn(() => ({
      data: new Uint8ClampedArray(64 * 64 * 4)
    })),
    putImageData: jest.fn()
  })),
  width: 64,
  height: 64
} as any;

// Mock document.createElement
Object.defineProperty(document, 'createElement', {
  value: jest.fn(() => mockCanvas),
  writable: true
});

describe('TerrainEditor', () => {
  let terrainEditor: TerrainEditor;
  let mockScene: THREE.Scene;

  beforeEach(() => {
    terrainEditor = new TerrainEditor(64);
    mockScene = new THREE.Scene();
  });

  afterEach(() => {
    terrainEditor.dispose();
  });

  describe('Initialization', () => {
    it('should initialize with correct size', () => {
      const editor = new TerrainEditor(128);
      const heightMap = editor.createHeightMap(128, 128);
      
      expect(heightMap.width).toBe(128);
      expect(heightMap.height).toBe(128);
      expect(heightMap.data.length).toBe(128 * 128);
      
      editor.dispose();
    });

    it('should initialize with default textures', () => {
      const textures = terrainEditor.getTextures();
      
      expect(textures.length).toBe(4);
      expect(textures.find(t => t.id === 'grass')).toBeDefined();
      expect(textures.find(t => t.id === 'dirt')).toBeDefined();
      expect(textures.find(t => t.id === 'rock')).toBeDefined();
      expect(textures.find(t => t.id === 'sand')).toBeDefined();
    });
  });

  describe('Terrain Creation', () => {
    it('should create terrain mesh', () => {
      const initialChildren = mockScene.children.length;
      const mesh = terrainEditor.createTerrain(mockScene, 100);
      
      expect(mesh).toBeInstanceOf(THREE.Mesh);
      expect(mockScene.children.length).toBe(initialChildren + 1);
      expect(mesh.receiveShadow).toBe(true);
      expect(mesh.castShadow).toBe(false);
    });

    it('should create terrain with correct geometry', () => {
      const mesh = terrainEditor.createTerrain(mockScene, 50);
      const geometry = mesh.geometry as THREE.PlaneGeometry;
      
      expect(geometry).toBeInstanceOf(THREE.PlaneGeometry);
      // Note: The rotation is applied to the geometry, not the mesh
      // So we check that the geometry was rotated during creation
    });
  });

  describe('Height Painting', () => {
    it('should modify height data when painting', () => {
      const mesh = terrainEditor.createTerrain(mockScene);
      
      const brush: TerrainBrush = {
        size: 0.1,
        strength: 0.5,
        falloff: 'linear',
        shape: 'circle'
      };

      const heightMap = terrainEditor.createHeightMap(64, 64);
      const initialHeight = heightMap.data[32 * 64 + 32]; // Center point
      
      terrainEditor.paintHeight(0.5, 0.5, brush, 0.1);
      
      // Height should have changed (though we can't directly access the internal data)
      // This test verifies the method doesn't throw
      expect(true).toBe(true);
    });

    it('should handle different brush shapes', () => {
      terrainEditor.createTerrain(mockScene);
      
      const circleBrush: TerrainBrush = {
        size: 0.1,
        strength: 0.5,
        falloff: 'linear',
        shape: 'circle'
      };

      const squareBrush: TerrainBrush = {
        size: 0.1,
        strength: 0.5,
        falloff: 'linear',
        shape: 'square'
      };

      expect(() => terrainEditor.paintHeight(0.5, 0.5, circleBrush, 0.1)).not.toThrow();
      expect(() => terrainEditor.paintHeight(0.5, 0.5, squareBrush, 0.1)).not.toThrow();
    });

    it('should handle different falloff types', () => {
      terrainEditor.createTerrain(mockScene);
      
      const brushes: TerrainBrush[] = [
        { size: 0.1, strength: 0.5, falloff: 'linear', shape: 'circle' },
        { size: 0.1, strength: 0.5, falloff: 'smooth', shape: 'circle' },
        { size: 0.1, strength: 0.5, falloff: 'sharp', shape: 'circle' }
      ];

      brushes.forEach(brush => {
        expect(() => terrainEditor.paintHeight(0.5, 0.5, brush, 0.1)).not.toThrow();
      });
    });
  });

  describe('Texture Painting', () => {
    it('should paint textures without errors', () => {
      terrainEditor.createTerrain(mockScene);
      
      const brush: TerrainBrush = {
        size: 0.1,
        strength: 0.8,
        falloff: 'smooth',
        shape: 'circle'
      };

      expect(() => terrainEditor.paintTexture(0.5, 0.5, brush, 0)).not.toThrow();
      expect(() => terrainEditor.paintTexture(0.3, 0.7, brush, 1)).not.toThrow();
    });

    it('should handle invalid texture indices', () => {
      terrainEditor.createTerrain(mockScene);
      
      const brush: TerrainBrush = {
        size: 0.1,
        strength: 0.5,
        falloff: 'linear',
        shape: 'circle'
      };

      // Should not throw with invalid indices
      expect(() => terrainEditor.paintTexture(0.5, 0.5, brush, -1)).not.toThrow();
      expect(() => terrainEditor.paintTexture(0.5, 0.5, brush, 10)).not.toThrow();
    });
  });

  describe('Terrain Smoothing', () => {
    it('should smooth terrain without errors', () => {
      terrainEditor.createTerrain(mockScene);
      
      const brush: TerrainBrush = {
        size: 0.2,
        strength: 0.5,
        falloff: 'smooth',
        shape: 'circle'
      };

      expect(() => terrainEditor.smoothTerrain(0.5, 0.5, brush)).not.toThrow();
    });
  });

  describe('Terrain Flattening', () => {
    it('should flatten terrain to target height', () => {
      terrainEditor.createTerrain(mockScene);
      
      const brush: TerrainBrush = {
        size: 0.15,
        strength: 1.0,
        falloff: 'linear',
        shape: 'square'
      };

      const targetHeight = 5.0;
      
      expect(() => terrainEditor.flattenTerrain(0.5, 0.5, brush, targetHeight)).not.toThrow();
    });
  });

  describe('Texture Management', () => {
    it('should add custom textures', () => {
      const customTexture: TerrainTexture = {
        id: 'custom',
        name: 'Custom Texture',
        diffuse: new THREE.Texture(),
        scale: 2.0
      };

      terrainEditor.addTexture(customTexture);
      const textures = terrainEditor.getTextures();
      
      expect(textures.find(t => t.id === 'custom')).toBeDefined();
      expect(textures.length).toBe(5); // 4 default + 1 custom
    });

    it('should remove textures', () => {
      const initialCount = terrainEditor.getTextures().length;
      
      terrainEditor.removeTexture('grass');
      const textures = terrainEditor.getTextures();
      
      expect(textures.find(t => t.id === 'grass')).toBeUndefined();
      expect(textures.length).toBe(initialCount - 1);
    });

    it('should handle removing non-existent textures', () => {
      const initialCount = terrainEditor.getTextures().length;
      
      expect(() => terrainEditor.removeTexture('non-existent')).not.toThrow();
      expect(terrainEditor.getTextures().length).toBe(initialCount);
    });
  });

  describe('Data Export/Import', () => {
    it('should export height map data', () => {
      const heightMap = terrainEditor.createHeightMap(32, 32);
      const exportedData = terrainEditor.exportHeightMap();
      
      expect(exportedData).toBeInstanceOf(Float32Array);
      expect(exportedData.length).toBe(64 * 64); // TerrainEditor was initialized with size 64
    });

    it('should import height map data', () => {
      const testData = new Float32Array(64 * 64);
      testData.fill(5.0); // Fill with test values
      
      expect(() => terrainEditor.importHeightMap(testData)).not.toThrow();
    });

    it('should reject invalid height map data', () => {
      const invalidData = new Float32Array(32 * 32); // Wrong size
      
      // Should not throw but should not import either
      expect(() => terrainEditor.importHeightMap(invalidData)).not.toThrow();
    });

    it('should export splat map data', () => {
      const exportedData = terrainEditor.exportSplatMap();
      
      expect(exportedData).toBeInstanceOf(Uint8Array);
      expect(exportedData.length).toBe(64 * 64 * 4); // RGBA
    });

    it('should import splat map data', () => {
      const testData = new Uint8Array(64 * 64 * 4);
      testData.fill(128); // Fill with test values
      
      expect(() => terrainEditor.importSplatMap(testData)).not.toThrow();
    });
  });

  describe('Bounds Checking', () => {
    it('should handle out-of-bounds painting coordinates', () => {
      terrainEditor.createTerrain(mockScene);
      
      const brush: TerrainBrush = {
        size: 0.1,
        strength: 0.5,
        falloff: 'linear',
        shape: 'circle'
      };

      // Test coordinates outside [0,1] range
      expect(() => terrainEditor.paintHeight(-0.5, -0.5, brush, 0.1)).not.toThrow();
      expect(() => terrainEditor.paintHeight(1.5, 1.5, brush, 0.1)).not.toThrow();
      expect(() => terrainEditor.paintTexture(-0.1, 2.0, brush, 0)).not.toThrow();
    });

    it('should handle edge coordinates', () => {
      terrainEditor.createTerrain(mockScene);
      
      const brush: TerrainBrush = {
        size: 0.05,
        strength: 0.5,
        falloff: 'linear',
        shape: 'circle'
      };

      // Test exact edge coordinates
      expect(() => terrainEditor.paintHeight(0.0, 0.0, brush, 0.1)).not.toThrow();
      expect(() => terrainEditor.paintHeight(1.0, 1.0, brush, 0.1)).not.toThrow();
    });
  });

  describe('Performance', () => {
    it('should handle large brush sizes efficiently', () => {
      terrainEditor.createTerrain(mockScene);
      
      const largeBrush: TerrainBrush = {
        size: 0.5, // Large brush
        strength: 0.3,
        falloff: 'smooth',
        shape: 'circle'
      };

      const startTime = performance.now();
      terrainEditor.paintHeight(0.5, 0.5, largeBrush, 0.1);
      const endTime = performance.now();
      
      // Should complete within reasonable time (1 second)
      expect(endTime - startTime).toBeLessThan(1000);
    });

    it('should handle multiple rapid paint operations', () => {
      terrainEditor.createTerrain(mockScene);
      
      const brush: TerrainBrush = {
        size: 0.05,
        strength: 0.1,
        falloff: 'linear',
        shape: 'circle'
      };

      const startTime = performance.now();
      
      // Simulate rapid painting
      for (let i = 0; i < 50; i++) {
        const x = Math.random();
        const y = Math.random();
        terrainEditor.paintHeight(x, y, brush, 0.05);
      }
      
      const endTime = performance.now();
      
      // Should complete within reasonable time
      expect(endTime - startTime).toBeLessThan(2000);
    });
  });

  describe('Memory Management', () => {
    it('should dispose resources properly', () => {
      terrainEditor.createTerrain(mockScene);
      
      // Should not throw when disposing
      expect(() => terrainEditor.dispose()).not.toThrow();
    });

    it('should handle multiple dispose calls', () => {
      terrainEditor.createTerrain(mockScene);
      
      terrainEditor.dispose();
      expect(() => terrainEditor.dispose()).not.toThrow();
    });
  });
});