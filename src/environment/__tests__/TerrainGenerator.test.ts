import * as THREE from 'three';
import { TerrainGenerator } from '../TerrainGenerator';
import { TerrainConfig } from '../types';

// Mock Three.js to avoid WebGL context issues in tests
jest.mock('three', () => {
  const originalModule = jest.requireActual('three');
  return {
    ...originalModule,
    WebGLRenderer: jest.fn().mockImplementation(() => ({
      setSize: jest.fn(),
      render: jest.fn(),
      dispose: jest.fn(),
    })),
  };
});

describe('TerrainGenerator', () => {
  let terrainGenerator: TerrainGenerator;
  let scene: THREE.Scene;

  beforeEach(() => {
    terrainGenerator = new TerrainGenerator();
    scene = new THREE.Scene();
  });

  afterEach(() => {
    terrainGenerator.clear(scene);
  });

  describe('flat terrain generation', () => {
    it('should generate flat terrain', async () => {
      const config: TerrainConfig = {
        type: 'flat',
        size: 100
      };

      const terrain = await terrainGenerator.generate(config);
      
      expect(terrain).toBeDefined();
      expect(terrain).toBeInstanceOf(THREE.Group);
      expect(terrain.children.length).toBeGreaterThan(0);
    });

    it('should generate flat terrain with roads', async () => {
      const config: TerrainConfig = {
        type: 'flat',
        size: 100,
        roads: true,
        roadWidth: 8,
        roadNetwork: [
          {
            start: new THREE.Vector3(-50, 0, 0),
            end: new THREE.Vector3(50, 0, 0)
          }
        ]
      };

      const terrain = await terrainGenerator.generate(config);
      
      expect(terrain).toBeDefined();
      expect(terrain.children.length).toBeGreaterThan(1); // Terrain + roads
    });

    it('should generate terrain with parking spaces', async () => {
      const config: TerrainConfig = {
        type: 'flat',
        size: 100,
        parkingSpaces: true
      };

      const terrain = await terrainGenerator.generate(config);
      
      expect(terrain).toBeDefined();
      expect(terrain.children.length).toBeGreaterThan(1); // Terrain + parking spaces
    });
  });

  describe('rough terrain generation', () => {
    it('should generate rough terrain with elevation', async () => {
      const config: TerrainConfig = {
        type: 'rough',
        size: 100,
        elevation: true
      };

      const terrain = await terrainGenerator.generate(config);
      
      expect(terrain).toBeDefined();
      expect(terrain).toBeInstanceOf(THREE.Group);
      expect(terrain.children.length).toBeGreaterThan(0);
    });
  });

  describe('track generation', () => {
    it('should generate oval track', async () => {
      const config: TerrainConfig = {
        type: 'track',
        size: 200,
        trackLayout: 'oval',
        roadWidth: 12
      };

      const terrain = await terrainGenerator.generate(config);
      
      expect(terrain).toBeDefined();
      expect(terrain.children.length).toBeGreaterThan(1); // Base terrain + track
    });
  });

  describe('road network generation', () => {
    it('should generate multiple road segments', async () => {
      const roadNetwork = [
        {
          start: new THREE.Vector3(-50, 0, -50),
          end: new THREE.Vector3(50, 0, -50)
        },
        {
          start: new THREE.Vector3(-50, 0, 0),
          end: new THREE.Vector3(50, 0, 0)
        },
        {
          start: new THREE.Vector3(-50, 0, 50),
          end: new THREE.Vector3(50, 0, 50)
        }
      ];

      const config: TerrainConfig = {
        type: 'flat',
        size: 200,
        roads: true,
        roadWidth: 8,
        roadNetwork
      };

      const terrain = await terrainGenerator.generate(config);
      
      expect(terrain).toBeDefined();
      expect(terrain.children.length).toBe(2); // Base terrain + road group
      
      // Check that road group contains the correct number of segments
      const roadGroup = terrain.children.find(child => child.children.length === roadNetwork.length);
      expect(roadGroup).toBeDefined();
    });

    it('should handle empty road network', async () => {
      const config: TerrainConfig = {
        type: 'flat',
        size: 100,
        roads: true,
        roadWidth: 8,
        roadNetwork: []
      };

      const terrain = await terrainGenerator.generate(config);
      
      expect(terrain).toBeDefined();
      expect(terrain.children.length).toBe(2); // Base terrain + empty road group
    });
  });

  describe('terrain clearing', () => {
    it('should clear terrain from scene', async () => {
      const config: TerrainConfig = {
        type: 'flat',
        size: 100
      };

      const terrain = await terrainGenerator.generate(config);
      scene.add(terrain);
      
      expect(scene.children.length).toBe(1);
      
      terrainGenerator.clear(scene);
      
      expect(scene.children.length).toBe(0);
    });

    it('should handle clearing when no terrain exists', () => {
      expect(() => {
        terrainGenerator.clear(scene);
      }).not.toThrow();
    });
  });

  describe('terrain configuration validation', () => {
    it('should use default values for missing configuration', async () => {
      const config: TerrainConfig = {
        type: 'flat',
        size: 100
        // Missing optional properties
      };

      const terrain = await terrainGenerator.generate(config);
      
      expect(terrain).toBeDefined();
      expect(terrain.children.length).toBe(1); // Just base terrain
    });

    it('should handle different terrain sizes', async () => {
      const sizes = [50, 100, 200, 500];
      
      for (const size of sizes) {
        const config: TerrainConfig = {
          type: 'flat',
          size
        };

        const terrain = await terrainGenerator.generate(config);
        
        expect(terrain).toBeDefined();
        expect(terrain.children.length).toBeGreaterThan(0);
      }
    });
  });

  describe('road width configuration', () => {
    it('should respect custom road width', async () => {
      const roadWidths = [4, 8, 12, 16];
      
      for (const roadWidth of roadWidths) {
        const config: TerrainConfig = {
          type: 'flat',
          size: 100,
          roads: true,
          roadWidth,
          roadNetwork: [
            {
              start: new THREE.Vector3(-25, 0, 0),
              end: new THREE.Vector3(25, 0, 0)
            }
          ]
        };

        const terrain = await terrainGenerator.generate(config);
        
        expect(terrain).toBeDefined();
        expect(terrain.children.length).toBe(2); // Terrain + roads
      }
    });
  });
});