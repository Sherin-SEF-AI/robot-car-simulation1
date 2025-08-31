import { Vector3 } from 'three';
import { Waypoint, PathPlanningResult } from './types';
import { PathPlanning } from './PathPlanning';

export interface WaypointSystemConfig {
  arrivalRadius: number;
  maxWaypoints: number;
  autoAdvance: boolean;
  loopPath: boolean;
}

export class WaypointSystem {
  private waypoints: Waypoint[] = [];
  private currentWaypointIndex: number = 0;
  private pathPlanning: PathPlanning;
  private config: WaypointSystemConfig;
  private currentPath: Vector3[] = [];
  private isActive: boolean = false;

  constructor(pathPlanning: PathPlanning, config: Partial<WaypointSystemConfig> = {}) {
    this.pathPlanning = pathPlanning;
    this.config = {
      arrivalRadius: 2.0,
      maxWaypoints: 50,
      autoAdvance: true,
      loopPath: false,
      ...config
    };
  }

  /**
   * Add a waypoint to the system
   */
  addWaypoint(position: Vector3, type: Waypoint['type'] = 'navigation'): string {
    if (this.waypoints.length >= this.config.maxWaypoints) {
      throw new Error(`Maximum waypoints (${this.config.maxWaypoints}) reached`);
    }

    const waypoint: Waypoint = {
      id: `waypoint_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      position: position.clone(),
      radius: this.config.arrivalRadius,
      type,
      completed: false
    };

    this.waypoints.push(waypoint);
    return waypoint.id;
  }

  /**
   * Remove a waypoint by ID
   */
  removeWaypoint(id: string): boolean {
    const index = this.waypoints.findIndex(wp => wp.id === id);
    if (index === -1) return false;

    this.waypoints.splice(index, 1);
    
    // Adjust current index if necessary
    if (this.currentWaypointIndex >= index && this.currentWaypointIndex > 0) {
      this.currentWaypointIndex--;
    }

    return true;
  }

  /**
   * Clear all waypoints
   */
  clearWaypoints(): void {
    this.waypoints = [];
    this.currentWaypointIndex = 0;
    this.currentPath = [];
    this.isActive = false;
  }

  /**
   * Start waypoint navigation
   */
  start(): boolean {
    if (this.waypoints.length === 0) {
      return false;
    }

    this.isActive = true;
    this.currentWaypointIndex = 0;
    this.resetWaypointCompletion();
    return true;
  }

  /**
   * Stop waypoint navigation
   */
  stop(): void {
    this.isActive = false;
    this.currentPath = [];
  }

  /**
   * Update waypoint system with current vehicle position
   */
  update(vehiclePosition: Vector3): {
    targetPosition: Vector3 | null;
    path: Vector3[];
    currentWaypoint: Waypoint | null;
    isComplete: boolean;
  } {
    if (!this.isActive || this.waypoints.length === 0) {
      return {
        targetPosition: null,
        path: [],
        currentWaypoint: null,
        isComplete: true
      };
    }

    const currentWaypoint = this.getCurrentWaypoint();
    if (!currentWaypoint) {
      return {
        targetPosition: null,
        path: [],
        currentWaypoint: null,
        isComplete: true
      };
    }

    // Check if we've reached the current waypoint
    const distanceToWaypoint = vehiclePosition.distanceTo(currentWaypoint.position);
    if (distanceToWaypoint <= currentWaypoint.radius) {
      this.markWaypointCompleted(currentWaypoint.id);
      
      if (this.config.autoAdvance) {
        this.advanceToNextWaypoint();
      }
    }

    // Plan path to current waypoint
    const pathResult = this.pathPlanning.findPath(vehiclePosition, currentWaypoint.position);
    this.currentPath = pathResult.success ? pathResult.path : [];

    return {
      targetPosition: currentWaypoint.position.clone(),
      path: this.currentPath,
      currentWaypoint: { ...currentWaypoint },
      isComplete: this.isNavigationComplete()
    };
  }

  /**
   * Get the current active waypoint
   */
  getCurrentWaypoint(): Waypoint | null {
    if (this.currentWaypointIndex >= this.waypoints.length) {
      if (this.config.loopPath && this.waypoints.length > 0) {
        this.currentWaypointIndex = 0;
        this.resetWaypointCompletion();
        return this.waypoints[0];
      }
      return null;
    }

    return this.waypoints[this.currentWaypointIndex];
  }

  /**
   * Advance to the next waypoint
   */
  advanceToNextWaypoint(): boolean {
    if (this.currentWaypointIndex < this.waypoints.length - 1) {
      this.currentWaypointIndex++;
      return true;
    } else if (this.config.loopPath) {
      this.currentWaypointIndex = 0;
      this.resetWaypointCompletion();
      return true;
    }

    return false;
  }

  /**
   * Go to previous waypoint
   */
  previousWaypoint(): boolean {
    if (this.currentWaypointIndex > 0) {
      this.currentWaypointIndex--;
      this.waypoints[this.currentWaypointIndex].completed = false;
      return true;
    } else if (this.config.loopPath && this.waypoints.length > 0) {
      this.currentWaypointIndex = this.waypoints.length - 1;
      this.waypoints[this.currentWaypointIndex].completed = false;
      return true;
    }

    return false;
  }

  /**
   * Mark a waypoint as completed
   */
  markWaypointCompleted(id: string): boolean {
    const waypoint = this.waypoints.find(wp => wp.id === id);
    if (waypoint) {
      waypoint.completed = true;
      return true;
    }
    return false;
  }

  /**
   * Check if navigation is complete
   */
  isNavigationComplete(): boolean {
    if (!this.config.loopPath) {
      return this.waypoints.every(wp => wp.completed) || 
             this.currentWaypointIndex >= this.waypoints.length;
    }
    return false; // Loop path never completes
  }

  /**
   * Reset all waypoint completion status
   */
  private resetWaypointCompletion(): void {
    this.waypoints.forEach(wp => wp.completed = false);
  }

  /**
   * Get all waypoints
   */
  getWaypoints(): Waypoint[] {
    return this.waypoints.map(wp => ({ ...wp }));
  }

  /**
   * Get waypoint by ID
   */
  getWaypoint(id: string): Waypoint | null {
    const waypoint = this.waypoints.find(wp => wp.id === id);
    return waypoint ? { ...waypoint } : null;
  }

  /**
   * Update waypoint position
   */
  updateWaypointPosition(id: string, position: Vector3): boolean {
    const waypoint = this.waypoints.find(wp => wp.id === id);
    if (waypoint) {
      waypoint.position = position.clone();
      return true;
    }
    return false;
  }

  /**
   * Get current navigation status
   */
  getStatus(): {
    isActive: boolean;
    currentIndex: number;
    totalWaypoints: number;
    completedWaypoints: number;
    progress: number;
  } {
    const completedCount = this.waypoints.filter(wp => wp.completed).length;
    const progress = this.waypoints.length > 0 ? completedCount / this.waypoints.length : 0;

    return {
      isActive: this.isActive,
      currentIndex: this.currentWaypointIndex,
      totalWaypoints: this.waypoints.length,
      completedWaypoints: completedCount,
      progress
    };
  }

  /**
   * Get estimated time to complete all waypoints
   */
  getEstimatedCompletionTime(vehiclePosition: Vector3): number {
    if (this.waypoints.length === 0) return 0;

    let totalTime = 0;
    let currentPos = vehiclePosition.clone();

    for (let i = this.currentWaypointIndex; i < this.waypoints.length; i++) {
      const waypoint = this.waypoints[i];
      if (!waypoint.completed) {
        const pathResult = this.pathPlanning.findPath(currentPos, waypoint.position);
        totalTime += pathResult.estimatedTime;
        currentPos = waypoint.position.clone();
      }
    }

    return totalTime;
  }

  /**
   * Update system configuration
   */
  updateConfig(newConfig: Partial<WaypointSystemConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Update waypoint radii if arrival radius changed
    if (newConfig.arrivalRadius !== undefined) {
      this.waypoints.forEach(wp => wp.radius = newConfig.arrivalRadius!);
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): WaypointSystemConfig {
    return { ...this.config };
  }
}