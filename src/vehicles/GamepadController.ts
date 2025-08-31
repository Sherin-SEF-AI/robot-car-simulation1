import { VehicleController, ControlMode, InputDevice, InputState, ControllerStatus, ControllerConfig } from './VehicleController';

export interface GamepadMapping {
  throttleAxis: number; // Axis index for throttle (typically right trigger)
  brakeAxis: number; // Axis index for brake (typically left trigger)
  steeringAxis: number; // Axis index for steering (typically left stick X)
  throttleButton?: number; // Alternative button for throttle
  brakeButton?: number; // Alternative button for brake
  modeSwitchButton?: number; // Button to cycle modes
}

export interface GamepadControllerConfig extends ControllerConfig {
  gamepadIndex: number;
  mapping: GamepadMapping;
  triggerDeadZone: number; // Dead zone specifically for triggers
  stickDeadZone: number; // Dead zone specifically for analog sticks
  vibrationEnabled: boolean;
}

/**
 * Gamepad-based vehicle controller with analog input support
 */
export class GamepadController extends VehicleController {
  private gamepadIndex: number;
  private mapping: GamepadMapping;
  private triggerDeadZone: number;
  private stickDeadZone: number;
  private vibrationEnabled: boolean;
  private gamepad: Gamepad | null = null;
  private isConnected: boolean = false;
  private calibrationData: Map<number, { min: number; max: number; center: number }> = new Map();
  private lastButtonStates: Map<number, boolean> = new Map();
  private connectionCheckInterval: number | null = null;

  constructor(config: Partial<GamepadControllerConfig> = {}) {
    const gamepadConfig: GamepadControllerConfig = {
      deadZone: 0.1,
      sensitivity: 1.0,
      smoothing: 0.05, // Less smoothing for gamepad as it's already analog
      invertSteering: false,
      invertThrottle: false,
      gamepadIndex: 0,
      mapping: {
        throttleAxis: 7, // Right trigger (RT)
        brakeAxis: 6, // Left trigger (LT)
        steeringAxis: 0, // Left stick X
        modeSwitchButton: 9 // Menu/Options button
      },
      triggerDeadZone: 0.05,
      stickDeadZone: 0.15,
      vibrationEnabled: true,
      ...config
    };

    super(gamepadConfig);
    
    this.gamepadIndex = gamepadConfig.gamepadIndex;
    this.mapping = gamepadConfig.mapping;
    this.triggerDeadZone = gamepadConfig.triggerDeadZone;
    this.stickDeadZone = gamepadConfig.stickDeadZone;
    this.vibrationEnabled = gamepadConfig.vibrationEnabled;
  }

  /**
   * Initialize gamepad controller
   */
  async initialize(): Promise<void> {
    if (typeof window === 'undefined' || !navigator.getGamepads) {
      throw new Error('GamepadController requires a browser environment with Gamepad API support');
    }

    this.setupEventListeners();
    this.startConnectionCheck();
    
    // Try to connect to gamepad immediately
    await this.checkGamepadConnection();
  }

  /**
   * Set up gamepad event listeners
   */
  private setupEventListeners(): void {
    window.addEventListener('gamepadconnected', this.handleGamepadConnected.bind(this));
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected.bind(this));
  }

  /**
   * Handle gamepad connection
   */
  private handleGamepadConnected(event: GamepadEvent): void {
    if (event.gamepad.index === this.gamepadIndex) {
      this.gamepad = event.gamepad;
      this.isConnected = true;
      console.log(`Gamepad connected: ${event.gamepad.id}`);
    }
  }

  /**
   * Handle gamepad disconnection
   */
  private handleGamepadDisconnected(event: GamepadEvent): void {
    if (event.gamepad.index === this.gamepadIndex) {
      this.gamepad = null;
      this.isConnected = false;
      console.log(`Gamepad disconnected: ${event.gamepad.id}`);
    }
  }

  /**
   * Start periodic connection check
   */
  private startConnectionCheck(): void {
    this.connectionCheckInterval = window.setInterval(() => {
      this.checkGamepadConnection();
    }, 1000);
  }

  /**
   * Check gamepad connection status
   */
  private async checkGamepadConnection(): Promise<void> {
    const gamepads = navigator.getGamepads();
    const gamepad = gamepads[this.gamepadIndex];
    
    if (gamepad && gamepad.connected) {
      if (!this.isConnected) {
        this.gamepad = gamepad;
        this.isConnected = true;
        console.log(`Gamepad found: ${gamepad.id}`);
      }
    } else if (this.isConnected) {
      this.gamepad = null;
      this.isConnected = false;
      console.log('Gamepad disconnected');
    }
  }

  /**
   * Get raw input from gamepad
   */
  protected getRawInput(): InputState {
    const now = performance.now();
    
    if (!this.isConnected || !this.gamepad) {
      return {
        throttle: 0,
        brake: 0,
        steering: 0,
        device: InputDevice.GAMEPAD,
        timestamp: now
      };
    }

    // Update gamepad state (required for some browsers)
    const gamepads = navigator.getGamepads();
    const currentGamepad = gamepads[this.gamepadIndex];
    if (currentGamepad) {
      this.gamepad = currentGamepad;
    }

    // Get throttle input
    let throttle = 0;
    if (this.mapping.throttleAxis !== undefined && this.gamepad.axes[this.mapping.throttleAxis] !== undefined) {
      // Triggers typically range from -1 to 1, but we want 0 to 1
      const axisValue = this.gamepad.axes[this.mapping.throttleAxis];
      throttle = this.normalizeTriggerAxis(axisValue);
    }
    
    // Check for throttle button as fallback
    if (throttle === 0 && this.mapping.throttleButton !== undefined) {
      const button = this.gamepad.buttons[this.mapping.throttleButton];
      if (button && button.pressed) {
        throttle = button.value || 1.0;
      }
    }

    // Get brake input
    let brake = 0;
    if (this.mapping.brakeAxis !== undefined && this.gamepad.axes[this.mapping.brakeAxis] !== undefined) {
      const axisValue = this.gamepad.axes[this.mapping.brakeAxis];
      brake = this.normalizeTriggerAxis(axisValue);
    }
    
    // Check for brake button as fallback
    if (brake === 0 && this.mapping.brakeButton !== undefined) {
      const button = this.gamepad.buttons[this.mapping.brakeButton];
      if (button && button.pressed) {
        brake = button.value || 1.0;
      }
    }

    // Get steering input
    let steering = 0;
    if (this.mapping.steeringAxis !== undefined && this.gamepad.axes[this.mapping.steeringAxis] !== undefined) {
      steering = this.gamepad.axes[this.mapping.steeringAxis];
      steering = this.applyStickDeadZone(steering);
    }

    // Handle mode switch button
    if (this.mapping.modeSwitchButton !== undefined) {
      const button = this.gamepad.buttons[this.mapping.modeSwitchButton];
      const wasPressed = this.lastButtonStates.get(this.mapping.modeSwitchButton) ?? false;
      const isPressed = button && button.pressed;
      
      if (isPressed && !wasPressed) {
        this.cycleModes();
      }
      
      this.lastButtonStates.set(this.mapping.modeSwitchButton, isPressed);
    }

    return {
      throttle,
      brake,
      steering,
      device: InputDevice.GAMEPAD,
      timestamp: now
    };
  }

  /**
   * Normalize trigger axis value from -1..1 to 0..1
   */
  private normalizeTriggerAxis(value: number): number {
    // Most triggers rest at -1 and go to 1 when pressed
    const normalized = (value + 1) / 2;
    return this.applyTriggerDeadZone(normalized);
  }

  /**
   * Apply dead zone to trigger input
   */
  private applyTriggerDeadZone(value: number): number {
    if (value < this.triggerDeadZone) {
      return 0;
    }
    
    // Scale the remaining range to 0-1
    return (value - this.triggerDeadZone) / (1 - this.triggerDeadZone);
  }

  /**
   * Apply dead zone to analog stick input
   */
  private applyStickDeadZone(value: number): number {
    const absValue = Math.abs(value);
    if (absValue < this.stickDeadZone) {
      return 0;
    }
    
    // Scale the remaining range to maintain full range
    const sign = Math.sign(value);
    const scaledValue = (absValue - this.stickDeadZone) / (1 - this.stickDeadZone);
    return sign * scaledValue;
  }

  /**
   * Cycle through control modes
   */
  private cycleModes(): void {
    const modes = [ControlMode.MANUAL, ControlMode.SEMI_AUTONOMOUS, ControlMode.AUTONOMOUS];
    const currentIndex = modes.indexOf(this.mode);
    const nextIndex = (currentIndex + 1) % modes.length;
    this.setMode(modes[nextIndex]);
  }

  /**
   * Get controller status
   */
  getStatus(): ControllerStatus {
    return {
      mode: this.mode,
      device: InputDevice.GAMEPAD,
      connected: this.isConnected,
      calibrated: this.calibrationData.size > 0,
      lastInputTime: this.currentInput.timestamp
    };
  }

  /**
   * Calibrate gamepad axes
   */
  async calibrate(): Promise<void> {
    if (!this.isConnected || !this.gamepad) {
      throw new Error('Gamepad not connected');
    }

    console.log('Starting gamepad calibration...');
    
    // Clear existing calibration data
    this.calibrationData.clear();
    
    // Sample axes for calibration
    const sampleCount = 60; // Sample for 1 second at 60fps
    const samples: Map<number, number[]> = new Map();
    
    for (let i = 0; i < sampleCount; i++) {
      // Update gamepad state
      const gamepads = navigator.getGamepads();
      const currentGamepad = gamepads[this.gamepadIndex];
      if (currentGamepad) {
        this.gamepad = currentGamepad;
        
        // Sample each axis
        this.gamepad.axes.forEach((value, index) => {
          if (!samples.has(index)) {
            samples.set(index, []);
          }
          samples.get(index)!.push(value);
        });
      }
      
      // Wait for next frame
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    
    // Calculate calibration data
    samples.forEach((values, axisIndex) => {
      const min = Math.min(...values);
      const max = Math.max(...values);
      const center = values.reduce((sum, val) => sum + val, 0) / values.length;
      
      this.calibrationData.set(axisIndex, { min, max, center });
    });
    
    console.log('Gamepad calibration complete');
  }

  /**
   * Apply calibration to axis value
   */
  private applyCalibratedValue(axisIndex: number, value: number): number {
    const calibration = this.calibrationData.get(axisIndex);
    if (!calibration) {
      return value;
    }
    
    // Normalize based on calibration data
    if (value > calibration.center) {
      return (value - calibration.center) / (calibration.max - calibration.center);
    } else {
      return (value - calibration.center) / (calibration.center - calibration.min);
    }
  }

  /**
   * Provide haptic feedback (vibration)
   */
  vibrate(duration: number = 200, weakMagnitude: number = 0.5, strongMagnitude: number = 0.5): void {
    if (!this.vibrationEnabled || !this.isConnected || !this.gamepad) {
      return;
    }

    // Check if gamepad supports vibration
    if ('vibrationActuator' in this.gamepad && this.gamepad.vibrationActuator) {
      this.gamepad.vibrationActuator.playEffect('dual-rumble', {
        duration,
        weakMagnitude,
        strongMagnitude
      }).catch(error => {
        console.warn('Gamepad vibration failed:', error);
      });
    }
  }

  /**
   * Get gamepad information
   */
  getGamepadInfo(): { id: string; connected: boolean; axes: number; buttons: number } | null {
    if (!this.gamepad) {
      return null;
    }
    
    return {
      id: this.gamepad.id,
      connected: this.gamepad.connected,
      axes: this.gamepad.axes.length,
      buttons: this.gamepad.buttons.length
    };
  }

  /**
   * Update gamepad mapping
   */
  updateMapping(mapping: Partial<GamepadMapping>): void {
    this.mapping = { ...this.mapping, ...mapping };
  }

  /**
   * Get current gamepad mapping
   */
  getMapping(): GamepadMapping {
    return { ...this.mapping };
  }

  /**
   * Set vibration enabled/disabled
   */
  setVibrationEnabled(enabled: boolean): void {
    this.vibrationEnabled = enabled;
  }

  /**
   * Get current axis values (for debugging/configuration)
   */
  getAxisValues(): number[] {
    if (!this.gamepad) {
      return [];
    }
    return Array.from(this.gamepad.axes);
  }

  /**
   * Get current button states (for debugging/configuration)
   */
  getButtonStates(): boolean[] {
    if (!this.gamepad) {
      return [];
    }
    return this.gamepad.buttons.map(button => button.pressed);
  }

  /**
   * Dispose of controller and clean up resources
   */
  dispose(): void {
    super.dispose();
    
    if (this.connectionCheckInterval) {
      clearInterval(this.connectionCheckInterval);
      this.connectionCheckInterval = null;
    }
    
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected.bind(this));
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected.bind(this));
    
    this.gamepad = null;
    this.isConnected = false;
    this.calibrationData.clear();
    this.lastButtonStates.clear();
  }
}