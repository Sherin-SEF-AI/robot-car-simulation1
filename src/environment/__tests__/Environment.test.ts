import * as THREE from 'three';
import { Environment } from '../Environment';
import { EnvironmentConfig, EnvironmentObject, WeatherType } from '../types';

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

describe('Environment', () => {
  let scene: THREE.Scene;
  let renderer: THREE.WebGLRenderer;
  let environment: Environment;

  beforeEach(() => {
    scene = new THREE.Scene();
    renderer = new THREE.WebGLRenderer();
    environment = new Environment(scene, renderer);
  });

  afterEach(() => {
    environment.clear();
  });

  describe('initialization', () => {
    it('should initialize with a scene', () => {
      expect(environment).toBeDefined();
      expect(environment.getCurrentPreset()).toBeNull();
    });

    it('should initialize with a configuration', async () => {
      const config: EnvironmentConfig = {
        preset: 'city',
        terrain: {
          type: 'flat',
          size: 100,
          roads: true,
          roadWidth: 8
        },
        lighting: {
          ambientIntensity: 0.4,
          directionalIntensity: 0.8,
          directionalPosition: new THREE.Vector3(50, 100, 50),
          shadows: true
        },
        objects: []
      };

      await environment.initialize(config);
      expect(environment.getCurrentPreset()).toBe('city');
    });
  });

  describe('preset loading', () => {
    it('should load city preset', async () => {
      await environment.loadPreset('city');
      expect(environment.getCurrentPreset()).toBe('city');
      expect(environment.getObjects().length).toBeGreaterThan(0);
    });

    it('should load racing track preset', async () => {
      await environment.loadPreset('racing_track');
      expect(environment.getCurrentPreset()).toBe('racing_track');
    });

    it('should load off-road preset', async () => {
      await environment.loadPreset('off_road');
      expect(environment.getCurrentPreset()).toBe('off_road');
    });

    it('should load parking lot preset', async () => {
      await environment.loadPreset('parking_lot');
      expect(environment.getCurrentPreset()).toBe('parking_lot');
    });
  });

  describe('object management', () => {
    beforeEach(async () => {
      await environment.loadPreset('city');
    });

    it('should add objects to the environment', async () => {
      const initialCount = environment.getObjects().length;
      
      const newObject: EnvironmentObject = {
        id: 'test_object',
        type: 'obstacle',
        position: new THREE.Vector3(10, 0, 10),
        rotation: new THREE.Euler(0, 0, 0),
        scale: new THREE.Vector3(1, 1, 1),
        color: 0xFF0000
      };

      await environment.addObject(newObject);
      expect(environment.getObjects().length).toBe(initialCount + 1);
      
      const addedObject = environment.getObjects().find(obj => obj.id === 'test_object');
      expect(addedObject).toBeDefined();
      expect(addedObject?.mesh).toBeDefined();
    });

    it('should remove objects from the environment', async () => {
      const objects = environment.getObjects();
      expect(objects.length).toBeGreaterThan(0);
      
      const objectToRemove = objects[0];
      const initialCount = objects.length;
      
      environment.removeObject(objectToRemove.id);
      expect(environment.getObjects().length).toBe(initialCount - 1);
      
      const removedObject = environment.getObjects().find(obj => obj.id === objectToRemove.id);
      expect(removedObject).toBeUndefined();
    });

    it('should handle removing non-existent objects gracefully', () => {
      const initialCount = environment.getObjects().length;
      environment.removeObject('non_existent_id');
      expect(environment.getObjects().length).toBe(initialCount);
    });
  });

  describe('lighting system', () => {
    beforeEach(async () => {
      await environment.loadPreset('city');
    });

    it('should provide access to lighting system', () => {
      const lightingSystem = environment.getLightingSystem();
      expect(lightingSystem).toBeDefined();
      expect(lightingSystem.getAmbientLight()).toBeDefined();
      expect(lightingSystem.getDirectionalLight()).toBeDefined();
    });

    it('should update lighting system', () => {
      const lightingSystem = environment.getLightingSystem();
      const initialTimeOfDay = lightingSystem.getTimeOfDay();
      
      lightingSystem.setTimeOfDay(0.8);
      expect(lightingSystem.getTimeOfDay()).toBe(0.8);
      expect(lightingSystem.getTimeOfDay()).not.toBe(initialTimeOfDay);
    });
  });

  describe('update cycle', () => {
    beforeEach(async () => {
      await environment.loadPreset('city');
    });

    it('should update without errors', () => {
      expect(() => {
        environment.update(0.016); // 60 FPS delta time
      }).not.toThrow();
    });

    it('should update dynamic objects', async () => {
      const dynamicObject: EnvironmentObject = {
        id: 'dynamic_test',
        type: 'obstacle',
        position: new THREE.Vector3(0, 0, 0),
        rotation: new THREE.Euler(0, 0, 0),
        scale: new THREE.Vector3(1, 1, 1),
        dynamic: true,
        animation: {
          type: 'rotate',
          speed: 1
        }
      };

      await environment.addObject(dynamicObject);
      const addedObject = environment.getObjects().find(obj => obj.id === 'dynamic_test');
      
      expect(addedObject).toBeDefined();
      expect(addedObject?.dynamic).toBe(true);
      expect(addedObject?.animation).toBeDefined();

      // Update should not throw
      expect(() => {
        environment.update(0.016);
      }).not.toThrow();
    });
  });

  describe('clearing', () => {
    beforeEach(async () => {
      await environment.loadPreset('city');
    });

    it('should clear all environment objects', () => {
      expect(environment.getObjects().length).toBeGreaterThan(0);
      
      environment.clear();
      
      expect(environment.getObjects().length).toBe(0);
      expect(environment.getCurrentPreset()).toBeNull();
    });
  });

  describe('object creation', () => {
    it('should create different types of objects', async () => {
      const objectTypes = ['building', 'tree', 'obstacle', 'road_sign', 'generic'] as const;
      
      for (const type of objectTypes) {
        const object: EnvironmentObject = {
          id: `test_${type}`,
          type,
          position: new THREE.Vector3(0, 0, 0),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1, 1, 1)
        };

        await environment.addObject(object);
        const addedObject = environment.getObjects().find(obj => obj.id === `test_${type}`);
        
        expect(addedObject).toBeDefined();
        expect(addedObject?.mesh).toBeDefined();
        expect(addedObject?.type).toBe(type);
      }
    });

    it('should apply object transformations correctly', async () => {
      const position = new THREE.Vector3(10, 5, -10);
      const rotation = new THREE.Euler(0, Math.PI / 2, 0);
      const scale = new THREE.Vector3(2, 2, 2);

      const object: EnvironmentObject = {
        id: 'transform_test',
        type: 'obstacle',
        position,
        rotation,
        scale
      };

      await environment.addObject(object);
      const addedObject = environment.getObjects().find(obj => obj.id === 'transform_test');
      
      expect(addedObject?.mesh?.position.x).toBeCloseTo(position.x);
      expect(addedObject?.mesh?.position.y).toBeCloseTo(position.y);
      expect(addedObject?.mesh?.position.z).toBeCloseTo(position.z);
      
      expect(addedObject?.mesh?.rotation.x).toBeCloseTo(rotation.x);
      expect(addedObject?.mesh?.rotation.y).toBeCloseTo(rotation.y);
      expect(addedObject?.mesh?.rotation.z).toBeCloseTo(rotation.z);
      
      expect(addedObject?.mesh?.scale.x).toBeCloseTo(scale.x);
      expect(addedObject?.mesh?.scale.y).toBeCloseTo(scale.y);
      expect(addedObject?.mesh?.scale.z).toBeCloseTo(scale.z);
    });
  });

  describe('weather system integration', () => {
    beforeEach(async () => {
      await environment.loadPreset('city');
    });

    it('should provide access to weather system', () => {
      const weatherSystem = environment.getWeatherSystem();
      expect(weatherSystem).toBeDefined();
      expect(weatherSystem.getCurrentWeather()).toBe('clear');
    });

    it('should set weather conditions', () => {
      environment.setWeather('rain', { intensity: 0.7 });
      
      const weatherSystem = environment.getWeatherSystem();
      expect(weatherSystem.getCurrentWeather()).toBe('rain');
    });

    it('should provide weather effects for physics integration', () => {
      environment.setWeather('snow', { intensity: 0.8 });
      
      const effects = environment.getWeatherEffects();
      expect(effects.frictionMultiplier).toBeLessThan(1.0);
      expect(effects.visibility).toBeLessThan(1.0);
      expect(effects.temperature).toBeLessThan(0);
    });

    it('should apply weather effects to lighting during update', () => {
      const lightingSystem = environment.getLightingSystem();
      const initialAmbient = lightingSystem.getAmbientLight()?.intensity;
      
      environment.setWeather('storm', { intensity: 0.9 });
      environment.update(0.016);
      
      const weatherAmbient = lightingSystem.getAmbientLight()?.intensity;
      expect(weatherAmbient).toBeLessThan(initialAmbient || 1);
    });

    it('should handle weather transitions smoothly', () => {
      environment.setWeather('clear');
      environment.update(0.016);
      
      environment.setWeather('fog', { intensity: 0.6 });
      environment.update(0.016);
      
      const effects = environment.getWeatherEffects();
      expect(effects.visibility).toBeLessThan(0.8);
      expect(effects.frictionMultiplier).toBeLessThan(1.0);
    });

    it('should clear weather effects when environment is cleared', () => {
      environment.setWeather('rain', { intensity: 0.8 });
      environment.clear();
      
      const weatherSystem = environment.getWeatherSystem();
      expect(weatherSystem.getCurrentWeather()).toBe('clear');
      
      const effects = environment.getWeatherEffects();
      expect(effects.visibility).toBe(1.0);
      expect(effects.frictionMultiplier).toBe(1.0);
    });

    it('should support all weather types', () => {
      const weatherTypes: WeatherType[] = ['clear', 'rain', 'fog', 'storm', 'snow'];
      
      weatherTypes.forEach(weather => {
        expect(() => {
          environment.setWeather(weather, { intensity: 0.5 });
          environment.update(0.016);
        }).not.toThrow();
        
        expect(environment.getWeatherSystem().getCurrentWeather()).toBe(weather);
      });
    });
  });
});