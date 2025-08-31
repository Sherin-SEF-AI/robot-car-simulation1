/**
 * Load testing utilities for performance validation
 */

export interface LoadTestConfig {
  maxVehicles: number;
  maxEnvironmentObjects: number;
  testDuration: number; // in milliseconds
  targetFPS: number;
  memoryThreshold: number; // in MB
}

export interface LoadTestResult {
  averageFPS: number;
  minFPS: number;
  maxFPS: number;
  averageMemoryUsage: number;
  maxMemoryUsage: number;
  frameDrops: number;
  testDuration: number;
  vehicleCount: number;
  objectCount: number;
  passed: boolean;
  issues: string[];
}

export class LoadTester {
  private config: LoadTestConfig;
  private isRunning = false;
  private results: LoadTestResult[] = [];
  private performanceObserver?: PerformanceObserver;

  constructor(config: LoadTestConfig) {
    this.config = config;
  }

  /**
   * Run comprehensive load test
   */
  async runLoadTest(): Promise<LoadTestResult[]> {
    console.log('Starting load test...');
    this.results = [];

    // Test with increasing vehicle counts
    const vehicleCounts = [1, 5, 10, 20, 50, this.config.maxVehicles];
    
    for (const vehicleCount of vehicleCounts) {
      if (vehicleCount > this.config.maxVehicles) break;
      
      console.log(`Testing with ${vehicleCount} vehicles...`);
      const result = await this.runSingleTest(vehicleCount);
      this.results.push(result);
      
      // Stop if performance is too poor
      if (result.averageFPS < this.config.targetFPS * 0.5) {
        console.warn(`Performance too poor with ${vehicleCount} vehicles, stopping test`);
        break;
      }
      
      // Wait between tests
      await this.wait(2000);
    }

    return this.results;
  }

  /**
   * Run single load test scenario
   */
  private async runSingleTest(vehicleCount: number): Promise<LoadTestResult> {
    const startTime = performance.now();
    const fpsReadings: number[] = [];
    const memoryReadings: number[] = [];
    let frameDrops = 0;
    let lastFrameTime = startTime;

    // Setup performance monitoring
    const measurePerformance = () => {
      const currentTime = performance.now();
      const frameTime = currentTime - lastFrameTime;
      const fps = 1000 / frameTime;
      
      fpsReadings.push(fps);
      
      // Count frame drops (frames taking longer than 16.67ms for 60fps)
      if (frameTime > 16.67 * 1.5) {
        frameDrops++;
      }
      
      // Memory usage
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        memoryReadings.push(memory.usedJSHeapSize / 1024 / 1024); // Convert to MB
      }
      
      lastFrameTime = currentTime;
    };

    // Start monitoring
    this.isRunning = true;
    const monitoringInterval = setInterval(measurePerformance, 16); // ~60fps monitoring

    // Simulate load for test duration
    await this.simulateLoad(vehicleCount);
    await this.wait(this.config.testDuration);

    // Stop monitoring
    this.isRunning = false;
    clearInterval(monitoringInterval);

    const endTime = performance.now();
    const testDuration = endTime - startTime;

    // Calculate results
    const averageFPS = fpsReadings.reduce((a, b) => a + b, 0) / fpsReadings.length;
    const minFPS = Math.min(...fpsReadings);
    const maxFPS = Math.max(...fpsReadings);
    const averageMemoryUsage = memoryReadings.length > 0 
      ? memoryReadings.reduce((a, b) => a + b, 0) / memoryReadings.length 
      : 0;
    const maxMemoryUsage = memoryReadings.length > 0 ? Math.max(...memoryReadings) : 0;

    // Determine if test passed
    const issues: string[] = [];
    if (averageFPS < this.config.targetFPS) {
      issues.push(`Average FPS (${averageFPS.toFixed(1)}) below target (${this.config.targetFPS})`);
    }
    if (maxMemoryUsage > this.config.memoryThreshold) {
      issues.push(`Memory usage (${maxMemoryUsage.toFixed(1)}MB) exceeds threshold (${this.config.memoryThreshold}MB)`);
    }
    if (frameDrops > fpsReadings.length * 0.1) {
      issues.push(`Too many frame drops (${frameDrops})`);
    }

    return {
      averageFPS,
      minFPS,
      maxFPS,
      averageMemoryUsage,
      maxMemoryUsage,
      frameDrops,
      testDuration,
      vehicleCount,
      objectCount: this.config.maxEnvironmentObjects,
      passed: issues.length === 0,
      issues
    };
  }

  /**
   * Simulate load by creating vehicles and objects
   */
  private async simulateLoad(vehicleCount: number): Promise<void> {
    // This would integrate with the actual simulation engine
    // For now, we'll simulate the load with dummy operations
    
    const vehicles = [];
    for (let i = 0; i < vehicleCount; i++) {
      vehicles.push({
        id: `test-vehicle-${i}`,
        position: { x: Math.random() * 1000, y: 0, z: Math.random() * 1000 },
        velocity: { x: 0, y: 0, z: 0 },
        physics: {},
        sensors: []
      });
    }

    // Simulate physics calculations
    const physicsLoop = () => {
      if (!this.isRunning) return;
      
      vehicles.forEach(vehicle => {
        // Simulate physics updates
        vehicle.position.x += Math.random() * 2 - 1;
        vehicle.position.z += Math.random() * 2 - 1;
        
        // Simulate sensor updates
        for (let i = 0; i < 10; i++) {
          Math.random() * 100; // Simulate calculations
        }
      });
      
      requestAnimationFrame(physicsLoop);
    };
    
    physicsLoop();
  }

  /**
   * Wait for specified duration
   */
  private wait(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Generate load test report
   */
  generateReport(): string {
    if (this.results.length === 0) {
      return 'No load test results available';
    }

    let report = '# Load Test Report\n\n';
    report += `Test Configuration:\n`;
    report += `- Target FPS: ${this.config.targetFPS}\n`;
    report += `- Memory Threshold: ${this.config.memoryThreshold}MB\n`;
    report += `- Test Duration: ${this.config.testDuration}ms\n\n`;

    report += '## Results\n\n';
    report += '| Vehicles | Avg FPS | Min FPS | Max FPS | Avg Memory (MB) | Max Memory (MB) | Frame Drops | Status |\n';
    report += '|----------|---------|---------|---------|-----------------|-----------------|-------------|--------|\n';

    this.results.forEach(result => {
      report += `| ${result.vehicleCount} | ${result.averageFPS.toFixed(1)} | ${result.minFPS.toFixed(1)} | ${result.maxFPS.toFixed(1)} | ${result.averageMemoryUsage.toFixed(1)} | ${result.maxMemoryUsage.toFixed(1)} | ${result.frameDrops} | ${result.passed ? '✅' : '❌'} |\n`;
    });

    report += '\n## Issues Found\n\n';
    this.results.forEach((result, index) => {
      if (result.issues.length > 0) {
        report += `### Test ${index + 1} (${result.vehicleCount} vehicles)\n`;
        result.issues.forEach(issue => {
          report += `- ${issue}\n`;
        });
        report += '\n';
      }
    });

    return report;
  }
}

// Default load test configuration
export const defaultLoadTestConfig: LoadTestConfig = {
  maxVehicles: 50,
  maxEnvironmentObjects: 1000,
  testDuration: 30000, // 30 seconds
  targetFPS: 60,
  memoryThreshold: 512 // 512MB
};