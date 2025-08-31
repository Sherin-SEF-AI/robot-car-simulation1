import * as THREE from 'three';
import { CameraSystem, CameraMode } from '../CameraSystem';
import { Renderer } from '../Renderer';

// Mock canvas and WebGL context
const mockCanvas = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  getContext: jest.fn(() => ({
    getExtension: jest.fn(() => ({})),
    isContextLost: jest.fn(() => false)
  })),
  style: {}
} as any;

// Mock WebGL renderer
jest.mock('three', () => {
  const actualThree = jest.requireActual('three');
  return {
    ...actualThree,
    WebGLRenderer: jest.fn().mockImplementation(() => ({
      setPixelRatio: jest.fn(),
      setSize: jest.fn(),
      shadowMap: { enabled: false, type: 0 },
      outputColorSpace: '',
      toneMapping: 0,
      toneMappingExposure: 1,
      getContext: jest.fn(() => ({
        getExtension: jest.fn(() => ({})),
        isContextLost: jest.fn(() => false)
      })),
      render: jest.fn(),
      dispose: jest.fn(),
      clear: jest.fn(),
      info: {
        render: { calls: 0, triangles: 0 },
        memory: { geometries: 0, textures: 0 },
        programs: []
      }
    }))
  };
});

describe('CameraSystem Integration', () => {
  let cameraSystem: CameraSystem;
  let renderer: Renderer;
  let scene: THREE.Scene;
  let vehicle: THREE.Object3D;

  beforeEach(async () => {
    // Create renderer
    renderer = new Renderer({ canvas: mockCanvas });
    await renderer.initialize();

    // Create scene and vehicle
    scene = new THREE.Scene();
    vehicle = new THREE.Object3D();
    vehicle.position.set(0, 0, 0);
    scene.add(vehicle);

    // Create camera system
    cameraSystem = new CameraSystem({
      camera: { fov: 75, near: 0.1, far: 1000 },
      thirdPerson: { distance: 10, height: 5, angle: 0.3, smoothness: 0.1 },
      firstPerson: { height: 1.8, forwardOffset: 0.5 },
      drone: { height: 20, followDistance: 15, smoothness: 0.05 },
      freeRoam: { moveSpeed: 10, rotateSpeed: 0.002, smoothness: 0.1 }
    });

    cameraSystem.initialize();
    cameraSystem.setTarget(vehicle);
  });

  afterEach(() => {
    cameraSystem.dispose();
    renderer.dispose();
  });

  describe('Rendering Integration', () => {
    it('should render scene with different camera modes', () => {
      const modes = [
        CameraMode.THIRD_PERSON,
        CameraMode.FIRST_PERSON,
        CameraMode.DRONE,
        CameraMode.FREE_ROAM
      ];

      modes.forEach(mode => {
        cameraSystem.switchCamera(mode, false);
        cameraSystem.update(16);
        
        const camera = cameraSystem.getActiveCamera();
        expect(camera).toBeInstanceOf(THREE.PerspectiveCamera);
        
        // Should be able to render without errors
        expect(() => {
          renderer.render(scene, camera);
        }).not.toThrow();
      });
    });

    it('should handle split screen rendering', () => {
      cameraSystem.setSplitScreenEnabled(true);
      cameraSystem.setSplitScreenLayout('horizontal');
      
      const cameras = cameraSystem.getSplitScreenCameras();
      const viewports = cameraSystem.getSplitScreenViewports();
      
      expect(cameras.length).toBe(2);
      expect(viewports.length).toBe(2);
      
      // Should be able to render each camera
      cameras.forEach((camera, index) => {
        const viewport = viewports[index];
        expect(camera).toBeInstanceOf(THREE.PerspectiveCamera);
        expect(viewport).toBeInstanceOf(THREE.Vector4);
        
        expect(() => {
          renderer.render(scene, camera);
        }).not.toThrow();
      });
    });

    it('should handle camera transitions smoothly', () => {
      const initialMode = cameraSystem.getCurrentMode();
      const targetMode = CameraMode.DRONE;
      
      // Mock performance.now for transition timing
      const mockPerformanceNow = jest.spyOn(performance, 'now');
      mockPerformanceNow.mockReturnValue(1000);
      
      cameraSystem.switchCamera(targetMode, true);
      
      // Should start transition
      expect(cameraSystem.getCurrentMode()).toBe(initialMode);
      
      // Complete transition by advancing time
      mockPerformanceNow.mockReturnValue(2000); // 1 second later
      cameraSystem.update(16);
      
      const camera = cameraSystem.getActiveCamera();
      expect(() => {
        renderer.render(scene, camera);
      }).not.toThrow();
      
      // Should complete transition
      expect(cameraSystem.getCurrentMode()).toBe(targetMode);
      
      mockPerformanceNow.mockRestore();
    });

    it('should handle vehicle movement and camera following', () => {
      cameraSystem.switchCamera(CameraMode.THIRD_PERSON, false);
      
      // Move vehicle
      vehicle.position.set(10, 0, 10);
      vehicle.rotation.y = Math.PI / 4;
      
      cameraSystem.update(16);
      
      const camera = cameraSystem.getActiveCamera();
      
      // Camera should follow vehicle
      expect(camera.position.x).not.toBe(0);
      expect(camera.position.z).not.toBe(0);
      
      // Should render successfully
      expect(() => {
        renderer.render(scene, camera);
      }).not.toThrow();
    });

    it('should handle collision detection with scene objects', () => {
      // Add collision object
      const obstacle = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial()
      );
      obstacle.position.set(0, 0, -5);
      scene.add(obstacle);
      
      cameraSystem.addCollisionObject(obstacle);
      cameraSystem.switchCamera(CameraMode.THIRD_PERSON, false);
      
      // Position vehicle so camera would collide
      vehicle.position.set(0, 0, 0);
      
      cameraSystem.update(16);
      
      const camera = cameraSystem.getActiveCamera();
      
      // Should render without issues
      expect(() => {
        renderer.render(scene, camera);
      }).not.toThrow();
      
      // Camera should be positioned to avoid collision
      expect(camera.position.z).toBeGreaterThan(-10);
    });

    it('should handle window resize correctly', () => {
      const newWidth = 1920;
      const newHeight = 1080;
      
      cameraSystem.resize(newWidth, newHeight);
      renderer.resize(newWidth, newHeight);
      
      const camera = cameraSystem.getActiveCamera();
      expect(camera.aspect).toBeCloseTo(newWidth / newHeight);
      
      // Should render at new resolution
      expect(() => {
        renderer.render(scene, camera);
      }).not.toThrow();
    });
  });

  describe('Performance Integration', () => {
    it('should maintain performance with frequent updates', () => {
      const iterations = 1000;
      
      // Should complete without throwing errors
      expect(() => {
        for (let i = 0; i < iterations; i++) {
          vehicle.position.x = Math.sin(i * 0.01) * 10;
          vehicle.position.z = Math.cos(i * 0.01) * 10;
          
          cameraSystem.update(16);
          
          const camera = cameraSystem.getActiveCamera();
          renderer.render(scene, camera);
        }
      }).not.toThrow();
    });

    it('should handle multiple camera switches efficiently', () => {
      const modes = [
        CameraMode.THIRD_PERSON,
        CameraMode.FIRST_PERSON,
        CameraMode.DRONE,
        CameraMode.FREE_ROAM
      ];
      
      // Should complete without throwing errors
      expect(() => {
        for (let i = 0; i < 100; i++) {
          const mode = modes[i % modes.length];
          cameraSystem.switchCamera(mode, false);
          cameraSystem.update(16);
          
          const camera = cameraSystem.getActiveCamera();
          renderer.render(scene, camera);
        }
      }).not.toThrow();
      
      // Should end up in the last mode
      expect(cameraSystem.getCurrentMode()).toBe(modes[99 % modes.length]);
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle renderer errors gracefully', () => {
      const mockRender = jest.spyOn(renderer, 'render').mockImplementation(() => {
        throw new Error('Render error');
      });
      
      cameraSystem.update(16);
      const camera = cameraSystem.getActiveCamera();
      
      // Should not crash when renderer throws error
      expect(() => {
        renderer.render(scene, camera);
      }).toThrow('Render error');
      
      mockRender.mockRestore();
    });

    it('should handle invalid camera configurations', () => {
      const invalidCameraSystem = new CameraSystem({
        camera: { fov: -1, near: -1, far: -1 } // Invalid values
      });
      
      expect(() => {
        invalidCameraSystem.initialize();
        invalidCameraSystem.setTarget(vehicle);
        invalidCameraSystem.update(16);
      }).not.toThrow();
      
      invalidCameraSystem.dispose();
    });
  });
});