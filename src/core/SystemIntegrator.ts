/**
 * System Integrator - Coordinates all simulation systems with comprehensive error handling
 * Provides centralized initialization, error recovery, and system health monitoring
 */

import { SimulationEngine } from './SimulationEngine';
import { ErrorHandler, ErrorCategory, ErrorSeverity } from './ErrorHandler';
import { PerformanceMonitor } from './PerformanceMonitor';
import { browserCompatibility } from '../utils/BrowserCompatibility';
import { TutorialSystem, defaultTutorials } from '../ui/components/Tutorial/TutorialSystem';
import { HelpSystem } from '../ui/components/Help/HelpSystem';

export interface SystemStatus {
  initialized: boolean;
  healthy: boolean;
  errors: number;
  warnings: number;
  performance: {
    fps: number;
    memory: number;
    gpu: number;
  };
  features: {
    webgl: boolean;
    webworkers: boolean;
    storage: boolean;
  };
}

export interface InitializationOptions {
  canvas: HTMLCanvasElement;
  enableTutorial?: boolean;
  enableHelp?: boolean;
  autoOptimize?: boolean;
  debugMode?: boolean;
}

export class SystemIntegrator {
  private static instance: SystemIntegrator;
  private simulationEngine: SimulationEngine | null = null;
  private errorHandler: ErrorHandler;
  private performanceMonitor: PerformanceMonitor;
  private initialized = false;
  private healthy = true;
  private debugMode = false;
  private systemChecks: Map<string, () => boolean> = new Map();
  private recoveryStrategies: Map<string, () => Promise<boolean>> = new Map();

  private constructor() {
    this.errorHandler = ErrorHandler.getInstance();
    this.performanceMonitor = PerformanceMonitor.getInstance();
    this.setupSystemChecks();
    this.setupRecoveryStrategies();
    this.setupErrorHandling();
  }

  static getInstance(): SystemIntegrator {
    if (!SystemIntegrator.instance) {
      SystemIntegrator.instance = new SystemIntegrator();
    }
    return SystemIntegrator.instance;
  }

  /**
   * Initialize all simulation systems
   */
  async initialize(options: InitializationOptions): Promise<void> {
    try {
      console.log('🚀 Initializing Robotic Car Simulation System...');
      
      this.debugMode = options.debugMode || false;
      
      // Check browser compatibility
      await this.checkBrowserCompatibility();
      
      // Apply compatibility fixes
      browserCompatibility.applyCompatibilityFixes();
      
      // Initialize core systems
      await this.initializeCoreSystems(options);
      
      // Setup performance monitoring
      this.setupPerformanceMonitoring();
      
      // Apply recommended settings
      if (options.autoOptimize) {
        await this.applyOptimalSettings();
      }
      
      // Initialize UI systems
      if (options.enableTutorial) {
        this.initializeTutorialSystem();
      }
      
      if (options.enableHelp) {
        this.initializeHelpSystem();
      }
      
      // Start health monitoring
      this.startHealthMonitoring();
      
      this.initialized = true;
      console.log('✅ System initialization complete');
      
    } catch (error) {
      this.errorHandler.reportError(
        ErrorCategory.SYSTEM,
        ErrorSeverity.CRITICAL,
        'System initialization failed',
        error,
        { phase: 'initialization' }
      );
      throw error;
    }
  }

  /**
   * Get current system status
   */
  getSystemStatus(): SystemStatus {
    const performanceMetrics = this.performanceMonitor.getMetrics();
    const featureSupport = browserCompatibility.getFeatureSupport();
    const errors = this.errorHandler.getErrors();
    
    return {
      initialized: this.initialized,
      healthy: this.healthy,
      errors: errors.filter(e => e.severity === ErrorSeverity.HIGH || e.severity === ErrorSeverity.CRITICAL).length,
      warnings: errors.filter(e => e.severity === ErrorSeverity.MEDIUM).length,
      performance: {
        fps: performanceMetrics.fps,
        memory: performanceMetrics.memory.used,
        gpu: performanceMetrics.gpu.usage
      },
      features: {
        webgl: featureSupport.webgl,
        webworkers: featureSupport.webworkers,
        storage: featureSupport.indexeddb || featureSupport.localstorage
      }
    };
  }

  /**
   * Perform system health check
   */
  async performHealthCheck(): Promise<{ healthy: boolean; issues: string[] }> {
    const issues: string[] = [];
    
    for (const [systemName, checkFn] of this.systemChecks) {
      try {
        if (!checkFn()) {
          issues.push(`${systemName} system is not healthy`);
        }
      } catch (error) {
        issues.push(`${systemName} health check failed: ${error.message}`);
      }
    }
    
    this.healthy = issues.length === 0;
    
    return { healthy: this.healthy, issues };
  }

  /**
   * Attempt to recover from system errors
   */
  async recoverFromErrors(): Promise<boolean> {
    console.log('🔧 Attempting system recovery...');
    
    const errors = this.errorHandler.getErrors().filter(e => !e.recovered);
    let recoverySuccess = true;
    
    for (const error of errors) {
      const strategyKey = `${error.category}_${error.severity}`;
      const recoveryStrategy = this.recoveryStrategies.get(strategyKey);
      
      if (recoveryStrategy) {
        try {
          const recovered = await recoveryStrategy();
          if (recovered) {
            error.recovered = true;
            console.log(`✅ Recovered from ${error.category} error: ${error.message}`);
          } else {
            recoverySuccess = false;
            console.log(`❌ Failed to recover from ${error.category} error: ${error.message}`);
          }
        } catch (recoveryError) {
          recoverySuccess = false;
          console.error('Recovery strategy failed:', recoveryError);
        }
      }
    }
    
    if (recoverySuccess) {
      this.healthy = true;
      console.log('✅ System recovery completed successfully');
    } else {
      console.log('⚠️ System recovery partially successful');
    }
    
    return recoverySuccess;
  }

  /**
   * Shutdown all systems gracefully
   */
  async shutdown(): Promise<void> {
    console.log('🛑 Shutting down simulation systems...');
    
    try {
      // Stop health monitoring
      this.stopHealthMonitoring();
      
      // Shutdown simulation engine
      if (this.simulationEngine) {
        this.simulationEngine.pause();
        this.simulationEngine.reset();
      }
      
      // Clear error handlers
      this.errorHandler.clearErrors();
      
      // Reset state
      this.initialized = false;
      this.healthy = false;
      
      console.log('✅ System shutdown complete');
      
    } catch (error) {
      console.error('Error during system shutdown:', error);
    }
  }

  private async checkBrowserCompatibility(): Promise<void> {
    const compatibility = browserCompatibility.isSupported();
    
    if (!compatibility.supported) {
      const errorMessage = `Browser not supported: ${compatibility.issues.join(', ')}`;
      this.errorHandler.reportError(
        ErrorCategory.SYSTEM,
        ErrorSeverity.CRITICAL,
        errorMessage,
        compatibility.issues,
        { browser: browserCompatibility.getBrowserInfo() }
      );
      throw new Error(errorMessage);
    }
    
    if (compatibility.issues.length > 0) {
      this.errorHandler.reportError(
        ErrorCategory.SYSTEM,
        ErrorSeverity.MEDIUM,
        'Browser compatibility warnings',
        compatibility.issues,
        { browser: browserCompatibility.getBrowserInfo() }
      );
    }
  }

  private async initializeCoreSystems(options: InitializationOptions): Promise<void> {
    // Initialize simulation engine
    this.simulationEngine = SimulationEngine.getInstance();
    await this.simulationEngine.initialize();
    
    // Verify WebGL context
    const canvas = options.canvas;
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      throw new Error('Failed to create WebGL context');
    }
    
    console.log('✅ Core systems initialized');
  }

  private setupPerformanceMonitoring(): void {
    this.performanceMonitor.startMonitoring();
    
    // Set up performance alerts
    this.performanceMonitor.onPerformanceAlert((alert) => {
      this.errorHandler.reportError(
        ErrorCategory.SYSTEM,
        ErrorSeverity.MEDIUM,
        `Performance alert: ${alert.type}`,
        alert,
        { metrics: alert.metrics }
      );
    });
  }

  private async applyOptimalSettings(): Promise<void> {
    const recommendedSettings = browserCompatibility.getRecommendedSettings();
    
    if (this.simulationEngine) {
      // Apply graphics settings
      const renderer = this.simulationEngine.getRenderer();
      renderer.setQuality(recommendedSettings.graphics.quality);
      renderer.setShadows(recommendedSettings.graphics.shadows);
      renderer.setPostProcessing(recommendedSettings.graphics.postProcessing);
      renderer.setAntiAliasing(recommendedSettings.graphics.antiAliasing);
      
      // Apply physics settings
      const physicsWorld = this.simulationEngine.getPhysicsWorld();
      physicsWorld.setQuality(recommendedSettings.physics.quality);
      physicsWorld.setMaxVehicles(recommendedSettings.physics.maxVehicles);
      
      // Apply AI settings
      const aiSystem = this.simulationEngine.getAISystem();
      aiSystem.setUseWebWorkers(recommendedSettings.ai.useWebWorkers);
      aiSystem.setPathfindingComplexity(recommendedSettings.ai.pathfindingComplexity);
    }
    
    console.log('✅ Optimal settings applied', recommendedSettings);
  }

  private initializeTutorialSystem(): void {
    // Tutorial system is initialized in the UI layer
    console.log('✅ Tutorial system ready');
  }

  private initializeHelpSystem(): void {
    // Help system is initialized in the UI layer
    console.log('✅ Help system ready');
  }

  private setupSystemChecks(): void {
    this.systemChecks.set('webgl', () => {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      return !!gl;
    });
    
    this.systemChecks.set('memory', () => {
      const metrics = this.performanceMonitor.getMetrics();
      return metrics.memory.used < metrics.memory.limit * 0.9;
    });
    
    this.systemChecks.set('performance', () => {
      const metrics = this.performanceMonitor.getMetrics();
      return metrics.fps > 15; // Minimum acceptable FPS
    });
    
    this.systemChecks.set('simulation', () => {
      return this.simulationEngine?.isRunning() || false;
    });
  }

  private setupRecoveryStrategies(): void {
    // WebGL context recovery
    this.recoveryStrategies.set(`${ErrorCategory.RENDERING}_${ErrorSeverity.CRITICAL}`, async () => {
      if (this.simulationEngine) {
        const renderer = this.simulationEngine.getRenderer();
        return renderer.restoreContext();
      }
      return false;
    });
    
    // Physics instability recovery
    this.recoveryStrategies.set(`${ErrorCategory.PHYSICS}_${ErrorSeverity.HIGH}`, async () => {
      if (this.simulationEngine) {
        const physicsWorld = this.simulationEngine.getPhysicsWorld();
        physicsWorld.reset();
        return true;
      }
      return false;
    });
    
    // Memory pressure recovery
    this.recoveryStrategies.set(`${ErrorCategory.SYSTEM}_${ErrorSeverity.HIGH}`, async () => {
      if (this.simulationEngine) {
        // Reduce quality settings
        const renderer = this.simulationEngine.getRenderer();
        renderer.setQuality('low');
        renderer.setShadows(false);
        renderer.setPostProcessing(false);
        
        // Force garbage collection if available
        if (window.gc) {
          window.gc();
        }
        
        return true;
      }
      return false;
    });
  }

  private setupErrorHandling(): void {
    this.errorHandler.addErrorListener((error) => {
      if (this.debugMode) {
        console.error('System Error:', error);
      }
      
      // Update health status based on error severity
      if (error.severity === ErrorSeverity.CRITICAL) {
        this.healthy = false;
      }
    });
  }

  private healthCheckInterval: number | null = null;

  private startHealthMonitoring(): void {
    this.healthCheckInterval = window.setInterval(async () => {
      await this.performHealthCheck();
      
      // Attempt automatic recovery if unhealthy
      if (!this.healthy) {
        await this.recoverFromErrors();
      }
    }, 5000); // Check every 5 seconds
  }

  private stopHealthMonitoring(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }
}

// Export singleton instance
export const systemIntegrator = SystemIntegrator.getInstance();