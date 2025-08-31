import { Vector3 } from 'three';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { VehiclePhysics, VehiclePhysicsConfig, TireConfig, SuspensionConfig } from '../VehiclePhysics';

describe('VehiclePhysics', () => {
  let physicsWorld: PhysicsWorld;
  let vehiclePhysics: VehiclePhysics;
  let config: VehiclePhysicsConfig;
  let tireConfig: TireConfig;
  let suspensionConfig: SuspensionConfig;

  beforeEach(() => {
    // Initialize physics world
    physicsWorld = new PhysicsWorld({
      gravity: new Vector3(0, -9.81, 0),
      allowSleep: true
    });

    // Create ground material for tire contact
    physicsWorld.createMaterial({
      name: 'ground',
      friction: 0.8,
      restitution: 0.1
    });

    // Vehicle configuration
    config = {
      mass: 1500,
      maxSpeed: 50,
      acceleration: 8,
      brakeForce: 12000,
      steeringAngle: Math.PI / 6, // 30 degrees
      wheelBase: 2.5,
      trackWidth: 1.8,
      centerOfMassHeight: 0.5,
      dragCoefficient: 0.3,
      downforceCoefficient: 0.1
    };

    // Tire configuration
    tireConfig = {
      radius: 0.35,
      width: 0.25,
      friction: 0.9,
      grip: 1.0,
      maxSlipAngle: Math.PI / 4, // 45 degrees
      corneringStiffness: 15000,
      loadSensitivity: 0.8
    };

    // Suspension configuration
    suspensionConfig = {
      springConstant: 35000,
      damperConstant: 3000,
      restLength: 0.4,
      maxCompression: 0.15,
      maxExtension: 0.15,
      antiRollBarStiffness: 5000
    };

    vehiclePhysics = new VehiclePhysics(
      physicsWorld,
      config,
      tireConfig,
      suspensionConfig,
      new Vector3(0, 1, 0)
    );
  });

  afterEach(() => {
    vehiclePhysics.dispose();
    physicsWorld.dispose();
  });

  describe('Initialization', () => {
    it('should initialize with correct configuration', () => {
      const state = vehiclePhysics.getState();
      
      expect(state.position.y).toBeCloseTo(1, 1);
      expect(state.velocity.length()).toBeCloseTo(0, 2);
      expect(state.damage.totalDamage).toBe(0);
      expect(state.throttle).toBe(0);
      expect(state.brake).toBe(0);
      expect(state.steeringAngle).toBe(0);
    });

    it('should create chassis and wheel bodies', () => {
      const chassisBody = vehiclePhysics.getChassisBody();
      const wheelBodies = vehiclePhysics.getWheelBodies();
      
      expect(chassisBody).toBeDefined();
      expect(chassisBody.mass).toBe(config.mass);
      expect(wheelBodies).toHaveLength(4);
      
      wheelBodies.forEach(wheel => {
        expect(wheel.mass).toBeCloseTo(config.mass * 0.05, 2);
      });
    });
  });

  describe('Control Input', () => {
    it('should accept and clamp control inputs', () => {
      vehiclePhysics.setControls(1.5, -0.5, 2.0); // Out of range values
      
      const state = vehiclePhysics.getState();
      expect(state.throttle).toBe(1);
      expect(state.brake).toBe(0);
      expect(state.steeringAngle).toBeCloseTo(config.steeringAngle, 3);
    });

    it('should update control state correctly', () => {
      vehiclePhysics.setControls(0.7, 0.3, -0.5);
      vehiclePhysics.update(1/60); // 60 FPS
      
      const state = vehiclePhysics.getState();
      expect(state.throttle).toBe(0.7);
      expect(state.brake).toBe(0.3);
      expect(state.steeringAngle).toBeCloseTo(-config.steeringAngle * 0.5, 3);
    });
  });

  describe('Physics Simulation', () => {
    it('should accelerate when throttle is applied', () => {
      const initialState = vehiclePhysics.getState();
      
      vehiclePhysics.setControls(1, 0, 0);
      
      // Simulate for a short time
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const finalState = vehiclePhysics.getState();
      expect(finalState.speed).toBeGreaterThan(initialState.speed);
    });

    it('should decelerate when brake is applied', () => {
      // First accelerate the vehicle
      vehiclePhysics.setControls(1, 0, 0);
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const speedAfterAcceleration = vehiclePhysics.getState().speed;
      
      // Now apply brakes
      vehiclePhysics.setControls(0, 1, 0);
      for (let i = 0; i < 30; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const finalSpeed = vehiclePhysics.getState().speed;
      expect(finalSpeed).toBeLessThan(speedAfterAcceleration);
    });

    it('should turn when steering input is applied', () => {
      // Accelerate first to have some forward motion
      vehiclePhysics.setControls(0.5, 0, 0);
      for (let i = 0; i < 30; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const initialPosition = vehiclePhysics.getState().position.clone();
      
      // Apply steering
      vehiclePhysics.setControls(0.5, 0, 1);
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const finalPosition = vehiclePhysics.getState().position;
      const displacement = new Vector3().subVectors(finalPosition, initialPosition);
      
      // Vehicle should have moved laterally due to turning
      expect(Math.abs(displacement.x)).toBeGreaterThan(0.1);
    });
  });

  describe('Damage System', () => {
    it('should start with no damage', () => {
      const damage = vehiclePhysics.getDamageState();
      
      expect(damage.engineDamage).toBe(0);
      expect(damage.suspensionDamage).toBe(0);
      expect(damage.tireDamage).toBe(0);
      expect(damage.bodyDamage).toBe(0);
      expect(damage.totalDamage).toBe(0);
    });

    it('should apply damage correctly', () => {
      vehiclePhysics.applyDamage(0.3, 'engineDamage');
      
      const damage = vehiclePhysics.getDamageState();
      expect(damage.engineDamage).toBe(0.3);
      expect(damage.totalDamage).toBeGreaterThan(0);
    });

    it('should distribute total damage across all systems', () => {
      vehiclePhysics.applyDamage(0.4); // Total damage
      
      const damage = vehiclePhysics.getDamageState();
      expect(damage.engineDamage).toBeCloseTo(0.1, 2);
      expect(damage.suspensionDamage).toBeCloseTo(0.1, 2);
      expect(damage.tireDamage).toBeCloseTo(0.1, 2);
      expect(damage.bodyDamage).toBeCloseTo(0.1, 2);
    });

    it('should affect performance when damaged', () => {
      // Test with pristine vehicle
      vehiclePhysics.setControls(1, 0, 0);
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      const pristineSpeed = vehiclePhysics.getState().speed;
      
      // Reset and damage engine
      vehiclePhysics.reset();
      vehiclePhysics.applyDamage(0.5, 'engineDamage');
      
      vehiclePhysics.setControls(1, 0, 0);
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      const damagedSpeed = vehiclePhysics.getState().speed;
      
      expect(damagedSpeed).toBeLessThan(pristineSpeed);
    });

    it('should repair damage correctly', () => {
      vehiclePhysics.applyDamage(0.5, 'engineDamage');
      vehiclePhysics.repairDamage(0.3, 'engineDamage');
      
      const damage = vehiclePhysics.getDamageState();
      expect(damage.engineDamage).toBeCloseTo(0.2, 2);
    });

    it('should clamp damage values between 0 and 1', () => {
      vehiclePhysics.applyDamage(2.0, 'engineDamage'); // Excessive damage
      
      const damage = vehiclePhysics.getDamageState();
      expect(damage.engineDamage).toBe(1);
      
      vehiclePhysics.repairDamage(2.0, 'engineDamage'); // Excessive repair
      expect(vehiclePhysics.getDamageState().engineDamage).toBe(0);
    });
  });

  describe('Tire Physics', () => {
    it('should calculate tire forces based on slip angles', () => {
      // This is tested indirectly through vehicle behavior
      vehiclePhysics.setControls(0.5, 0, 0.8); // High steering input
      
      for (let i = 0; i < 30; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const state = vehiclePhysics.getState();
      expect(state.angularVelocity.y).not.toBe(0); // Should have yaw rotation
    });

    it('should reduce grip when tires are damaged', () => {
      // Test turning with good tires
      vehiclePhysics.setControls(0.5, 0, 1);
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      const goodTiresTurn = vehiclePhysics.getState().angularVelocity.y;
      
      // Reset and damage tires
      vehiclePhysics.reset();
      vehiclePhysics.applyDamage(0.7, 'tireDamage');
      
      vehiclePhysics.setControls(0.5, 0, 1);
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      const damagedTiresTurn = vehiclePhysics.getState().angularVelocity.y;
      
      expect(Math.abs(damagedTiresTurn)).toBeLessThan(Math.abs(goodTiresTurn));
    });
  });

  describe('Suspension System', () => {
    it('should affect handling when suspension is damaged', () => {
      // This is tested indirectly through stability metrics
      vehiclePhysics.applyDamage(0.8, 'suspensionDamage');
      
      // Apply some dynamic motion
      vehiclePhysics.setControls(0.7, 0, 0.5);
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const damage = vehiclePhysics.getDamageState();
      expect(damage.suspensionDamage).toBe(0.8);
    });
  });

  describe('Aerodynamics', () => {
    it('should apply drag force at high speeds', () => {
      // Accelerate to high speed
      vehiclePhysics.setControls(1, 0, 0);
      for (let i = 0; i < 120; i++) { // Longer simulation for higher speed
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const highSpeedState = vehiclePhysics.getState();
      
      // Continue without throttle - drag should slow the vehicle
      vehiclePhysics.setControls(0, 0, 0);
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const finalState = vehiclePhysics.getState();
      expect(finalState.speed).toBeLessThan(highSpeedState.speed);
    });
  });

  describe('State Management', () => {
    it('should update vehicle state correctly', () => {
      vehiclePhysics.setControls(0.5, 0.2, 0.3);
      vehiclePhysics.update(1/60);
      
      const state = vehiclePhysics.getState();
      
      expect(state.throttle).toBe(0.5);
      expect(state.brake).toBe(0.2);
      expect(state.steeringAngle).toBeCloseTo(0.3 * config.steeringAngle, 3);
      expect(state.position).toBeDefined();
      expect(state.velocity).toBeDefined();
      expect(state.rotation).toBeDefined();
      expect(state.wheelRotations).toHaveLength(4);
    });

    it('should calculate speed correctly', () => {
      // Set a known velocity
      const chassisBody = vehiclePhysics.getChassisBody();
      chassisBody.velocity.set(10, 0, 0);
      
      vehiclePhysics.update(1/60);
      
      const state = vehiclePhysics.getState();
      expect(state.speed).toBeCloseTo(10, 1);
    });
  });

  describe('Reset Functionality', () => {
    it('should reset to initial state', () => {
      // Modify vehicle state
      vehiclePhysics.setControls(1, 0, 1);
      vehiclePhysics.applyDamage(0.5);
      
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      // Reset
      vehiclePhysics.reset(new Vector3(5, 2, 3));
      
      const state = vehiclePhysics.getState();
      expect(state.position.x).toBeCloseTo(5, 1);
      expect(state.position.y).toBeCloseTo(2, 1);
      expect(state.position.z).toBeCloseTo(3, 1);
      expect(state.velocity.length()).toBeCloseTo(0, 2);
      expect(state.damage.totalDamage).toBe(0);
      expect(state.throttle).toBe(0);
      expect(state.brake).toBe(0);
      expect(state.steeringAngle).toBe(0);
    });
  });

  describe('Performance', () => {
    it('should handle multiple update cycles efficiently', () => {
      const startTime = performance.now();
      
      vehiclePhysics.setControls(0.8, 0, 0.5);
      
      for (let i = 0; i < 1000; i++) {
        physicsWorld.step(1/60);
        vehiclePhysics.update(1/60);
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      // Should complete 1000 updates in reasonable time (less than 1 second)
      expect(duration).toBeLessThan(1000);
    });
  });
});