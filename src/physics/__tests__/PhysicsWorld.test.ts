import * as CANNON from 'cannon-es';
import { Vector3 } from 'three';
import { PhysicsWorld, PhysicsConfig, MaterialConfig } from '../PhysicsWorld';

describe('PhysicsWorld', () => {
  let physicsWorld: PhysicsWorld;

  beforeEach(() => {
    const config: PhysicsConfig = {
      gravity: new Vector3(0, -9.82, 0),
      allowSleep: true
    };
    physicsWorld = new PhysicsWorld(config);
  });

  afterEach(() => {
    physicsWorld.dispose();
  });

  it('should initialize with correct gravity', () => {
    const world = physicsWorld.getWorld();
    expect(world.gravity.x).toBe(0);
    expect(world.gravity.y).toBe(-9.82);
    expect(world.gravity.z).toBe(0);
  });

  it('should create materials', () => {
    const materialConfig: MaterialConfig = {
      name: 'test-material',
      friction: 0.5,
      restitution: 0.3
    };

    const material = physicsWorld.createMaterial(materialConfig);
    
    expect(material.name).toBe('test-material');
    expect(material.friction).toBe(0.5);
    expect(material.restitution).toBe(0.3);
  });

  it('should add and remove bodies', () => {
    const body = new CANNON.Body({ mass: 1 });
    const world = physicsWorld.getWorld();

    expect(world.bodies.length).toBe(0);

    physicsWorld.addBody(body);
    expect(world.bodies.length).toBe(1);

    physicsWorld.removeBody(body);
    expect(world.bodies.length).toBe(0);
  });

  it('should track performance metrics', () => {
    physicsWorld.step(1/60);
    const metrics = physicsWorld.getPerformanceMetrics();

    expect(metrics.stepTime).toBeGreaterThanOrEqual(0);
    expect(metrics.bodyCount).toBe(0);
    expect(metrics.contactCount).toBe(0);
    expect(metrics.constraintCount).toBe(0);
  });
});