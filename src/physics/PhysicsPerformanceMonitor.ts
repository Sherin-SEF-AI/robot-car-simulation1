import * as CANNON from 'cannon-es';
import { PhysicsWorld, PhysicsPerformanceMetrics } from './PhysicsWorld';

export interface PerformanceThresholds {
  maxStepTime: number;
  maxBodyCount: number;
  maxContactCount: number;
  targetFPS: number;
}

export interface OptimizationSuggestion {
  type: 'broadphase' | 'solver' | 'bodies' | 'contacts' | 'timestep';
  severity: 'low' | 'medium' | 'high';
  message: string;
  action?: () => void;
}

export interface PerformanceReport {
  timestamp: number;
  metrics: PhysicsPerformanceMetrics;
  fps: number;
  isPerformant: boolean;
  suggestions: OptimizationSuggestion[];
}

/**
 * Physics performance monitor and optimization system
 * Tracks physics performance and provides optimization suggestions
 */
export class PhysicsPerformanceMonitor {
  private physicsWorld: PhysicsWorld;
  private thresholds: PerformanceThresholds;
  private metricsHistory: PhysicsPerformanceMetrics[] = [];
  private fpsHistory: number[] = [];
  private maxHistorySize: number = 60; // Keep 1 second of history at 60fps
  private lastFrameTime: number = 0;
  private frameCount: number = 0;
  private currentFPS: number = 60;
  private optimizationCallbacks: Array<(suggestions: OptimizationSuggestion[]) => void> = [];

  constructor(physicsWorld: PhysicsWorld, thresholds?: Partial<PerformanceThresholds>) {
    this.physicsWorld = physicsWorld;
    this.thresholds = {
      maxStepTime: 16.67, // ~60fps
      maxBodyCount: 1000,
      maxContactCount: 500,
      targetFPS: 60,
      ...thresholds
    };
  }

  /**
   * Update performance monitoring (call once per frame)
   */
  update(): void {
    const currentTime = performance.now();
    
    // Calculate FPS
    if (this.lastFrameTime > 0) {
      const deltaTime = currentTime - this.lastFrameTime;
      this.currentFPS = 1000 / deltaTime;
    }
    this.lastFrameTime = currentTime;
    this.frameCount++;

    // Get current physics metrics
    const metrics = this.physicsWorld.getPerformanceMetrics();
    
    // Add to history
    this.metricsHistory.push(metrics);
    this.fpsHistory.push(this.currentFPS);

    // Trim history to max size
    if (this.metricsHistory.length > this.maxHistorySize) {
      this.metricsHistory.shift();
      this.fpsHistory.shift();
    }

    // Check for performance issues and generate suggestions
    if (this.frameCount % 30 === 0) { // Check every 30 frames (~0.5 seconds)
      const suggestions = this.analyzePerformance();
      if (suggestions.length > 0) {
        this.notifyOptimizationCallbacks(suggestions);
      }
    }
  }

  /**
   * Analyze current performance and generate optimization suggestions
   */
  private analyzePerformance(): OptimizationSuggestion[] {
    const suggestions: OptimizationSuggestion[] = [];
    const currentMetrics = this.getCurrentMetrics();
    const averageFPS = this.getAverageFPS();

    // Check step time performance
    if (currentMetrics.stepTime > this.thresholds.maxStepTime) {
      const severity = currentMetrics.stepTime > this.thresholds.maxStepTime * 2 ? 'high' : 'medium';
      suggestions.push({
        type: 'timestep',
        severity,
        message: `Physics step time (${currentMetrics.stepTime.toFixed(2)}ms) exceeds threshold (${this.thresholds.maxStepTime}ms)`,
        action: () => this.optimizeStepTime()
      });
    }

    // Check body count
    if (currentMetrics.bodyCount > this.thresholds.maxBodyCount) {
      suggestions.push({
        type: 'bodies',
        severity: 'medium',
        message: `High body count (${currentMetrics.bodyCount}) may impact performance`,
        action: () => this.optimizeBodyCount()
      });
    }

    // Check contact count
    if (currentMetrics.contactCount > this.thresholds.maxContactCount) {
      suggestions.push({
        type: 'contacts',
        severity: 'medium',
        message: `High contact count (${currentMetrics.contactCount}) detected`,
        action: () => this.optimizeBroadphase()
      });
    }

    // Check overall FPS
    if (averageFPS < this.thresholds.targetFPS * 0.8) {
      suggestions.push({
        type: 'solver',
        severity: 'high',
        message: `Low FPS (${averageFPS.toFixed(1)}) detected, consider reducing physics quality`,
        action: () => this.optimizeSolver()
      });
    }

    return suggestions;
  }

  /**
   * Get current performance metrics
   */
  getCurrentMetrics(): PhysicsPerformanceMetrics {
    return this.physicsWorld.getPerformanceMetrics();
  }

  /**
   * Get average FPS over recent history
   */
  getAverageFPS(): number {
    if (this.fpsHistory.length === 0) return 60;
    
    const sum = this.fpsHistory.reduce((acc, fps) => acc + fps, 0);
    return sum / this.fpsHistory.length;
  }

  /**
   * Get average step time over recent history
   */
  getAverageStepTime(): number {
    if (this.metricsHistory.length === 0) return 0;
    
    const sum = this.metricsHistory.reduce((acc, metrics) => acc + metrics.stepTime, 0);
    return sum / this.metricsHistory.length;
  }

  /**
   * Generate comprehensive performance report
   */
  generateReport(): PerformanceReport {
    const currentMetrics = this.getCurrentMetrics();
    const averageFPS = this.getAverageFPS();
    const suggestions = this.analyzePerformance();
    
    const isPerformant = 
      currentMetrics.stepTime <= this.thresholds.maxStepTime &&
      currentMetrics.bodyCount <= this.thresholds.maxBodyCount &&
      currentMetrics.contactCount <= this.thresholds.maxContactCount &&
      averageFPS >= this.thresholds.targetFPS * 0.9;

    return {
      timestamp: performance.now(),
      metrics: currentMetrics,
      fps: averageFPS,
      isPerformant,
      suggestions
    };
  }

  /**
   * Optimize step time by adjusting solver settings
   */
  private optimizeStepTime(): void {
    const world = this.physicsWorld.getWorld();
    
    // Reduce solver iterations for better performance
    if (world.solver.iterations > 5) {
      world.solver.iterations = Math.max(5, world.solver.iterations - 2);
    }
    
    // Increase solver tolerance for faster convergence
    if (world.solver.tolerance < 0.5) {
      world.solver.tolerance = Math.min(0.5, world.solver.tolerance * 1.2);
    }
  }

  /**
   * Optimize body count by enabling sleeping for inactive bodies
   */
  private optimizeBodyCount(): void {
    const world = this.physicsWorld.getWorld();
    
    // Enable sleeping if not already enabled
    world.allowSleep = true;
    
    // Force sleep on bodies with low velocity
    world.bodies.forEach(body => {
      if (body.velocity.length() < 0.1 && body.angularVelocity.length() < 0.1) {
        body.sleep();
      }
    });
  }

  /**
   * Optimize broadphase for better collision detection performance
   */
  private optimizeBroadphase(): void {
    const world = this.physicsWorld.getWorld();
    
    // Switch to SAPBroadphase for better performance with many bodies
    if (!(world.broadphase instanceof CANNON.SAPBroadphase)) {
      world.broadphase = new CANNON.SAPBroadphase(world);
    }
  }

  /**
   * Optimize solver settings for better performance
   */
  private optimizeSolver(): void {
    const world = this.physicsWorld.getWorld();
    
    // Use GSSolver for better performance
    if (!(world.solver instanceof CANNON.GSSolver)) {
      world.solver = new CANNON.GSSolver();
      world.solver.iterations = 7;
      world.solver.tolerance = 0.1;
    }
  }

  /**
   * Add callback for optimization suggestions
   */
  onOptimizationSuggestion(callback: (suggestions: OptimizationSuggestion[]) => void): void {
    this.optimizationCallbacks.push(callback);
  }

  /**
   * Remove optimization suggestion callback
   */
  removeOptimizationCallback(callback: (suggestions: OptimizationSuggestion[]) => void): void {
    const index = this.optimizationCallbacks.indexOf(callback);
    if (index > -1) {
      this.optimizationCallbacks.splice(index, 1);
    }
  }

  /**
   * Notify all optimization callbacks
   */
  private notifyOptimizationCallbacks(suggestions: OptimizationSuggestion[]): void {
    this.optimizationCallbacks.forEach(callback => {
      try {
        callback(suggestions);
      } catch (error) {
        console.error('Error in optimization callback:', error);
      }
    });
  }

  /**
   * Update performance thresholds
   */
  updateThresholds(thresholds: Partial<PerformanceThresholds>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
  }

  /**
   * Get current performance thresholds
   */
  getThresholds(): PerformanceThresholds {
    return { ...this.thresholds };
  }

  /**
   * Reset performance history
   */
  reset(): void {
    this.metricsHistory = [];
    this.fpsHistory = [];
    this.frameCount = 0;
    this.lastFrameTime = 0;
    this.currentFPS = 60;
  }

  /**
   * Get performance history for analysis
   */
  getHistory(): {
    metrics: PhysicsPerformanceMetrics[];
    fps: number[];
  } {
    return {
      metrics: [...this.metricsHistory],
      fps: [...this.fpsHistory]
    };
  }
}