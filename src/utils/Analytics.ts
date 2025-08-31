/**
 * Analytics and error reporting system for production monitoring
 */

export interface AnalyticsEvent {
  name: string;
  category: string;
  properties?: Record<string, any>;
  timestamp?: number;
  userId?: string;
  sessionId?: string;
}

export interface ErrorReport {
  message: string;
  stack?: string;
  url: string;
  lineNumber?: number;
  columnNumber?: number;
  userAgent: string;
  timestamp: number;
  userId?: string;
  sessionId: string;
  buildVersion: string;
  additionalData?: Record<string, any>;
}

export interface PerformanceMetrics {
  fps: number;
  memoryUsage: number;
  loadTime: number;
  renderTime: number;
  physicsTime: number;
  timestamp: number;
}

export class Analytics {
  private apiEndpoint: string;
  private apiKey: string;
  private userId?: string;
  private sessionId: string;
  private buildVersion: string;
  private eventQueue: AnalyticsEvent[] = [];
  private errorQueue: ErrorReport[] = [];
  private performanceQueue: PerformanceMetrics[] = [];
  private flushInterval: number = 30000; // 30 seconds
  private maxQueueSize: number = 100;
  private enabled: boolean;

  constructor(config: {
    apiEndpoint: string;
    apiKey: string;
    enabled?: boolean;
    userId?: string;
  }) {
    this.apiEndpoint = config.apiEndpoint;
    this.apiKey = config.apiKey;
    this.enabled = config.enabled ?? (typeof __PROD__ !== 'undefined' ? __PROD__ : false);
    this.userId = config.userId;
    this.sessionId = this.generateSessionId();
    this.buildVersion = typeof __VERSION__ !== 'undefined' ? __VERSION__ : '1.0.0';

    if (this.enabled) {
      this.setupErrorHandling();
      this.setupPerformanceMonitoring();
      this.startFlushTimer();
    }
  }

  /**
   * Track user event
   */
  track(event: Omit<AnalyticsEvent, 'timestamp' | 'userId' | 'sessionId'>): void {
    if (!this.enabled) return;

    const fullEvent: AnalyticsEvent = {
      ...event,
      timestamp: Date.now(),
      userId: this.userId,
      sessionId: this.sessionId
    };

    this.eventQueue.push(fullEvent);
    this.checkQueueSize();
  }

  /**
   * Track simulation events
   */
  trackSimulation(action: string, properties?: Record<string, any>): void {
    this.track({
      name: action,
      category: 'simulation',
      properties
    });
  }

  /**
   * Track user interactions
   */
  trackInteraction(element: string, action: string, properties?: Record<string, any>): void {
    this.track({
      name: `${element}_${action}`,
      category: 'interaction',
      properties
    });
  }

  /**
   * Track performance metrics
   */
  trackPerformance(metrics: Omit<PerformanceMetrics, 'timestamp'>): void {
    if (!this.enabled) return;

    const fullMetrics: PerformanceMetrics = {
      ...metrics,
      timestamp: Date.now()
    };

    this.performanceQueue.push(fullMetrics);
    this.checkQueueSize();
  }

  /**
   * Report error manually
   */
  reportError(error: Error, additionalData?: Record<string, any>): void {
    if (!this.enabled) return;

    const errorReport: ErrorReport = {
      message: error.message,
      stack: error.stack,
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: Date.now(),
      userId: this.userId,
      sessionId: this.sessionId,
      buildVersion: this.buildVersion,
      additionalData
    };

    this.errorQueue.push(errorReport);
    this.checkQueueSize();
  }

  /**
   * Set user ID for tracking
   */
  setUserId(userId: string): void {
    this.userId = userId;
  }

  /**
   * Setup global error handling
   */
  private setupErrorHandling(): void {
    // Handle uncaught errors
    window.addEventListener('error', (event) => {
      const errorReport: ErrorReport = {
        message: event.message,
        stack: event.error?.stack,
        url: event.filename || window.location.href,
        lineNumber: event.lineno,
        columnNumber: event.colno,
        userAgent: navigator.userAgent,
        timestamp: Date.now(),
        userId: this.userId,
        sessionId: this.sessionId,
        buildVersion: this.buildVersion
      };

      this.errorQueue.push(errorReport);
      this.checkQueueSize();
    });

    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      const errorReport: ErrorReport = {
        message: `Unhandled Promise Rejection: ${event.reason}`,
        stack: event.reason?.stack,
        url: window.location.href,
        userAgent: navigator.userAgent,
        timestamp: Date.now(),
        userId: this.userId,
        sessionId: this.sessionId,
        buildVersion: this.buildVersion,
        additionalData: { type: 'unhandledrejection' }
      };

      this.errorQueue.push(errorReport);
      this.checkQueueSize();
    });
  }

  /**
   * Setup performance monitoring
   */
  private setupPerformanceMonitoring(): void {
    // Track page load performance
    window.addEventListener('load', () => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      
      this.track({
        name: 'page_load',
        category: 'performance',
        properties: {
          loadTime: navigation.loadEventEnd - navigation.loadEventStart,
          domContentLoaded: navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart,
          firstPaint: this.getFirstPaint(),
          firstContentfulPaint: this.getFirstContentfulPaint()
        }
      });
    });
  }

  /**
   * Get First Paint timing
   */
  private getFirstPaint(): number | null {
    const paintEntries = performance.getEntriesByType('paint');
    const firstPaint = paintEntries.find(entry => entry.name === 'first-paint');
    return firstPaint ? firstPaint.startTime : null;
  }

  /**
   * Get First Contentful Paint timing
   */
  private getFirstContentfulPaint(): number | null {
    const paintEntries = performance.getEntriesByType('paint');
    const firstContentfulPaint = paintEntries.find(entry => entry.name === 'first-contentful-paint');
    return firstContentfulPaint ? firstContentfulPaint.startTime : null;
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Check queue sizes and flush if necessary
   */
  private checkQueueSize(): void {
    if (this.eventQueue.length >= this.maxQueueSize ||
        this.errorQueue.length >= this.maxQueueSize ||
        this.performanceQueue.length >= this.maxQueueSize) {
      this.flush();
    }
  }

  /**
   * Start automatic flush timer
   */
  private startFlushTimer(): void {
    setInterval(() => {
      this.flush();
    }, this.flushInterval);
  }

  /**
   * Flush all queued data to analytics service
   */
  async flush(): Promise<void> {
    if (!this.enabled || (
      this.eventQueue.length === 0 && 
      this.errorQueue.length === 0 && 
      this.performanceQueue.length === 0
    )) {
      return;
    }

    const payload = {
      events: [...this.eventQueue],
      errors: [...this.errorQueue],
      performance: [...this.performanceQueue],
      sessionId: this.sessionId,
      timestamp: Date.now()
    };

    // Clear queues
    this.eventQueue.length = 0;
    this.errorQueue.length = 0;
    this.performanceQueue.length = 0;

    try {
      await fetch(this.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify(payload)
      });
    } catch (error) {
      console.warn('Failed to send analytics data:', error);
      // Re-queue data for retry (with size limit)
      if (payload.events.length < this.maxQueueSize / 2) {
        this.eventQueue.unshift(...payload.events);
      }
      if (payload.errors.length < this.maxQueueSize / 2) {
        this.errorQueue.unshift(...payload.errors);
      }
      if (payload.performance.length < this.maxQueueSize / 2) {
        this.performanceQueue.unshift(...payload.performance);
      }
    }
  }

  /**
   * Cleanup and flush remaining data
   */
  async cleanup(): Promise<void> {
    await this.flush();
  }
}

// Default analytics configuration
const analyticsConfig = {
  apiEndpoint: process.env.VITE_ANALYTICS_ENDPOINT || '/api/analytics',
  apiKey: process.env.VITE_ANALYTICS_API_KEY || '',
  enabled: typeof __PROD__ !== 'undefined' ? __PROD__ : false
};

// Global analytics instance
export const analytics = new Analytics(analyticsConfig);