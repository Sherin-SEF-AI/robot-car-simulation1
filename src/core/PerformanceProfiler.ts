/**
 * Performance profiling tools for development and debugging
 */

export interface ProfilerMark {
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  category: string;
  metadata?: any;
}

export interface ProfilerSession {
  id: string;
  startTime: number;
  endTime?: number;
  marks: ProfilerMark[];
  frameData: FrameData[];
  summary: ProfilerSummary;
}

export interface FrameData {
  frameNumber: number;
  timestamp: number;
  duration: number;
  renderTime: number;
  physicsTime: number;
  aiTime: number;
  updateTime: number;
  memoryUsage: number;
}

export interface ProfilerSummary {
  totalDuration: number;
  averageFrameTime: number;
  minFrameTime: number;
  maxFrameTime: number;
  averageFPS: number;
  totalFrames: number;
  categoryBreakdown: { [category: string]: number };
  hotspots: { name: string; totalTime: number; callCount: number; averageTime: number }[];
}

export class PerformanceProfiler {
  private isEnabled: boolean = false;
  private currentSession: ProfilerSession | null = null;
  private activeMeasures: Map<string, ProfilerMark> = new Map();
  private frameCounter: number = 0;
  private lastFrameTime: number = 0;
  private sessions: ProfilerSession[] = [];
  private maxSessions: number = 10;

  constructor() {
    // Enable in development mode or test mode
    this.isEnabled = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
  }

  /**
   * Start a new profiling session
   */
  public startSession(id?: string): string {
    if (!this.isEnabled) return '';

    const sessionId = id || `session_${Date.now()}`;
    
    this.currentSession = {
      id: sessionId,
      startTime: performance.now(),
      marks: [],
      frameData: [],
      summary: this.createEmptySummary()
    };

    this.frameCounter = 0;
    this.lastFrameTime = performance.now();
    this.activeMeasures.clear();

    console.log(`Performance profiling session started: ${sessionId}`);
    return sessionId;
  }

  /**
   * End the current profiling session
   */
  public endSession(): ProfilerSession | null {
    if (!this.isEnabled || !this.currentSession) return null;

    this.currentSession.endTime = performance.now();
    this.currentSession.summary = this.generateSummary(this.currentSession);

    // Store session
    this.sessions.push(this.currentSession);
    if (this.sessions.length > this.maxSessions) {
      this.sessions.shift();
    }

    const session = this.currentSession;
    this.currentSession = null;

    console.log(`Performance profiling session ended: ${session.id}`, session.summary);
    return session;
  }

  /**
   * Mark the start of a performance measurement
   */
  public mark(name: string, category: string = 'general', metadata?: any): void {
    if (!this.isEnabled || !this.currentSession) return;

    const mark: ProfilerMark = {
      name,
      startTime: performance.now(),
      category,
      metadata
    };

    this.activeMeasures.set(name, mark);
  }

  /**
   * Mark the end of a performance measurement
   */
  public measure(name: string): number {
    if (!this.isEnabled || !this.currentSession) return 0;

    const startMark = this.activeMeasures.get(name);
    if (!startMark) {
      console.warn(`No start mark found for: ${name}`);
      return 0;
    }

    const endTime = performance.now();
    const duration = endTime - startMark.startTime;

    const completedMark: ProfilerMark = {
      ...startMark,
      endTime,
      duration
    };

    this.currentSession.marks.push(completedMark);
    this.activeMeasures.delete(name);

    return duration;
  }

  /**
   * Record frame performance data
   */
  public recordFrame(data: {
    renderTime?: number;
    physicsTime?: number;
    aiTime?: number;
    updateTime?: number;
    memoryUsage?: number;
  }): void {
    if (!this.isEnabled || !this.currentSession) return;

    const currentTime = performance.now();
    const frameDuration = currentTime - this.lastFrameTime;

    const frameData: FrameData = {
      frameNumber: this.frameCounter++,
      timestamp: currentTime,
      duration: frameDuration,
      renderTime: data.renderTime || 0,
      physicsTime: data.physicsTime || 0,
      aiTime: data.aiTime || 0,
      updateTime: data.updateTime || 0,
      memoryUsage: data.memoryUsage || 0
    };

    this.currentSession.frameData.push(frameData);
    this.lastFrameTime = currentTime;
  }

  /**
   * Get current session data
   */
  public getCurrentSession(): ProfilerSession | null {
    return this.currentSession;
  }

  /**
   * Get all stored sessions
   */
  public getSessions(): ProfilerSession[] {
    return [...this.sessions];
  }

  /**
   * Get session by ID
   */
  public getSession(id: string): ProfilerSession | null {
    return this.sessions.find(session => session.id === id) || null;
  }

  /**
   * Clear all stored sessions
   */
  public clearSessions(): void {
    this.sessions = [];
  }

  /**
   * Generate summary for a session
   */
  private generateSummary(session: ProfilerSession): ProfilerSummary {
    const summary = this.createEmptySummary();
    
    if (session.endTime) {
      summary.totalDuration = session.endTime - session.startTime;
    }

    // Analyze frame data
    if (session.frameData.length > 0) {
      const frameTimes = session.frameData.map(f => f.duration);
      summary.totalFrames = session.frameData.length;
      summary.averageFrameTime = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      summary.minFrameTime = Math.min(...frameTimes);
      summary.maxFrameTime = Math.max(...frameTimes);
      summary.averageFPS = 1000 / summary.averageFrameTime;
    }

    // Analyze marks by category
    const categoryTimes: { [category: string]: number } = {};
    const markCounts: { [name: string]: { totalTime: number; count: number } } = {};

    session.marks.forEach(mark => {
      if (mark.duration) {
        // Category breakdown
        categoryTimes[mark.category] = (categoryTimes[mark.category] || 0) + mark.duration;
        
        // Mark statistics
        if (!markCounts[mark.name]) {
          markCounts[mark.name] = { totalTime: 0, count: 0 };
        }
        markCounts[mark.name].totalTime += mark.duration;
        markCounts[mark.name].count++;
      }
    });

    summary.categoryBreakdown = categoryTimes;

    // Generate hotspots (top 10 most time-consuming operations)
    summary.hotspots = Object.entries(markCounts)
      .map(([name, data]) => ({
        name,
        totalTime: data.totalTime,
        callCount: data.count,
        averageTime: data.totalTime / data.count
      }))
      .sort((a, b) => b.totalTime - a.totalTime)
      .slice(0, 10);

    return summary;
  }

  /**
   * Create empty summary object
   */
  private createEmptySummary(): ProfilerSummary {
    return {
      totalDuration: 0,
      averageFrameTime: 0,
      minFrameTime: 0,
      maxFrameTime: 0,
      averageFPS: 0,
      totalFrames: 0,
      categoryBreakdown: {},
      hotspots: []
    };
  }

  /**
   * Export session data as JSON
   */
  public exportSession(sessionId: string): string | null {
    const session = this.getSession(sessionId);
    if (!session) return null;

    return JSON.stringify(session, null, 2);
  }

  /**
   * Import session data from JSON
   */
  public importSession(jsonData: string): boolean {
    try {
      const session: ProfilerSession = JSON.parse(jsonData);
      this.sessions.push(session);
      return true;
    } catch (error) {
      console.error('Failed to import session:', error);
      return false;
    }
  }

  /**
   * Get performance recommendations based on session data
   */
  public getRecommendations(sessionId: string): string[] {
    const session = this.getSession(sessionId);
    if (!session) return [];

    const recommendations: string[] = [];
    const summary = session.summary;

    // FPS recommendations
    if (summary.averageFPS < 30) {
      recommendations.push('Low FPS detected - consider reducing render quality or complexity');
    }

    // Frame time consistency
    const frameTimeVariance = summary.maxFrameTime - summary.minFrameTime;
    if (frameTimeVariance > 20) {
      recommendations.push('High frame time variance - check for performance spikes');
    }

    // Category-specific recommendations
    const totalCategoryTime = Object.values(summary.categoryBreakdown).reduce((a, b) => a + b, 0);
    Object.entries(summary.categoryBreakdown).forEach(([category, time]) => {
      const percentage = (time / totalCategoryTime) * 100;
      
      if (category === 'rendering' && percentage > 60) {
        recommendations.push('Rendering takes >60% of frame time - optimize draw calls or geometry');
      } else if (category === 'physics' && percentage > 30) {
        recommendations.push('Physics simulation is expensive - consider simplifying collision shapes');
      } else if (category === 'ai' && percentage > 20) {
        recommendations.push('AI processing is expensive - consider reducing update frequency');
      }
    });

    // Hotspot recommendations
    summary.hotspots.slice(0, 3).forEach(hotspot => {
      if (hotspot.averageTime > 5) {
        recommendations.push(`"${hotspot.name}" is a performance hotspot (${hotspot.averageTime.toFixed(2)}ms avg)`);
      }
    });

    return recommendations;
  }

  /**
   * Enable or disable profiling
   */
  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    if (!enabled && this.currentSession) {
      this.endSession();
    }
  }

  /**
   * Check if profiling is enabled
   */
  public isProfilerEnabled(): boolean {
    return this.isEnabled;
  }

  /**
   * Create a scoped profiler for automatic measurement
   */
  public scope(name: string, category: string = 'general'): () => void {
    if (!this.isEnabled) return () => {};

    this.mark(name, category);
    return () => this.measure(name);
  }

  /**
   * Decorator for automatic method profiling
   */
  public profile(category: string = 'general') {
    return (target: any, propertyName: string, descriptor: PropertyDescriptor) => {
      if (!this.isEnabled) return descriptor;

      const method = descriptor.value;
      descriptor.value = function (...args: any[]) {
        const profiler = (this as any).profiler || globalProfiler;
        const markName = `${target.constructor.name}.${propertyName}`;
        
        profiler.mark(markName, category);
        const result = method.apply(this, args);
        profiler.measure(markName);
        
        return result;
      };
      
      return descriptor;
    };
  }
}

// Global profiler instance
export const globalProfiler = new PerformanceProfiler();

// Convenience functions
export const startProfiling = (id?: string) => globalProfiler.startSession(id);
export const stopProfiling = () => globalProfiler.endSession();
export const mark = (name: string, category?: string, metadata?: any) => 
  globalProfiler.mark(name, category, metadata);
export const measure = (name: string) => globalProfiler.measure(name);
export const recordFrame = (data: any) => globalProfiler.recordFrame(data);
export const profileScope = (name: string, category?: string) => 
  globalProfiler.scope(name, category);