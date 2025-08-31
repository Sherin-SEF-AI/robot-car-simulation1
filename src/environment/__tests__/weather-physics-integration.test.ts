import * as THREE from 'three';
import { WeatherSystem } from '../WeatherSystem';
import { WeatherType } from '../types';

// Mock Three.js components for testing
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

describe('Weather-Physics Integration', () => {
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

  describe('friction effects on vehicle physics', () => {
    it('should reduce friction in rain conditions', () => {
      weatherSystem.setWeather('rain', { intensity: 0.8 });
      const effects = weatherSystem.getWeatherEffects();
      
      // Rain should significantly reduce friction
      expect(effects.frictionMultiplier).toBeLessThan(0.6);
      expect(effects.frictionMultiplier).toBeGreaterThan(0.2);
    });

    it('should severely reduce friction in snow conditions', () => {
      weatherSystem.setWeather('snow', { intensity: 0.7 });
      const effects = weatherSystem.getWeatherEffects();
      
      // Snow should severely reduce friction (ice effect)
      expect(effects.frictionMultiplier).toBeLessThan(0.5);
    });

    it('should maintain normal friction in clear weather', () => {
      weatherSystem.setWeather('clear');
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.frictionMultiplier).toBe(1.0);
    });

    it('should have minimal friction impact in fog', () => {
      weatherSystem.setWeather('fog', { intensity: 0.6 });
      const effects = weatherSystem.getWeatherEffects();
      
      // Fog should have minimal impact on friction
      expect(effects.frictionMultiplier).toBeGreaterThan(0.7);
    });

    it('should scale friction effects with intensity', () => {
      weatherSystem.setWeather('rain', { intensity: 0.3 });
      const lightRainEffects = weatherSystem.getWeatherEffects();
      
      weatherSystem.setWeather('rain', { intensity: 0.9 });
      const heavyRainEffects = weatherSystem.getWeatherEffects();
      
      expect(heavyRainEffects.frictionMultiplier).toBeLessThan(lightRainEffects.frictionMultiplier);
    });
  });

  describe('visibility effects on sensors and rendering', () => {
    it('should reduce visibility in fog', () => {
      weatherSystem.setWeather('fog', { intensity: 0.8 });
      const visibility = weatherSystem.getVisibility();
      
      expect(visibility).toBeLessThan(0.5);
      expect(visibility).toBeGreaterThan(0.1);
    });

    it('should maintain good visibility in clear weather', () => {
      weatherSystem.setWeather('clear');
      const visibility = weatherSystem.getVisibility();
      
      expect(visibility).toBe(1.0);
    });

    it('should moderately reduce visibility in rain', () => {
      weatherSystem.setWeather('rain', { intensity: 0.6 });
      const visibility = weatherSystem.getVisibility();
      
      expect(visibility).toBeLessThan(1.0);
      expect(visibility).toBeGreaterThan(0.5);
    });

    it('should severely reduce visibility in storms', () => {
      weatherSystem.setWeather('storm', { intensity: 0.9 });
      const visibility = weatherSystem.getVisibility();
      
      expect(visibility).toBeLessThan(0.5);
    });
  });

  describe('wind effects on vehicle dynamics', () => {
    it('should apply wind forces in storm conditions', () => {
      weatherSystem.setWeather('storm', { intensity: 0.8, windStrength: 0.9 });
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.windStrength).toBeGreaterThan(0.7);
      expect(effects.windDirection).toBeDefined();
      expect(effects.windDirection.length()).toBeCloseTo(1.0); // Normalized
    });

    it('should have minimal wind in clear weather', () => {
      weatherSystem.setWeather('clear');
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.windStrength).toBeLessThan(0.2);
    });

    it('should apply custom wind direction', () => {
      const customDirection = new THREE.Vector3(0, 0, 1);
      weatherSystem.setWind(customDirection, 0.5);
      
      const effects = weatherSystem.getWeatherEffects();
      expect(effects.windDirection.z).toBeCloseTo(1.0);
      expect(effects.windDirection.x).toBeCloseTo(0.0);
    });
  });

  describe('temperature effects', () => {
    it('should set cold temperatures for snow', () => {
      weatherSystem.setWeather('snow', { temperature: -5 });
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.temperature).toBe(-5);
    });

    it('should set moderate temperatures for rain', () => {
      weatherSystem.setWeather('rain', { temperature: 12 });
      const effects = weatherSystem.getWeatherEffects();
      
      expect(effects.temperature).toBe(12);
    });

    it('should affect physics based on temperature', () => {
      // Very cold conditions (ice)
      weatherSystem.setWeather('snow', { temperature: -10, intensity: 0.8 });
      const coldEffects = weatherSystem.getWeatherEffects();
      
      // Mild conditions
      weatherSystem.setWeather('rain', { temperature: 15, intensity: 0.8 });
      const mildEffects = weatherSystem.getWeatherEffects();
      
      // Cold should have more severe friction reduction
      expect(coldEffects.frictionMultiplier).toBeLessThan(mildEffects.frictionMultiplier);
    });
  });

  describe('combined weather effects', () => {
    it('should combine multiple weather factors realistically', () => {
      weatherSystem.setWeather('storm', { 
        intensity: 0.9, 
        windStrength: 0.8, 
        temperature: 8 
      });
      
      const effects = weatherSystem.getWeatherEffects();
      
      // Storm should affect all parameters
      expect(effects.visibility).toBeLessThan(0.5);
      expect(effects.frictionMultiplier).toBeLessThan(0.5);
      expect(effects.lightingMultiplier).toBeLessThan(0.5);
      expect(effects.windStrength).toBeGreaterThan(0.6);
      expect(effects.precipitation).toBeGreaterThan(0.8);
    });

    it('should maintain physical realism bounds', () => {
      const extremeWeatherTypes: WeatherType[] = ['storm', 'fog', 'snow'];
      
      extremeWeatherTypes.forEach(weather => {
        weatherSystem.setWeather(weather, { intensity: 1.0 });
        const effects = weatherSystem.getWeatherEffects();
        
        // Ensure values stay within realistic bounds
        expect(effects.visibility).toBeGreaterThan(0.05); // Never completely blind
        expect(effects.frictionMultiplier).toBeGreaterThan(0.1); // Never completely frictionless
        expect(effects.lightingMultiplier).toBeGreaterThan(0.1); // Never completely dark
        expect(effects.windStrength).toBeLessThanOrEqual(1.0); // Never exceed maximum
      });
    });
  });

  describe('weather transitions and physics stability', () => {
    it('should maintain stable physics during weather transitions', () => {
      weatherSystem.setWeather('clear');
      const clearEffects = weatherSystem.getWeatherEffects();
      
      weatherSystem.setWeather('storm', { intensity: 0.8 });
      const stormEffects = weatherSystem.getWeatherEffects();
      
      // Effects should change but remain stable
      expect(stormEffects.frictionMultiplier).not.toBe(clearEffects.frictionMultiplier);
      expect(stormEffects.visibility).not.toBe(clearEffects.visibility);
      
      // Values should be finite and reasonable
      expect(isFinite(stormEffects.frictionMultiplier)).toBe(true);
      expect(isFinite(stormEffects.visibility)).toBe(true);
      expect(isFinite(stormEffects.windStrength)).toBe(true);
    });

    it('should handle rapid weather changes', () => {
      const weatherTypes: WeatherType[] = ['clear', 'rain', 'fog', 'storm', 'snow'];
      
      weatherTypes.forEach(weather => {
        expect(() => {
          weatherSystem.setWeather(weather, { intensity: 0.7 });
          weatherSystem.update(0.016);
        }).not.toThrow();
      });
    });
  });

  describe('performance under weather conditions', () => {
    it('should update efficiently with weather effects', () => {
      weatherSystem.setWeather('rain', { intensity: 0.8 });
      
      const startTime = performance.now();
      for (let i = 0; i < 100; i++) {
        weatherSystem.update(0.016);
      }
      const endTime = performance.now();
      
      // Should complete 100 updates in reasonable time (less than 100ms)
      expect(endTime - startTime).toBeLessThan(100);
    });

    it('should handle multiple weather systems efficiently', () => {
      const systems = Array.from({ length: 5 }, () => 
        new WeatherSystem(scene, renderer)
      );
      
      systems.forEach((system, index) => {
        const weatherTypes: WeatherType[] = ['clear', 'rain', 'fog', 'storm', 'snow'];
        system.setWeather(weatherTypes[index]);
      });
      
      const startTime = performance.now();
      systems.forEach(system => system.update(0.016));
      const endTime = performance.now();
      
      // Should handle multiple systems efficiently
      expect(endTime - startTime).toBeLessThan(50);
      
      // Cleanup
      systems.forEach(system => system.clear());
    });
  });
});