import * as THREE from 'three';
import { CameraSystem, CameraMode, type CameraSystemConfig } from '../CameraSystem';

// Mock performance.now for consistent testing
const mockPerformanceNow = jest.fn();
Object.defineProperty(window, 'performance', {
  value: { now: mockPerformanceNow },
  writable: true
});

// Mock document event listeners
const mockAddEventListener = jest.fn();
const mockRemoveEventListener = jest.fn();
Object.defineProperty(document, 'addEventListener', {
  value: mockAddEventListener,
  writable: true
});
Object.defineProperty(document, 'removeEventListener', {
  value: mockRemoveEventListener,
  writable: true
});

describe('CameraSystem', () => {
  let cameraSystem: CameraSystem;
  let mockTarget: THREE.Object3D;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPerformanceNow.mockReturnValue(0);
    
    cameraSystem = new CameraSystem();
    mockTarget = new THREE.Object3D();
    mockTarget.position.set(0, 0, 0);
    mockTarget.rotation.set(0, 0, 0);
    
    cameraSystem.setTarget(mockTarget);
    cameraSystem.initialize();
  });

  afterEach(() => {
    cameraSystem.dispose();
  });

  describe('Initialization', () => {
    it('should initialize with default configuration', () => {
      expect(cameraSystem.getCurrentMode()).toBe(CameraMode.THIRD_PERSON);
      expect(cameraSystem.getActiveCamera()).toBeInstanceOf(THREE.PerspectiveCamera);
    });

    it('should initialize with custom configuration', () => {
      const config: CameraSystemConfig = {
        camera: { fov: 90, near: 0.5, far: 2000 },
        thirdPerson: { distance: 15, height: 8 }
      };
      
      const customSystem = new CameraSystem(config);
      customSystem.initialize();
      
      const camera = customSystem.getActiveCamera();
      expect(camera.fov).toBe(90);
      expect(camera.near).toBe(0.5);
      expect(camera.far).toBe(2000);
      
      customSystem.dispose();
    });

    it('should set up event listeners', () => {
      expect(mockAddEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
      expect(mockAddEventListener).toHaveBeenCalledWith('keyup', expect.any(Function));
      expect(mockAddEventListener).toHaveBeenCalledWith('mousedown', expect.any(Function));
      expect(mockAddEventListener).toHaveBeenCalledWith('mouseup', expect.any(Function));
      expect(mockAddEventListener).toHaveBeenCalledWith('mousemove', expect.any(Function));
      expect(mockAddEventListener).toHaveBeenCalledWith('contextmenu', expect.any(Function));
    });
  });

  describe('Camera Switching', () => {
    it('should switch camera modes without smooth transition', () => {
      cameraSystem.switchCamera(CameraMode.FIRST_PERSON, false);
      expect(cameraSystem.getCurrentMode()).toBe(CameraMode.FIRST_PERSON);
    });

    it('should switch camera modes with smooth transition', () => {
      mockPerformanceNow.mockReturnValue(1000);
      cameraSystem.switchCamera(CameraMode.DRONE, true);
      
      // Should still be in transition
      expect(cameraSystem.getCurrentMode()).toBe(CameraMode.THIRD_PERSON);
      
      // Complete transition
      mockPerformanceNow.mockReturnValue(2000);
      cameraSystem.update(16);
      
      expect(cameraSystem.getCurrentMode()).toBe(CameraMode.DRONE);
    });

    it('should not switch to invalid camera mode', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      // @ts-ignore - Testing invalid mode
      cameraSystem.switchCamera('invalid-mode', false);
      
      expect(consoleSpy).toHaveBeenCalledWith('Camera mode invalid-mode not found');
      expect(cameraSystem.getCurrentMode()).toBe(CameraMode.THIRD_PERSON);
      
      consoleSpy.mockRestore();
    });

    it('should not switch if already transitioning', () => {
      mockPerformanceNow.mockReturnValue(1000);
      cameraSystem.switchCamera(CameraMode.DRONE, true);
      
      // Try to switch again while transitioning
      cameraSystem.switchCamera(CameraMode.FREE_ROAM, true);
      
      // Should still be transitioning to drone
      expect(cameraSystem.getCurrentMode()).toBe(CameraMode.THIRD_PERSON);
    });
  });

  describe('Camera Updates', () => {
    it('should update third person camera position', () => {
      mockTarget.position.set(10, 0, 10);
      mockTarget.rotation.set(0, Math.PI / 4, 0);
      
      cameraSystem.update(16);
      
      const camera = cameraSystem.getActiveCamera();
      expect(camera.position.x).not.toBe(10);
      expect(camera.position.z).not.toBe(10);
      expect(camera.position.y).toBeGreaterThan(0);
    });

    it('should update first person camera position', () => {
      cameraSystem.switchCamera(CameraMode.FIRST_PERSON, false);
      mockTarget.position.set(5, 2, 5);
      mockTarget.rotation.set(0, Math.PI / 2, 0);
      
      cameraSystem.update(16);
      
      const camera = cameraSystem.getActiveCamera();
      expect(camera.position.x).toBeCloseTo(5, 1);
      expect(camera.position.y).toBeCloseTo(3.8, 1); // height offset
      expect(camera.position.z).toBeCloseTo(5.5, 1); // forward offset
    });

    it('should update drone camera position', () => {
      cameraSystem.switchCamera(CameraMode.DRONE, false);
      mockTarget.position.set(0, 0, 0);
      
      // Update multiple times to allow lerp to reach target
      for (let i = 0; i < 100; i++) {
        cameraSystem.update(16);
      }
      
      const camera = cameraSystem.getActiveCamera();
      expect(camera.position.y).toBeGreaterThan(15); // Should be above target
      expect(camera.position.z).toBeLessThan(0); // Should be behind target
    });

    it('should handle free roam camera movement', () => {
      cameraSystem.switchCamera(CameraMode.FREE_ROAM, false);
      const initialPosition = cameraSystem.getActiveCamera().position.clone();
      
      // Directly add key to simulate key press
      cameraSystem['keys'].add('KeyW');
      
      cameraSystem.update(100); // Large delta time for noticeable movement
      
      const finalPosition = cameraSystem.getActiveCamera().position;
      expect(finalPosition.distanceTo(initialPosition)).toBeGreaterThan(0);
    });
  });

  describe('Split Screen', () => {
    it('should enable split screen mode', () => {
      cameraSystem.setSplitScreenEnabled(true);
      
      const cameras = cameraSystem.getSplitScreenCameras();
      const viewports = cameraSystem.getSplitScreenViewports();
      
      expect(cameras.length).toBeGreaterThan(1);
      expect(viewports.length).toBeGreaterThan(1);
    });

    it('should set split screen layout', () => {
      cameraSystem.setSplitScreenEnabled(true);
      cameraSystem.setSplitScreenLayout('vertical');
      
      const viewports = cameraSystem.getSplitScreenViewports();
      expect(viewports.length).toBe(2);
      
      // Check vertical split
      expect(viewports[0].z).toBe(0.5); // Left half width
      expect(viewports[1].x).toBe(0.5); // Right half starts at 0.5
    });

    it('should handle quad split screen layout', () => {
      cameraSystem.setSplitScreenEnabled(true);
      cameraSystem.setSplitScreenLayout('quad');
      
      const viewports = cameraSystem.getSplitScreenViewports();
      expect(viewports.length).toBe(4);
      
      // Check all viewports are quarter size
      viewports.forEach(viewport => {
        expect(viewport.z).toBe(0.5); // Width
        expect(viewport.w).toBe(0.5); // Height
      });
    });

    it('should return single camera when split screen disabled', () => {
      cameraSystem.setSplitScreenEnabled(false);
      
      const cameras = cameraSystem.getSplitScreenCameras();
      const viewports = cameraSystem.getSplitScreenViewports();
      
      expect(cameras.length).toBe(1);
      expect(viewports.length).toBe(1);
      expect(viewports[0]).toEqual(new THREE.Vector4(0, 0, 1, 1));
    });
  });

  describe('Collision Detection', () => {
    let collisionObject: THREE.Mesh;

    beforeEach(() => {
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      const material = new THREE.MeshBasicMaterial();
      collisionObject = new THREE.Mesh(geometry, material);
      collisionObject.position.set(0, 0, -5);
      
      cameraSystem.addCollisionObject(collisionObject);
    });

    it('should add collision objects', () => {
      expect(cameraSystem['collisionObjects']).toContain(collisionObject);
    });

    it('should remove collision objects', () => {
      cameraSystem.removeCollisionObject(collisionObject);
      expect(cameraSystem['collisionObjects']).not.toContain(collisionObject);
    });

    it('should handle camera collision', () => {
      // Position target and camera so collision would occur
      mockTarget.position.set(0, 0, 0);
      const camera = cameraSystem.getActiveCamera();
      camera.position.set(0, 0, -10);
      
      cameraSystem.update(16);
      
      // Camera should be moved to avoid collision
      expect(camera.position.z).toBeGreaterThan(-10);
    });
  });

  describe('Resize Handling', () => {
    it('should update camera aspect ratio on resize', () => {
      const newWidth = 1920;
      const newHeight = 1080;
      const expectedAspect = newWidth / newHeight;
      
      cameraSystem.resize(newWidth, newHeight);
      
      const camera = cameraSystem.getActiveCamera();
      expect(camera.aspect).toBeCloseTo(expectedAspect);
    });

    it('should update split screen viewports on resize', () => {
      cameraSystem.setSplitScreenEnabled(true);
      const initialViewports = cameraSystem.getSplitScreenViewports();
      
      cameraSystem.resize(800, 600);
      
      const updatedViewports = cameraSystem.getSplitScreenViewports();
      expect(updatedViewports.length).toBe(initialViewports.length);
    });
  });

  describe('Input Handling', () => {
    it('should handle keyboard input for free roam', () => {
      cameraSystem.switchCamera(CameraMode.FREE_ROAM, false);
      
      // Directly call the event handler methods
      cameraSystem['onKeyDown']({ code: 'KeyW' } as KeyboardEvent);
      expect(cameraSystem['keys'].has('KeyW')).toBe(true);
      
      cameraSystem['onKeyUp']({ code: 'KeyW' } as KeyboardEvent);
      expect(cameraSystem['keys'].has('KeyW')).toBe(false);
    });

    it('should handle mouse input for free roam', () => {
      cameraSystem.switchCamera(CameraMode.FREE_ROAM, false);
      const camera = cameraSystem.getActiveCamera();
      const initialRotation = camera.rotation.clone();
      
      // Directly call the event handler methods
      cameraSystem['onMouseDown']({ clientX: 100, clientY: 100 } as MouseEvent);
      expect(cameraSystem['isMouseDown']).toBe(true);
      
      cameraSystem['onMouseMove']({ clientX: 150, clientY: 120 } as MouseEvent);
      expect(camera.rotation.y).not.toBe(initialRotation.y);
      expect(camera.rotation.x).not.toBe(initialRotation.x);
      
      cameraSystem['onMouseUp']();
      expect(cameraSystem['isMouseDown']).toBe(false);
    });
  });

  describe('Transition System', () => {
    it('should complete smooth transition over time', () => {
      const startTime = 1000;
      const transitionDuration = 1000;
      
      mockPerformanceNow.mockReturnValue(startTime);
      cameraSystem.switchCamera(CameraMode.FIRST_PERSON, true);
      
      // Halfway through transition
      mockPerformanceNow.mockReturnValue(startTime + transitionDuration / 2);
      cameraSystem.update(16);
      expect(cameraSystem.getCurrentMode()).toBe(CameraMode.THIRD_PERSON);
      
      // Complete transition
      mockPerformanceNow.mockReturnValue(startTime + transitionDuration);
      cameraSystem.update(16);
      expect(cameraSystem.getCurrentMode()).toBe(CameraMode.FIRST_PERSON);
    });

    it('should use easing function for smooth transitions', () => {
      const easeInOutCubic = cameraSystem['easeInOutCubic'];
      
      expect(easeInOutCubic(0)).toBe(0);
      expect(easeInOutCubic(1)).toBe(1);
      expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 1);
      
      // Should be smooth curve
      expect(easeInOutCubic(0.25)).toBeLessThan(0.25);
      expect(easeInOutCubic(0.75)).toBeGreaterThan(0.75);
    });
  });

  describe('Disposal', () => {
    it('should clean up resources on disposal', () => {
      cameraSystem.dispose();
      
      expect(mockRemoveEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
      expect(mockRemoveEventListener).toHaveBeenCalledWith('keyup', expect.any(Function));
      expect(mockRemoveEventListener).toHaveBeenCalledWith('mousedown', expect.any(Function));
      expect(mockRemoveEventListener).toHaveBeenCalledWith('mouseup', expect.any(Function));
      expect(mockRemoveEventListener).toHaveBeenCalledWith('mousemove', expect.any(Function));
    });
  });

  describe('Edge Cases', () => {
    it('should handle update without target', () => {
      cameraSystem.setTarget(null as any);
      
      expect(() => {
        cameraSystem.update(16);
      }).not.toThrow();
    });

    it('should clamp vertical rotation in free roam', () => {
      cameraSystem.switchCamera(CameraMode.FREE_ROAM, false);
      const camera = cameraSystem.getActiveCamera();
      
      // Set extreme rotation
      camera.rotation.x = Math.PI / 2 - 0.1; // Near the limit
      
      // Simulate mouse movement that would increase rotation beyond limit
      cameraSystem['isMouseDown'] = true;
      cameraSystem['mousePosition'].set(100, 100);
      
      // Directly call the mouse move handler
      cameraSystem['onMouseMove']({ clientX: 100, clientY: 50 } as MouseEvent);
      
      // Rotation should be clamped
      expect(camera.rotation.x).toBeLessThanOrEqual(Math.PI / 2);
      expect(camera.rotation.x).toBeGreaterThanOrEqual(-Math.PI / 2);
    });

    it('should handle collision detection with no collision objects', () => {
      // Clear collision objects
      cameraSystem['collisionObjects'] = [];
      
      expect(() => {
        cameraSystem.update(16);
      }).not.toThrow();
    });
  });
});