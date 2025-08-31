import * as CANNON from 'cannon-es';
import { Vector3 } from 'three';

export interface PhysicsConfig {
  gravity: Vector3;
  broadphase?: CANNON.Broadphase;
  solver?: CANNON.Solver;
  allowSleep?: boolean;
  defaultContactMaterial?: CANNON.ContactMaterial;
}

export interface MaterialConfig {
  name: string;
  friction: number;
  restitution: number;
  contactEquationStiffness?: number;
  contactEquationRelaxation?: number;
  frictionEquationStiffness?: number;
  frictionEquationRelaxation?: number;
}

export interface CollisionEvent {
  bodyA: CANNON.Body;
  bodyB: CANNON.Body;
  contact: CANNON.ContactEquation;
  timestamp: number;
}

export interface PhysicsPerformanceMetrics {
  stepTime: number;
  bodyCount: number;
  contactCount: number;
  constraintCount: number;
  broadphaseTime: number;
  narrowphaseTime: number;
  solverTime: number;
}

/**
 * PhysicsWorld wrapper class for Cannon.js physics engine
 * Provides high-level interface for physics simulation with performance monitoring
 */
export class PhysicsWorld {
  private world: CANNON.World;
  private materials: Map<string, CANNON.Material> = new Map();
  private contactMaterials: Map<string, CANNON.ContactMaterial> = new Map();
  private collisionCallbacks: Array<(event: CollisionEvent) => void> = [];
  private performanceMetrics: PhysicsPerformanceMetrics;
  private debugMode: boolean = false;
  private lastStepTime: number = 0;

  constructor(config: PhysicsConfig) {
    this.world = new CANNON.World();
    this.initializeWorld(config);
    this.initializePerformanceMetrics();
    this.setupCollisionDetection();
  }

  /**
   * Initialize the physics world with configuration
   */
  private initializeWorld(config: PhysicsConfig): void {
    // Set gravity
    this.world.gravity.set(config.gravity.x, config.gravity.y, config.gravity.z);

    // Configure broadphase (default to NaiveBroadphase, can be overridden)
    this.world.broadphase = config.broadphase || new CANNON.NaiveBroadphase();

    // Configure solver (default to GSSolver)
    this.world.solver = config.solver || new CANNON.GSSolver();
    this.world.solver.iterations = 10;
    this.world.solver.tolerance = 0.1;

    // Allow bodies to sleep for performance
    this.world.allowSleep = config.allowSleep !== undefined ? config.allowSleep : true;

    // Set default contact material if provided
    if (config.defaultContactMaterial) {
      this.world.defaultContactMaterial = config.defaultContactMaterial;
    }
  }

  /**
   * Initialize performance metrics tracking
   */
  private initializePerformanceMetrics(): void {
    this.performanceMetrics = {
      stepTime: 0,
      bodyCount: 0,
      contactCount: 0,
      constraintCount: 0,
      broadphaseTime: 0,
      narrowphaseTime: 0,
      solverTime: 0
    };
  }

  /**
   * Set up collision detection event handling
   */
  private setupCollisionDetection(): void {
    this.world.addEventListener('beginContact', (event: any) => {
      const collisionEvent: CollisionEvent = {
        bodyA: event.bodyA,
        bodyB: event.bodyB,
        contact: event.contact,
        timestamp: performance.now()
      };

      this.collisionCallbacks.forEach(callback => {
        try {
          callback(collisionEvent);
        } catch (error) {
          console.error('Error in collision callback:', error);
        }
      });
    });
  }

  /**
   * Create and register a physics material
   */
  createMaterial(config: MaterialConfig): CANNON.Material {
    const material = new CANNON.Material(config.name);
    material.friction = config.friction;
    material.restitution = config.restitution;

    if (config.contactEquationStiffness !== undefined) {
      material.contactEquationStiffness = config.contactEquationStiffness;
    }
    if (config.contactEquationRelaxation !== undefined) {
      material.contactEquationRelaxation = config.contactEquationRelaxation;
    }
    if (config.frictionEquationStiffness !== undefined) {
      material.frictionEquationStiffness = config.frictionEquationStiffness;
    }
    if (config.frictionEquationRelaxation !== undefined) {
      material.frictionEquationRelaxation = config.frictionEquationRelaxation;
    }

    this.materials.set(config.name, material);
    return material;
  }

  /**
   * Create contact material between two materials
   */
  createContactMaterial(
    materialA: CANNON.Material | string,
    materialB: CANNON.Material | string,
    options: {
      friction?: number;
      restitution?: number;
      contactEquationStiffness?: number;
      contactEquationRelaxation?: number;
      frictionEquationStiffness?: number;
      frictionEquationRelaxation?: number;
    }
  ): CANNON.ContactMaterial {
    const matA = typeof materialA === 'string' ? this.materials.get(materialA) : materialA;
    const matB = typeof materialB === 'string' ? this.materials.get(materialB) : materialB;

    if (!matA || !matB) {
      throw new Error('Invalid materials provided for contact material');
    }

    const contactMaterial = new CANNON.ContactMaterial(matA, matB, options);
    const key = `${matA.name}-${matB.name}`;
    this.contactMaterials.set(key, contactMaterial);
    this.world.addContactMaterial(contactMaterial);

    return contactMaterial;
  }

  /**
   * Add a body to the physics world
   */
  addBody(body: CANNON.Body): void {
    this.world.addBody(body);
  }

  /**
   * Remove a body from the physics world
   */
  removeBody(body: CANNON.Body): void {
    this.world.removeBody(body);
  }

  /**
   * Add collision event callback
   */
  onCollision(callback: (event: CollisionEvent) => void): void {
    this.collisionCallbacks.push(callback);
  }

  /**
   * Remove collision event callback
   */
  removeCollisionCallback(callback: (event: CollisionEvent) => void): void {
    const index = this.collisionCallbacks.indexOf(callback);
    if (index > -1) {
      this.collisionCallbacks.splice(index, 1);
    }
  }

  /**
   * Step the physics simulation forward
   */
  step(timeStep: number, maxSubSteps: number = 3): void {
    const startTime = performance.now();

    this.world.step(timeStep, undefined, maxSubSteps);

    const endTime = performance.now();
    this.lastStepTime = endTime - startTime;

    this.updatePerformanceMetrics();
  }

  /**
   * Update performance metrics
   */
  private updatePerformanceMetrics(): void {
    this.performanceMetrics.stepTime = this.lastStepTime;
    this.performanceMetrics.bodyCount = this.world.bodies.length;
    this.performanceMetrics.contactCount = this.world.contacts.length;
    this.performanceMetrics.constraintCount = this.world.constraints.length;

    // Note: Cannon.js doesn't expose detailed timing for broadphase/narrowphase/solver
    // These would need to be implemented with custom profiling if needed
    this.performanceMetrics.broadphaseTime = 0;
    this.performanceMetrics.narrowphaseTime = 0;
    this.performanceMetrics.solverTime = 0;
  }

  /**
   * Get current performance metrics
   */
  getPerformanceMetrics(): PhysicsPerformanceMetrics {
    return { ...this.performanceMetrics };
  }

  /**
   * Enable or disable debug mode
   */
  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled;
  }

  /**
   * Get debug mode status
   */
  isDebugMode(): boolean {
    return this.debugMode;
  }

  /**
   * Get the underlying Cannon.js world (for advanced usage)
   */
  getWorld(): CANNON.World {
    return this.world;
  }

  /**
   * Get material by name
   */
  getMaterial(name: string): CANNON.Material | undefined {
    return this.materials.get(name);
  }

  /**
   * Get all registered materials
   */
  getMaterials(): Map<string, CANNON.Material> {
    return new Map(this.materials);
  }

  /**
   * Clear all bodies from the world
   */
  clear(): void {
    // Remove all bodies
    const bodies = [...this.world.bodies];
    bodies.forEach(body => this.world.removeBody(body));

    // Clear collision callbacks
    this.collisionCallbacks = [];

    // Reset performance metrics
    this.initializePerformanceMetrics();
  }

  /**
   * Dispose of the physics world and clean up resources
   */
  dispose(): void {
    this.clear();
    this.materials.clear();
    this.contactMaterials.clear();
  }
}