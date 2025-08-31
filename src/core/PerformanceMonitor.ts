/**
 * Performance monitoring system for tracking FPS, memory usage, and system metrics
 */

export interface PerformanceMetrics {
  fps: number;
  frameTime: number;
  memoryUsage: {
    used: number;
    total: number;
    percentage: number;
  };
  renderTime: number;
  physicsTime: number;
  aiTime: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export interface PerformanceThresholds {
  minFPS: number;
  maxMemoryUsage: number;
  maxFrameTime: number;
  maxRenderTime: number;
}

export interface QualitySettings {
  renderScale: number;
  shadowQuality: 'low' | 'medium' | 'high' | 'ultra';
  textureQuality: 'low' | 'medium' | 'high' | 'ultra';
  particleCount: number;
  lodBias: number;
  antiAliasing: boolean;
  postProcessing: boolean;
}

export class PerformanceMonitor {
  private metrics: PerformanceMetrics;
  private thresholds: PerformanceThresholds;
  private qualitySettings: QualitySettings;
  private frameHistory: number[] = [];
  private memoryHistory: number[] = [];
  private lastFrameTime: number = 0;
  private frameCount: number = 0;
  private isMonitoring: boolean = false;
  private callbacks: Map<string, (metrics: PerformanceMetrics) => void> = new Map();
  private autoOptimize: boolean = true;
  private performanceTimer: number | null = null;

  constructor(thresholds?: Partial<PerformanceThresholds>) {
    this.thresholds = {
      minFPS: 30,
      maxMemoryUsage: 80, // percentage
      maxFrameTime: 33.33, // ms (30 FPS)
      maxRenderTime: 16.67, // ms
      ...thresholds
    };

    this.qualitySettings = {
      renderScale: 1.0,
      shadowQuality: 'high',
      textureQuality: 'high',
      particleCount: 1000,
      lodBias: 1.0,
      antiAliasing: true,
      postProcessing: true
    };

    this.metrics = this.createEmptyMetrics();
  }

  private createEmptyMetrics(): PerformanceMetrics {
    return {
      fps: 0,
      frameTime: 0,
      memoryUsage: { used: 0, total: 0, percentage: 0 },
      renderTime: 0,
      physicsTime: 0,
      aiTime: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0
    };
  }

  /**
   * Start performance monitoring
   */
  public startMonitoring(): void {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    this.lastFrameTime = performance.now();
    this.frameCount = 0;
    this.frameHistory = [];
    this.memoryHistory = [];

    // Start periodic performance updates
    this.performanceTimer = window.setInterval(() => {
      this.updateMetrics();
      this.notifyCallbacks();
      
      if (this.autoOptimize) {
        this.checkAndOptimize();
      }
    }, 1000); // Update every second
  }

  /**
   * Stop performance monitoring
   */
  public stopMonitoring(): void {
    if (!this.isMonitoring) return;

    this.isMonitoring = false;
    
    if (this.performanceTimer) {
      clearInterval(this.performanceTimer);
      this.performanceTimer = null;
    }
  }

  /**
   * Update performance metrics (called each frame)
   */
  public updateFrame(renderTime?: number, physicsTime?: number, aiTime?: number): void {
    if (!this.isMonitoring) return;

    const currentTime = performance.now();
    const frameTime = currentTime - this.lastFrameTime;
    
    this.frameHistory.push(frameTime);
    if (this.frameHistory.length > 60) {
      this.frameHistory.shift();
    }

    this.metrics.frameTime = frameTime;
    this.metrics.fps = 1000 / frameTime;
    
    if (renderTime !== undefined) this.metrics.renderTime = renderTime;
    if (physicsTime !== undefined) this.metrics.physicsTime = physicsTime;
    if (aiTime !== undefined) this.metrics.aiTime = aiTime;

    this.lastFrameTime = currentTime;
    this.frameCount++;
  }

  /**
   * Update memory and system metrics
   */
  private updateMetrics(): void {
    // Calculate average FPS from frame history
    if (this.frameHistory.length > 0) {
      const avgFrameTime = this.frameHistory.reduce((a, b) => a + b, 0) / this.frameHistory.length;
      this.metrics.fps = 1000 / avgFrameTime;
      this.metrics.frameTime = avgFrameTime;
    }

    // Update memory usage if available
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      this.metrics.memoryUsage = {
        used: memory.usedJSHeapSize / 1024 / 1024, // MB
        total: memory.totalJSHeapSize / 1024 / 1024, // MB
        percentage: (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100
      };

      this.memoryHistory.push(this.metrics.memoryUsage.percentage);
      if (this.memoryHistory.length > 60) {
        this.memoryHistory.shift();
      }
    }
  }

  /**
   * Update rendering statistics
   */
  public updateRenderStats(stats: {
    drawCalls?: number;
    triangles?: number;
    geometries?: number;
    textures?: number;
  }): void {
    if (stats.drawCalls !== undefined) this.metrics.drawCalls = stats.drawCalls;
    if (stats.triangles !== undefined) this.metrics.triangles = stats.triangles;
    if (stats.geometries !== undefined) this.metrics.geometries = stats.geometries;
    if (stats.textures !== undefined) this.metrics.textures = stats.textures;
  }

  /**
   * Get current performance metrics
   */
  public getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  /**
   * Get current quality settings
   */
  public getQualitySettings(): QualitySettings {
    return { ...this.qualitySettings };
  }

  /**
   * Update quality settings
   */
  public setQualitySettings(settings: Partial<QualitySettings>): void {
    this.qualitySettings = { ...this.qualitySettings, ...settings };
  }

  /**
   * Get performance thresholds
   */
  public getThresholds(): PerformanceThresholds {
    return { ...this.thresholds };
  }

  /**
   * Update performance thresholds
   */
  public setThresholds(thresholds: Partial<PerformanceThresholds>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
  }

  /**
   * Enable or disable automatic optimization
   */
  public setAutoOptimize(enabled: boolean): void {
    this.autoOptimize = enabled;
  }

  /**
   * Register callback for performance updates
   */
  public onMetricsUpdate(id: string, callback: (metrics: PerformanceMetrics) => void): void {
    this.callbacks.set(id, callback);
  }

  /**
   * Unregister callback
   */
  public offMetricsUpdate(id: string): void {
    this.callbacks.delete(id);
  }

  /**
   * Notify all registered callbacks
   */
  private notifyCallbacks(): void {
    this.callbacks.forEach(callback => {
      try {
        callback(this.getMetrics());
      } catch (error) {
        console.error('Error in performance callback:', error);
      }
    });
  }

  /**
   * Check performance and apply optimizations if needed
   */
  private checkAndOptimize(): void {
    const metrics = this.metrics;
    let optimized = false;

    // Check FPS performance
    if (metrics.fps < this.thresholds.minFPS) {
      optimized = this.optimizeForFPS() || optimized;
    }

    // Check memory usage
    if (metrics.memoryUsage.percentage > this.thresholds.maxMemoryUsage) {
      optimized = this.optimizeForMemory() || optimized;
    }

    // Check frame time
    if (metrics.frameTime > this.thresholds.maxFrameTime) {
      optimized = this.optimizeForFrameTime() || optimized;
    }

    if (optimized) {
      console.log('Performance optimization applied:', this.qualitySettings);
    }
  }

  /**
   * Optimize settings for better FPS
   */
  private optimizeForFPS(): boolean {
    let optimized = false;

    if (this.qualitySettings.postProcessing) {
      this.qualitySettings.postProcessing = false;
      optimized = true;
    } else if (this.qualitySettings.antiAliasing) {
      this.qualitySettings.antiAliasing = false;
      optimized = true;
    } else if (this.qualitySettings.shadowQuality !== 'low') {
      this.qualitySettings.shadowQuality = this.getNextLowerQuality(this.qualitySettings.shadowQuality);
      optimized = true;
    } else if (this.qualitySettings.renderScale > 0.5) {
      this.qualitySettings.renderScale = Math.max(0.5, this.qualitySettings.renderScale - 0.1);
      optimized = true;
    } else if (this.qualitySettings.particleCount > 100) {
      this.qualitySettings.particleCount = Math.max(100, Math.floor(this.qualitySettings.particleCount * 0.7));
      optimized = true;
    }

    return optimized;
  }

  /**
   * Optimize settings for better memory usage
   */
  private optimizeForMemory(): boolean {
    let optimized = false;

    if (this.qualitySettings.textureQuality !== 'low') {
      this.qualitySettings.textureQuality = this.getNextLowerQuality(this.qualitySettings.textureQuality);
      optimized = true;
    } else if (this.qualitySettings.lodBias < 2.0) {
      this.qualitySettings.lodBias = Math.min(2.0, this.qualitySettings.lodBias + 0.2);
      optimized = true;
    } else if (this.qualitySettings.particleCount > 100) {
      this.qualitySettings.particleCount = Math.max(100, Math.floor(this.qualitySettings.particleCount * 0.8));
      optimized = true;
    }

    return optimized;
  }

  /**
   * Optimize settings for better frame time
   */
  private optimizeForFrameTime(): boolean {
    // Frame time optimization is similar to FPS optimization
    return this.optimizeForFPS();
  }

  /**
   * Get next lower quality setting
   */
  private getNextLowerQuality(current: 'low' | 'medium' | 'high' | 'ultra'): 'low' | 'medium' | 'high' | 'ultra' {
    switch (current) {
      case 'ultra': return 'high';
      case 'high': return 'medium';
      case 'medium': return 'low';
      case 'low': return 'low';
    }
  }

  /**
   * Get performance grade based on current metrics
   */
  public getPerformanceGrade(): 'excellent' | 'good' | 'fair' | 'poor' {
    const fps = this.metrics.fps;
    const memoryUsage = this.metrics.memoryUsage.percentage;

    if (fps >= 60 && memoryUsage < 50) return 'excellent';
    if (fps >= 45 && memoryUsage < 70) return 'good';
    if (fps >= 30 && memoryUsage < 85) return 'fair';
    return 'poor';
  }

  /**
   * Get performance recommendations
   */
  public getRecommendations(): string[] {
    const recommendations: string[] = [];
    const metrics = this.metrics;

    if (metrics.fps < 30) {
      recommendations.push('Consider reducing render scale or disabling post-processing');
    }

    if (metrics.memoryUsage.percentage > 80) {
      recommendations.push('Reduce texture quality or particle count to free memory');
    }

    if (metrics.drawCalls > 1000) {
      recommendations.push('Too many draw calls - consider object batching');
    }

    if (metrics.triangles > 1000000) {
      recommendations.push('High triangle count - enable LOD system');
    }

    return recommendations;
  }

  /**
   * Reset performance history
   */
  public reset(): void {
    this.frameHistory = [];
    this.memoryHistory = [];
    this.frameCount = 0;
    this.metrics = this.createEmptyMetrics();
  }

  /**
   * Export performance data for analysis
   */
  public exportData(): {
    metrics: PerformanceMetrics;
    history: {
      frameHistory: number[];
      memoryHistory: number[];
    };
    settings: QualitySettings;
    thresholds: PerformanceThresholds;
  } {
    return {
      metrics: this.getMetrics(),
      history: {
        frameHistory: [...this.frameHistory],
        memoryHistory: [...this.memoryHistory]
      },
      settings: this.getQualitySettings(),
      thresholds: this.getThresholds()
    };
  }
}