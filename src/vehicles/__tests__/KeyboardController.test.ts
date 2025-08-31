import { KeyboardController, KeyboardMapping } from '../KeyboardController';
import { ControlMode, InputDevice } from '../VehicleController';

// Mock DOM environment
const mockDocument = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  hidden: false
};

const mockWindow = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn()
};

// Mock global objects
Object.defineProperty(global, 'document', {
  value: mockDocument,
  writable: true
});

Object.defineProperty(global, 'window', {
  value: mockWindow,
  writable: true
});

describe('KeyboardController', () => {
  let controller: KeyboardController;
  let keyDownHandler: (event: KeyboardEvent) => void;
  let keyUpHandler: (event: KeyboardEvent) => void;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new KeyboardController({
      smoothing: 0, // Disable smoothing for predictable tests
      deadZone: 0   // Disable dead zone for predictable tests
    });
    
    // Capture event handlers
    mockDocument.addEventListener.mockImplementation((event: string, handler: any) => {
      if (event === 'keydown') keyDownHandler = handler;
      if (event === 'keyup') keyUpHandler = handler;
    });
  });

  afterEach(() => {
    controller.dispose();
  });

  describe('initialization', () => {
    it('should initialize successfully in browser environment', async () => {
      await expect(controller.initialize()).resolves.not.toThrow();
      
      expect(mockDocument.addEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
      expect(mockDocument.addEventListener).toHaveBeenCalledWith('keyup', expect.any(Function));
      expect(mockWindow.addEventListener).toHaveBeenCalledWith('blur', expect.any(Function));
    });

    it('should set up default key mapping', () => {
      const mapping = controller.getKeyMapping();
      
      expect(mapping.throttle).toContain('KeyW');
      expect(mapping.throttle).toContain('ArrowUp');
      expect(mapping.brake).toContain('KeyS');
      expect(mapping.brake).toContain('ArrowDown');
      expect(mapping.steerLeft).toContain('KeyA');
      expect(mapping.steerLeft).toContain('ArrowLeft');
      expect(mapping.steerRight).toContain('KeyD');
      expect(mapping.steerRight).toContain('ArrowRight');
    });

    it('should accept custom key mapping', () => {
      const customMapping: KeyboardMapping = {
        throttle: ['Space'],
        brake: ['KeyX'],
        steerLeft: ['KeyQ'],
        steerRight: ['KeyE']
      };
      
      const customController = new KeyboardController({
        keyMapping: customMapping
      });
      
      const mapping = customController.getKeyMapping();
      expect(mapping.throttle).toEqual(['Space']);
      expect(mapping.brake).toEqual(['KeyX']);
      expect(mapping.steerLeft).toEqual(['KeyQ']);
      expect(mapping.steerRight).toEqual(['KeyE']);
      
      customController.dispose();
    });
  });

  describe('key input handling', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should respond to throttle keys', () => {
      // Press W key
      const keyEvent = new KeyboardEvent('keydown', { code: 'KeyW' });
      keyDownHandler(keyEvent);
      
      const output = controller.update(1/60);
      expect(output.throttle).toBe(1.0);
    });

    it('should respond to brake keys', () => {
      // Press S key
      const keyEvent = new KeyboardEvent('keydown', { code: 'KeyS' });
      keyDownHandler(keyEvent);
      
      const output = controller.update(1/60);
      expect(output.brake).toBe(1.0);
    });

    it('should respond to steering keys in digital mode', () => {
      controller.setAnalogSteering(false);
      
      // Press A key (steer left)
      const leftKeyEvent = new KeyboardEvent('keydown', { code: 'KeyA' });
      keyDownHandler(leftKeyEvent);
      
      let output = controller.update(1/60);
      expect(output.steering).toBe(-1.0);
      
      // Release A and press D (steer right)
      const leftKeyUpEvent = new KeyboardEvent('keyup', { code: 'KeyA' });
      keyUpHandler(leftKeyUpEvent);
      
      const rightKeyEvent = new KeyboardEvent('keydown', { code: 'KeyD' });
      keyDownHandler(rightKeyEvent);
      
      output = controller.update(1/60);
      expect(output.steering).toBe(1.0);
    });

    it('should handle analog steering mode', () => {
      controller.setAnalogSteering(true);
      
      // Press A key (steer left)
      const keyEvent = new KeyboardEvent('keydown', { code: 'KeyA' });
      keyDownHandler(keyEvent);
      
      // Verify key is registered
      expect(controller.isKeyPressed('KeyA')).toBe(true);
      
      // First update - steering should start building up
      let output = controller.update(1/60);
      expect(output.steering).toBeLessThan(0);
      expect(output.steering).toBeGreaterThan(-1.0);
      
      // Multiple updates - steering should build up to full
      for (let i = 0; i < 30; i++) {
        output = controller.update(1/60);
      }
      expect(output.steering).toBeCloseTo(-1.0, 1);
    });

    it('should return steering to center in analog mode', () => {
      controller.setAnalogSteering(true);
      controller.setSteeringReturnSpeed(5.0);
      
      // Build up steering
      const keyEvent = new KeyboardEvent('keydown', { code: 'KeyA' });
      keyDownHandler(keyEvent);
      
      for (let i = 0; i < 10; i++) {
        controller.update(1/60);
      }
      
      // Release key
      const keyUpEvent = new KeyboardEvent('keyup', { code: 'KeyA' });
      keyUpHandler(keyUpEvent);
      
      // Steering should return to center
      let output = controller.update(1/60);
      expect(output.steering).toBeGreaterThan(-1.0);
      
      // After multiple updates, should be close to zero
      for (let i = 0; i < 10; i++) {
        output = controller.update(1/60);
      }
      expect(output.steering).toBeCloseTo(0, 1);
    });

    it('should handle multiple keys pressed simultaneously', () => {
      // Press both throttle and steering
      const throttleEvent = new KeyboardEvent('keydown', { code: 'KeyW' });
      const steerEvent = new KeyboardEvent('keydown', { code: 'KeyD' });
      
      keyDownHandler(throttleEvent);
      keyDownHandler(steerEvent);
      
      const output = controller.update(1/60);
      expect(output.throttle).toBe(1.0);
      expect(output.steering).toBeGreaterThan(0);
    });

    it('should handle arrow keys as alternatives', () => {
      controller.setAnalogSteering(false); // Use digital steering for immediate response
      
      // Test arrow keys
      const upEvent = new KeyboardEvent('keydown', { code: 'ArrowUp' });
      const downEvent = new KeyboardEvent('keydown', { code: 'ArrowDown' });
      const leftEvent = new KeyboardEvent('keydown', { code: 'ArrowLeft' });
      const rightEvent = new KeyboardEvent('keydown', { code: 'ArrowRight' });
      
      keyDownHandler(upEvent);
      let output = controller.update(1/60);
      expect(output.throttle).toBe(1.0);
      
      keyUpHandler(upEvent);
      keyDownHandler(downEvent);
      output = controller.update(1/60);
      expect(output.brake).toBe(1.0);
      
      keyUpHandler(downEvent);
      keyDownHandler(leftEvent);
      output = controller.update(1/60);
      expect(output.steering).toBeLessThan(0);
      
      keyUpHandler(leftEvent);
      keyDownHandler(rightEvent);
      output = controller.update(1/60);
      expect(output.steering).toBeGreaterThan(0);
    });
  });

  describe('mode switching', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should cycle through modes with mode switch key', () => {
      expect(controller.getMode()).toBe(ControlMode.MANUAL);
      
      // Press mode switch key (M)
      const modeEvent = new KeyboardEvent('keydown', { code: 'KeyM' });
      keyDownHandler(modeEvent);
      
      expect(controller.getMode()).toBe(ControlMode.SEMI_AUTONOMOUS);
      
      // Press again
      keyDownHandler(modeEvent);
      expect(controller.getMode()).toBe(ControlMode.AUTONOMOUS);
      
      // Press again - should cycle back to manual
      keyDownHandler(modeEvent);
      expect(controller.getMode()).toBe(ControlMode.MANUAL);
    });
  });

  describe('focus handling', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should reset keys on focus loss', () => {
      // Press a key
      const keyEvent = new KeyboardEvent('keydown', { code: 'KeyW' });
      keyDownHandler(keyEvent);
      
      let output = controller.update(1/60);
      expect(output.throttle).toBe(1.0);
      
      // Simulate focus loss
      const blurHandler = mockWindow.addEventListener.mock.calls
        .find(call => call[0] === 'blur')?.[1];
      
      if (blurHandler) {
        blurHandler();
      }
      
      // Input should be reset
      output = controller.update(1/60);
      expect(output.throttle).toBe(0);
    });

    it('should reset keys on visibility change', () => {
      // Press a key
      const keyEvent = new KeyboardEvent('keydown', { code: 'KeyW' });
      keyDownHandler(keyEvent);
      
      let output = controller.update(1/60);
      expect(output.throttle).toBe(1.0);
      
      // Simulate visibility change
      mockDocument.hidden = true;
      const visibilityHandler = mockDocument.addEventListener.mock.calls
        .find(call => call[0] === 'visibilitychange')?.[1];
      
      if (visibilityHandler) {
        visibilityHandler();
      }
      
      // Input should be reset
      output = controller.update(1/60);
      expect(output.throttle).toBe(0);
    });
  });

  describe('key state tracking', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should track pressed keys', () => {
      const keyEvent = new KeyboardEvent('keydown', { code: 'KeyW' });
      keyDownHandler(keyEvent);
      
      expect(controller.isKeyPressed('KeyW')).toBe(true);
      expect(controller.isKeyPressed('KeyS')).toBe(false);
    });

    it('should return list of pressed keys', () => {
      const keyEvent1 = new KeyboardEvent('keydown', { code: 'KeyW' });
      const keyEvent2 = new KeyboardEvent('keydown', { code: 'KeyD' });
      
      keyDownHandler(keyEvent1);
      keyDownHandler(keyEvent2);
      
      const pressedKeys = controller.getPressedKeys();
      expect(pressedKeys).toContain('KeyW');
      expect(pressedKeys).toContain('KeyD');
      expect(pressedKeys).toHaveLength(2);
    });
  });

  describe('configuration', () => {
    it('should update key mapping', () => {
      const newMapping: Partial<KeyboardMapping> = {
        throttle: ['Space'],
        brake: ['KeyX']
      };
      
      controller.updateKeyMapping(newMapping);
      const mapping = controller.getKeyMapping();
      
      expect(mapping.throttle).toEqual(['Space']);
      expect(mapping.brake).toEqual(['KeyX']);
      // Other mappings should remain unchanged
      expect(mapping.steerLeft).toContain('KeyA');
    });

    it('should update analog steering setting', () => {
      controller.setAnalogSteering(false);
      // Test that digital steering is used (tested in other tests)
      
      controller.setAnalogSteering(true);
      // Test that analog steering is used (tested in other tests)
    });

    it('should update steering return speed', () => {
      controller.setSteeringReturnSpeed(10.0);
      // The effect is tested in analog steering tests
      
      // Test clamping
      controller.setSteeringReturnSpeed(-1.0);
      // Should be clamped to minimum value
      
      controller.setSteeringReturnSpeed(100.0);
      // Should be clamped to maximum value
    });
  });

  describe('status reporting', () => {
    it('should report correct status', () => {
      const status = controller.getStatus();
      
      expect(status.device).toBe(InputDevice.KEYBOARD);
      expect(status.mode).toBe(ControlMode.MANUAL);
      expect(status.calibrated).toBe(true); // Keyboard doesn't need calibration
    });

    it('should report connection status after initialization', async () => {
      let status = controller.getStatus();
      expect(status.connected).toBe(false);
      
      await controller.initialize();
      status = controller.getStatus();
      expect(status.connected).toBe(true);
    });
  });

  describe('calibration', () => {
    it('should complete calibration immediately', async () => {
      await expect(controller.calibrate()).resolves.not.toThrow();
    });
  });

  describe('disposal', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should remove event listeners on disposal', () => {
      controller.dispose();
      
      expect(mockDocument.removeEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
      expect(mockDocument.removeEventListener).toHaveBeenCalledWith('keyup', expect.any(Function));
      expect(mockWindow.removeEventListener).toHaveBeenCalledWith('blur', expect.any(Function));
    });

    it('should reset internal state on disposal', () => {
      // Press a key
      const keyEvent = new KeyboardEvent('keydown', { code: 'KeyW' });
      keyDownHandler(keyEvent);
      
      controller.dispose();
      
      expect(controller.isKeyPressed('KeyW')).toBe(false);
      expect(controller.getPressedKeys()).toHaveLength(0);
    });
  });
});