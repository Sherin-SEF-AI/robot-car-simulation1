import * as THREE from 'three';
import { LightingSystem } from '../LightingSystem';
import { LightingConfig, DayNightConfig } from '../types';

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

describe('LightingSystem', () => {
  let scene: THREE.Scene;
  let lightingSystem: LightingSystem;

  beforeEach(() => {
    scene = new THREE.Scene();
    lightingSystem = new LightingSystem(scene);
  });

  afterEach(() => {
    lightingSystem.clear();
  });

  describe('initialization', () => {
    it('should initialize with a scene', () => {
      expect(lightingSystem).toBeDefined();
      expect(lightingSystem.getAmbientLight()).toBeNull();
      expect(lightingSystem.getDirectionalLight()).toBeNull();
    });

    it('should setup lighting with configuration', () => {
      const config: LightingConfig = {
        ambientIntensity: 0.5,
        directionalIntensity: 1.0,
        directionalPosition: new THREE.Vector3(100, 200, 100),
        shadows: true
      };

      lightingSystem.setup(config);

      expect(lightingSystem.getAmbientLight()).toBeDefined();
      expect(lightingSystem.getDirectionalLight()).toBeDefined();
      expect(lightingSystem.getAmbientLight()?.intensity).toBe(0.5);
      expect(lightingSystem.getDirectionalLight()?.intensity).toBe(1.0);
    });
  });

  describe('ambient lighting', () => {
    beforeEach(() => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: false
      };
      lightingSystem.setup(config);
    });

    it('should create ambient light with correct intensity', () => {
      const ambientLight = lightingSystem.getAmbientLight();
      expect(ambientLight).toBeDefined();
      expect(ambientLight?.intensity).toBe(0.4);
    });

    it('should update ambient light intensity', () => {
      lightingSystem.setAmbientIntensity(0.7);
      const ambientLight = lightingSystem.getAmbientLight();
      expect(ambientLight?.intensity).toBe(0.7);
    });

    it('should handle setting ambient intensity when no light exists', () => {
      lightingSystem.clear();
      expect(() => {
        lightingSystem.setAmbientIntensity(0.5);
      }).not.toThrow();
    });
  });

  describe('directional lighting', () => {
    beforeEach(() => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true
      };
      lightingSystem.setup(config);
    });

    it('should create directional light with correct properties', () => {
      const directionalLight = lightingSystem.getDirectionalLight();
      expect(directionalLight).toBeDefined();
      expect(directionalLight?.intensity).toBe(0.8);
      expect(directionalLight?.castShadow).toBe(true);
    });

    it('should update directional light intensity', () => {
      lightingSystem.setDirectionalIntensity(1.2);
      const directionalLight = lightingSystem.getDirectionalLight();
      expect(directionalLight?.intensity).toBe(1.2);
    });

    it('should update directional light position', () => {
      const newPosition = new THREE.Vector3(100, 150, 75);
      lightingSystem.setDirectionalLightPosition(newPosition);
      
      const directionalLight = lightingSystem.getDirectionalLight();
      expect(directionalLight?.position).toEqual(newPosition);
    });

    it('should handle setting properties when no light exists', () => {
      lightingSystem.clear();
      
      expect(() => {
        lightingSystem.setDirectionalIntensity(1.0);
        lightingSystem.setDirectionalLightPosition(new THREE.Vector3(0, 100, 0));
      }).not.toThrow();
    });
  });

  describe('shadow configuration', () => {
    it('should enable shadows when configured', () => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true
      };

      lightingSystem.setup(config);
      
      const directionalLight = lightingSystem.getDirectionalLight();
      expect(directionalLight?.castShadow).toBe(true);
      expect(directionalLight?.shadow).toBeDefined();
    });

    it('should disable shadows when not configured', () => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: false
      };

      lightingSystem.setup(config);
      
      const directionalLight = lightingSystem.getDirectionalLight();
      expect(directionalLight?.castShadow).toBe(false);
    });

    it('should toggle shadows', () => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: false
      };

      lightingSystem.setup(config);
      
      lightingSystem.setShadowsEnabled(true);
      expect(lightingSystem.getDirectionalLight()?.castShadow).toBe(true);
      
      lightingSystem.setShadowsEnabled(false);
      expect(lightingSystem.getDirectionalLight()?.castShadow).toBe(false);
    });
  });

  describe('time of day system', () => {
    beforeEach(() => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true
      };
      lightingSystem.setup(config);
    });

    it('should set and get time of day', () => {
      expect(lightingSystem.getTimeOfDay()).toBe(0.5); // Default noon
      
      lightingSystem.setTimeOfDay(0.8);
      expect(lightingSystem.getTimeOfDay()).toBe(0.8);
    });

    it('should clamp time of day values', () => {
      lightingSystem.setTimeOfDay(-0.5);
      expect(lightingSystem.getTimeOfDay()).toBe(0);
      
      lightingSystem.setTimeOfDay(1.5);
      expect(lightingSystem.getTimeOfDay()).toBe(1);
    });

    it('should update lighting based on time of day', () => {
      const directionalLight = lightingSystem.getDirectionalLight();
      const ambientLight = lightingSystem.getAmbientLight();
      
      // Test noon (bright)
      lightingSystem.setTimeOfDay(0.5);
      const noonDirectionalIntensity = directionalLight?.intensity;
      const noonAmbientIntensity = ambientLight?.intensity;
      
      // Test night (dark)
      lightingSystem.setTimeOfDay(0.0);
      const nightDirectionalIntensity = directionalLight?.intensity;
      const nightAmbientIntensity = ambientLight?.intensity;
      
      expect(noonDirectionalIntensity).toBeGreaterThan(nightDirectionalIntensity || 0);
      expect(noonAmbientIntensity).toBeGreaterThan(nightAmbientIntensity || 0);
    });
  });

  describe('update cycle', () => {
    beforeEach(() => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true
      };
      lightingSystem.setup(config);
    });

    it('should update without errors', () => {
      expect(() => {
        lightingSystem.update(0.016); // 60 FPS delta time
      }).not.toThrow();
    });
  });

  describe('clearing', () => {
    beforeEach(() => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true
      };
      lightingSystem.setup(config);
    });

    it('should clear all lights', () => {
      expect(lightingSystem.getAmbientLight()).toBeDefined();
      expect(lightingSystem.getDirectionalLight()).toBeDefined();
      
      lightingSystem.clear();
      
      expect(lightingSystem.getAmbientLight()).toBeNull();
      expect(lightingSystem.getDirectionalLight()).toBeNull();
    });

    it('should handle multiple clears', () => {
      lightingSystem.clear();
      expect(() => {
        lightingSystem.clear();
      }).not.toThrow();
    });
  });

  describe('day/night cycle', () => {
    it('should setup day/night cycle', () => {
      const dayNightConfig: DayNightConfig = {
        enabled: true,
        cycleDuration: 120, // 2 minutes
        startTime: 0.5, // noon
        sunriseTime: 0.25,
        sunsetTime: 0.75
      };

      const config: LightingConfig = {
        ambientIntensity: 0.5,
        directionalIntensity: 1.0,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true,
        dayNightCycle: dayNightConfig
      };

      lightingSystem.setup(config);
      expect(lightingSystem.getTimeOfDay()).toBe(0.5);
    });

    it('should enable/disable day/night cycle', () => {
      const dayNightConfig: DayNightConfig = {
        enabled: true,
        cycleDuration: 60,
        startTime: 0.5,
        sunriseTime: 0.25,
        sunsetTime: 0.75
      };

      const config: LightingConfig = {
        ambientIntensity: 0.5,
        directionalIntensity: 1.0,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true,
        dayNightCycle: dayNightConfig
      };

      lightingSystem.setup(config);
      lightingSystem.setDayNightCycleEnabled(false);
      
      // Should not throw when updating
      expect(() => lightingSystem.update(0.016)).not.toThrow();
    });

    it('should update cycle duration', () => {
      const dayNightConfig: DayNightConfig = {
        enabled: true,
        cycleDuration: 60,
        startTime: 0.5,
        sunriseTime: 0.25,
        sunsetTime: 0.75
      };

      const config: LightingConfig = {
        ambientIntensity: 0.5,
        directionalIntensity: 1.0,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true,
        dayNightCycle: dayNightConfig
      };

      lightingSystem.setup(config);
      lightingSystem.setDayNightCycleDuration(120);
      
      expect(() => lightingSystem.update(0.016)).not.toThrow();
    });
  });

  describe('weather effects integration', () => {
    beforeEach(() => {
      const config: LightingConfig = {
        ambientIntensity: 0.5,
        directionalIntensity: 1.0,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true
      };
      lightingSystem.setup(config);
    });

    it('should apply weather lighting effects', () => {
      const initialAmbient = lightingSystem.getAmbientLight()?.intensity;
      const initialDirectional = lightingSystem.getDirectionalLight()?.intensity;

      // Apply weather effect (50% lighting)
      lightingSystem.applyWeatherEffects(0.5);

      const weatherAmbient = lightingSystem.getAmbientLight()?.intensity;
      const weatherDirectional = lightingSystem.getDirectionalLight()?.intensity;

      expect(weatherAmbient).toBe((initialAmbient || 0) * 0.5);
      expect(weatherDirectional).toBe((initialDirectional || 0) * 0.5);
    });

    it('should handle extreme weather effects', () => {
      // Very dark weather (10% lighting)
      lightingSystem.applyWeatherEffects(0.1);
      
      const ambient = lightingSystem.getAmbientLight()?.intensity;
      const directional = lightingSystem.getDirectionalLight()?.intensity;

      expect(ambient).toBe(0.05); // 0.5 * 0.1
      expect(directional).toBe(0.1); // 1.0 * 0.1
    });

    it('should handle no weather effects', () => {
      const initialAmbient = lightingSystem.getAmbientLight()?.intensity;
      const initialDirectional = lightingSystem.getDirectionalLight()?.intensity;

      // No weather effect (100% lighting)
      lightingSystem.applyWeatherEffects(1.0);

      const finalAmbient = lightingSystem.getAmbientLight()?.intensity;
      const finalDirectional = lightingSystem.getDirectionalLight()?.intensity;

      expect(finalAmbient).toBe(initialAmbient);
      expect(finalDirectional).toBe(initialDirectional);
    });
  });

  describe('default configuration handling', () => {
    it('should use default values for missing properties', () => {
      const config: LightingConfig = {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true
        // Missing optional properties
      };

      expect(() => {
        lightingSystem.setup(config);
      }).not.toThrow();

      expect(lightingSystem.getAmbientLight()).toBeDefined();
      expect(lightingSystem.getDirectionalLight()).toBeDefined();
    });
  });
});