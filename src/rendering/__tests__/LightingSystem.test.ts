import * as THREE from 'three';
import { LightingSystem, LightingConfig } from '../LightingSystem';

// Mock Three.js classes
jest.mock('three', () => {
  const originalThree = jest.requireActual('three');
  
  const mockLight = {
    intensity: 1,
    position: { set: jest.fn(), copy: jest.fn() },
    target: { position: { set: jest.fn(), copy: jest.fn() } },
    castShadow: false,
    shadow: {
      mapSize: { width: 0, height: 0 },
      camera: {
        near: 0.1,
        far: 100,
        left: -50,
        right: 50,
        top: 50,
        bottom: -50,
        position: { copy: jest.fn() },
        lookAt: jest.fn(),
        updateProjectionMatrix: jest.fn()
      },
      bias: 0,
      normalBias: 0
    },
    color: { setHex: jest.fn() }
  };

  return {
    ...originalThree,
    Scene: jest.fn(() => ({
      add: jest.fn(),
      remove: jest.fn()
    })),
    AmbientLight: jest.fn(() => ({ ...mockLight })),
    DirectionalLight: jest.fn(() => ({ ...mockLight })),
    PointLight: jest.fn(() => ({ ...mockLight })),
    SpotLight: jest.fn(() => ({ ...mockLight })),
    Vector3: jest.fn(() => ({
      set: jest.fn(),
      copy: jest.fn(),
      subVectors: jest.fn().mockReturnThis(),
      normalize: jest.fn().mockReturnThis(),
      add: jest.fn().mockReturnThis(),
      multiplyScalar: jest.fn().mockReturnThis()
    }))
  };
});

describe('LightingSystem', () => {
  let scene: THREE.Scene;
  let lightingSystem: LightingSystem;

  beforeEach(() => {
    scene = new THREE.Scene();
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (lightingSystem) {
      lightingSystem.dispose();
    }
  });

  describe('Constructor', () => {
    it('should create lighting system with default config', () => {
      lightingSystem = new LightingSystem(scene);
      
      expect(THREE.AmbientLight).toHaveBeenCalledWith(0x404040, 0.4);
      expect(THREE.DirectionalLight).toHaveBeenCalledWith(0xffffff, 1.0);
      expect(scene.add).toHaveBeenCalledTimes(3); // ambient, directional, directional target
    });

    it('should create lighting system with custom config', () => {
      const config: LightingConfig = {
        ambientIntensity: 0.6,
        directionalIntensity: 0.8,
        shadowMapSize: 4096,
        enableShadows: false
      };

      lightingSystem = new LightingSystem(scene, config);
      
      expect(THREE.AmbientLight).toHaveBeenCalledWith(0x404040, 0.6);
      expect(THREE.DirectionalLight).toHaveBeenCalledWith(0xffffff, 0.8);
    });

    it('should setup shadows when enabled', () => {
      const config: LightingConfig = {
        enableShadows: true,
        shadowMapSize: 1024
      };

      lightingSystem = new LightingSystem(scene, config);
      
      // Check that shadow properties were set
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      expect(directionalLight.castShadow).toBe(true);
      expect(directionalLight.shadow.mapSize.width).toBe(1024);
      expect(directionalLight.shadow.mapSize.height).toBe(1024);
    });
  });

  describe('Light Control Methods', () => {
    beforeEach(() => {
      lightingSystem = new LightingSystem(scene);
    });

    it('should set ambient intensity', () => {
      lightingSystem.setAmbientIntensity(0.8);
      
      const ambientLight = (THREE.AmbientLight as jest.Mock).mock.results[0].value;
      expect(ambientLight.intensity).toBe(0.8);
    });

    it('should set directional intensity', () => {
      lightingSystem.setDirectionalIntensity(1.5);
      
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      expect(directionalLight.intensity).toBe(1.5);
    });

    it('should set directional position', () => {
      lightingSystem.setDirectionalPosition(5, 10, 15);
      
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      expect(directionalLight.position.set).toHaveBeenCalledWith(5, 10, 15);
    });

    it('should set directional target', () => {
      lightingSystem.setDirectionalTarget(1, 2, 3);
      
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      expect(directionalLight.target.position.set).toHaveBeenCalledWith(1, 2, 3);
    });

    it('should enable/disable shadows', () => {
      lightingSystem.enableShadows(true);
      
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      expect(directionalLight.castShadow).toBe(true);

      lightingSystem.enableShadows(false);
      expect(directionalLight.castShadow).toBe(false);
    });
  });

  describe('Shadow Camera Updates', () => {
    beforeEach(() => {
      lightingSystem = new LightingSystem(scene, { enableShadows: true });
    });

    it('should update shadow camera position and bounds', () => {
      const target = new THREE.Vector3(10, 0, 10);
      
      // Mock the shadow camera position properly
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      directionalLight.shadow.camera.position = {
        copy: jest.fn().mockReturnThis(),
        add: jest.fn().mockReturnThis()
      };
      
      lightingSystem.updateShadowCamera(target, 25);
      
      expect(directionalLight.target.position.copy).toHaveBeenCalledWith(target);
      expect(directionalLight.shadow.camera.updateProjectionMatrix).toHaveBeenCalled();
    });

    it('should handle missing shadow camera gracefully', () => {
      const lightingSystemNoShadows = new LightingSystem(scene, { enableShadows: false });
      const target = new THREE.Vector3(0, 0, 0);
      
      expect(() => lightingSystemNoShadows.updateShadowCamera(target)).not.toThrow();
      lightingSystemNoShadows.dispose();
    });
  });

  describe('Time of Day System', () => {
    beforeEach(() => {
      lightingSystem = new LightingSystem(scene);
    });

    it('should set sun position for noon', () => {
      lightingSystem.setTimeOfDay(12); // Noon
      
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      expect(directionalLight.position.set).toHaveBeenCalled();
      expect(directionalLight.color.setHex).toHaveBeenCalled();
    });

    it('should set sun position for midnight', () => {
      lightingSystem.setTimeOfDay(0); // Midnight
      
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      expect(directionalLight.position.set).toHaveBeenCalled();
      expect(directionalLight.color.setHex).toHaveBeenCalledWith(0x404080); // Night color
    });

    it('should handle hour values outside 0-24 range', () => {
      expect(() => lightingSystem.setTimeOfDay(25)).not.toThrow();
      expect(() => lightingSystem.setTimeOfDay(-5)).not.toThrow();
    });

    it('should adjust light intensity based on time', () => {
      const directionalLight = (THREE.DirectionalLight as jest.Mock).mock.results[0].value;
      const ambientLight = (THREE.AmbientLight as jest.Mock).mock.results[0].value;
      
      // Test daytime
      lightingSystem.setTimeOfDay(12);
      expect(directionalLight.intensity).toBeGreaterThanOrEqual(0.49);
      
      // Test nighttime
      lightingSystem.setTimeOfDay(2);
      expect(directionalLight.intensity).toBeLessThan(0.5);
    });
  });

  describe('Additional Light Creation', () => {
    beforeEach(() => {
      lightingSystem = new LightingSystem(scene);
    });

    it('should add point light', () => {
      const position = new THREE.Vector3(5, 5, 5);
      const pointLight = lightingSystem.addPointLight(position, 0xff0000, 2, 10);
      
      expect(THREE.PointLight).toHaveBeenCalledWith(0xff0000, 2, 10);
      expect(pointLight.position.copy).toHaveBeenCalledWith(position);
      expect(scene.add).toHaveBeenCalledWith(pointLight);
    });

    it('should add spot light', () => {
      const position = new THREE.Vector3(0, 10, 0);
      const target = new THREE.Vector3(0, 0, 0);
      const spotLight = lightingSystem.addSpotLight(position, target, 0x00ff00, 1.5);
      
      expect(THREE.SpotLight).toHaveBeenCalledWith(0x00ff00, 1.5, 0, Math.PI / 3, 0);
      expect(spotLight.position.copy).toHaveBeenCalledWith(position);
      expect(spotLight.target.position.copy).toHaveBeenCalledWith(target);
      expect(scene.add).toHaveBeenCalledWith(spotLight);
      expect(scene.add).toHaveBeenCalledWith(spotLight.target);
    });

    it('should enable shadows on spot light when shadows are enabled', () => {
      const lightingSystemWithShadows = new LightingSystem(scene, { enableShadows: true });
      const position = new THREE.Vector3(0, 10, 0);
      const target = new THREE.Vector3(0, 0, 0);
      
      const spotLight = lightingSystemWithShadows.addSpotLight(position, target);
      expect(spotLight.castShadow).toBe(true);
      
      lightingSystemWithShadows.dispose();
    });
  });

  describe('Dispose', () => {
    beforeEach(() => {
      lightingSystem = new LightingSystem(scene);
    });

    it('should remove all lights from scene', () => {
      lightingSystem.dispose();
      
      // Should remove ambient light, directional light, and directional light target
      expect(scene.remove).toHaveBeenCalledTimes(3);
    });

    it('should handle dispose when lights are undefined', () => {
      // Create a lighting system and manually set lights to undefined
      const lightingSystemEmpty = new LightingSystem(scene);
      (lightingSystemEmpty as any).ambientLight = undefined;
      (lightingSystemEmpty as any).directionalLight = undefined;
      
      expect(() => lightingSystemEmpty.dispose()).not.toThrow();
    });
  });
});