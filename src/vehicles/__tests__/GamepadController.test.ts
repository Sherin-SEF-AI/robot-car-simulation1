import { GamepadController, GamepadMapping } from '../GamepadController';
import { ControlMode, InputDevice } from '../VehicleController';

// Mock Gamepad API
const mockGamepad = {
  id: 'Mock Gamepad',
  index: 0,
  connected: true,
  timestamp: performance.now(),
  mapping: 'standard',
  axes: [0, 0, 0, 0, 0, 0, -1, -1], // 8 axes, triggers at rest (-1)
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 })),
  vibrationActuator: {
    playEffect: jest.fn().mockResolvedValue(undefined)
  }
};

const mockNavigator = {
  getGamepads: jest.fn(() => [mockGamepad, null, null, null])
};

const mockWindow = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  setInterval: jest.fn((callback, delay) => {
    const id = Math.random();
    setTimeout(callback, delay);
    return id;
  }),
  clearInterval: jest.fn()
};

// Mock global objects
Object.defineProperty(global, 'navigator', {
  value: mockNavigator,
  writable: true
});

Object.defineProperty(global, 'window', {
  value: mockWindow,
  writable: true
});

describe('GamepadController', () => {
  let controller: GamepadController;
  let gamepadConnectedHandler: (event: GamepadEvent) => void;
  let gamepadDisconnectedHandler: (event: GamepadEvent) => void;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset mock gamepad state
    mockGamepad.connected = true;
    mockGamepad.axes = [0, 0, 0, 0, 0, 0, -1, -1];
    mockGamepad.buttons = Array.from({ length: 16 }, () => ({ 
      pressed: false, 
      touched: false, 
      value: 0 
    }));
    
    controller = new GamepadController();
    
    // Capture event handlers
    mockWindow.addEventListener.mockImplementation((event: string, handler: any) => {
      if (event === 'gamepadconnected') gamepadConnectedHandler = handler;
      if (event === 'gamepaddisconnected') gamepadDisconnectedHandler = handler;
    });
  });

  afterEach(() => {
    controller.dispose();
  });

  describe('initialization', () => {
    it('should initialize successfully with Gamepad API support', async () => {
      await expect(controller.initialize()).resolves.not.toThrow();
      
      expect(mockWindow.addEventListener).toHaveBeenCalledWith('gamepadconnected', expect.any(Function));
      expect(mockWindow.addEventListener).toHaveBeenCalledWith('gamepaddisconnected', expect.any(Function));
    });

    it('should set up default gamepad mapping', () => {
      const mapping = controller.getMapping();
      
      expect(mapping.throttleAxis).toBe(7); // Right trigger
      expect(mapping.brakeAxis).toBe(6); // Left trigger
      expect(mapping.steeringAxis).toBe(0); // Left stick X
      expect(mapping.modeSwitchButton).toBe(9); // Menu button
    });

    it('should accept custom gamepad mapping', () => {
      const customMapping: GamepadMapping = {
        throttleAxis: 5,
        brakeAxis: 4,
        steeringAxis: 1,
        modeSwitchButton: 8
      };
      
      const customController = new GamepadController({
        mapping: customMapping
      });
      
      const mapping = customController.getMapping();
      expect(mapping.throttleAxis).toBe(5);
      expect(mapping.brakeAxis).toBe(4);
      expect(mapping.steeringAxis).toBe(1);
      expect(mapping.modeSwitchButton).toBe(8);
      
      customController.dispose();
    });

    it('should detect connected gamepad on initialization', async () => {
      await controller.initialize();
      
      // Wait for connection check
      await new Promise(resolve => setTimeout(resolve, 50));
      
      const status = controller.getStatus();
      expect(status.connected).toBe(true);
    });
  });

  describe('gamepad input handling', () => {
    beforeEach(async () => {
      await controller.initialize();
      // Wait for connection
      await new Promise(resolve => setTimeout(resolve, 50));
    });

    it('should read throttle from trigger axis', () => {
      // Set right trigger (axis 7) to half pressed
      mockGamepad.axes[7] = 0; // Triggers go from -1 (rest) to 1 (pressed)
      
      const output = controller.update(1/60);
      expect(output.throttle).toBeCloseTo(0.5, 1);
    });

    it('should read brake from trigger axis', () => {
      // Set left trigger (axis 6) to fully pressed
      mockGamepad.axes[6] = 1;
      
      const output = controller.update(1/60);
      expect(output.brake).toBeCloseTo(1.0, 1);
    });

    it('should read steering from analog stick', () => {
      // Set left stick X (axis 0) to right
      mockGamepad.axes[0] = 0.7;
      
      const output = controller.update(1/60);
      expect(output.steering).toBeCloseTo(0.7, 1);
    });

    it('should handle negative steering input', () => {
      // Set left stick X (axis 0) to left
      mockGamepad.axes[0] = -0.5;
      
      const output = controller.update(1/60);
      expect(output.steering).toBeCloseTo(-0.5, 1);
    });

    it('should apply trigger dead zone', () => {
      // Set trigger just above rest position but below dead zone
      mockGamepad.axes[7] = -0.95; // Just slightly pressed
      
      const output = controller.update(1/60);
      expect(output.throttle).toBe(0);
    });

    it('should apply stick dead zone', () => {
      // Set stick just within dead zone
      mockGamepad.axes[0] = 0.1; // Small movement
      
      const output = controller.update(1/60);
      expect(output.steering).toBe(0);
    });

    it('should use button fallback for throttle', async () => {
      const customController = new GamepadController({
        mapping: {
          throttleAxis: 7,
          brakeAxis: 6,
          steeringAxis: 0,
          throttleButton: 0 // A button
        }
      });
      
      await customController.initialize();
      await new Promise(resolve => setTimeout(resolve, 50));
      
      // Press A button
      mockGamepad.buttons[0] = { pressed: true, touched: true, value: 1.0 };
      
      const output = customController.update(1/60);
      expect(output.throttle).toBe(1.0);
      
      customController.dispose();
    });

    it('should use button fallback for brake', async () => {
      const customController = new GamepadController({
        mapping: {
          throttleAxis: 7,
          brakeAxis: 6,
          steeringAxis: 0,
          brakeButton: 1 // B button
        }
      });
      
      await customController.initialize();
      await new Promise(resolve => setTimeout(resolve, 50));
      
      // Press B button
      mockGamepad.buttons[1] = { pressed: true, touched: true, value: 1.0 };
      
      const output = customController.update(1/60);
      expect(output.brake).toBe(1.0);
      
      customController.dispose();
    });
  });

  describe('mode switching', () => {
    beforeEach(async () => {
      await controller.initialize();
      await new Promise(resolve => setTimeout(resolve, 50));
    });

    it('should cycle through modes with mode switch button', () => {
      expect(controller.getMode()).toBe(ControlMode.MANUAL);
      
      // Press mode switch button (button 9)
      mockGamepad.buttons[9] = { pressed: true, touched: true, value: 1.0 };
      controller.update(1/60);
      
      expect(controller.getMode()).toBe(ControlMode.SEMI_AUTONOMOUS);
      
      // Release and press again
      mockGamepad.buttons[9] = { pressed: false, touched: false, value: 0 };
      controller.update(1/60);
      mockGamepad.buttons[9] = { pressed: true, touched: true, value: 1.0 };
      controller.update(1/60);
      
      expect(controller.getMode()).toBe(ControlMode.AUTONOMOUS);
    });

    it('should not trigger mode switch on button hold', () => {
      // Press and hold mode switch button
      mockGamepad.buttons[9] = { pressed: true, touched: true, value: 1.0 };
      controller.update(1/60);
      
      const initialMode = controller.getMode();
      
      // Continue holding
      controller.update(1/60);
      controller.update(1/60);
      
      // Mode should not change while holding
      expect(controller.getMode()).toBe(initialMode);
    });
  });

  describe('gamepad connection handling', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should handle gamepad connection event', () => {
      const connectEvent = new GamepadEvent('gamepadconnected', { gamepad: mockGamepad });
      gamepadConnectedHandler(connectEvent);
      
      const status = controller.getStatus();
      expect(status.connected).toBe(true);
    });

    it('should handle gamepad disconnection event', () => {
      // First connect
      const connectEvent = new GamepadEvent('gamepadconnected', { gamepad: mockGamepad });
      gamepadConnectedHandler(connectEvent);
      
      // Then disconnect
      const disconnectEvent = new GamepadEvent('gamepaddisconnected', { gamepad: mockGamepad });
      gamepadDisconnectedHandler(disconnectEvent);
      
      const status = controller.getStatus();
      expect(status.connected).toBe(false);
    });

    it('should return zero input when disconnected', () => {
      // Disconnect gamepad
      mockGamepad.connected = false;
      mockNavigator.getGamepads.mockReturnValue([null, null, null, null]);
      
      const output = controller.update(1/60);
      expect(output.throttle).toBe(0);
      expect(output.brake).toBe(0);
      expect(output.steering).toBe(0);
    });
  });

  describe('vibration support', () => {
    beforeEach(async () => {
      await controller.initialize();
      await new Promise(resolve => setTimeout(resolve, 50));
    });

    it('should trigger vibration when requested', () => {
      controller.vibrate(200, 0.5, 0.8);
      
      expect(mockGamepad.vibrationActuator.playEffect).toHaveBeenCalledWith('dual-rumble', {
        duration: 200,
        weakMagnitude: 0.5,
        strongMagnitude: 0.8
      });
    });

    it('should not vibrate when disabled', () => {
      controller.setVibrationEnabled(false);
      controller.vibrate();
      
      expect(mockGamepad.vibrationActuator.playEffect).not.toHaveBeenCalled();
    });

    it('should not vibrate when disconnected', () => {
      mockGamepad.connected = false;
      controller.vibrate();
      
      expect(mockGamepad.vibrationActuator.playEffect).not.toHaveBeenCalled();
    });
  });

  describe('calibration', () => {
    beforeEach(async () => {
      await controller.initialize();
      await new Promise(resolve => setTimeout(resolve, 50));
    });

    it('should complete calibration process', async () => {
      // Mock requestAnimationFrame
      const originalRAF = global.requestAnimationFrame;
      global.requestAnimationFrame = jest.fn((callback) => {
        setTimeout(callback, 16);
        return 1;
      });
      
      await expect(controller.calibrate()).resolves.not.toThrow();
      
      const status = controller.getStatus();
      expect(status.calibrated).toBe(true);
      
      global.requestAnimationFrame = originalRAF;
    });

    it('should throw error when calibrating disconnected gamepad', async () => {
      mockGamepad.connected = false;
      
      await expect(controller.calibrate()).rejects.toThrow('Gamepad not connected');
    });
  });

  describe('gamepad information', () => {
    beforeEach(async () => {
      await controller.initialize();
      await new Promise(resolve => setTimeout(resolve, 50));
    });

    it('should provide gamepad information', () => {
      const info = controller.getGamepadInfo();
      
      expect(info).not.toBeNull();
      expect(info!.id).toBe('Mock Gamepad');
      expect(info!.connected).toBe(true);
      expect(info!.axes).toBe(8);
      expect(info!.buttons).toBe(16);
    });

    it('should return null when no gamepad connected', () => {
      mockGamepad.connected = false;
      mockNavigator.getGamepads.mockReturnValue([null, null, null, null]);
      
      const info = controller.getGamepadInfo();
      expect(info).toBeNull();
    });

    it('should provide current axis values', () => {
      mockGamepad.axes = [0.5, -0.3, 0.8, -0.1, 0, 0, 0.2, -0.7];
      
      const axisValues = controller.getAxisValues();
      expect(axisValues).toEqual([0.5, -0.3, 0.8, -0.1, 0, 0, 0.2, -0.7]);
    });

    it('should provide current button states', () => {
      mockGamepad.buttons[0] = { pressed: true, touched: true, value: 1.0 };
      mockGamepad.buttons[5] = { pressed: true, touched: true, value: 0.8 };
      
      const buttonStates = controller.getButtonStates();
      expect(buttonStates[0]).toBe(true);
      expect(buttonStates[1]).toBe(false);
      expect(buttonStates[5]).toBe(true);
    });
  });

  describe('configuration', () => {
    it('should update gamepad mapping', () => {
      const newMapping: Partial<GamepadMapping> = {
        throttleAxis: 5,
        brakeAxis: 4
      };
      
      controller.updateMapping(newMapping);
      const mapping = controller.getMapping();
      
      expect(mapping.throttleAxis).toBe(5);
      expect(mapping.brakeAxis).toBe(4);
      // Other mappings should remain unchanged
      expect(mapping.steeringAxis).toBe(0);
    });

    it('should update vibration setting', () => {
      controller.setVibrationEnabled(false);
      // Effect tested in vibration tests
      
      controller.setVibrationEnabled(true);
      // Effect tested in vibration tests
    });
  });

  describe('status reporting', () => {
    it('should report correct status when disconnected', () => {
      const status = controller.getStatus();
      
      expect(status.device).toBe(InputDevice.GAMEPAD);
      expect(status.mode).toBe(ControlMode.MANUAL);
      expect(status.connected).toBe(false);
      expect(status.calibrated).toBe(false);
    });

    it('should report correct status when connected', async () => {
      await controller.initialize();
      await new Promise(resolve => setTimeout(resolve, 50));
      
      const status = controller.getStatus();
      expect(status.connected).toBe(true);
    });
  });

  describe('disposal', () => {
    beforeEach(async () => {
      await controller.initialize();
    });

    it('should remove event listeners on disposal', () => {
      controller.dispose();
      
      expect(mockWindow.removeEventListener).toHaveBeenCalledWith('gamepadconnected', expect.any(Function));
      expect(mockWindow.removeEventListener).toHaveBeenCalledWith('gamepaddisconnected', expect.any(Function));
    });

    it('should clear connection check interval', () => {
      controller.dispose();
      
      expect(mockWindow.clearInterval).toHaveBeenCalled();
    });

    it('should reset connection state', () => {
      controller.dispose();
      
      const status = controller.getStatus();
      expect(status.connected).toBe(false);
    });
  });
});