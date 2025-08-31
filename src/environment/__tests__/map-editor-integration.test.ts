import * as THREE from 'three';
import { MapEditor } from '../MapEditor';
import { TerrainEditor } from '../TerrainEditor';
import { EnvironmentConfig, EnvironmentObject } from '../types';

// Mock Three.js WebGL context
const mockCanvas = {
  getContext: jest.fn(() => ({
    getExtension: jest.fn(),
    getParameter: jest.fn(),
    fillStyle: '',
    fillRect: jest.fn(),
    getImageData: jest.fn(() => ({
      data: new Uint8ClampedArray(64 * 64 * 4)
    })),
    putImageData: jest.fn()
  })),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  clientWidth: 800,
  clientHeight: 600,
  width: 64,
  height: 64
} as any;

const mockRenderer = {
  domElement: mockCanvas,
  setSize: jest.fn(),
  render: jest.fn(),
  dispose: jest.fn(),
} as any;

// Mock document.createElement
Object.defineProperty(document, 'createElement', {
  value: jest.fn(() => mockCanvas),
  writable: true
});

describe('Map Editor Integration', () => {
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let mapEditor: MapEditor;
  let terrainEditor: TerrainEditor;

  beforeEach(() => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera();
    mapEditor = new MapEditor(scene, camera, mockRenderer);
    terrainEditor = new TerrainEditor(64);
  });

  afterEach(() => {
    mapEditor.dispose();
    terrainEditor.dispose();
  });

  describe('Complete Workflow', () => {
    it('should handle complete map creation workflow', () => {
      // 1. Create terrain
      const terrain = terrainEditor.createTerrain(scene, 100);
      expect(terrain).toBeInstanceOf(THREE.Mesh);

      // 2. Add objects to map
      const building: EnvironmentObject = {
        id: 'building-1',
        type: 'building',
        position: new THREE.Vector3(10, 0, 10),
        rotation: new THREE.Euler(),
        scale: new THREE.Vector3(2, 3, 2),
        dimensions: { width: 4, height: 6, depth: 4 },
        color: 0x8B4513
      };

      mapEditor.addObject(building);

      const tree: EnvironmentObject = {
        id: 'tree-1',
        type: 'tree',
        position: new THREE.Vector3(-5, 0, 15),
        rotation: new THREE.Euler(),
        scale: new THREE.Vector3(1, 1, 1),
        dimensions: { width: 2, height: 8, depth: 2 },
        color: 0x228B22
      };

      mapEditor.addObject(tree);

      // 3. Export the complete map
      const exportedMap = mapEditor.exportMap();
      
      expect(exportedMap.objects).toHaveLength(2);
      expect(exportedMap.objects.find(obj => obj.id === 'building-1')).toBeDefined();
      expect(exportedMap.objects.find(obj => obj.id === 'tree-1')).toBeDefined();

      // 4. Clear and reimport
      mapEditor.clearMap();
      mapEditor.importMap(exportedMap);

      // 5. Verify reimport worked
      const reExported = mapEditor.exportMap();
      expect(reExported.objects).toHaveLength(2);
    });

    it('should handle terrain editing and export/import', () => {
      // Create terrain
      terrainEditor.createTerrain(scene, 50);

      // Edit terrain height
      const brush = {
        size: 0.1,
        strength: 0.5,
        falloff: 'smooth' as const,
        shape: 'circle' as const
      };

      terrainEditor.paintHeight(0.5, 0.5, brush, 0.2);
      terrainEditor.smoothTerrain(0.3, 0.7, brush);

      // Export height data
      const heightData = terrainEditor.exportHeightMap();
      expect(heightData).toBeInstanceOf(Float32Array);

      // Export splat data
      const splatData = terrainEditor.exportSplatMap();
      expect(splatData).toBeInstanceOf(Uint8Array);

      // Create new terrain editor and import data
      const newTerrainEditor = new TerrainEditor(64);
      newTerrainEditor.importHeightMap(heightData);
      newTerrainEditor.importSplatMap(splatData);

      // Verify data was imported
      const reimportedHeight = newTerrainEditor.exportHeightMap();
      const reimportedSplat = newTerrainEditor.exportSplatMap();

      expect(reimportedHeight).toEqual(heightData);
      expect(reimportedSplat).toEqual(splatData);

      newTerrainEditor.dispose();
    });

    it('should handle complex scene with multiple elements', () => {
      // Create terrain
      terrainEditor.createTerrain(scene, 200);

      // Add multiple objects of different types
      const objects: EnvironmentObject[] = [
        {
          id: 'building-1',
          type: 'building',
          position: new THREE.Vector3(20, 0, 20),
          rotation: new THREE.Euler(),
          scale: new THREE.Vector3(1, 1, 1),
          color: 0xFF0000
        },
        {
          id: 'building-2',
          type: 'building',
          position: new THREE.Vector3(-20, 0, 20),
          rotation: new THREE.Euler(0, Math.PI / 2, 0),
          scale: new THREE.Vector3(1.5, 2, 1),
          color: 0x00FF00
        },
        {
          id: 'obstacle-1',
          type: 'obstacle',
          position: new THREE.Vector3(0, 0, -30),
          rotation: new THREE.Euler(),
          scale: new THREE.Vector3(0.5, 0.5, 0.5),
          color: 0x0000FF
        },
        {
          id: 'tree-1',
          type: 'tree',
          position: new THREE.Vector3(15, 0, -15),
          rotation: new THREE.Euler(),
          scale: new THREE.Vector3(1, 1, 1),
          color: 0x228B22
        }
      ];

      objects.forEach(obj => mapEditor.addObject(obj));

      // Create road network
      mapEditor.setMode('roads');
      mapEditor.setTool('create_road');

      // Simulate adding road points (normally done through mouse interaction)
      // This is a simplified test since the actual road creation requires mouse events

      // Export complete scene
      const exportedConfig = mapEditor.exportMap();
      
      expect(exportedConfig.objects).toHaveLength(4);
      expect(exportedConfig.terrain).toBeDefined();
      expect(exportedConfig.lighting).toBeDefined();

      // Verify all object types are preserved
      const exportedBuildings = exportedConfig.objects.filter(obj => obj.type === 'building');
      const exportedTrees = exportedConfig.objects.filter(obj => obj.type === 'tree');
      const exportedObstacles = exportedConfig.objects.filter(obj => obj.type === 'obstacle');

      expect(exportedBuildings).toHaveLength(2);
      expect(exportedTrees).toHaveLength(1);
      expect(exportedObstacles).toHaveLength(1);

      // Test import/export cycle preserves data
      mapEditor.clearMap();
      mapEditor.importMap(exportedConfig);

      const reExported = mapEditor.exportMap();
      expect(reExported.objects).toHaveLength(4);
      
      // Verify specific object properties are preserved
      const reimportedBuilding = reExported.objects.find(obj => obj.id === 'building-1');
      expect(reimportedBuilding).toBeDefined();
      expect(reimportedBuilding!.color).toBe(0xFF0000);
      expect(reimportedBuilding!.position.x).toBeCloseTo(20);
      expect(reimportedBuilding!.position.z).toBeCloseTo(20);
    });
  });

  describe('File Format Compatibility', () => {
    it('should export valid JSON that can be parsed', () => {
      // Add some test data
      const testObject: EnvironmentObject = {
        id: 'test-json',
        type: 'generic',
        position: new THREE.Vector3(1, 2, 3),
        rotation: new THREE.Euler(0.1, 0.2, 0.3),
        scale: new THREE.Vector3(1.5, 2.0, 0.8)
      };

      mapEditor.addObject(testObject);
      const exported = mapEditor.exportMap();
      
      // Convert to JSON and back
      const jsonString = JSON.stringify(exported);
      expect(() => JSON.parse(jsonString)).not.toThrow();
      
      const parsed = JSON.parse(jsonString) as EnvironmentConfig;
      expect(parsed.objects).toHaveLength(1);
      expect(parsed.objects[0].id).toBe('test-json');
    });

    it('should handle standard map file formats', () => {
      const standardMapFormat: EnvironmentConfig = {
        preset: 'city',
        terrain: {
          type: 'flat',
          size: 100,
          roads: true,
          roadWidth: 4,
          roadNetwork: [
            {
              start: new THREE.Vector3(0, 0, 0),
              end: new THREE.Vector3(50, 0, 0)
            },
            {
              start: new THREE.Vector3(50, 0, 0),
              end: new THREE.Vector3(50, 0, 50)
            }
          ]
        },
        lighting: {
          ambientIntensity: 0.4,
          directionalIntensity: 0.8,
          directionalPosition: new THREE.Vector3(10, 10, 5),
          shadows: true,
          dayNightCycle: {
            enabled: true,
            cycleDuration: 300,
            startTime: 0.5,
            sunriseTime: 0.25,
            sunsetTime: 0.75
          }
        },
        objects: [
          {
            id: 'standard-building',
            type: 'building',
            position: new THREE.Vector3(25, 0, 25),
            rotation: new THREE.Euler(),
            scale: new THREE.Vector3(1, 1, 1),
            dimensions: { width: 10, height: 15, depth: 8 },
            color: 0x8B4513
          }
        ]
      };

      // Should import without errors
      expect(() => mapEditor.importMap(standardMapFormat)).not.toThrow();
      
      // Should export in compatible format
      const exported = mapEditor.exportMap();
      expect(exported.preset).toBeDefined();
      expect(exported.terrain).toBeDefined();
      expect(exported.lighting).toBeDefined();
      expect(exported.objects).toBeDefined();
    });
  });

  describe('Performance with Large Maps', () => {
    it('should handle maps with many objects efficiently', () => {
      const startTime = performance.now();
      
      // Add many objects
      for (let i = 0; i < 100; i++) {
        const object: EnvironmentObject = {
          id: `perf-object-${i}`,
          type: 'generic',
          position: new THREE.Vector3(
            (i % 10) * 5,
            0,
            Math.floor(i / 10) * 5
          ),
          rotation: new THREE.Euler(),
          scale: new THREE.Vector3(1, 1, 1)
        };
        
        mapEditor.addObject(object);
      }
      
      const addTime = performance.now() - startTime;
      
      // Export should be reasonably fast
      const exportStart = performance.now();
      const exported = mapEditor.exportMap();
      const exportTime = performance.now() - exportStart;
      
      expect(exported.objects).toHaveLength(100);
      expect(addTime).toBeLessThan(1000); // Should complete within 1 second
      expect(exportTime).toBeLessThan(500); // Export should be fast
    });

    it('should handle terrain editing operations efficiently', () => {
      terrainEditor.createTerrain(scene, 100);
      
      const brush = {
        size: 0.05,
        strength: 0.1,
        falloff: 'linear' as const,
        shape: 'circle' as const
      };

      const startTime = performance.now();
      
      // Perform many terrain operations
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

  describe('Error Recovery', () => {
    it('should recover from corrupted import data', () => {
      const corruptedData = {
        preset: 'invalid',
        terrain: null,
        lighting: undefined,
        objects: 'not-an-array'
      } as any;

      // Should not throw
      expect(() => mapEditor.importMap(corruptedData)).not.toThrow();
      
      // Should still be able to export
      const exported = mapEditor.exportMap();
      expect(exported).toBeDefined();
    });

    it('should handle missing object properties gracefully', () => {
      const incompleteObject = {
        id: 'incomplete',
        type: 'building'
        // Missing position, rotation, scale
      } as any;

      expect(() => mapEditor.addObject(incompleteObject)).not.toThrow();
    });

    it('should handle terrain editor errors gracefully', () => {
      const invalidBrush = {
        size: -1, // Invalid size
        strength: 2, // Invalid strength
        falloff: 'invalid' as any,
        shape: 'invalid' as any
      };

      terrainEditor.createTerrain(scene);
      
      // Should not throw with invalid brush
      expect(() => terrainEditor.paintHeight(0.5, 0.5, invalidBrush, 0.1)).not.toThrow();
    });
  });

  describe('Memory Management', () => {
    it('should properly dispose of resources', () => {
      // Create complex scene
      terrainEditor.createTerrain(scene, 100);
      
      for (let i = 0; i < 10; i++) {
        mapEditor.addObject({
          id: `dispose-test-${i}`,
          type: 'generic',
          position: new THREE.Vector3(i, 0, 0),
          rotation: new THREE.Euler(),
          scale: new THREE.Vector3(1, 1, 1)
        });
      }

      // Should dispose without errors
      expect(() => mapEditor.dispose()).not.toThrow();
      expect(() => terrainEditor.dispose()).not.toThrow();
    });

    it('should handle multiple dispose calls', () => {
      mapEditor.dispose();
      terrainEditor.dispose();
      
      // Should not throw on second dispose
      expect(() => mapEditor.dispose()).not.toThrow();
      expect(() => terrainEditor.dispose()).not.toThrow();
    });
  });
});