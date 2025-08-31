/**
 * Comprehensive error handling system for the robotic car simulation
 * Provides centralized error management, recovery strategies, and user feedback
 */

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum ErrorCategory {
  PHYSICS = 'physics',
  RENDERING = 'rendering',
  AI = 'ai',
  SENSORS = 'sensors',
  NETWORK = 'network',
  STORAGE = 'storage',
  USER_INPUT = 'user_input',
  SYSTEM = 'system'
}

export interface SimulationError {
  id: string;
  category: ErrorCategory;
  severity: ErrorSeverity;
  message: string;
  details?: any;
  timestamp: number;
  stack?: string;
  context?: Record<string, any>;
  recovered?: boolean;
  recoveryAttempts?: number;
}

export interface ErrorRecoveryStrategy {
  canRecover(error: SimulationError): boolean;
  recover(error: SimulationError): Promise<boolean>;
  getRecoveryMessage(error: SimulationError): string;
}

export class ErrorHandler {
  private static instance: ErrorHandler;
  private errors: Map<string, SimulationError> = new Map();
  private recoveryStrategies: Map<ErrorCategory, ErrorRecoveryStrategy[]> = new Map();
  private errorListeners: ((error: SimulationError) => void)[] = [];
  private maxErrors = 100;
  private maxRecoveryAttempts = 3;

  private constructor() {
    this.setupDefaultRecoveryStrategies();
    this.setupGlobalErrorHandlers();
  }

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * Report an error to the system
   */
  reportError(
    category: ErrorCategory,
    severity: ErrorSeverity,
    message: string,
    details?: any,
    context?: Record<string, any>
  ): string {
    const error: SimulationError = {
      id: this.generateErrorId(),
      category,
      severity,
      message,
      details,
      timestamp: Date.now(),
      stack: new Error().stack,
      context,
      recovered: false,
      recoveryAttempts: 0
    };

    this.errors.set(error.id, error);
    this.notifyListeners(error);

    // Attempt automatic recovery for non-critical errors
    if (severity !== ErrorSeverity.CRITICAL) {
      this.attemptRecovery(error);
    }

    // Clean up old errors
    this.cleanupOldErrors();

    console.error(`[${category}] ${severity}: ${message}`, details);
    return error.id;
  }

  /**
   * Add error listener for UI notifications
   */
  addErrorListener(listener: (error: SimulationError) => void): void {
    this.errorListeners.push(listener);
  }

  /**
   * Remove error listener
   */
  removeErrorListener(listener: (error: SimulationError) => void): void {
    const index = this.errorListeners.indexOf(listener);
    if (index > -1) {
      this.errorListeners.splice(index, 1);
    }
  }

  /**
   * Get all errors or filter by category/severity
   */
  getErrors(category?: ErrorCategory, severity?: ErrorSeverity): SimulationError[] {
    let errors = Array.from(this.errors.values());
    
    if (category) {
      errors = errors.filter(error => error.category === category);
    }
    
    if (severity) {
      errors = errors.filter(error => error.severity === severity);
    }
    
    return errors.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Clear all errors or specific error
   */
  clearErrors(errorId?: string): void {
    if (errorId) {
      this.errors.delete(errorId);
    } else {
      this.errors.clear();
    }
  }

  /**
   * Register custom recovery strategy
   */
  registerRecoveryStrategy(category: ErrorCategory, strategy: ErrorRecoveryStrategy): void {
    if (!this.recoveryStrategies.has(category)) {
      this.recoveryStrategies.set(category, []);
    }
    this.recoveryStrategies.get(category)!.push(strategy);
  }

  private async attemptRecovery(error: SimulationError): Promise<void> {
    const strategies = this.recoveryStrategies.get(error.category) || [];
    
    for (const strategy of strategies) {
      if (strategy.canRecover(error) && error.recoveryAttempts! < this.maxRecoveryAttempts) {
        try {
          error.recoveryAttempts = (error.recoveryAttempts || 0) + 1;
          const recovered = await strategy.recover(error);
          
          if (recovered) {
            error.recovered = true;
            console.log(`Recovered from error: ${error.message}`);
            this.notifyListeners(error);
            break;
          }
        } catch (recoveryError) {
          console.error('Recovery strategy failed:', recoveryError);
        }
      }
    }
  }

  private setupDefaultRecoveryStrategies(): void {
    // Physics recovery strategies
    this.registerRecoveryStrategy(ErrorCategory.PHYSICS, {
      canRecover: (error) => error.message.includes('unstable') || error.message.includes('NaN'),
      recover: async (error) => {
        // Reset physics world if unstable
        const { PhysicsWorld } = await import('../physics/PhysicsWorld');
        const physicsWorld = PhysicsWorld.getInstance();
        physicsWorld.reset();
        return true;
      },
      getRecoveryMessage: () => 'Physics system has been reset to recover from instability'
    });

    // Rendering recovery strategies
    this.registerRecoveryStrategy(ErrorCategory.RENDERING, {
      canRecover: (error) => error.message.includes('WebGL') || error.message.includes('context'),
      recover: async (error) => {
        // Attempt to restore WebGL context
        const { Renderer } = await import('../rendering/Renderer');
        const renderer = Renderer.getInstance();
        return renderer.restoreContext();
      },
      getRecoveryMessage: () => 'Graphics context has been restored'
    });

    // AI recovery strategies
    this.registerRecoveryStrategy(ErrorCategory.AI, {
      canRecover: (error) => error.message.includes('pathfinding') || error.message.includes('navigation'),
      recover: async (error) => {
        // Fallback to simple obstacle avoidance
        const { ObstacleAvoidance } = await import('../ai/ObstacleAvoidance');
        const obstacleAvoidance = new ObstacleAvoidance();
        obstacleAvoidance.enableFallbackMode();
        return true;
      },
      getRecoveryMessage: () => 'AI system switched to fallback navigation mode'
    });
  }

  private setupGlobalErrorHandlers(): void {
    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.reportError(
        ErrorCategory.SYSTEM,
        ErrorSeverity.HIGH,
        'Unhandled promise rejection',
        event.reason,
        { url: window.location.href }
      );
    });

    // Handle JavaScript errors
    window.addEventListener('error', (event) => {
      this.reportError(
        ErrorCategory.SYSTEM,
        ErrorSeverity.HIGH,
        event.message,
        {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
          error: event.error
        }
      );
    });

    // Handle WebGL context loss
    document.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.reportError(
        ErrorCategory.RENDERING,
        ErrorSeverity.CRITICAL,
        'WebGL context lost',
        event,
        { canRestore: true }
      );
    });
  }

  private generateErrorId(): string {
    return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private notifyListeners(error: SimulationError): void {
    this.errorListeners.forEach(listener => {
      try {
        listener(error);
      } catch (e) {
        console.error('Error listener failed:', e);
      }
    });
  }

  private cleanupOldErrors(): void {
    if (this.errors.size > this.maxErrors) {
      const sortedErrors = Array.from(this.errors.entries())
        .sort(([, a], [, b]) => a.timestamp - b.timestamp);
      
      const toRemove = sortedErrors.slice(0, this.errors.size - this.maxErrors);
      toRemove.forEach(([id]) => this.errors.delete(id));
    }
  }
}

// Export singleton instance
export const errorHandler = ErrorHandler.getInstance();