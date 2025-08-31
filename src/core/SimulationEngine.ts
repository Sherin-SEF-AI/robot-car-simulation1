import { SceneManager } from './SceneManager';
import { StateManager } from './StateManager';
import { Vehicle, VehicleConfig } from '../vehicles/Vehicle';
import { PhysicsWorld } from '../physics/PhysicsWorld';

export interface SimulationConfig {
  targetFPS: number;
  fixedTimeStep: number;
  maxSubSteps: number;
  maxVehicles?: number;
}

export enum SimulationState {
  UNINITIALIZED = 'uninitialized',
  INITIALIZING = 'initializing',
  READY = 'ready',
  RUNNING = 'running',
  PAUSED = 'paused',
  ERROR = 'error'
}

export class SimulationEngine {
  private sceneManager: SceneManager;
  private stateManager: StateManager;
  private config: SimulationConfig;
  private animationFrameId: number | null = null;
  private lastTime: number = 0;
  private accumulator: number = 0;
  private currentState: SimulationState = SimulationState.UNINITIALIZED;
  
  // Multi-vehicle support
  private vehicles: Map<string, Vehicle> = new Map();
  private physicsWorld: PhysicsWorld | null = null;

  constructor(canvas: HTMLCanvasElement, config: Partial<SimulationConfig> = {}) {
    this.config = {
      targetFPS: 60,
      fixedTimeStep: 1 / 60, // 16.67ms
      maxSubSteps: 3,
      maxVehicles: 10,
      ...config
    };

    this.stateManager = new StateManager();
    this.sceneManager = new SceneManager(canvas, this.stateManager);

    // Bind methods to preserve context
    this.update = this.update.bind(this);
  }

  async initialize(): Promise<void> {
    try {
      this.setState(SimulationState.INITIALIZING);
      
      await this.sceneManager.initialize();
      this.stateManager.initialize();
      
      // Initialize physics world for multi-vehicle support
      this.physicsWorld = this.sceneManager.getPhysicsWorld();
      
      // Initialize vehicle tracking in state
      this.stateManager.setState('vehicles', {
        count: 0,
        active: [],
        performance: {
          totalUpdateTime: 0,
          averageUpdateTime: 0
        }
      });
      
      this.setState(SimulationState.READY);
    } catch (error) {
      this.setState(SimulationState.ERROR);
      throw new Error(`Failed to initialize simulation engine: ${error}`);
    }
  }

  start(): void {
    if (this.currentState !== SimulationState.READY && this.currentState !== SimulationState.PAUSED) {
      throw new Error(`Cannot start simulation from state: ${this.currentState}`);
    }

    this.setState(SimulationState.RUNNING);
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.scheduleUpdate();
  }

  pause(): void {
    if (this.currentState !== SimulationState.RUNNING) {
      throw new Error(`Cannot pause simulation from state: ${this.currentState}`);
    }

    this.setState(SimulationState.PAUSED);
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  reset(): void {
    // Stop the update loop
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    // Reset all vehicles
    this.vehicles.forEach(vehicle => vehicle.dispose());
    this.vehicles.clear();

    // Reset all managers
    this.sceneManager.reset();
    this.stateManager.reset();

    // Reset timing
    this.lastTime = 0;
    this.accumulator = 0;

    this.setState(SimulationState.READY);
  }

  private scheduleUpdate(): void {
    if (this.currentState === SimulationState.RUNNING) {
      this.animationFrameId = requestAnimationFrame(this.update);
    }
  }

  private update(currentTime: number): void {
    if (this.currentState !== SimulationState.RUNNING) {
      return;
    }

    const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.1); // Cap at 100ms
    this.lastTime = currentTime;
    this.accumulator += deltaTime;

    // Fixed timestep update loop
    let subSteps = 0;
    while (this.accumulator >= this.config.fixedTimeStep && subSteps < this.config.maxSubSteps) {
      this.stateManager.update(this.config.fixedTimeStep);
      this.sceneManager.update(this.config.fixedTimeStep);
      this.updateVehicles(this.config.fixedTimeStep);
      
      this.accumulator -= this.config.fixedTimeStep;
      subSteps++;
    }

    // Render with interpolation factor
    const interpolation = this.accumulator / this.config.fixedTimeStep;
    this.sceneManager.render(interpolation);

    this.scheduleUpdate();
  }

  private setState(newState: SimulationState): void {
    const oldState = this.currentState;
    this.currentState = newState;
    
    this.stateManager.emit('simulation:stateChanged', {
      oldState,
      newState,
      timestamp: performance.now()
    });
  }

  /**
   * Update all vehicles in the simulation
   */
  private updateVehicles(deltaTime: number): void {
    if (this.vehicles.size === 0) return;

    const startTime = performance.now();
    
    // Update all vehicles
    this.vehicles.forEach(vehicle => {
      vehicle.update(deltaTime);
    });

    // Update performance metrics
    const updateTime = performance.now() - startTime;
    this.stateManager.setState('vehicles.performance.totalUpdateTime', updateTime);
    this.stateManager.setState('vehicles.performance.averageUpdateTime', updateTime / this.vehicles.size);
  }

  /**
   * Add a vehicle to the simulation
   */
  addVehicle(config: VehicleConfig): Vehicle {
    if (!this.physicsWorld) {
      throw new Error('Physics world not initialized');
    }

    if (this.vehicles.size >= this.config.maxVehicles!) {
      throw new Error(`Maximum vehicle limit reached (${this.config.maxVehicles})`);
    }

    if (this.vehicles.has(config.id)) {
      throw new Error(`Vehicle with ID ${config.id} already exists`);
    }

    // Create vehicle
    const vehicle = new Vehicle(this.physicsWorld, config);
    this.vehicles.set(config.id, vehicle);

    // Add vehicle to scene
    this.sceneManager.addVehicle(vehicle);

    // Update state
    this.stateManager.setState('vehicles.count', this.vehicles.size);
    this.stateManager.pushToArray('vehicles.active', {
      id: config.id,
      name: config.name,
      addedAt: performance.now()
    });

    // Emit event
    this.stateManager.emit('vehicle:added', {
      vehicleId: config.id,
      vehicleName: config.name,
      totalVehicles: this.vehicles.size
    });

    return vehicle;
  }

  /**
   * Remove a vehicle from the simulation
   */
  removeVehicle(vehicleId: string): boolean {
    const vehicle = this.vehicles.get(vehicleId);
    if (!vehicle) {
      return false;
    }

    // Remove from scene
    this.sceneManager.removeVehicle(vehicle);

    // Dispose vehicle
    vehicle.dispose();
    this.vehicles.delete(vehicleId);

    // Update state
    this.stateManager.setState('vehicles.count', this.vehicles.size);
    this.stateManager.removeFromArray('vehicles.active', (item: any) => item.id === vehicleId);

    // Emit event
    this.stateManager.emit('vehicle:removed', {
      vehicleId,
      totalVehicles: this.vehicles.size
    });

    return true;
  }

  /**
   * Get a vehicle by ID
   */
  getVehicle(vehicleId: string): Vehicle | undefined {
    return this.vehicles.get(vehicleId);
  }

  /**
   * Get all vehicles
   */
  getVehicles(): Vehicle[] {
    return Array.from(this.vehicles.values());
  }

  /**
   * Get vehicle IDs
   */
  getVehicleIds(): string[] {
    return Array.from(this.vehicles.keys());
  }

  /**
   * Get vehicle count
   */
  getVehicleCount(): number {
    return this.vehicles.size;
  }

  /**
   * Check if vehicle exists
   */
  hasVehicle(vehicleId: string): boolean {
    return this.vehicles.has(vehicleId);
  }

  /**
   * Clear all vehicles
   */
  clearVehicles(): void {
    this.vehicles.forEach(vehicle => {
      this.sceneManager.removeVehicle(vehicle);
      vehicle.dispose();
    });
    this.vehicles.clear();

    // Update state
    this.stateManager.setState('vehicles.count', 0);
    this.stateManager.setState('vehicles.active', []);

    // Emit event
    this.stateManager.emit('vehicles:cleared', {
      timestamp: performance.now()
    });
  }

  // Getters
  get state(): SimulationState {
    return this.currentState;
  }

  get scene(): SceneManager {
    return this.sceneManager;
  }

  get state_manager(): StateManager {
    return this.stateManager;
  }

  // Cleanup
  dispose(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    
    // Dispose all vehicles
    this.vehicles.forEach(vehicle => vehicle.dispose());
    this.vehicles.clear();
    
    this.sceneManager.dispose();
    this.stateManager.dispose();
  }
}