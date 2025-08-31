import * as THREE from 'three';
import { Environment } from '../Environment';
import { TerrainGenerator } from '../TerrainGenerator';
import { LightingSystem } from '../LightingSystem';
import { EnvironmentConfig, EnvironmentObject } from '../types';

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

describe('Environment Integration Tests', () => {
  let scene: THREE.Scene;
  let environment: Environment;

  beforeEach(() => {
    scene = new THREE.Scene();
    environment = new Environment(scene);
  });

  afterEach(() => {
    environment.clear();
  });

  describe('complete environment setup', () => {
    it('should create a complete city environment', async () => {
      await environment.loadPreset('city');
      
      // Verify environment is loaded
      expect(environment.getCurrentPreset()).toBe('city');
      expect(environment.getObjects().length).toBeGreaterThan(0);
      
      // Verify lighting is set up
      const lightingSystem = environment.getLightingSystem();
      expect(lightingSystem.getAmbientLight()).toBeDefined();
      expect(lightingSystem.getDirectionalLight()).toBeDefined();
      
      // Verify scene has objects
      expect(scene.children.length).toBeGreaterThan(0);
    });

    it('should handle environment switching', async () => {
      // Load city first
      await environment.loadPreset('city');
      const cityObjects = environment.getObjects().length;
      
      // Switch to racing track
      await environment.loadPreset('racing_track');
      expect(environment.getCurrentPreset()).toBe('racing_track');
      
      // Objects should be different
      const trackObjects = environment.getObjects().length;
      expect(trackObjects).not.toBe(cityObjects);
    });

    it('should maintain performance with multiple objects', async () => {
      await environment.loadPreset('city');
      
      // Add many objects
      const objectPromises = [];
      for (let i = 0; i < 50; i++) {
        const object: EnvironmentObject = {
          id: `perf_test_${i}`,
          type: 'obstacle',
          position: new THREE.Vector3(
            Math.random() * 100 - 50,
            0,
            Math.random() * 100 - 50
          ),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1, 1, 1)
        };
        objectPromises.push(environment.addObject(object));
      }
      
      await Promise.all(objectPromises);
      
      expect(environment.getObjects().length).toBeGreaterThan(50);
      
      // Update should still work efficiently
      const startTime = performance.now();
      environment.update(0.016);
      const endTime = performance.now();
      
      expect(endTime - startTime).toBeLessThan(10); // Should complete in less than 10ms
    });
  });

  describe('dynamic environment updates', () => {
    beforeEach(async () => {
      await environment.loadPreset('city');
    });

    it('should handle dynamic object animations', async () => {
      const dynamicObject: EnvironmentObject = {
        id: 'spinning_object',
        type: 'obstacle',
        position: new THREE.Vector3(0, 1, 0),
        rotation: new THREE.Euler(0, 0, 0),
        scale: new THREE.Vector3(1, 1, 1),
        dynamic: true,
        animation: {
          type: 'rotate',
          speed: Math.PI // 180 degrees per second
        }
      };

      await environment.addObject(dynamicObject);
      const addedObject = environment.getObjects().find(obj => obj.id === 'spinning_object');
      
      expect(addedObject?.mesh).toBeDefined();
      
      const initialRotation = addedObject?.mesh?.rotation.y || 0;
      
      // Update for 1 second
      environment.update(1.0);
      
      const finalRotation = addedObject?.mesh?.rotation.y || 0;
      expect(Math.abs(finalRotation - initialRotation)).toBeCloseTo(Math.PI, 1);
    });

    it('should handle lighting time of day changes', () => {
      const lightingSystem = environment.getLightingSystem();
      
      // Test different times of day
      const times = [0.0, 0.25, 0.5, 0.75, 1.0]; // Night, dawn, noon, dusk, night
      
      for (const time of times) {
        lightingSystem.setTimeOfDay(time);
        expect(lightingSystem.getTimeOfDay()).toBe(time);
        
        // Lighting should be updated
        expect(lightingSystem.getAmbientLight()).toBeDefined();
        expect(lightingSystem.getDirectionalLight()).toBeDefined();
      }
    });
  });

  describe('environment presets validation', () => {
    const presets = ['city', 'racing_track', 'off_road', 'parking_lot'] as const;

    presets.forEach(preset => {
      it(`should load ${preset} preset successfully`, async () => {
        await environment.loadPreset(preset);
        
        expect(environment.getCurrentPreset()).toBe(preset);
        expect(environment.getLightingSystem().getAmbientLight()).toBeDefined();
        expect(environment.getLightingSystem().getDirectionalLight()).toBeDefined();
        
        // Each preset should have some objects or terrain
        const hasObjects = environment.getObjects().length > 0;
        const hasSceneChildren = scene.children.length > 0;
        
        expect(hasObjects || hasSceneChildren).toBe(true);
      });
    });
  });

  describe('memory management', () => {
    it('should properly clean up when switching environments', async () => {
      // Load first environment
      await environment.loadPreset('city');
      const initialChildCount = scene.children.length;
      
      // Load second environment
      await environment.loadPreset('racing_track');
      
      // Scene should not accumulate objects indefinitely
      expect(scene.children.length).toBeLessThanOrEqual(initialChildCount * 2);
      
      // Clear should remove everything
      environment.clear();
      expect(scene.children.length).toBe(0);
      expect(environment.getObjects().length).toBe(0);
    });

    it('should handle rapid environment switching', async () => {
      const presets = ['city', 'racing_track', 'off_road', 'parking_lot'] as const;
      
      for (let i = 0; i < 3; i++) {
        for (const preset of presets) {
          await environment.loadPreset(preset);
          expect(environment.getCurrentPreset()).toBe(preset);
        }
      }
      
      // Should still work after rapid switching
      expect(environment.getLightingSystem().getAmbientLight()).toBeDefined();
      expect(environment.getLightingSystem().getDirectionalLight()).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('should handle invalid object additions gracefully', async () => {
      await environment.loadPreset('city');
      
      const invalidObject = {
        id: 'invalid',
        type: 'unknown_type' as any,
        position: new THREE.Vector3(0, 0, 0),
        rotation: new THREE.Euler(0, 0, 0),
        scale: new THREE.Vector3(1, 1, 1)
      };

      // Should not throw, should create generic object
      await expect(environment.addObject(invalidObject)).resolves.not.toThrow();
      
      const addedObject = environment.getObjects().find(obj => obj.id === 'invalid');
      expect(addedObject).toBeDefined();
      expect(addedObject?.mesh).toBeDefined();
    });

    it('should handle missing configuration properties', async () => {
      const minimalConfig: EnvironmentConfig = {
        preset: 'city',
        terrain: {
          type: 'flat',
          size: 100
        },
        lighting: {
          ambientIntensity: 0.4,
          directionalIntensity: 0.8,
          directionalPosition: new THREE.Vector3(50, 100, 50),
          shadows: false
        },
        objects: []
      };

      await expect(environment.initialize(minimalConfig)).resolves.not.toThrow();
      expect(environment.getCurrentPreset()).toBe('city');
    });
  });

  describe('terrain and lighting integration', () => {
    it('should coordinate terrain and lighting properly', async () => {
      await environment.loadPreset('city');
      
      const lightingSystem = environment.getLightingSystem();
      const directionalLight = lightingSystem.getDirectionalLight();
      
      expect(directionalLight).toBeDefined();
      expect(directionalLight?.castShadow).toBe(true);
      
      // Terrain should be present in scene
      expect(scene.children.length).toBeGreaterThan(0);
      
      // Should be able to update lighting without affecting terrain
      lightingSystem.setTimeOfDay(0.8);
      expect(scene.children.length).toBeGreaterThan(0); // Terrain still there
    });
  });
});