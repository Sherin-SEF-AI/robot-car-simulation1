import { VehicleController, ControlMode, InputDevice, InputState, ControllerConfig } from '../VehicleController';

// Mock implementation for testing
class MockVehicleController extends VehicleController {
  private mockInput: InputState = {
    throttle: 0,
    brake: 0,
    steering: 0,
    device: InputDevice.KEYBOARD,
    timestamp: 0
  };

  async initialize(): Promise<void> {
    return Promise.resolve();
  }

  protected getRawInput(): InputState {
    return { ...this.mockInput };
  }

  getStatus() {
    return {
      mode: this.mode,
      device: InputDevice.KEYBOARD,
      connected: true,
      calibrated: true,
      lastInputTime: this.currentInput.timestamp
    };
  }

  async calibrate(): Promise<void> {
    return Promise.resolve();
  }

  // Test helper methods
  setMockInput(input: Partial<InputState>): void {
    this.mockInput = { ...this.mockInput, ...input };
  }

  getMockInput(): InputState {
    return { ...this.mockInput };
  }
}

describe('VehicleController', () => {
  let controller: MockVehicleController;

  beforeEach(() => {
    controller = new MockVehicleController();
  });

  afterEach(() => {
    controller.dispose();
  });

  describe('initialization', () => {
    it('should initialize with default configuration', () => {
      const config = controller.getConfig();
      expect(config.deadZone).toBe(0.1);
      expect(config.sensitivity).toBe(1.0);
      expect(config.smoothing).toBe(0.1);
      expect(config.invertSteering).toBe(false);
      expect(config.invertThrottle).toBe(false);
    });

    it('should accept custom configuration', () => {
      const customConfig: Partial<ControllerConfig> = {
        deadZone: 0.2,
        sensitivity: 1.5,
        smoothing: 0.05,
        invertSteering: true,
        invertThrottle: true
      };

      const customController = new MockVehicleController(customConfig);
      const config = customController.getConfig();
      
      expect(config.deadZone).toBe(0.2);
      expect(config.sensitivity).toBe(1.5);
      expect(config.smoothing).toBe(0.05);
      expect(config.invertSteering).toBe(true);
      expect(config.invertThrottle).toBe(true);

      customController.dispose();
    });

    it('should start in manual mode', () => {
      expect(controller.getMode()).toBe(ControlMode.MANUAL);
    });

    it('should be enabled by default', () => {
      expect(controller.isControllerEnabled()).toBe(true);
    });
  });

  describe('input processing', () => {
    it('should apply dead zone to inputs', () => {
      // Set input below dead zone threshold
      controller.setMockInput({
        throttle: 0.05,
        brake: 0.08,
        steering: 0.09
      });

      const output = controller.update(1/60);
      
      expect(output.throttle).toBe(0);
      expect(output.brake).toBe(0);
      expect(output.steering).toBe(0);
    });

    it('should scale inputs above dead zone', () => {
      // Disable smoothing for this test
      controller.updateConfig({ smoothing: 0 });
      
      // Set input above dead zone threshold
      controller.setMockInput({
        throttle: 0.5,
        brake: 0.3,
        steering: 0.7
      });

      const output = controller.update(1/60);
      
      // Values should be scaled from dead zone to full range
      expect(output.throttle).toBeGreaterThan(0.4);
      expect(output.brake).toBeGreaterThan(0.2);
      expect(output.steering).toBeGreaterThan(0.6);
    });

    it('should apply sensitivity multiplier', () => {
      controller.updateConfig({ sensitivity: 2.0, smoothing: 0 });
      
      controller.setMockInput({
        throttle: 0.8,
        brake: 0.8,
        steering: 0.8
      });

      const output = controller.update(1/60);
      
      // With 2x sensitivity, values should be higher (but clamped to 1.0)
      expect(output.throttle).toBe(1.0);
      expect(output.brake).toBe(1.0);
      expect(output.steering).toBe(1.0);
    });

    it('should invert inputs when configured', () => {
      controller.updateConfig({ 
        invertThrottle: true,
        invertSteering: true
      });
      
      controller.setMockInput({
        throttle: 0.8,
        steering: 0.6
      });

      const output = controller.update(1/60);
      
      // Throttle should be inverted (but clamped to 0 since it can't be negative)
      expect(output.throttle).toBe(0);
      // Steering should be inverted
      expect(output.steering).toBeLessThan(0);
    });

    it('should clamp values to valid ranges', () => {
      controller.updateConfig({ sensitivity: 5.0, smoothing: 0 });
      
      controller.setMockInput({
        throttle: 1.0,
        brake: 1.0,
        steering: 1.0
      });

      const output = controller.update(1/60);
      
      expect(output.throttle).toBe(1.0);
      expect(output.brake).toBe(1.0);
      expect(output.steering).toBe(1.0);
    });
  });

  describe('smoothing', () => {
    it('should apply smoothing to reduce input jitter', () => {
      controller.updateConfig({ smoothing: 0.5 });
      
      // First update with zero input
      controller.setMockInput({ throttle: 0 });
      let output = controller.update(1/60);
      expect(output.throttle).toBe(0);
      
      // Sudden change to full throttle
      controller.setMockInput({ throttle: 1.0 });
      output = controller.update(1/60);
      
      // Output should be smoothed, not immediately 1.0
      expect(output.throttle).toBeGreaterThan(0);
      expect(output.throttle).toBeLessThan(1.0);
    });

    it('should eventually reach target value with smoothing', () => {
      controller.updateConfig({ smoothing: 0.1 });
      
      controller.setMockInput({ throttle: 1.0 });
      
      let output = controller.update(1/60);
      for (let i = 0; i < 100; i++) {
        output = controller.update(1/60);
      }
      
      // After many updates, should be very close to target
      expect(output.throttle).toBeCloseTo(1.0, 1);
    });
  });

  describe('mode switching', () => {
    it('should change modes correctly', () => {
      controller.setMode(ControlMode.SEMI_AUTONOMOUS);
      expect(controller.getMode()).toBe(ControlMode.SEMI_AUTONOMOUS);
      
      controller.setMode(ControlMode.AUTONOMOUS);
      expect(controller.getMode()).toBe(ControlMode.AUTONOMOUS);
    });

    it('should reset inputs when changing modes', () => {
      // Set some input
      controller.setMockInput({ throttle: 0.8, steering: 0.5 });
      controller.update(1/60);
      
      // Change mode
      controller.setMode(ControlMode.AUTONOMOUS);
      
      // Current input should be reset
      const currentInput = controller.getCurrentInput();
      expect(currentInput.throttle).toBe(0);
      expect(currentInput.steering).toBe(0);
    });
  });

  describe('enable/disable', () => {
    it('should return zero input when disabled', () => {
      controller.setMockInput({ throttle: 1.0, brake: 1.0, steering: 1.0 });
      
      controller.setEnabled(false);
      const output = controller.update(1/60);
      
      expect(output.throttle).toBe(0);
      expect(output.brake).toBe(0);
      expect(output.steering).toBe(0);
    });

    it('should reset smoothed input when disabled', () => {
      // Build up some smoothed input
      controller.setMockInput({ throttle: 1.0 });
      for (let i = 0; i < 10; i++) {
        controller.update(1/60);
      }
      
      controller.setEnabled(false);
      
      const smoothedInput = controller.getSmoothedInput();
      expect(smoothedInput.throttle).toBe(0);
    });

    it('should resume normal operation when re-enabled', () => {
      controller.setEnabled(false);
      controller.setEnabled(true);
      
      controller.setMockInput({ throttle: 0.5 });
      const output = controller.update(1/60);
      
      expect(output.throttle).toBeGreaterThan(0);
    });
  });

  describe('configuration updates', () => {
    it('should update configuration correctly', () => {
      const newConfig = {
        deadZone: 0.15,
        sensitivity: 1.2
      };
      
      controller.updateConfig(newConfig);
      const config = controller.getConfig();
      
      expect(config.deadZone).toBe(0.15);
      expect(config.sensitivity).toBe(1.2);
      // Other values should remain unchanged
      expect(config.smoothing).toBe(0.1);
    });

    it('should apply new configuration immediately', () => {
      controller.updateConfig({ smoothing: 0 });
      controller.setMockInput({ throttle: 0.12 });
      
      // With default dead zone (0.1), this should produce output
      let output = controller.update(1/60);
      expect(output.throttle).toBeGreaterThan(0);
      
      // Increase dead zone
      controller.updateConfig({ deadZone: 0.15, smoothing: 0 });
      
      // Same input should now be filtered out
      output = controller.update(1/60);
      expect(output.throttle).toBe(0);
    });
  });

  describe('input state tracking', () => {
    it('should track current input state', () => {
      const inputState = {
        throttle: 0.7,
        brake: 0.3,
        steering: -0.5,
        device: InputDevice.KEYBOARD,
        timestamp: performance.now()
      };
      
      controller.setMockInput(inputState);
      controller.update(1/60);
      
      const currentInput = controller.getCurrentInput();
      expect(currentInput.throttle).toBe(inputState.throttle);
      expect(currentInput.brake).toBe(inputState.brake);
      expect(currentInput.steering).toBe(inputState.steering);
      expect(currentInput.device).toBe(inputState.device);
    });

    it('should provide smoothed input separately', () => {
      controller.updateConfig({ smoothing: 0.8 });
      
      controller.setMockInput({ throttle: 1.0 });
      controller.update(1/60);
      
      const currentInput = controller.getCurrentInput();
      const smoothedInput = controller.getSmoothedInput();
      
      expect(currentInput.throttle).toBe(1.0);
      expect(smoothedInput.throttle).toBeLessThan(1.0);
      expect(smoothedInput.throttle).toBeGreaterThan(0);
    });
  });

  describe('disposal', () => {
    it('should disable controller when disposed', () => {
      controller.dispose();
      expect(controller.isControllerEnabled()).toBe(false);
    });

    it('should return zero input after disposal', () => {
      controller.setMockInput({ throttle: 1.0, brake: 1.0, steering: 1.0 });
      controller.dispose();
      
      const output = controller.update(1/60);
      expect(output.throttle).toBe(0);
      expect(output.brake).toBe(0);
      expect(output.steering).toBe(0);
    });
  });
});