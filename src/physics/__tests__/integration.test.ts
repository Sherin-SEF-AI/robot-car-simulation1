import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Vector3 } from 'three';
import { PhysicsWorld } from '../PhysicsWorld';
import { PhysicsDebugRenderer } from '../PhysicsDebugRenderer';
import { PhysicsPerformanceMonitor } from '../PhysicsPerformanceMonitor';

// Mock Three.js scene for testing
class MockScene extends THREE.Scene {
  constructor() {
    super();
  }
}

describe('Physics Integration Tests', () => {
  let physicsWorld: PhysicsWorld;
  let scene: THREE.Scene;
  let debugRenderer: PhysicsDebugRenderer;
  let performanceMonitor: PhysicsPerformanceMonitor;

  beforeEach(() => {
    physicsWorld = new PhysicsWorld({
      gravity: new Vector3(0, -9.82, 0),
      allowSleep: true
    });

    scene = new MockScene();
    debugRenderer = new PhysicsDebugRenderer(scene, physicsWorld);
    performanceMonitor = new PhysicsPerformanceMonitor(physicsWorld);
  });

  afterEach(() => {
    debugRenderer.dispose();
    physicsWorld.dispose();
  });

  describe('basic physics simulation', () => {
    it('should simulate falling box collision', (done) => {
      // Create ground
      const groundBody = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(10, 0.1, 10)),
        position: new CANNON.Vec3(0, 0, 0)
      });

      // Create falling box
      const boxBody = new CANNON.Body({
        mass: 1,
        shape: new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5)),
        position: new CANNON.Vec3(0, 5, 0)
      });

      physicsWorld.addBody(groundBody);
      physicsWorld.addBody(boxBody);

      // Track collision
      let collisionDetected = false;
      physicsWorld.onCollision((event) => {
        collisionDetected = true;
        expect(event.bodyA).toBeDefined();
        expect(event.bodyB).toBeDefined();
      });

      // Simulate until collision
      const maxSteps = 200;
      let steps = 0;
      
      const simulate = () => {
        physicsWorld.step(1/60);
        performanceMonitor.update();
        debugRenderer.update();
        steps++;

        if (collisionDetected) {
          expect(boxBody.position.y).toBeLessThan(5);
          expect(boxBody.position.y).toBeGreaterThan(0);
          done();
        } else if (steps < maxSteps) {
          setTimeout(simulate, 1);
        } else {
          done.fail('Collision not detected within expected time');
        }
      };

      simulate();
    });

    it('should handle multiple body interactions', () => {
      // Create multiple bodies
      const bodies: CANNON.Body[] = [];
      
      for (let i = 0; i < 5; i++) {
        const body = new CANNON.Body({
          mass: 1,
          shape: new CANNON.Sphere(0.5),
          position: new CANNON.Vec3(i * 2, 10, 0)
        });
        bodies.push(body);
        physicsWorld.addBody(body);
      }

      // Step simulation
      for (let i = 0; i < 100; i++) {
        physicsWorld.step(1/60);
        performanceMonitor.update();
      }

      // Verify bodies have moved
      bodies.forEach(body => {
        expect(body.position.y).toBeLessThan(10);
      });

      // Check performance metrics
      const metrics = physicsWorld.getPerformanceMetrics();
      expect(metrics.bodyCount).toBe(5);
    });
  });

  describe('material and collision properties', () => {
    it('should apply material properties correctly', () => {
      // Create materials
      const bouncyMaterial = physicsWorld.createMaterial({
        name: 'bouncy',
        friction: 0.1,
        restitution: 0.9
      });

      const roughMaterial = physicsWorld.createMaterial({
        name: 'rough',
        friction: 0.8,
        restitution: 0.1
      });

      // Create contact material
      const contactMaterial = physicsWorld.createContactMaterial(
        bouncyMaterial,
        roughMaterial,
        {
          friction: 0.4,
          restitution: 0.5
        }
      );

      expect(contactMaterial.friction).toBe(0.4);
      expect(contactMaterial.restitution).toBe(0.5);

      // Create bodies with materials
      const body1 = new CANNON.Body({
        mass: 1,
        shape: new CANNON.Sphere(0.5),
        material: bouncyMaterial,
        position: new CANNON.Vec3(0, 5, 0)
      });

      const body2 = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(5, 0.1, 5)),
        material: roughMaterial,
        position: new CANNON.Vec3(0, 0, 0)
      });

      physicsWorld.addBody(body1);
      physicsWorld.addBody(body2);

      // Simulate collision
      for (let i = 0; i < 200; i++) {
        physicsWorld.step(1/60);
      }

      // Body should have bounced due to restitution
      expect(body1.position.y).toBeGreaterThan(0.5);
    });
  });

  describe('performance monitoring integration', () => {
    it('should track performance during simulation', () => {
      // Add some bodies for realistic simulation
      for (let i = 0; i < 10; i++) {
        const body = new CANNON.Body({
          mass: 1,
          shape: new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5)),
          position: new CANNON.Vec3(
            (Math.random() - 0.5) * 10,
            5 + i,
            (Math.random() - 0.5) * 10
          )
        });
        physicsWorld.addBody(body);
      }

      // Run simulation with monitoring
      for (let i = 0; i < 50; i++) {
        physicsWorld.step(1/60);
        performanceMonitor.update();
        // Add small delay to ensure step time is measurable
        const start = performance.now();
        while (performance.now() - start < 0.1) { /* busy wait */ }
      }

      const report = performanceMonitor.generateReport();
      expect(report.metrics.bodyCount).toBe(10);
      expect(report.metrics.stepTime).toBeGreaterThanOrEqual(0);
      expect(report.fps).toBeGreaterThan(0);
    });
  });

  describe('debug rendering integration', () => {
    it('should update debug visualization', () => {
      physicsWorld.setDebugMode(true);

      // Add a body
      const body = new CANNON.Body({
        mass: 1,
        shape: new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5)),
        position: new CANNON.Vec3(0, 5, 0)
      });
      physicsWorld.addBody(body);

      // Update debug renderer
      debugRenderer.update();

      // Verify debug mode is active
      expect(physicsWorld.isDebugMode()).toBe(true);

      // Disable debug mode
      physicsWorld.setDebugMode(false);
      debugRenderer.update();
      expect(physicsWorld.isDebugMode()).toBe(false);
    });
  });
});