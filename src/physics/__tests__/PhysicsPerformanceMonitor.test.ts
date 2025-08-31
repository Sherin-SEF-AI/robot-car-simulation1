import { Vector3 } from 'three';
import { PhysicsWorld } from '../PhysicsWorld';
import { PhysicsPerformanceMonitor } from '../PhysicsPerformanceMonitor';

describe('PhysicsPerformanceMonitor', () => {
  let physicsWorld: PhysicsWorld;
  let monitor: PhysicsPerformanceMonitor;

  beforeEach(() => {
    physicsWorld = new PhysicsWorld({
      gravity: new Vector3(0, -9.82, 0)
    });

    monitor = new PhysicsPerformanceMonitor(physicsWorld);
  });

  afterEach(() => {
    physicsWorld.dispose();
  });

  it('should initialize with default thresholds', () => {
    const thresholds = monitor.getThresholds();
    expect(thresholds.maxStepTime).toBe(16.67);
    expect(thresholds.maxBodyCount).toBe(1000);
    expect(thresholds.maxContactCount).toBe(500);
    expect(thresholds.targetFPS).toBe(60);
  });

  it('should generate performance report', () => {
    monitor.update();
    const report = monitor.generateReport();

    expect(report.timestamp).toBeGreaterThan(0);
    expect(report.metrics).toBeDefined();
    expect(report.fps).toBeGreaterThan(0);
    expect(typeof report.isPerformant).toBe('boolean');
    expect(Array.isArray(report.suggestions)).toBe(true);
  });

  it('should reset performance history', () => {
    for (let i = 0; i < 5; i++) {
      monitor.update();
    }

    let history = monitor.getHistory();
    expect(history.metrics.length).toBeGreaterThan(0);

    monitor.reset();
    history = monitor.getHistory();
    expect(history.metrics.length).toBe(0);
    expect(history.fps.length).toBe(0);
  });
});