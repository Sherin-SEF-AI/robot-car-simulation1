import { VehicleController, ControlMode, InputDevice, ControllerStatus } from './VehicleController';
import { KeyboardController } from './KeyboardController';
import { GamepadController } from './GamepadController';
import { VehicleControlInput } from './Vehicle';

export interface ControllerManagerConfig {
  enableKeyboard: boolean;
  enableGamepad: boolean;
  autoSwitchDevice: boolean; // Automatically switch to device that provides input
  transitionDuration: number; // Duration for smooth transitions between controllers
  priorityOrder: InputDevice[]; // Priority order for device selection
}

export interface TransitionState {
  isTransitioning: boolean;
  fromController: VehicleController | null;
  toController: VehicleController | null;
  progress: number; // 0-1
  startTime: number;
  duration: number;
}

/**
 * Manages multiple vehicle controllers and handles smooth transitions between them
 */
export class ControllerManager {
  private config: ControllerManagerConfig;
  private controllers: Map<InputDevice, VehicleController> = new Map();
  private activeController: VehicleController | null = null;
  private transitionState: TransitionState;
  private lastInputTimes: Map<InputDevice, number> = new Map();
  private isInitialized: boolean = false;

  constructor(config: Partial<ControllerManagerConfig> = {}) {
    this.config = {
      enableKeyboard: true,
      enableGamepad: true,
      autoSwitchDevice: true,
      transitionDuration: 300, // 300ms transition
      priorityOrder: [InputDevice.GAMEPAD, InputDevice.KEYBOARD, InputDevice.TOUCH],
      ...config
    };

    this.transitionState = {
      isTransitioning: false,
      fromController: null,
      toController: null,
      progress: 0,
      startTime: 0,
      duration: this.config.transitionDuration
    };
  }

  /**
   * Initialize all enabled controllers
   */
  async initialize(): Promise<void> {
    const initPromises: Promise<void>[] = [];

    // Initialize keyboard controller
    if (this.config.enableKeyboard) {
      const keyboardController = new KeyboardController();
      this.controllers.set(InputDevice.KEYBOARD, keyboardController);
      initPromises.push(keyboardController.initialize());
    }

    // Initialize gamepad controller
    if (this.config.enableGamepad) {
      const gamepadController = new GamepadController();
      this.controllers.set(InputDevice.GAMEPAD, gamepadController);
      initPromises.push(gamepadController.initialize());
    }

    // Wait for all controllers to initialize
    await Promise.all(initPromises);

    // Set initial active controller based on priority
    this.selectInitialController();
    this.isInitialized = true;
  }

  /**
   * Select initial controller based on priority and availability
   */
  private selectInitialController(): void {
    for (const device of this.config.priorityOrder) {
      const controller = this.controllers.get(device);
      if (controller) {
        const status = controller.getStatus();
        if (status.connected) {
          this.activeController = controller;
          break;
        }
      }
    }

    // Fallback to first available controller
    if (!this.activeController) {
      const firstController = Array.from(this.controllers.values())[0];
      if (firstController) {
        this.activeController = firstController;
      }
    }
  }

  /**
   * Update controller manager and get current input
   */
  update(deltaTime: number): VehicleControlInput {
    if (!this.isInitialized) {
      return { throttle: 0, brake: 0, steering: 0 };
    }

    // Update all controllers to get their current states
    const controllerInputs = new Map<InputDevice, VehicleControlInput>();
    const currentTime = performance.now();

    this.controllers.forEach((controller, device) => {
      const input = controller.update(deltaTime);
      controllerInputs.set(device, input);

      // Track last input time for auto-switching
      if (this.hasSignificantInput(input)) {
        this.lastInputTimes.set(device, currentTime);
      }
    });

    // Handle auto-switching if enabled
    if (this.config.autoSwitchDevice && !this.transitionState.isTransitioning) {
      this.handleAutoSwitch(currentTime);
    }

    // Handle transitions
    if (this.transitionState.isTransitioning) {
      return this.updateTransition(deltaTime, controllerInputs);
    }

    // Return input from active controller
    if (this.activeController) {
      const device = this.getControllerDevice(this.activeController);
      return controllerInputs.get(device) || { throttle: 0, brake: 0, steering: 0 };
    }

    return { throttle: 0, brake: 0, steering: 0 };
  }

  /**
   * Check if input has significant values (not just noise)
   */
  private hasSignificantInput(input: VehicleControlInput): boolean {
    const threshold = 0.1;
    return Math.abs(input.throttle) > threshold ||
           Math.abs(input.brake) > threshold ||
           Math.abs(input.steering) > threshold;
  }

  /**
   * Handle automatic device switching based on input activity
   */
  private handleAutoSwitch(currentTime: number): void {
    if (!this.activeController) return;

    const activeDevice = this.getControllerDevice(this.activeController);
    const activeLastInput = this.lastInputTimes.get(activeDevice) || 0;
    const timeSinceActiveInput = currentTime - activeLastInput;

    // Only consider switching if no input from active device for a while
    if (timeSinceActiveInput < 1000) return; // 1 second threshold

    // Find device with most recent input
    let mostRecentDevice: InputDevice | null = null;
    let mostRecentTime = 0;

    this.lastInputTimes.forEach((time, device) => {
      if (device !== activeDevice && time > mostRecentTime && time > activeLastInput) {
        mostRecentTime = time;
        mostRecentDevice = device;
      }
    });

    // Switch to most recent device if found
    if (mostRecentDevice) {
      const newController = this.controllers.get(mostRecentDevice);
      if (newController && newController.getStatus().connected) {
        this.switchToController(mostRecentDevice);
      }
    }
  }

  /**
   * Update transition between controllers
   */
  private updateTransition(deltaTime: number, controllerInputs: Map<InputDevice, VehicleControlInput>): VehicleControlInput {
    const currentTime = performance.now();
    const elapsed = currentTime - this.transitionState.startTime;
    this.transitionState.progress = Math.min(1, elapsed / this.transitionState.duration);

    // Use easing function for smooth transition
    const easedProgress = this.easeInOutCubic(this.transitionState.progress);

    // Get inputs from both controllers
    const fromInput = this.transitionState.fromController ? 
      controllerInputs.get(this.getControllerDevice(this.transitionState.fromController)) || { throttle: 0, brake: 0, steering: 0 } :
      { throttle: 0, brake: 0, steering: 0 };

    const toInput = this.transitionState.toController ?
      controllerInputs.get(this.getControllerDevice(this.transitionState.toController)) || { throttle: 0, brake: 0, steering: 0 } :
      { throttle: 0, brake: 0, steering: 0 };

    // Interpolate between inputs
    const blendedInput: VehicleControlInput = {
      throttle: this.lerp(fromInput.throttle, toInput.throttle, easedProgress),
      brake: this.lerp(fromInput.brake, toInput.brake, easedProgress),
      steering: this.lerp(fromInput.steering, toInput.steering, easedProgress)
    };

    // Check if transition is complete
    if (this.transitionState.progress >= 1) {
      this.activeController = this.transitionState.toController;
      this.transitionState.isTransitioning = false;
      this.transitionState.fromController = null;
      this.transitionState.toController = null;
    }

    return blendedInput;
  }

  /**
   * Easing function for smooth transitions
   */
  private easeInOutCubic(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  /**
   * Linear interpolation
   */
  private lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  /**
   * Get device type for a controller
   */
  private getControllerDevice(controller: VehicleController): InputDevice {
    for (const [device, ctrl] of this.controllers.entries()) {
      if (ctrl === controller) {
        return device;
      }
    }
    return InputDevice.KEYBOARD; // Fallback
  }

  /**
   * Switch to a specific controller device
   */
  switchToController(device: InputDevice): void {
    const newController = this.controllers.get(device);
    if (!newController || newController === this.activeController) {
      return;
    }

    const status = newController.getStatus();
    if (!status.connected) {
      console.warn(`Cannot switch to ${device}: device not connected`);
      return;
    }

    // Start transition
    this.transitionState = {
      isTransitioning: true,
      fromController: this.activeController,
      toController: newController,
      progress: 0,
      startTime: performance.now(),
      duration: this.config.transitionDuration
    };
  }

  /**
   * Set control mode for all controllers
   */
  setMode(mode: ControlMode): void {
    this.controllers.forEach(controller => {
      controller.setMode(mode);
    });
  }

  /**
   * Get current control mode
   */
  getMode(): ControlMode {
    if (this.activeController) {
      return this.activeController.getMode();
    }
    return ControlMode.MANUAL;
  }

  /**
   * Enable/disable a specific controller
   */
  setControllerEnabled(device: InputDevice, enabled: boolean): void {
    const controller = this.controllers.get(device);
    if (controller) {
      controller.setEnabled(enabled);
      
      // If disabling active controller, switch to another
      if (!enabled && controller === this.activeController) {
        this.selectInitialController();
      }
    }
  }

  /**
   * Get status of all controllers
   */
  getAllControllerStatus(): Map<InputDevice, ControllerStatus> {
    const statusMap = new Map<InputDevice, ControllerStatus>();
    this.controllers.forEach((controller, device) => {
      statusMap.set(device, controller.getStatus());
    });
    return statusMap;
  }

  /**
   * Get active controller status
   */
  getActiveControllerStatus(): ControllerStatus | null {
    if (this.activeController) {
      return this.activeController.getStatus();
    }
    return null;
  }

  /**
   * Get specific controller
   */
  getController(device: InputDevice): VehicleController | null {
    return this.controllers.get(device) || null;
  }

  /**
   * Get active controller
   */
  getActiveController(): VehicleController | null {
    return this.activeController;
  }

  /**
   * Check if currently transitioning
   */
  isTransitioning(): boolean {
    return this.transitionState.isTransitioning;
  }

  /**
   * Get transition progress (0-1)
   */
  getTransitionProgress(): number {
    return this.transitionState.progress;
  }

  /**
   * Calibrate specific controller
   */
  async calibrateController(device: InputDevice): Promise<void> {
    const controller = this.controllers.get(device);
    if (controller) {
      await controller.calibrate();
    }
  }

  /**
   * Calibrate all controllers
   */
  async calibrateAll(): Promise<void> {
    const calibrationPromises = Array.from(this.controllers.values()).map(controller => 
      controller.calibrate().catch(error => {
        console.warn('Controller calibration failed:', error);
      })
    );
    
    await Promise.all(calibrationPromises);
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ControllerManagerConfig>): void {
    this.config = { ...this.config, ...config };
    this.transitionState.duration = this.config.transitionDuration;
  }

  /**
   * Get current configuration
   */
  getConfig(): ControllerManagerConfig {
    return { ...this.config };
  }

  /**
   * Dispose of all controllers and clean up resources
   */
  dispose(): void {
    this.controllers.forEach(controller => {
      controller.dispose();
    });
    
    this.controllers.clear();
    this.activeController = null;
    this.lastInputTimes.clear();
    this.isInitialized = false;
    
    this.transitionState = {
      isTransitioning: false,
      fromController: null,
      toController: null,
      progress: 0,
      startTime: 0,
      duration: this.config.transitionDuration
    };
  }
}