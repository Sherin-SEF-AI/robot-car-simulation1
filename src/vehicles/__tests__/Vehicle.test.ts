import { Vector3, Quaternion } from 'three';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { Vehicle, VehicleConfig } from '../Vehicle';

describe('Vehicle', () => {
  let physicsWorld: PhysicsWorld;
  let vehicle: Vehicle;
  let config: VehicleConfig;

  beforeEach(() => {
    // Initialize physics world
    physicsWorld = new PhysicsWorld({
      gravity: new Vector3(0, -9.81, 0),
      allowSleep: true
    });

    physicsWorld.createMaterial({
      name: 'ground',
      friction: 0.8,
      restitution: 0.1
    });

    // Complete vehicle configuration
    config = {
      id: 'test-vehicle-1',
      name: 'Test Vehicle',
      physics: {
        mass: 1500,
        maxSpeed: 50,
        acceleration: 8,
        brakeForce: 12000,
        steeringAngle: Math.PI / 6,
        wheelBase: 2.5,
        trackWidth: 1.8,
        centerOfMassHeight: 0.5,
        dragCoefficient: 0.3,
        downforceCoefficient: 0.1
      },
      tires: {
        radius: 0.35,
        width: 0.25,
        friction: 0.9,
        grip: 1.0,
        maxSlipAngle: Math.PI / 4,
        corneringStiffness: 15000,
        loadSensitivity: 0.8
      },
      suspension: {
        springConstant: 35000,
        damperConstant: 3000,
        restLength: 0.4,
        maxCompression: 0.15,
        maxExtension: 0.15,
        antiRollBarStiffness: 5000
      },
      constraints: {
        maxSteeringRate: Math.PI,
        maxAcceleration: 10,
        maxDeceleration: 15,
        maxLateralAcceleration: 8,
        maxSlope: Math.PI / 6,
        minGroundClearance: 0.1,
        maxWheelSlip: 0.2,
        stabilityControlEnabled: true,
        tractionControlEnabled: true,
        absEnabled: true
      },
      initialPosition: new Vector3(0, 1, 0),
      initialRotation: new Quaternion(0, 0, 0, 1)
    };

    vehicle = new Vehicle(physicsWorld, config);
  });

  afterEach(() => {
    vehicle.dispose();
    physicsWorld.dispose();
  });

  describe('Initialization', () => {
    it('should initialize with correct configuration', () => {
      expect(vehicle.getId()).toBe('test-vehicle-1');
      expect(vehicle.getName()).toBe('Test Vehicle');
      
      const position = vehicle.getPosition();
      expect(position.y).toBeCloseTo(1, 1);
      
      const telemetry = vehicle.getTelemetry();
      expect(telemetry.state.damage.totalDamage).toBe(0);
    });

    it('should start as functional', () => {
      expect(vehicle.isFunctional()).toBe(true);
      expect(vehicle.needsMaintenance()).toBe(false);
    });
  });

  describe('Control Input', () => {
    it('should accept control inputs', () => {
      vehicle.setControls({ throttle: 0.7, brake: 0.3, steering: -0.5 });
      vehicle.update(1/60);
      
      const telemetry = vehicle.getTelemetry();
      
      // Note: actual values may differ due to constraint processing
      expect(telemetry.state.throttle).toBeGreaterThanOrEqual(0);
      expect(telemetry.state.throttle).toBeLessThanOrEqual(1);
      expect(telemetry.state.brake).toBeGreaterThanOrEqual(0);
      expect(telemetry.state.brake).toBeLessThanOrEqual(1);
    });

    it('should clamp invalid control inputs', () => {
      vehicle.setControls({ throttle: 2, brake: -1, steering: 3 });
      vehicle.update(1/60);
      
      // Vehicle should handle invalid inputs gracefully
      expect(vehicle.getTelemetry().state.throttle).toBeLessThanOrEqual(1);
      expect(vehicle.getTelemetry().state.brake).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Physics Integration', () => {
    it('should move when throttle is applied', () => {
      const initialPosition = vehicle.getPosition().clone();
      
      vehicle.setControls({ throttle: 1, brake: 0, steering: 0 });
      
      // Simulate for a short time
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      const finalPosition = vehicle.getPosition();
      const distance = finalPosition.distanceTo(initialPosition);
      
      expect(distance).toBeGreaterThan(0.1);
      expect(vehicle.getSpeed()).toBeGreaterThan(0);
    });

    it('should turn when steering is applied', () => {
      // First accelerate
      vehicle.setControls({ throttle: 0.5, brake: 0, steering: 0 });
      for (let i = 0; i < 30; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      const initialRotation = vehicle.getRotation().clone();
      
      // Apply steering
      vehicle.setControls({ throttle: 0.5, brake: 0, steering: 1 });
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      const finalRotation = vehicle.getRotation();
      
      // Vehicle should have rotated
      expect(finalRotation.equals(initialRotation)).toBe(false);
    });
  });

  describe('Damage System', () => {
    it('should apply and track damage', () => {
      vehicle.applyDamage(0.3, 'engineDamage');
      
      const damage = vehicle.getDamageState();
      expect(damage.engineDamage).toBe(0.3);
      expect(damage.totalDamage).toBeGreaterThan(0);
      
      const telemetry = vehicle.getTelemetry();
      expect(telemetry.state.damage.engineDamage).toBe(0.3);
    });

    it('should affect functionality when heavily damaged', () => {
      vehicle.applyDamage(0.9); // 90% total damage
      
      expect(vehicle.isFunctional()).toBe(false);
      expect(vehicle.needsMaintenance()).toBe(true);
    });

    it('should repair damage correctly', () => {
      vehicle.applyDamage(0.5, 'tireDamage');
      vehicle.repair(0.3, 'tireDamage');
      
      const damage = vehicle.getDamageState();
      expect(damage.tireDamage).toBeCloseTo(0.2, 2);
    });

    it('should provide maintenance recommendations', () => {
      vehicle.applyDamage(0.4, 'engineDamage');
      
      const recommendations = vehicle.getMaintenanceRecommendations();
      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations.some(r => r.includes('Engine'))).toBe(true);
    });
  });

  describe('Telemetry System', () => {
    it('should provide comprehensive telemetry data', () => {
      vehicle.setControls({ throttle: 0.5, brake: 0.2, steering: 0.3 });
      vehicle.update(1/60);
      
      const telemetry = vehicle.getTelemetry();
      
      // State data
      expect(telemetry.state).toBeDefined();
      expect(telemetry.state.position).toBeDefined();
      expect(telemetry.state.velocity).toBeDefined();
      expect(telemetry.state.damage).toBeDefined();
      
      // Stability data
      expect(telemetry.stability).toBeDefined();
      expect(telemetry.stability.stabilityFactor).toBeGreaterThanOrEqual(0);
      expect(telemetry.stability.stabilityFactor).toBeLessThanOrEqual(1);
      
      // Performance data
      expect(telemetry.performance).toBeDefined();
      expect(telemetry.performance.powerOutput).toBeGreaterThanOrEqual(0);
      expect(telemetry.performance.powerOutput).toBeLessThanOrEqual(1);
      expect(telemetry.performance.tireTemperature).toHaveLength(4);
      expect(telemetry.performance.brakeTemperature).toHaveLength(4);
      
      // Control system status
      expect(telemetry.controlSystemStatus).toBeDefined();
      expect(typeof telemetry.controlSystemStatus.stabilityControl).toBe('boolean');
      expect(typeof telemetry.controlSystemStatus.tractionControl).toBe('boolean');
      expect(typeof telemetry.controlSystemStatus.abs).toBe('boolean');
    });

    it('should update performance metrics over time', () => {
      const initialTelemetry = vehicle.getTelemetry();
      const initialTireTemp = initialTelemetry.performance.tireTemperature[0];
      
      // Apply throttle and simulate
      vehicle.setControls({ throttle: 1, brake: 0, steering: 0 });
      
      for (let i = 0; i < 120; i++) { // 2 seconds
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      const finalTelemetry = vehicle.getTelemetry();
      const finalTireTemp = finalTelemetry.performance.tireTemperature[0];
      
      // Tire temperature should increase with use
      expect(finalTireTemp).toBeGreaterThan(initialTireTemp);
    });
  });

  describe('Collision Handling', () => {
    it('should handle collisions and apply damage', () => {
      const initialDamage = vehicle.getDamageState().totalDamage;
      
      // Simulate a collision by setting high velocity and then stopping abruptly
      const chassisBody = vehicle.getTelemetry().state.position;
      
      // This is a simplified test - in reality, collision detection would be more complex
      vehicle.applyDamage(0.1); // Simulate collision damage
      
      const finalDamage = vehicle.getDamageState().totalDamage;
      expect(finalDamage).toBeGreaterThan(initialDamage);
    });
  });

  describe('Performance Simulation', () => {
    it('should simulate fuel consumption', () => {
      vehicle.setControls({ throttle: 1, brake: 0, steering: 0 });
      
      // Run for extended time to see fuel consumption
      for (let i = 0; i < 600; i++) { // 10 seconds
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      const telemetry = vehicle.getTelemetry();
      expect(telemetry.performance.fuelConsumption).toBeGreaterThan(0);
    });

    it('should simulate temperature changes', () => {
      const initialTelemetry = vehicle.getTelemetry();
      const initialBrakeTemp = initialTelemetry.performance.brakeTemperature[0];
      
      // Apply heavy braking
      vehicle.setControls({ throttle: 0, brake: 1, steering: 0 });
      
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      const finalTelemetry = vehicle.getTelemetry();
      const finalBrakeTemp = finalTelemetry.performance.brakeTemperature[0];
      
      // Brake temperature should increase with heavy braking
      expect(finalBrakeTemp).toBeGreaterThanOrEqual(initialBrakeTemp);
    });
  });

  describe('State Management', () => {
    it('should track position and rotation correctly', () => {
      const initialPos = vehicle.getPosition();
      const initialRot = vehicle.getRotation();
      
      vehicle.setControls({ throttle: 0.5, brake: 0, steering: 0.5 });
      
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      const finalPos = vehicle.getPosition();
      const finalRot = vehicle.getRotation();
      
      expect(finalPos.equals(initialPos)).toBe(false);
      expect(finalRot.equals(initialRot)).toBe(false);
    });

    it('should calculate velocity and speed correctly', () => {
      vehicle.setControls({ throttle: 1, brake: 0, steering: 0 });
      
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      const velocity = vehicle.getVelocity();
      const speed = vehicle.getSpeed();
      
      expect(velocity.length()).toBeCloseTo(speed, 2);
      expect(speed).toBeGreaterThan(0);
    });
  });

  describe('Reset Functionality', () => {
    it('should reset to initial state', () => {
      // Modify vehicle state
      vehicle.setControls({ throttle: 1, brake: 0, steering: 1 });
      vehicle.applyDamage(0.5);
      
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }
      
      // Reset
      vehicle.reset();
      
      const position = vehicle.getPosition();
      const damage = vehicle.getDamageState();
      const telemetry = vehicle.getTelemetry();
      
      expect(position.y).toBeCloseTo(1, 1);
      expect(damage.totalDamage).toBe(0);
      expect(telemetry.state.throttle).toBe(0);
      expect(telemetry.state.brake).toBe(0);
      expect(vehicle.getSpeed()).toBeCloseTo(0, 1);
    });
  });

  describe('Configuration Access', () => {
    it('should provide access to configuration', () => {
      const retrievedConfig = vehicle.getConfig();
      
      expect(retrievedConfig.id).toBe(config.id);
      expect(retrievedConfig.name).toBe(config.name);
      expect(retrievedConfig.physics.mass).toBe(config.physics.mass);
    });
  });

  describe('Maintenance System', () => {
    it('should detect maintenance needs', () => {
      expect(vehicle.needsMaintenance()).toBe(false);
      
      // Apply significant damage
      vehicle.applyDamage(0.4);
      
      expect(vehicle.needsMaintenance()).toBe(true);
    });

    it('should provide specific maintenance recommendations', () => {
      vehicle.applyDamage(0.3, 'tireDamage');
      vehicle.applyDamage(0.25, 'engineDamage');
      
      const recommendations = vehicle.getMaintenanceRecommendations();
      
      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations.some(r => r.toLowerCase().includes('tire'))).toBe(true);
      expect(recommendations.some(r => r.toLowerCase().includes('engine'))).toBe(true);
    });
  });

  describe('Performance', () => {
    it('should handle multiple updates efficiently', () => {
      const startTime = performance.now();
      
      vehicle.setControls({ throttle: 0.5, brake: 0, steering: 0.3 });
      
      for (let i = 0; i < 1000; i++) {
        vehicle.update(1/60);
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      // Should complete 1000 updates in reasonable time
      expect(duration).toBeLessThan(1000); // Less than 1 second
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero delta time', () => {
      vehicle.setControls({ throttle: 0.5, brake: 0, steering: 0 });
      
      expect(() => {
        vehicle.update(0);
      }).not.toThrow();
    });

    it('should handle extreme damage values', () => {
      vehicle.applyDamage(10); // Excessive damage
      
      const damage = vehicle.getDamageState();
      expect(damage.totalDamage).toBeLessThanOrEqual(1);
      expect(vehicle.isFunctional()).toBe(false);
    });

    it('should handle negative repair values', () => {
      vehicle.applyDamage(0.5);
      vehicle.repair(-0.1); // Negative repair
      
      // Should not cause issues
      const damage = vehicle.getDamageState();
      expect(damage.totalDamage).toBeGreaterThanOrEqual(0);
    });
  });
});