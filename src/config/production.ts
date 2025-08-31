/**
 * Production configuration and initialization
 */

import { Analytics } from '../utils/Analytics';
import { CDNManager, defaultCDNConfig } from '../utils/CDNManager';
import { ProductionOptimizer, defaultOptimizationSettings } from '../utils/ProductionOptimizer';

export interface ProductionConfig {
  analytics: {
    enabled: boolean;
    endpoint: string;
    apiKey: string;
  };
  cdn: {
    enabled: boolean;
    baseUrl: string;
    fallbackUrl: string;
  };
  optimization: {
    enabled: boolean;
    targetFPS: number;
    memoryThreshold: number;
  };
  monitoring: {
    enabled: boolean;
    errorReporting: boolean;
    performanceTracking: boolean;
  };
}

// Helper function to get environment variables safely
const getEnvVar = (key: string, defaultValue: string = ''): string => {
  // Try import.meta.env first (Vite), then process.env (Node.js/Jest)
  try {
    if (typeof window !== 'undefined' && (window as any).import?.meta?.env) {
      return (window as any).import.meta.env[key] || defaultValue;
    }
  } catch (e) {
    // Ignore errors
  }
  
  return process.env[key] || defaultValue;
};

export const productionConfig: ProductionConfig = {
  analytics: {
    enabled: typeof __PROD__ !== 'undefined' ? __PROD__ : false,
    endpoint: getEnvVar('VITE_ANALYTICS_ENDPOINT', '/api/analytics'),
    apiKey: getEnvVar('VITE_ANALYTICS_API_KEY', '')
  },
  cdn: {
    enabled: typeof __PROD__ !== 'undefined' ? __PROD__ : false,
    baseUrl: getEnvVar('VITE_CDN_URL', ''),
    fallbackUrl: '/assets'
  },
  optimization: {
    enabled: typeof __PROD__ !== 'undefined' ? __PROD__ : false,
    targetFPS: 60,
    memoryThreshold: 512
  },
  monitoring: {
    enabled: typeof __PROD__ !== 'undefined' ? __PROD__ : false,
    errorReporting: true,
    performanceTracking: true
  }
};

export class ProductionManager {
  private analytics?: Analytics;
  private cdnManager?: CDNManager;
  private optimizer?: ProductionOptimizer;
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;

    console.log('Initializing production systems...');

    try {
      // Always initialize systems in production mode or when explicitly enabled
      const shouldInitializeAnalytics = productionConfig.analytics.enabled || 
        (typeof __PROD__ !== 'undefined' && __PROD__) ||
        productionConfig.analytics.apiKey;
        
      const shouldInitializeCDN = productionConfig.cdn.enabled || 
        (typeof __PROD__ !== 'undefined' && __PROD__) ||
        productionConfig.cdn.baseUrl;
        
      const shouldInitializeOptimizer = productionConfig.optimization.enabled || 
        (typeof __PROD__ !== 'undefined' && __PROD__);

      // Initialize analytics
      if (shouldInitializeAnalytics) {
        this.analytics = new Analytics({
          apiEndpoint: productionConfig.analytics.endpoint,
          apiKey: productionConfig.analytics.apiKey,
          enabled: productionConfig.analytics.enabled || (typeof __PROD__ !== 'undefined' && __PROD__)
        });
        console.log('Analytics initialized');
      }

      // Initialize CDN manager
      if (shouldInitializeCDN) {
        this.cdnManager = new CDNManager({
          ...defaultCDNConfig,
          baseUrl: productionConfig.cdn.baseUrl,
          fallbackUrl: productionConfig.cdn.fallbackUrl
        });
        console.log('CDN manager initialized');
      }

      // Initialize production optimizer
      if (shouldInitializeOptimizer) {
        this.optimizer = new ProductionOptimizer({
          ...defaultOptimizationSettings,
          targetFPS: productionConfig.optimization.targetFPS,
          memoryThreshold: productionConfig.optimization.memoryThreshold
        });
        console.log('Production optimizer initialized');
      }

      // Track initialization
      this.analytics?.track({
        name: 'app_initialized',
        category: 'system',
        properties: {
          version: typeof __VERSION__ !== 'undefined' ? __VERSION__ : '1.0.0',
          environment: (typeof __PROD__ !== 'undefined' ? __PROD__ : false) ? 'production' : 'development',
          userAgent: navigator.userAgent,
          screen: {
            width: screen.width,
            height: screen.height,
            pixelRatio: window.devicePixelRatio
          }
        }
      });

      this.initialized = true;
      console.log('Production systems initialized successfully');
    } catch (error) {
      console.error('Failed to initialize production systems:', error);
      this.analytics?.reportError(error as Error, { context: 'initialization' });
    }
  }

  getAnalytics(): Analytics | undefined {
    return this.analytics;
  }

  getCDNManager(): CDNManager | undefined {
    return this.cdnManager;
  }

  getOptimizer(): ProductionOptimizer | undefined {
    return this.optimizer;
  }

  async cleanup(): Promise<void> {
    console.log('Cleaning up production systems...');

    try {
      await this.analytics?.cleanup();
      this.cdnManager?.cleanup();
      console.log('Production systems cleaned up');
    } catch (error) {
      console.error('Error during cleanup:', error);
    }
  }

  // Health check for production systems
  async healthCheck(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    details: Record<string, any>;
  }> {
    const details: Record<string, any> = {};
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

    try {
      // Check CDN health
      if (this.cdnManager) {
        const cdnHealth = await this.cdnManager.getHealthStatus();
        details.cdn = cdnHealth;
        if (!cdnHealth.healthy) {
          overallStatus = 'degraded';
        }
      }

      // Check optimizer status
      if (this.optimizer) {
        const optimizerStatus = this.optimizer.getOptimizationStatus();
        details.optimizer = optimizerStatus;
        if (optimizerStatus.level > 3) {
          overallStatus = 'degraded';
        }
      }

      // Check memory usage
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        const memoryUsage = memory.usedJSHeapSize / 1024 / 1024; // MB
        details.memory = {
          used: memoryUsage,
          limit: memory.jsHeapSizeLimit / 1024 / 1024,
          percentage: (memoryUsage / (memory.jsHeapSizeLimit / 1024 / 1024)) * 100
        };
        
        if (details.memory.percentage > 80) {
          overallStatus = 'degraded';
        }
        if (details.memory.percentage > 95) {
          overallStatus = 'unhealthy';
        }
      }

      // Check performance
      const now = performance.now();
      const navigationTiming = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (navigationTiming) {
        details.performance = {
          loadTime: navigationTiming.loadEventEnd - navigationTiming.loadEventStart,
          domContentLoaded: navigationTiming.domContentLoadedEventEnd - navigationTiming.domContentLoadedEventStart
        };
      }

      details.timestamp = now;
      details.version = typeof __VERSION__ !== 'undefined' ? __VERSION__ : '1.0.0';

    } catch (error) {
      console.error('Health check failed:', error);
      overallStatus = 'unhealthy';
      details.error = error instanceof Error ? error.message : 'Unknown error';
    }

    return { status: overallStatus, details };
  }
}

// Global production manager instance
export const productionManager = new ProductionManager();