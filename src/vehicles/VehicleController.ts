import { VehicleControlInput } from './Vehicle';

export enum ControlMode {
  MANUAL = 'manual',
  SEMI_AUTONOMOUS = 'semi_autonomous',
  AUTONOMOUS = 'autonomous'
}

export enum InputDevice {
  KEYBOARD = 'keyboard',
  GAMEPAD = 'gamepad',
  TOUCH = 'touch'
}

export interface ControllerConfig {
  deadZone: number; // 0-1, threshold below which input is ignored
  sensitivity: number; // 0-2, input sensitivity multiplier
  smoothing: number; // 0-1, input smoothing factor
  invertSteering: boolean;
  invertThrottle: boolean;
}

export interface InputState {
  throttle: number;
  brake: number;
  steering: number;
  device: InputDevice;
  timestamp: number;
}

export interface ControllerStatus {
  mode: ControlMode;
  device: InputDevice;
  connected: boolean;
  calibrated: boolean;
  lastInputTime: number;
}

/**
 * Abstract base class for vehicle control systems
 * Provides input abstraction layer and common functionality
 */
export abstract class VehicleController {
  protected config: ControllerConfig;
  protected mode: ControlMode;
  protected currentInput: InputState;
  protected smoothedInput: VehicleControlInput;
  protected isEnabled: boolean = true;
  protected lastUpdateTime: number;

  constructor(config: Partial<ControllerConfig> = {}) {
    this.config = {
      deadZone: 0.1,
      sensitivity: 1.0,
      smoothing: 0.1,
      invertSteering: false,
      invertThrottle: false,
      ...config
    };

    this.mode = ControlMode.MANUAL;
    this.currentInput = {
      throttle: 0,
      brake: 0,
      steering: 0,
      device: InputDevice.KEYBOARD,
      timestamp: performance.now()
    };

    this.smoothedInput = {
      throttle: 0,
      brake: 0,
      steering: 0
    };
    
    this.lastUpdateTime = performance.now();
  }

  /**
   * Initialize the controller
   */
  abstract initialize(): Promise<void>;

  /**
   * Update controller state and process inputs
   */
  update(deltaTime: number): VehicleControlInput {
    if (!this.isEnabled) {
      return { throttle: 0, brake: 0, steering: 0 };
    }

    // Get raw input from implementation
    const rawInput = this.getRawInput();
    
    // Update current input state
    this.currentInput = rawInput;
    
    // Apply input validation and processing
    const processedInput = this.processInput(rawInput);
    
    // Convert to VehicleControlInput for smoothing
    const controlInput: VehicleControlInput = {
      throttle: processedInput.throttle,
      brake: processedInput.brake,
      steering: processedInput.steering
    };
    
    // Apply smoothing
    this.smoothedInput = this.applySmoothingFilter(controlInput, deltaTime);
    
    // Update last update time for next frame
    this.lastUpdateTime = performance.now();
    
    return this.smoothedInput;
  }

  /**
   * Get raw input from the specific controller implementation
   */
  protected abstract getRawInput(): InputState;

  /**
   * Process raw input with validation, dead zone, and sensitivity
   */
  protected processInput(input: InputState): InputState {
    const processed: InputState = { ...input };

    // Apply dead zone
    processed.throttle = this.applyDeadZone(input.throttle);
    processed.brake = this.applyDeadZone(input.brake);
    processed.steering = this.applyDeadZone(input.steering);

    // Apply sensitivity
    processed.throttle *= this.config.sensitivity;
    processed.brake *= this.config.sensitivity;
    processed.steering *= this.config.sensitivity;

    // Apply inversion settings
    if (this.config.invertThrottle) {
      processed.throttle = -processed.throttle;
    }
    if (this.config.invertSteering) {
      processed.steering = -processed.steering;
    }

    // Clamp values to valid ranges
    processed.throttle = Math.max(0, Math.min(1, processed.throttle));
    processed.brake = Math.max(0, Math.min(1, processed.brake));
    processed.steering = Math.max(-1, Math.min(1, processed.steering));

    return processed;
  }

  /**
   * Apply dead zone to input value
   */
  protected applyDeadZone(value: number): number {
    const absValue = Math.abs(value);
    if (absValue < this.config.deadZone) {
      return 0;
    }
    
    // Scale the remaining range to 0-1
    const sign = Math.sign(value);
    const scaledValue = (absValue - this.config.deadZone) / (1 - this.config.deadZone);
    return sign * scaledValue;
  }

  /**
   * Apply smoothing filter to reduce input jitter
   */
  protected applySmoothingFilter(input: VehicleControlInput, deltaTime: number): VehicleControlInput {
    // If smoothing is disabled, return input directly
    if (this.config.smoothing === 0) {
      return input;
    }
    
    const smoothingFactor = Math.min(1, this.config.smoothing * deltaTime * 60); // Normalize for 60fps
    
    return {
      throttle: this.lerp(this.smoothedInput.throttle, input.throttle, smoothingFactor),
      brake: this.lerp(this.smoothedInput.brake, input.brake, smoothingFactor),
      steering: this.lerp(this.smoothedInput.steering, input.steering, smoothingFactor)
    };
  }

  /**
   * Linear interpolation helper
   */
  protected lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  /**
   * Set control mode
   */
  setMode(mode: ControlMode): void {
    if (this.mode !== mode) {
      this.onModeChange(this.mode, mode);
      this.mode = mode;
    }
  }

  /**
   * Handle mode change - override in subclasses for specific behavior
   */
  protected onModeChange(oldMode: ControlMode, newMode: ControlMode): void {
    // Reset inputs when changing modes
    this.currentInput = {
      throttle: 0,
      brake: 0,
      steering: 0,
      device: this.currentInput.device,
      timestamp: performance.now()
    };
  }

  /**
   * Get current control mode
   */
  getMode(): ControlMode {
    return this.mode;
  }

  /**
   * Enable/disable controller
   */
  setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    if (!enabled) {
      // Reset inputs when disabled
      this.smoothedInput = { throttle: 0, brake: 0, steering: 0 };
    }
  }

  /**
   * Check if controller is enabled
   */
  isControllerEnabled(): boolean {
    return this.isEnabled;
  }

  /**
   * Get controller configuration
   */
  getConfig(): ControllerConfig {
    return { ...this.config };
  }

  /**
   * Update controller configuration
   */
  updateConfig(config: Partial<ControllerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current input state
   */
  getCurrentInput(): InputState {
    return { ...this.currentInput };
  }

  /**
   * Get smoothed input
   */
  getSmoothedInput(): VehicleControlInput {
    return { ...this.smoothedInput };
  }

  /**
   * Get controller status
   */
  abstract getStatus(): ControllerStatus;

  /**
   * Calibrate controller (for analog inputs)
   */
  abstract calibrate(): Promise<void>;

  /**
   * Dispose of controller and clean up resources
   */
  dispose(): void {
    this.isEnabled = false;
  }
}