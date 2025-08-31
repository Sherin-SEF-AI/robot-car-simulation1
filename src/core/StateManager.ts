export type EventCallback = (data: any) => void;

export interface StateData {
  [key: string]: any;
}

export class StateManager {
  private state: StateData = {};
  private eventListeners: Map<string, EventCallback[]> = new Map();
  private isInitialized: boolean = false;

  initialize(): void {
    if (this.isInitialized) {
      return;
    }

    // Initialize default state
    this.state = {
      simulation: {
        isRunning: false,
        isPaused: false,
        currentTime: 0,
        deltaTime: 0
      },
      scene: {
        objectCount: 0,
        cameraPosition: { x: 0, y: 5, z: 10 },
        cameraTarget: { x: 0, y: 0, z: 0 }
      },
      performance: {
        fps: 0,
        frameTime: 0,
        memoryUsage: 0
      }
    };

    this.isInitialized = true;
    this.emit('state:initialized', { timestamp: performance.now() });
  }

  // State management methods
  setState(path: string, value: any): void {
    const keys = path.split('.');
    let current = this.state;

    // Navigate to the parent object
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (!(key in current) || typeof current[key] !== 'object') {
        current[key] = {};
      }
      current = current[key];
    }

    // Set the final value
    const finalKey = keys[keys.length - 1];
    const oldValue = current[finalKey];
    current[finalKey] = value;

    // Emit state change event
    this.emit('state:changed', {
      path,
      oldValue,
      newValue: value,
      timestamp: performance.now()
    });

    // Emit specific path change event
    this.emit(`state:changed:${path}`, {
      oldValue,
      newValue: value,
      timestamp: performance.now()
    });
  }

  getState(path?: string): any {
    if (!path) {
      return { ...this.state }; // Return shallow copy of entire state
    }

    const keys = path.split('.');
    let current = this.state;

    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        return undefined;
      }
    }

    return current;
  }

  updateState(path: string, updater: (currentValue: any) => any): void {
    const currentValue = this.getState(path);
    const newValue = updater(currentValue);
    this.setState(path, newValue);
  }

  // Event system methods
  on(eventName: string, callback: EventCallback): void {
    if (!this.eventListeners.has(eventName)) {
      this.eventListeners.set(eventName, []);
    }
    
    const listeners = this.eventListeners.get(eventName)!;
    listeners.push(callback);
  }

  off(eventName: string, callback: EventCallback): void {
    const listeners = this.eventListeners.get(eventName);
    if (!listeners) {
      return;
    }

    const index = listeners.indexOf(callback);
    if (index > -1) {
      listeners.splice(index, 1);
    }

    // Clean up empty listener arrays
    if (listeners.length === 0) {
      this.eventListeners.delete(eventName);
    }
  }

  emit(eventName: string, data: any = {}): void {
    const listeners = this.eventListeners.get(eventName);
    if (!listeners) {
      return;
    }

    // Create a copy of listeners to avoid issues if listeners are modified during emission
    const listenersCopy = [...listeners];
    
    for (const callback of listenersCopy) {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in event listener for ${eventName}:`, error);
      }
    }
  }

  once(eventName: string, callback: EventCallback): void {
    const onceCallback = (data: any) => {
      callback(data);
      this.off(eventName, onceCallback);
    };
    
    this.on(eventName, onceCallback);
  }

  // Utility methods for common state operations
  incrementCounter(path: string, amount: number = 1): void {
    this.updateState(path, (current) => (current || 0) + amount);
  }

  toggleBoolean(path: string): void {
    this.updateState(path, (current) => !current);
  }

  pushToArray(path: string, item: any): void {
    this.updateState(path, (current) => {
      const array = Array.isArray(current) ? current : [];
      return [...array, item];
    });
  }

  removeFromArray(path: string, predicate: (item: any) => boolean): void {
    this.updateState(path, (current) => {
      const array = Array.isArray(current) ? current : [];
      return array.filter(item => !predicate(item));
    });
  }

  // Performance tracking
  updatePerformanceMetrics(fps: number, frameTime: number): void {
    this.setState('performance.fps', Math.round(fps));
    this.setState('performance.frameTime', Math.round(frameTime * 1000) / 1000);
    
    // Update memory usage if available
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      this.setState('performance.memoryUsage', Math.round(memory.usedJSHeapSize / 1024 / 1024));
    }
  }

  // Simulation time tracking
  update(deltaTime: number): void {
    if (!this.isInitialized) {
      return;
    }

    // Update simulation time
    this.updateState('simulation.currentTime', (current) => (current || 0) + deltaTime);
    this.setState('simulation.deltaTime', deltaTime);

    // Emit update event
    this.emit('state:updated', {
      deltaTime,
      currentTime: this.getState('simulation.currentTime'),
      timestamp: performance.now()
    });
  }

  // Debug methods
  getEventListenerCount(): number {
    let total = 0;
    for (const listeners of this.eventListeners.values()) {
      total += listeners.length;
    }
    return total;
  }

  getEventNames(): string[] {
    return Array.from(this.eventListeners.keys());
  }

  // Reset and cleanup
  reset(): void {
    // Reset state to initial values
    this.state = {
      simulation: {
        isRunning: false,
        isPaused: false,
        currentTime: 0,
        deltaTime: 0
      },
      scene: {
        objectCount: 0,
        cameraPosition: { x: 0, y: 5, z: 10 },
        cameraTarget: { x: 0, y: 0, z: 0 }
      },
      performance: {
        fps: 0,
        frameTime: 0,
        memoryUsage: 0
      }
    };

    this.emit('state:reset', { timestamp: performance.now() });
  }

  dispose(): void {
    // Clear all event listeners
    this.eventListeners.clear();
    
    // Clear state
    this.state = {};
    
    this.isInitialized = false;
  }

  get initialized(): boolean {
    return this.isInitialized;
  }
}