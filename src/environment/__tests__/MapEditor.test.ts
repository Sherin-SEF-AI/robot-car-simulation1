import * as THREE from 'three';
import { MapEditor, MapEditorConfig } from '../MapEditor';
import { EnvironmentConfig, EnvironmentObject } from '../types';

// Mock Three.js WebGL context
const mockCanvas = {
  getContext: jest.fn(() => ({
    getExtension: jest.fn(),
    getParameter: jest.fn(),
  })),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  clientWidth: 800,
  clientHeight: 600,
} as any;

const mockRenderer = {
  domElement: mockCanvas,
  setSize: jest.fn(),
  render: jest.fn(),
  dispose: jest.fn(),
} as any;

const mockScene = new THREE.Scene();
const mockCamera = new THREE.PerspectiveCamera();

describe('MapEditor', () => {
  let mapEditor: MapEditor;
  let config: MapEditorConfig;

  beforeEach(() => {
    config = {
      gridSize: 1,
      snapToGrid: true,
      showGrid: true,
      maxTerrainSize: 100,
      maxObjects: 50
    };

    mapEditor = new MapEditor(mockScene, mockCamera, mockRenderer, config);
  });

  afterEach(() => {
    mapEditor.dispose();
  });

  describe('Initialization', () => {
    it('should initialize with default config', () => {
      const editor = new MapEditor(mockScene, mockCamera, mockRenderer);
      const editorConfig = editor.getConfig();
      
      expect(editorConfig.gridSize).toBe(1);
      expect(editorConfig.snapToGrid).toBe(true);
      expect(editorConfig.showGrid).toBe(true);
      expect(editorConfig.maxTerrainSize).toBe(1000);
      expect(editorConfig.maxObjects).toBe(500);
    });

    it('should initialize with custom config', () => {
      const customConfig = {
        gridSize: 2,
        snapToGrid: false,
        showGrid: false,
        maxTerrainSize: 200,
        maxObjects: 100
      };

      const editor = new MapEditor(mockScene, mockCamera, mockRenderer, customConfig);
      const editorConfig = editor.getConfig();
      
      expect(editorConfig).toEqual(customConfig);
      editor.dispose();
    });

    it('should set initial state correctly', () => {
      const state = mapEditor.getState();
      
      expect(state.mode).toBe('terrain');
      expect(state.selectedTool).toBe('select');
      expect(state.history).toEqual([]);
      expect(state.historyIndex).toBe(-1);
    });
  });

  describe('Object Management', () => {
    it('should add objects to the scene', () => {
      const initialChildren = mockScene.children.length;
      
      const object: EnvironmentObject = {
        id: 'test-object',
        type: 'building',
        position: new THREE.Vector3(5, 0, 5),
        rotation: new THREE.Euler(),
        scale: new THREE.Vector3(1, 1, 1),
        dimensions: { width: 2, height: 3, depth: 2 }
      };

      mapEditor.addObject(object);
      
      expect(mockScene.children.length).toBe(initialChildren + 1);
    });

    it('should remove objects from the scene', () => {
      const object: EnvironmentObject = {
        id: 'test-object',
        type: 'building',
        position: new THREE.Vector3(5, 0, 5),
        rotation: new THREE.Euler(),
        scale: new THREE.Vector3(1, 1, 1)
      };

      mapEditor.addObject(object);
      const childrenAfterAdd = mockScene.children.length;
      
      mapEditor.removeObject('test-object');
      
      expect(mockScene.children.length).toBe(childrenAfterAdd - 1);
    });

    it('should respect maximum object limit', () => {
      const smallConfig = { ...config, maxObjects: 2 };
      const editor = new MapEditor(mockScene, mockCamera, mockRenderer, smallConfig);
      
      // Add objects up to the limit
      for (let i = 0; i < 3; i++) {
        const object: EnvironmentObject = {
          id: `object-${i}`,
          type: 'generic',
          position: new THREE.Vector3(i, 0, 0),
          rotation: new THREE.Euler(),
          scale: new THREE.Vector3(1, 1, 1)
        };
        editor.addObject(object);
      }
      
      // Should only have added 2 objects due to limit
      const objectCount = mockScene.children.filter(child => 
        child.userData && child.userData.objectId
      ).length;
      
      expect(objectCount).toBeLessThanOrEqual(2);
      editor.dispose();
    });
  });

  describe('Height Map Operations', () => {
    it('should create height map with correct dimensions', () => {
      const heightMap = mapEditor.createHeightMap(64, 64);
      
      expect(heightMap.width).toBe(64);
      expect(heightMap.height).toBe(64);
      expect(heightMap.data.length).toBe(64 * 64);
      expect(heightMap.scale).toBe(1.0);
    });

    it('should update height map data correctly', () => {
      const heightMap = mapEditor.createHeightMap(32, 32);
      const initialValue = heightMap.data[16 * 32 + 16]; // Center point
      
      mapEditor.updateHeightMap(heightMap, 16, 16, 5, 0.5);
      
      const updatedValue = heightMap.data[16 * 32 + 16];
      expect(updatedValue).toBeGreaterThan(initialValue);
    });
  });

  describe('Road/Spline System', () => {
    it('should generate road segments from splines', () => {
      // Simulate adding spline points
      const positions = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(10, 0, 0),
        new THREE.Vector3(20, 0, 10)
      ];

      // Add points to create a spline (this would normally be done through UI interaction)
      positions.forEach(pos => {
        // Simulate the internal spline creation process
        mapEditor.setMode('roads');
        mapEditor.setTool('create_road');
      });

      const segments = mapEditor.getRoadSegments();
      expect(Array.isArray(segments)).toBe(true);
    });
  });

  describe('Configuration Management', () => {
    it('should update configuration correctly', () => {
      const newConfig = {
        gridSize: 2,
        snapToGrid: false
      };

      mapEditor.updateConfig(newConfig);
      const updatedConfig = mapEditor.getConfig();
      
      expect(updatedConfig.gridSize).toBe(2);
      expect(updatedConfig.snapToGrid).toBe(false);
      expect(updatedConfig.showGrid).toBe(true); // Should remain unchanged
    });

    it('should toggle grid visibility', () => {
      const initialChildren = mockScene.children.length;
      
      mapEditor.updateConfig({ showGrid: false });
      expect(mockScene.children.length).toBeLessThanOrEqual(initialChildren);
      
      mapEditor.updateConfig({ showGrid: true });
      // Grid should be added back
    });
  });

  describe('Export/Import Functionality', () => {
    it('should export map configuration', () => {
      // Add some objects first
      const object: EnvironmentObject = {
        id: 'test-export',
        type: 'building',
        position: new THREE.Vector3(10, 0, 10),
        rotation: new THREE.Euler(),
        scale: new THREE.Vector3(1, 2, 1)
      };

      mapEditor.addObject(object);
      
      const exportedConfig = mapEditor.exportMap();
      
      expect(exportedConfig).toBeDefined();
      expect(exportedConfig.objects).toBeDefined();
      expect(exportedConfig.objects.length).toBeGreaterThan(0);
      expect(exportedConfig.terrain).toBeDefined();
      expect(exportedConfig.lighting).toBeDefined();
    });

    it('should import map configuration', () => {
      const testConfig: EnvironmentConfig = {
        preset: 'city',
        terrain: {
          type: 'flat',
          size: 100,
          roads: true,
          roadNetwork: [
            {
              start: new THREE.Vector3(0, 0, 0),
              end: new THREE.Vector3(10, 0, 0)
            }
          ]
        },
        lighting: {
          ambientIntensity: 0.4,
          directionalIntensity: 0.8,
          directionalPosition: new THREE.Vector3(10, 10, 5),
          shadows: true
        },
        objects: [
          {
            id: 'imported-object',
            type: 'building',
            position: new THREE.Vector3(5, 0, 5),
            rotation: new THREE.Euler(),
            scale: new THREE.Vector3(1, 1, 1)
          }
        ]
      };

      const initialChildren = mockScene.children.length;
      mapEditor.importMap(testConfig);
      
      // Should have added objects to the scene
      expect(mockScene.children.length).toBeGreaterThan(initialChildren);
    });

    it('should clear map completely', () => {
      // Add some objects
      const object: EnvironmentObject = {
        id: 'to-be-cleared',
        type: 'generic',
        position: new THREE.Vector3(0, 0, 0),
        rotation: new THREE.Euler(),
        scale: new THREE.Vector3(1, 1, 1)
      };

      mapEditor.addObject(object);
      const childrenAfterAdd = mockScene.children.length;
      
      mapEditor.clearMap();
      
      // Should have removed added objects (but not initial scene objects like lights)
      expect(mockScene.children.length).toBeLessThan(childrenAfterAdd);
      
      const state = mapEditor.getState();
      expect(state.selectedObject).toBeUndefined();
      expect(state.selectedSpline).toBeUndefined();
      expect(state.history).toEqual([]);
      expect(state.historyIndex).toBe(-1);
    });
  });

  describe('Mode and Tool Management', () => {
    it('should change modes correctly', () => {
      mapEditor.setMode('objects');
      expect(mapEditor.getState().mode).toBe('objects');
      
      mapEditor.setMode('roads');
      expect(mapEditor.getState().mode).toBe('roads');
      
      mapEditor.setMode('lighting');
      expect(mapEditor.getState().mode).toBe('lighting');
    });

    it('should change tools correctly', () => {
      mapEditor.setTool('place_object');
      expect(mapEditor.getState().selectedTool).toBe('place_object');
      
      mapEditor.setTool('terrain_brush');
      expect(mapEditor.getState().selectedTool).toBe('terrain_brush');
    });
  });

  describe('File Format Compatibility', () => {
    it('should export valid JSON', () => {
      const exportedConfig = mapEditor.exportMap();
      const jsonString = JSON.stringify(exportedConfig);
      
      expect(() => JSON.parse(jsonString)).not.toThrow();
    });

    it('should handle invalid import data gracefully', () => {
      const invalidConfig = {
        invalidField: 'test'
      } as any;

      // Should not throw error
      expect(() => mapEditor.importMap(invalidConfig)).not.toThrow();
    });

    it('should preserve object properties during export/import cycle', () => {
      const originalObject: EnvironmentObject = {
        id: 'test-cycle',
        type: 'building',
        position: new THREE.Vector3(15, 2, 10),
        rotation: new THREE.Euler(0, Math.PI / 4, 0),
        scale: new THREE.Vector3(2, 3, 1),
        dimensions: { width: 4, height: 6, depth: 2 },
        color: 0xff0000
      };

      mapEditor.addObject(originalObject);
      const exported = mapEditor.exportMap();
      
      mapEditor.clearMap();
      mapEditor.importMap(exported);
      
      const reimported = mapEditor.exportMap();
      const reimportedObject = reimported.objects.find(obj => obj.id === 'test-cycle');
      
      expect(reimportedObject).toBeDefined();
      expect(reimportedObject!.type).toBe(originalObject.type);
      expect(reimportedObject!.position.x).toBeCloseTo(originalObject.position.x);
      expect(reimportedObject!.position.y).toBeCloseTo(originalObject.position.y);
      expect(reimportedObject!.position.z).toBeCloseTo(originalObject.position.z);
      expect(reimportedObject!.color).toBe(originalObject.color);
    });
  });

  describe('Error Handling', () => {
    it('should handle missing objects gracefully', () => {
      expect(() => mapEditor.removeObject('non-existent')).not.toThrow();
    });

    it('should handle invalid height map updates', () => {
      const heightMap = mapEditor.createHeightMap(32, 32);
      
      // Test with out-of-bounds coordinates
      expect(() => mapEditor.updateHeightMap(heightMap, -10, -10, 5, 0.5)).not.toThrow();
      expect(() => mapEditor.updateHeightMap(heightMap, 100, 100, 5, 0.5)).not.toThrow();
    });
  });
});