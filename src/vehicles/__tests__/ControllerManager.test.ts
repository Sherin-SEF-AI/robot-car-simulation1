import { VehicleController, ControlMode, InputDevice, InputState, ControllerStatus } from '../VehicleController';

// Mock controller implementations
class MockKeyboardController extends VehicleController {
  private mockInput: InputState = {
    throttle: 0,
    brake: 0,
    steering: 0,
    device: InputDevice.KEYBOARD,
    timestamp: 0
  };
  private mockConnected: boolean = true;

  constructor() {
    super({
      deadZone: 0,
      smoothing: 0
    });
  }

  async initialize(): Promise<void> {
    return Promise.resolve();
  }

  protected getRawInput(): InputState {
    return { ...this.mockInput };
  }

  getStatus(): ControllerStatus {
    return {
      mode: this.mode,
      device: InputDevice.KEYBOARD,
      connected: this.mockConnected,
      calibrated: true,
      lastInputTime: this.currentInput.timestamp
    };
  }

  async calibrate(): Promise<void> {
    return Promise.resolve();
  }

  setMockInput(input: Partial<InputState>): void {
    this.mockInput = { ...this.mockInput, ...input };
  }

  setMockConnected(connected: boolean): void {
    this.mockConnected = connected;
  }
}

class MockGamepadController extends VehicleController {
  private mockInput: InputState = {
    throttle: 0,
    brake: 0,
    steering: 0,
    device: InputDevice.GAMEPAD,
    timestamp: 0
  };
  private mockConnected: boolean = false;

  constructor() {
    super({
      deadZone: 0,
      smoothing: 0
    });
  }

  async initialize(): Promise<void> {
    return Promise.resolve();
  }

  protected getRawInput(): InputState {
    return { ...this.mockInput };
  }

  getStatus(): ControllerStatus {
    return {
      mode: this.mode,
      device: InputDevice.GAMEPAD,
      connected: this.mockConnected,
      calibrated: false,
      lastInputTime: this.currentInput.timestamp
    };
  }

  async calibrate(): Promise<void> {
    return Promise.resolve();
  }

  setMockInput(input: Partial<InputState>): void {
    this.mockInput = { ...this.mockInput, ...input };
  }

  setMockConnected(connected: boolean): void {
    this.mockConnected = connected;
  }
}

// Mock the actual controller classes
jest.mock('../KeyboardController', () => ({
  KeyboardController: MockKeyboardController
}));

jest.mock('../GamepadController', () => ({
  GamepadController: MockGamepadController
}));

import { ControllerManager, ControllerManagerConfig } from '../ControllerManager';

describe('ControllerManager', () => {
  let manager: ControllerManager;

  beforeEach(() => {
    manager = new ControllerManager();
  });

  afterEach(() => {
    manager.dispose();
  });

  describe('initialization', () => {
    it('should initialize with default configuration', () => {
      const config = manager.getConfig();
      
      expect(config.enableKeyboard).toBe(true);
      expect(config.enableGamepad).toBe(true);
      expect(config.autoSwitchDevice).toBe(true);
      expect(config.transitionDuration).toBe(300);
      expect(config.priorityOrder).toEqual([InputDevice.GAMEPAD, InputDevice.KEYBOARD, InputDevice.TOUCH]);
    });

    it('should accept custom configuration', () => {
      const customConfig: Partial<ControllerManagerConfig> = {
        enableKeyboard: false,
        enableGamepad: true,
        autoSwitchDevice: false,
        transitionDuration: 500,
        priorityOrder: [InputDevice.KEYBOARD, InputDevice.GAMEPAD]
      };
      
      const customManager = new ControllerManager(customConfig);
      const config = customManager.getConfig();
      
      expect(config.enableKeyboard).toBe(false);
      expect(config.enableGamepad).toBe(true);
      expect(config.autoSwitchDevice).toBe(false);
      expect(config.transitionDuration).toBe(500);
      expect(config.priorityOrder).toEqual([InputDevice.KEYBOARD, InputDevice.GAMEPAD]);
      
      customManager.dispose();
    });

    it('should initialize enabled controllers', async () => {
      await manager.initialize();
      
      const keyboardController = manager.getController(InputDevice.KEYBOARD);
      const gamepadController = manager.getController(InputDevice.GAMEPAD);
      
      expect(keyboardController).not.toBeNull();
      expect(gamepadController).not.toBeNull();
    });

    it('should select initial controller based on priority', async () => {
      await manager.initialize();
      
      // Keyboard should be selected as gamepad is not connected by default
      const activeController = manager.getActiveController();
      const status = manager.getActiveControllerStatus();
      
      expect(activeController).not.toBeNull();
      expect(status?.device).toBe(InputDevice.KEYBOARD);
    });

    it('should select gamepad if connected and higher priority', async () => {
      // Mock gamepad as connected
      const gamepadController = new MockGamepadController();
      gamepadController.setMockConnected(true);
      
      const customManager = new ControllerManager({
        priorityOrder: [InputDevice.GAMEPAD, InputDevice.KEYBOARD]
      });
      
      // Manually set up controllers for this test
      await customManager.initialize();
      
      customManager.dispose();
    });
  });

  describe('input handling', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should return input from active controller', () => {
      const keyboardController = manager.getController(InputDevice.KEYBOARD) as MockKeyboardController;
      keyboardController.setMockInput({ throttle: 0.8, steering: -0.5 });
      
      const output = manager.update(1/60);
      
      expect(output.throttle).toBeCloseTo(0.8, 1);
      expect(output.steering).toBeCloseTo(-0.5, 1);
    });

    it('should return zero input when no active controller', () => {
      // Disable all controllers
      manager.setControllerEnabled(InputDevice.KEYBOARD, false);
      manager.setControllerEnabled(InputDevice.GAMEPAD, false);
      
      const output = manager.update(1/60);
      
      expect(output.throttle).toBe(0);
      expect(output.brake).toBe(0);
      expect(output.steering).toBe(0);
    });
  });

  describe('controller switching', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should switch to specified controller', () => {
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      gamepadController.setMockConnected(true);
      
      manager.switchToController(InputDevice.GAMEPAD);
      
      expect(manager.isTransitioning()).toBe(true);
    });

    it('should not switch to disconnected controller', () => {
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      gamepadController.setMockConnected(false);
      
      const initialController = manager.getActiveController();
      manager.switchToController(InputDevice.GAMEPAD);
      
      expect(manager.getActiveController()).toBe(initialController);
      expect(manager.isTransitioning()).toBe(false);
    });

    it('should not switch to same controller', () => {
      const activeController = manager.getActiveController();
      const activeStatus = manager.getActiveControllerStatus();
      
      if (activeStatus) {
        manager.switchToController(activeStatus.device);
        expect(manager.isTransitioning()).toBe(false);
      }
    });
  });

  describe('auto-switching', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should auto-switch to device with recent input', async () => {
      const keyboardController = manager.getController(InputDevice.KEYBOARD) as MockKeyboardController;
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      
      gamepadController.setMockConnected(true);
      
      // Start with keyboard active
      expect(manager.getActiveControllerStatus()?.device).toBe(InputDevice.KEYBOARD);
      
      // Provide input from gamepad
      gamepadController.setMockInput({ throttle: 0.5 });
      
      // Update multiple times to trigger auto-switch logic
      for (let i = 0; i < 100; i++) {
        manager.update(1/60);
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      
      // Should eventually switch to gamepad or start transitioning
      const isTransitioning = manager.isTransitioning();
      const activeDevice = manager.getActiveControllerStatus()?.device;
      
      expect(isTransitioning || activeDevice === InputDevice.GAMEPAD).toBe(true);
    });

    it('should not auto-switch when disabled', () => {
      manager.updateConfig({ autoSwitchDevice: false });
      
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      gamepadController.setMockConnected(true);
      gamepadController.setMockInput({ throttle: 0.8 });
      
      const initialDevice = manager.getActiveControllerStatus()?.device;
      
      // Update multiple times
      for (let i = 0; i < 10; i++) {
        manager.update(1/60);
      }
      
      expect(manager.getActiveControllerStatus()?.device).toBe(initialDevice);
      expect(manager.isTransitioning()).toBe(false);
    });
  });

  describe('transitions', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should blend inputs during transition', () => {
      const keyboardController = manager.getController(InputDevice.KEYBOARD) as MockKeyboardController;
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      
      gamepadController.setMockConnected(true);
      
      // Set different inputs on each controller
      keyboardController.setMockInput({ throttle: 0.2 });
      gamepadController.setMockInput({ throttle: 0.8 });
      
      // Start transition
      manager.switchToController(InputDevice.GAMEPAD);
      
      // During transition, output should be blended
      const output = manager.update(1/60);
      expect(output.throttle).toBeGreaterThanOrEqual(0.2);
      expect(output.throttle).toBeLessThan(0.8);
    });

    it('should complete transition after specified duration', async () => {
      manager.updateConfig({ transitionDuration: 100 }); // 100ms transition
      
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      gamepadController.setMockConnected(true);
      
      manager.switchToController(InputDevice.GAMEPAD);
      
      expect(manager.isTransitioning()).toBe(true);
      
      // Wait for transition to complete
      const startTime = performance.now();
      while (manager.isTransitioning() && (performance.now() - startTime) < 200) {
        manager.update(1/60);
        await new Promise(resolve => setTimeout(resolve, 16));
      }
      
      expect(manager.isTransitioning()).toBe(false);
      expect(manager.getActiveControllerStatus()?.device).toBe(InputDevice.GAMEPAD);
    });

    it('should report transition progress', () => {
      manager.updateConfig({ transitionDuration: 1000 }); // 1 second transition
      
      // Ensure we start with keyboard as active controller
      const keyboardController = manager.getController(InputDevice.KEYBOARD) as MockKeyboardController;
      keyboardController.setMockConnected(true);
      manager.switchToController(InputDevice.KEYBOARD);
      
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      gamepadController.setMockConnected(true);
      
      // Verify controller is connected
      const status = gamepadController.getStatus();
      expect(status.connected).toBe(true);
      
      manager.switchToController(InputDevice.GAMEPAD);
      
      expect(manager.isTransitioning()).toBe(true);
      expect(manager.getTransitionProgress()).toBe(0);
      
      // Update to advance transition
      manager.update(1/60);
      
      expect(manager.getTransitionProgress()).toBeGreaterThan(0);
      expect(manager.getTransitionProgress()).toBeLessThanOrEqual(1);
    });
  });

  describe('mode management', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should set mode on all controllers', () => {
      manager.setMode(ControlMode.AUTONOMOUS);
      
      const keyboardController = manager.getController(InputDevice.KEYBOARD);
      const gamepadController = manager.getController(InputDevice.GAMEPAD);
      
      expect(keyboardController?.getMode()).toBe(ControlMode.AUTONOMOUS);
      expect(gamepadController?.getMode()).toBe(ControlMode.AUTONOMOUS);
    });

    it('should return mode from active controller', () => {
      manager.setMode(ControlMode.SEMI_AUTONOMOUS);
      
      expect(manager.getMode()).toBe(ControlMode.SEMI_AUTONOMOUS);
    });

    it('should return default mode when no active controller', () => {
      manager.setControllerEnabled(InputDevice.KEYBOARD, false);
      manager.setControllerEnabled(InputDevice.GAMEPAD, false);
      
      expect(manager.getMode()).toBe(ControlMode.MANUAL);
    });
  });

  describe('controller management', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should enable/disable specific controllers', () => {
      manager.setControllerEnabled(InputDevice.KEYBOARD, false);
      
      const keyboardController = manager.getController(InputDevice.KEYBOARD);
      expect(keyboardController?.isControllerEnabled()).toBe(false);
    });

    it('should switch to another controller when active is disabled', () => {
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      gamepadController.setMockConnected(true);
      
      // Switch to gamepad first
      manager.switchToController(InputDevice.GAMEPAD);
      
      // Complete transition
      for (let i = 0; i < 100; i++) {
        manager.update(1/60);
      }
      
      // Disable gamepad
      manager.setControllerEnabled(InputDevice.GAMEPAD, false);
      
      // Should switch back to keyboard
      const activeStatus = manager.getActiveControllerStatus();
      expect(activeStatus?.device).toBe(InputDevice.KEYBOARD);
    });

    it('should get status of all controllers', () => {
      const allStatus = manager.getAllControllerStatus();
      
      expect(allStatus.has(InputDevice.KEYBOARD)).toBe(true);
      expect(allStatus.has(InputDevice.GAMEPAD)).toBe(true);
      
      const keyboardStatus = allStatus.get(InputDevice.KEYBOARD);
      expect(keyboardStatus?.device).toBe(InputDevice.KEYBOARD);
    });
  });

  describe('calibration', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should calibrate specific controller', async () => {
      await expect(manager.calibrateController(InputDevice.KEYBOARD)).resolves.not.toThrow();
    });

    it('should calibrate all controllers', async () => {
      await expect(manager.calibrateAll()).resolves.not.toThrow();
    });

    it('should handle calibration errors gracefully', async () => {
      // Mock a controller that throws during calibration
      const gamepadController = manager.getController(InputDevice.GAMEPAD);
      if (gamepadController) {
        jest.spyOn(gamepadController, 'calibrate').mockRejectedValue(new Error('Calibration failed'));
      }
      
      await expect(manager.calibrateAll()).resolves.not.toThrow();
    });
  });

  describe('configuration updates', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should update configuration', () => {
      const newConfig = {
        autoSwitchDevice: false,
        transitionDuration: 500
      };
      
      manager.updateConfig(newConfig);
      const config = manager.getConfig();
      
      expect(config.autoSwitchDevice).toBe(false);
      expect(config.transitionDuration).toBe(500);
    });

    it('should apply new transition duration immediately', () => {
      manager.updateConfig({ transitionDuration: 200 });
      
      const gamepadController = manager.getController(InputDevice.GAMEPAD) as MockGamepadController;
      gamepadController.setMockConnected(true);
      
      manager.switchToController(InputDevice.GAMEPAD);
      
      // Transition duration should be updated
      expect(manager.isTransitioning()).toBe(true);
    });
  });

  describe('disposal', () => {
    beforeEach(async () => {
      await manager.initialize();
    });

    it('should dispose all controllers', () => {
      const keyboardController = manager.getController(InputDevice.KEYBOARD);
      const gamepadController = manager.getController(InputDevice.GAMEPAD);
      
      const keyboardDisposeSpy = jest.spyOn(keyboardController!, 'dispose');
      const gamepadDisposeSpy = jest.spyOn(gamepadController!, 'dispose');
      
      manager.dispose();
      
      expect(keyboardDisposeSpy).toHaveBeenCalled();
      expect(gamepadDisposeSpy).toHaveBeenCalled();
    });

    it('should reset internal state', () => {
      manager.dispose();
      
      expect(manager.getActiveController()).toBeNull();
      expect(manager.isTransitioning()).toBe(false);
      expect(manager.getTransitionProgress()).toBe(0);
    });

    it('should return empty status after disposal', () => {
      manager.dispose();
      
      const allStatus = manager.getAllControllerStatus();
      expect(allStatus.size).toBe(0);
      
      expect(manager.getActiveControllerStatus()).toBeNull();
    });
  });
});