import { Vehicle } from '../vehicles/Vehicle';

export interface PerformanceMetrics {
  frameRate: number;
  frameTime: number;
  vehicleUpdateTime: number;
  physicsUpdateTime: number;
  renderTime: number;
  memoryUsage: number;
  vehicleCount: number;
  averageVehicleUpdateTime: number;
  cullCount: number;
  lodLevel: number;
}

export interface PerformanceThresholds {
  minFrameRate: number;
  maxFrameTime: number;
  maxVehicleUpdateTime: number;
  maxMemoryUsage: number;
  cullDistance: number;
  lodDistances: number[];
}

export interface OptimizationSettings {
  enableCulling: boolean;
  enableLOD: boolean;
  enableInstancing: boolean;
  maxVehicleUpdatesPerFrame: number;
  adaptiveQuality: boolean;
  targetFrameRate: number;
}

/**
 * Performance monitoring and optimization system for multi-vehicle scenarios
 */
export class MultiVehiclePerformanceMonitor {
  private metrics: PerformanceMetrics;
  private thresholds: PerformanceThresholds;
  private settings: OptimizationSettings;
  private frameHistory: number[] = [];
  private updateTimeHistory: number[] = [];
  private lastFrameTime: number = 0;
  private performanceCallbacks: Array<(metrics: PerformanceMetrics) => void> = [];
  
  // Performance tracking
  private frameStartTime: number = 0;
  private vehicleUpdateStartTime: number = 0;
  private physicsUpdateStartTime: number = 0;
  private renderStartTime: number = 0;
  
  // Optimization state
  private currentLODLevel: number = 0;
  private culledVehicles: Set<string> = new Set();
  private vehicleUpdateQueue: Vehicle[] = [];
  private currentUpdateIndex: number = 0;

  constructor(
    thresholds: Partial<PerformanceThresholds> = {},
    settings: Partial<OptimizationSettings> = {}
  ) {
    this.thresholds = {
      minFrameRate: 30,
      maxFrameTime: 33.33, // 30 FPS in ms
      maxVehicleUpdateTime: 10,
      maxMemoryUsage: 512, // MB
      cullDistance: 100,
      lodDistances: [20, 50, 100],
      ...thresholds
    };

    this.settings = {
      enableCulling: true,
      enableLOD: true,
      enableInstancing: false,
      maxVehicleUpdatesPerFrame: 5,
      adaptiveQuality: true,
      targetFrameRate: 60,
      ...settings
    };

    this.initializeMetrics();
  }

  /**
   * Initialize performance metrics
   */
  private initializeMetrics(): void {
    this.metrics = {
      frameRate: 0,
      frameTime: 0,
      vehicleUpdateTime: 0,
      physicsUpdateTime: 0,
      renderTime: 0,
      memoryUsage: 0,
      vehicleCount: 0,
      averageVehicleUpdateTime: 0,
      cullCount: 0,
      lodLevel: 0
    };
  }

  /**
   * Start frame timing
   */
  startFrame(): void {
    this.frameStartTime = performance.now();
  }

  /**
   * End frame timing and update metrics
   */
  endFrame(): void {
    const frameEndTime = performance.now();
    const frameTime = frameEndTime - this.frameStartTime;
    
    // Update frame history
    this.frameHistory.push(frameTime);
    if (this.frameHistory.length > 60) { // Keep last 60 frames
      this.frameHistory.shift();
    }

    // Calculate frame rate
    const averageFrameTime = this.frameHistory.reduce((sum, time) => sum + time, 0) / this.frameHistory.length;
    this.metrics.frameTime = averageFrameTime;
    this.metrics.frameRate = 1000 / averageFrameTime;

    // Update memory usage if available
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      this.metrics.memoryUsage = memory.usedJSHeapSize / (1024 * 1024); // Convert to MB
    }

    // Apply adaptive optimizations if enabled
    if (this.settings.adaptiveQuality) {
      this.applyAdaptiveOptimizations();
    }

    // Notify callbacks
    this.performanceCallbacks.forEach(callback => {
      try {
        callback(this.metrics);
      } catch (error) {
        console.error('Error in performance callback:', error);
      }
    });

    this.lastFrameTime = frameEndTime;
  }

  /**
   * Start vehicle update timing
   */
  startVehicleUpdate(): void {
    this.vehicleUpdateStartTime = performance.now();
  }

  /**
   * End vehicle update timing
   */
  endVehicleUpdate(): void {
    const updateTime = performance.now() - this.vehicleUpdateStartTime;
    this.metrics.vehicleUpdateTime = updateTime;
    
    this.updateTimeHistory.push(updateTime);
    if (this.updateTimeHistory.length > 30) {
      this.updateTimeHistory.shift();
    }
    
    this.metrics.averageVehicleUpdateTime = 
      this.updateTimeHistory.reduce((sum, time) => sum + time, 0) / this.updateTimeHistory.length;
  }

  /**
   * Start physics update timing
   */
  startPhysicsUpdate(): void {
    this.physicsUpdateStartTime = performance.now();
  }

  /**
   * End physics update timing
   */
  endPhysicsUpdate(): void {
    this.metrics.physicsUpdateTime = performance.now() - this.physicsUpdateStartTime;
  }

  /**
   * Start render timing
   */
  startRender(): void {
    this.renderStartTime = performance.now();
  }

  /**
   * End render timing
   */
  endRender(): void {
    this.metrics.renderTime = performance.now() - this.renderStartTime;
  }

  /**
   * Update vehicle count
   */
  updateVehicleCount(count: number): void {
    this.metrics.vehicleCount = count;
  }

  /**
   * Apply adaptive performance optimizations
   */
  private applyAdaptiveOptimizations(): void {
    const isPerformancePoor = this.metrics.frameRate < this.thresholds.minFrameRate ||
                             this.metrics.frameTime > this.thresholds.maxFrameTime;

    if (isPerformancePoor) {
      this.increaseOptimizations();
    } else if (this.metrics.frameRate > this.settings.targetFrameRate * 1.2) {
      this.decreaseOptimizations();
    }
  }

  /**
   * Increase optimization level
   */
  private increaseOptimizations(): void {
    // Increase LOD level
    if (this.settings.enableLOD && this.currentLODLevel < this.thresholds.lodDistances.length - 1) {
      this.currentLODLevel++;
      this.metrics.lodLevel = this.currentLODLevel;
    }

    // Reduce max vehicle updates per frame
    if (this.settings.maxVehicleUpdatesPerFrame > 1) {
      this.settings.maxVehicleUpdatesPerFrame = Math.max(1, this.settings.maxVehicleUpdatesPerFrame - 1);
    }

    // Increase cull distance
    if (this.settings.enableCulling) {
      this.thresholds.cullDistance = Math.max(50, this.thresholds.cullDistance * 0.9);
    }
  }

  /**
   * Decrease optimization level
   */
  private decreaseOptimizations(): void {
    // Decrease LOD level
    if (this.settings.enableLOD && this.currentLODLevel > 0) {
      this.currentLODLevel--;
      this.metrics.lodLevel = this.currentLODLevel;
    }

    // Increase max vehicle updates per frame
    if (this.settings.maxVehicleUpdatesPerFrame < 10) {
      this.settings.maxVehicleUpdatesPerFrame++;
    }

    // Decrease cull distance
    if (this.settings.enableCulling) {
      this.thresholds.cullDistance = Math.min(200, this.thresholds.cullDistance * 1.1);
    }
  }

  /**
   * Optimize vehicle updates using time-slicing
   */
  optimizeVehicleUpdates(vehicles: Vehicle[], cameraPosition: { x: number; y: number; z: number }): Vehicle[] {
    // Reset queue if needed
    if (this.vehicleUpdateQueue.length === 0 || this.currentUpdateIndex >= this.vehicleUpdateQueue.length) {
      this.vehicleUpdateQueue = this.prioritizeVehicles(vehicles, cameraPosition);
      this.currentUpdateIndex = 0;
    }

    // Get vehicles to update this frame
    const vehiclesToUpdate = this.vehicleUpdateQueue.slice(
      this.currentUpdateIndex,
      this.currentUpdateIndex + this.settings.maxVehicleUpdatesPerFrame
    );

    this.currentUpdateIndex += this.settings.maxVehicleUpdatesPerFrame;

    return vehiclesToUpdate;
  }

  /**
   * Prioritize vehicles based on distance and importance
   */
  private prioritizeVehicles(vehicles: Vehicle[], cameraPosition: { x: number; y: number; z: number }): Vehicle[] {
    return vehicles
      .map(vehicle => ({
        vehicle,
        distance: this.calculateDistance(vehicle.getPosition(), cameraPosition),
        speed: vehicle.getSpeed()
      }))
      .sort((a, b) => {
        // Prioritize by distance (closer first) and speed (faster first)
        const distanceWeight = a.distance - b.distance;
        const speedWeight = (b.speed - a.speed) * 0.1;
        return distanceWeight + speedWeight;
      })
      .map(item => item.vehicle);
  }

  /**
   * Calculate distance between two points
   */
  private calculateDistance(pos1: { x: number; y: number; z: number }, pos2: { x: number; y: number; z: number }): number {
    const dx = pos1.x - pos2.x;
    const dy = pos1.y - pos2.y;
    const dz = pos1.z - pos2.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * Determine which vehicles should be culled
   */
  cullVehicles(vehicles: Vehicle[], cameraPosition: { x: number; y: number; z: number }): Set<string> {
    if (!this.settings.enableCulling) {
      return new Set();
    }

    const culled = new Set<string>();
    
    vehicles.forEach(vehicle => {
      const distance = this.calculateDistance(vehicle.getPosition(), cameraPosition);
      if (distance > this.thresholds.cullDistance) {
        culled.add(vehicle.getId());
      }
    });

    this.culledVehicles = culled;
    this.metrics.cullCount = culled.size;
    
    return culled;
  }

  /**
   * Get LOD level for a vehicle based on distance
   */
  getLODLevel(vehicle: Vehicle, cameraPosition: { x: number; y: number; z: number }): number {
    if (!this.settings.enableLOD) {
      return 0;
    }

    const distance = this.calculateDistance(vehicle.getPosition(), cameraPosition);
    
    for (let i = 0; i < this.thresholds.lodDistances.length; i++) {
      if (distance <= this.thresholds.lodDistances[i]) {
        return i;
      }
    }
    
    return this.thresholds.lodDistances.length - 1;
  }

  /**
   * Check if performance is acceptable
   */
  isPerformanceAcceptable(): boolean {
    return this.metrics.frameRate >= this.thresholds.minFrameRate &&
           this.metrics.frameTime <= this.thresholds.maxFrameTime &&
           this.metrics.vehicleUpdateTime <= this.thresholds.maxVehicleUpdateTime &&
           this.metrics.memoryUsage <= this.thresholds.maxMemoryUsage;
  }

  /**
   * Get performance grade
   */
  getPerformanceGrade(): 'excellent' | 'good' | 'fair' | 'poor' {
    const frameRateScore = Math.min(1, this.metrics.frameRate / this.settings.targetFrameRate);
    const memoryScore = Math.max(0, 1 - (this.metrics.memoryUsage / this.thresholds.maxMemoryUsage));
    const updateTimeScore = Math.max(0, 1 - (this.metrics.vehicleUpdateTime / this.thresholds.maxVehicleUpdateTime));
    
    const overallScore = (frameRateScore + memoryScore + updateTimeScore) / 3;
    
    if (overallScore >= 0.9) return 'excellent';
    if (overallScore >= 0.7) return 'good';
    if (overallScore >= 0.5) return 'fair';
    return 'poor';
  }

  /**
   * Get current metrics
   */
  getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  /**
   * Get current settings
   */
  getSettings(): OptimizationSettings {
    return { ...this.settings };
  }

  /**
   * Update settings
   */
  updateSettings(newSettings: Partial<OptimizationSettings>): void {
    this.settings = { ...this.settings, ...newSettings };
  }

  /**
   * Get current thresholds
   */
  getThresholds(): PerformanceThresholds {
    return { ...this.thresholds };
  }

  /**
   * Update thresholds
   */
  updateThresholds(newThresholds: Partial<PerformanceThresholds>): void {
    this.thresholds = { ...this.thresholds, ...newThresholds };
  }

  /**
   * Add performance callback
   */
  onPerformanceUpdate(callback: (metrics: PerformanceMetrics) => void): void {
    this.performanceCallbacks.push(callback);
  }

  /**
   * Remove performance callback
   */
  removePerformanceCallback(callback: (metrics: PerformanceMetrics) => void): void {
    const index = this.performanceCallbacks.indexOf(callback);
    if (index > -1) {
      this.performanceCallbacks.splice(index, 1);
    }
  }

  /**
   * Reset performance history
   */
  reset(): void {
    this.frameHistory = [];
    this.updateTimeHistory = [];
    this.culledVehicles.clear();
    this.vehicleUpdateQueue = [];
    this.currentUpdateIndex = 0;
    this.currentLODLevel = 0;
    this.initializeMetrics();
  }

  /**
   * Get performance report
   */
  getPerformanceReport(): {
    grade: string;
    metrics: PerformanceMetrics;
    recommendations: string[];
  } {
    const grade = this.getPerformanceGrade();
    const recommendations: string[] = [];

    if (this.metrics.frameRate < this.thresholds.minFrameRate) {
      recommendations.push('Consider reducing vehicle count or enabling more aggressive culling');
    }

    if (this.metrics.memoryUsage > this.thresholds.maxMemoryUsage * 0.8) {
      recommendations.push('Memory usage is high, consider enabling LOD or reducing texture quality');
    }

    if (this.metrics.vehicleUpdateTime > this.thresholds.maxVehicleUpdateTime * 0.8) {
      recommendations.push('Vehicle update time is high, consider time-slicing updates');
    }

    if (!this.settings.enableCulling && this.metrics.vehicleCount > 5) {
      recommendations.push('Enable culling to improve performance with many vehicles');
    }

    if (!this.settings.enableLOD && this.metrics.vehicleCount > 3) {
      recommendations.push('Enable LOD to improve rendering performance');
    }

    return {
      grade,
      metrics: this.metrics,
      recommendations
    };
  }
}