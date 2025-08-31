import * as THREE from 'three';
import { WeatherSystem } from '../WeatherSystem';
import { WeatherType } from '../types';

// Mock Three.js components
jest.mock('three', () => {
  const originalModule = jest.requireActual('three');
  return {
    ...originalModule,
    Points: jest.fn().mockImplementation((geometry, material) => ({
      geometry: {
        dispose: jest.fn(),
        getAttribute: jest.fn().mockReturnValue({
          count: 1000,
          array: new Float32Array(3000),
          needsUpdate: false
        })
      },
      material: {
        dispose: jest.fn()
      },
      isObject3D: true,
      type: 'Points'
    })),
    BufferGeometry: jest.fn().mockImplementation(() => ({
      setAttribute: jest.fn(),
      dispose: jest.fn()
    })),
    BufferAttribute: jest.fn(),
    PointsMaterial: jest.fn(),
    Fog: jest.fn()
  };
});

describe('WeatherSystem', () => {
  let scene: THREE.Scene;
  let renderer: THREE.WebGLRenderer;
  let weatherSystem: WeatherSystem;

  beforeEach(() => {
    scene = {
      add: jest.fn(),
      remove: jest.fn(),
      fog: null
    } as any;
    renderer = {
      domElement: document.createElement('canvas')
    } as THREE.WebGLRenderer;
    weatherSystem = new WeatherSystem(scene, renderer);
  });

  afterEach(() => {
    weatherSystem.clear();
  });

  describe('initialization', () => {
    it('should initialize with clear weather', () => {
      expect(weatherSystem.getCurrentWeather()).toBe('clear');
    });

    it('should have default weather effects', () => {
      const effects = weatherSystem.getWeatherEffects();
      expect(effects.visibility).toBe(1.0);
      expect(effects.frictionMultiplier).toBe(1.0);
      expect(effects.lightingMultiplier).toBe(1.0);
      expect(effects.precipitation).toBe(0);
    });
  });

  describe('weather transitions', () => {
    it('should change weather type', () => {
      weatherSystem.setWeather('rain');
      expect(weatherSystem.getCurrentWeather()).toBe('rain');
    });

    it('should apply rain effects', () => {
      weatherSystem.setWeather('rain', { intensity: 0.7 });
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.visibility).toBeLessThan(1.0);
      expect(effects.frictionMultiplier).toBeLessThan(1.0);
      expect(effects.precipitation).toBeGreaterThan(0);
    });

    it('should apply fog effects', () => {
      weatherSystem.setWeather('fog', { intensity: 0.8 });
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.visibility).toBeLessThan(0.5);
      expect(effects.frictionMultiplier).toBeLessThan(1.0);
      expect(effects.precipitation).toBe(0);
    });

    it('should apply storm effects', () => {
      weatherSystem.setWeather('storm', { intensity: 0.9 });
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.visibility).toBeLessThan(0.5);
      expect(effects.frictionMultiplier).toBeLessThan(0.5);
      expect(effects.precipitation).toBeGreaterThan(0.5);
      expect(effects.windStrength).toBeGreaterThan(0.5);
    });

    it('should apply snow effects', () => {
      weatherSystem.setWeather('snow', { intensity: 0.6 });
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.visibility).toBeLessThan(1.0);
      expect(effects.frictionMultiplier).toBeLessThan(0.6); // Adjusted expectation
      expect(effects.temperature).toBeLessThan(0);
    });

    it('should return to clear weather', () => {
      weatherSystem.setWeather('rain');
      weatherSystem.setWeather('clear');
      
      const effects = weatherSystem.getWeatherEffects();
      expect(effects.visibility).toBe(1.0);
      expect(effects.frictionMultiplier).toBe(1.0);
      expect(effects.precipitation).toBe(0);
    });
  });

  describe('wind system', () => {
    it('should set wind direction and strength', () => {
      const direction = new THREE.Vector3(1, 0, 0.5);
      const strength = 0.7;
      
      weatherSystem.setWind(direction, strength);
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.windStrength).toBe(strength);
      expect(effects.windDirection.x).toBeCloseTo(direction.clone().normalize().x);
    });

    it('should clamp wind strength between 0 and 1', () => {
      weatherSystem.setWind(new THREE.Vector3(1, 0, 0), 1.5);
      expect(weatherSystem.getWeatherEffects().windStrength).toBe(1.0);
      
      weatherSystem.setWind(new THREE.Vector3(1, 0, 0), -0.5);
      expect(weatherSystem.getWeatherEffects().windStrength).toBe(0);
    });
  });

  describe('weather configuration', () => {
    it('should apply custom temperature', () => {
      weatherSystem.setWeather('rain', { temperature: 5 });
      const effects = weatherSystem.getWeatherEffects();
      expect(effects.temperature).toBe(5);
    });

    it('should apply custom intensity', () => {
      weatherSystem.setWeather('rain', { intensity: 0.3 });
      const effects = weatherSystem.getWeatherEffects();
      expect(effects.precipitation).toBe(0.3);
    });

    it('should apply custom wind strength', () => {
      weatherSystem.setWeather('storm', { windStrength: 0.9 });
      const effects = weatherSystem.getWeatherEffects();
      expect(effects.windStrength).toBeGreaterThan(0.8);
    });
  });

  describe('update cycle', () => {
    it('should update without errors', () => {
      weatherSystem.setWeather('rain');
      expect(() => weatherSystem.update(0.016)).not.toThrow();
    });

    it('should handle multiple weather types in update', () => {
      const weatherTypes: WeatherType[] = ['clear', 'rain', 'fog', 'storm', 'snow'];
      
      weatherTypes.forEach(weather => {
        weatherSystem.setWeather(weather);
        expect(() => weatherSystem.update(0.016)).not.toThrow();
      });
    });
  });

  describe('visibility and physics effects', () => {
    it('should provide visibility factor for rendering', () => {
      weatherSystem.setWeather('fog', { intensity: 0.8 });
      const visibility = weatherSystem.getVisibility();
      expect(visibility).toBeGreaterThan(0);
      expect(visibility).toBeLessThan(1);
    });

    it('should provide friction multiplier for physics', () => {
      weatherSystem.setWeather('snow', { intensity: 0.7 });
      const friction = weatherSystem.getFrictionMultiplier();
      expect(friction).toBeGreaterThan(0);
      expect(friction).toBeLessThan(1);
    });

    it('should maintain reasonable physics values', () => {
      const weatherTypes: WeatherType[] = ['rain', 'fog', 'storm', 'snow'];
      
      weatherTypes.forEach(weather => {
        weatherSystem.setWeather(weather, { intensity: 1.0 });
        const effects = weatherSystem.getWeatherEffects();
        
        expect(effects.visibility).toBeGreaterThan(0.1);
        expect(effects.frictionMultiplier).toBeGreaterThan(0.1);
        expect(effects.lightingMultiplier).toBeGreaterThan(0.1);
      });
    });
  });

  describe('cleanup', () => {
    it('should clear all weather effects', () => {
      weatherSystem.setWeather('storm');
      weatherSystem.clear();
      
      expect(weatherSystem.getCurrentWeather()).toBe('clear');
      const effects = weatherSystem.getWeatherEffects();
      expect(effects.visibility).toBe(1.0);
      expect(effects.frictionMultiplier).toBe(1.0);
      expect(effects.precipitation).toBe(0);
    });

    it('should handle clearing multiple times', () => {
      weatherSystem.setWeather('rain');
      weatherSystem.clear();
      expect(() => weatherSystem.clear()).not.toThrow();
    });
  });

  describe('edge cases', () => {
    it('should handle same weather type setting', () => {
      weatherSystem.setWeather('rain');
      const initialEffects = weatherSystem.getWeatherEffects();
      
      weatherSystem.setWeather('rain');
      const newEffects = weatherSystem.getWeatherEffects();
      
      expect(newEffects).toEqual(initialEffects);
    });

    it('should handle undefined config', () => {
      expect(() => weatherSystem.setWeather('rain', undefined)).not.toThrow();
    });

    it('should handle partial config', () => {
      expect(() => weatherSystem.setWeather('rain', { intensity: 0.5 })).not.toThrow();
    });
  });
});