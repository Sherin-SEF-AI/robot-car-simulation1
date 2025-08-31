import { VehicleController, ControlMode, InputDevice, InputState, ControllerStatus, ControllerConfig } from './VehicleController';

export interface KeyboardMapping {
  throttle: string[];
  brake: string[];
  steerLeft: string[];
  steerRight: string[];
  modeSwitch?: string[];
}

export interface KeyboardControllerConfig extends ControllerConfig {
  keyMapping: KeyboardMapping;
  analogSteering: boolean; // If true, steering builds up gradually
  steeringReturnSpeed: number; // Speed at which steering returns to center
}

/**
 * Keyboard-based vehicle controller supporting WASD and arrow keys
 */
export class KeyboardController extends VehicleController {
  private keyStates: Map<string, boolean> = new Map();
  private keyMapping: KeyboardMapping;
  private analogSteering: boolean;
  private steeringReturnSpeed: number;
  private currentSteeringInput: number = 0;
  private isListening: boolean = false;

  constructor(config: Partial<KeyboardControllerConfig> = {}) {
    const keyboardConfig: KeyboardControllerConfig = {
      deadZone: 0.05,
      sensitivity: 1.0,
      smoothing: 0.15,
      invertSteering: false,
      invertThrottle: false,
      keyMapping: {
        throttle: ['KeyW', 'ArrowUp'],
        brake: ['KeyS', 'ArrowDown'],
        steerLeft: ['KeyA', 'ArrowLeft'],
        steerRight: ['KeyD', 'ArrowRight'],
        modeSwitch: ['KeyM']
      },
      analogSteering: true,
      steeringReturnSpeed: 3.0,
      ...config
    };

    super(keyboardConfig);
    
    this.keyMapping = keyboardConfig.keyMapping;
    this.analogSteering = keyboardConfig.analogSteering;
    this.steeringReturnSpeed = keyboardConfig.steeringReturnSpeed;
  }

  /**
   * Initialize keyboard event listeners
   */
  async initialize(): Promise<void> {
    if (typeof window === 'undefined') {
      throw new Error('KeyboardController requires a browser environment');
    }

    this.setupEventListeners();
    this.isListening = true;
  }

  /**
   * Set up keyboard event listeners
   */
  private setupEventListeners(): void {
    document.addEventListener('keydown', this.handleKeyDown.bind(this));
    document.addEventListener('keyup', this.handleKeyUp.bind(this));
    
    // Handle focus loss to reset keys
    window.addEventListener('blur', this.handleFocusLoss.bind(this));
    document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
  }

  /**
   * Handle key down events
   */
  private handleKeyDown(event: KeyboardEvent): void {
    if (!this.isEnabled || !this.isListening) return;

    const code = event.code;
    
    // Prevent default behavior for mapped keys
    if (this.isKeyMapped(code)) {
      event.preventDefault();
    }

    this.keyStates.set(code, true);

    // Handle mode switching
    if (this.keyMapping.modeSwitch?.includes(code)) {
      this.cycleModes();
    }
  }

  /**
   * Handle key up events
   */
  private handleKeyUp(event: KeyboardEvent): void {
    if (!this.isListening) return;

    const code = event.code;
    this.keyStates.set(code, false);
  }

  /**
   * Handle focus loss - reset all keys
   */
  private handleFocusLoss(): void {
    this.keyStates.clear();
    this.currentSteeringInput = 0;
  }

  /**
   * Handle visibility change
   */
  private handleVisibilityChange(): void {
    if (document.hidden) {
      this.handleFocusLoss();
    }
  }

  /**
   * Check if a key code is mapped to any control
   */
  private isKeyMapped(code: string): boolean {
    return this.keyMapping.throttle.includes(code) ||
           this.keyMapping.brake.includes(code) ||
           this.keyMapping.steerLeft.includes(code) ||
           this.keyMapping.steerRight.includes(code) ||
           (this.keyMapping.modeSwitch?.includes(code) ?? false);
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
   * Get raw input from keyboard state
   */
  protected getRawInput(): InputState {
    const now = performance.now();
    
    // Calculate throttle input
    const throttlePressed = this.keyMapping.throttle.some(key => this.keyStates.get(key));
    const throttle = throttlePressed ? 1.0 : 0.0;

    // Calculate brake input
    const brakePressed = this.keyMapping.brake.some(key => this.keyStates.get(key));
    const brake = brakePressed ? 1.0 : 0.0;

    // Calculate steering input
    let steering = 0;
    if (this.analogSteering) {
      // Analog-style steering that builds up over time
      const leftPressed = this.keyMapping.steerLeft.some(key => this.keyStates.get(key));
      const rightPressed = this.keyMapping.steerRight.some(key => this.keyStates.get(key));
      
      // Use fixed deltaTime for consistent behavior (1/60 second)
      const deltaTime = 1/60;
      const steeringSpeed = 2.0; // How fast steering builds up
      
      if (leftPressed && !rightPressed) {
        this.currentSteeringInput = Math.max(-1, this.currentSteeringInput - steeringSpeed * deltaTime);
      } else if (rightPressed && !leftPressed) {
        this.currentSteeringInput = Math.min(1, this.currentSteeringInput + steeringSpeed * deltaTime);
      } else {
        // Return to center
        const returnSpeed = this.steeringReturnSpeed * deltaTime;
        if (this.currentSteeringInput > 0) {
          this.currentSteeringInput = Math.max(0, this.currentSteeringInput - returnSpeed);
        } else if (this.currentSteeringInput < 0) {
          this.currentSteeringInput = Math.min(0, this.currentSteeringInput + returnSpeed);
        }
      }
      
      steering = this.currentSteeringInput;
    } else {
      // Digital steering - immediate response
      const leftPressed = this.keyMapping.steerLeft.some(key => this.keyStates.get(key));
      const rightPressed = this.keyMapping.steerRight.some(key => this.keyStates.get(key));
      
      if (leftPressed && !rightPressed) {
        steering = -1.0;
      } else if (rightPressed && !leftPressed) {
        steering = 1.0;
      }
    }

    return {
      throttle,
      brake,
      steering,
      device: InputDevice.KEYBOARD,
      timestamp: now
    };
  }

  /**
   * Get controller status
   */
  getStatus(): ControllerStatus {
    return {
      mode: this.mode,
      device: InputDevice.KEYBOARD,
      connected: this.isListening,
      calibrated: true, // Keyboard doesn't need calibration
      lastInputTime: this.currentInput.timestamp
    };
  }

  /**
   * Calibrate controller (no-op for keyboard)
   */
  async calibrate(): Promise<void> {
    // Keyboard doesn't need calibration
    return Promise.resolve();
  }

  /**
   * Update key mapping
   */
  updateKeyMapping(mapping: Partial<KeyboardMapping>): void {
    this.keyMapping = { ...this.keyMapping, ...mapping };
  }

  /**
   * Get current key mapping
   */
  getKeyMapping(): KeyboardMapping {
    return { ...this.keyMapping };
  }

  /**
   * Check if a specific key is currently pressed
   */
  isKeyPressed(code: string): boolean {
    return this.keyStates.get(code) ?? false;
  }

  /**
   * Get all currently pressed keys
   */
  getPressedKeys(): string[] {
    return Array.from(this.keyStates.entries())
      .filter(([_, pressed]) => pressed)
      .map(([code, _]) => code);
  }

  /**
   * Enable/disable analog steering
   */
  setAnalogSteering(enabled: boolean): void {
    this.analogSteering = enabled;
    if (!enabled) {
      this.currentSteeringInput = 0;
    }
  }

  /**
   * Set steering return speed for analog mode
   */
  setSteeringReturnSpeed(speed: number): void {
    this.steeringReturnSpeed = Math.max(0.1, Math.min(10, speed));
  }

  /**
   * Dispose of controller and remove event listeners
   */
  dispose(): void {
    super.dispose();
    
    if (this.isListening) {
      document.removeEventListener('keydown', this.handleKeyDown.bind(this));
      document.removeEventListener('keyup', this.handleKeyUp.bind(this));
      window.removeEventListener('blur', this.handleFocusLoss.bind(this));
      document.removeEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
      this.isListening = false;
    }
    
    this.keyStates.clear();
    this.currentSteeringInput = 0;
  }
}