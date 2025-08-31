import { Vector3, Quaternion } from 'three';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { Vehicle, VehicleConfig } from '../Vehicle';

describe('Vehicle System Integration', () => {
  let physicsWorld: PhysicsWorld;
  let vehicles: Vehicle[] = [];

  beforeEach(() => {
    physicsWorld = new PhysicsWorld({
      gravity: new Vector3(0, -9.81, 0),
      allowSleep: true
    });

    // Create ground material
    physicsWorld.createMaterial({
      name: 'ground',
      friction: 0.8,
      restitution: 0.1
    });

    vehicles = [];
  });

  afterEach(() => {
    vehicles.forEach(vehicle => vehicle.dispose());
    physicsWorld.dispose();
  });

  const createTestVehicle = (id: string, position: Vector3): Vehicle => {
    const config: VehicleConfig = {
      id,
      name: `Test Vehicle ${id}`,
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
      initialPosition: position
    };

    return new Vehicle(physicsWorld, config);
  };

  describe('Single Vehicle Scenarios', () => {
    it('should handle complete driving scenario', () => {
      const vehicle = createTestVehicle('scenario-1', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      // Scenario: Accelerate, turn, brake, reverse
      const scenario = [
        { throttle: 1, brake: 0, steering: 0, duration: 60 }, // Accelerate
        { throttle: 0.5, brake: 0, steering: 0.8, duration: 90 }, // Turn while moving
        { throttle: 0, brake: 1, steering: 0, duration: 60 }, // Brake to stop
        { throttle: -0.5, brake: 0, steering: 0, duration: 30 } // Reverse (simplified)
      ];

      let totalFrames = 0;
      for (const phase of scenario) {
        vehicle.setControls({
          throttle: Math.max(0, phase.throttle),
          brake: phase.brake,
          steering: phase.steering
        });

        for (let i = 0; i < phase.duration; i++) {
          physicsWorld.step(1/60);
          vehicle.update(1/60);
          totalFrames++;
        }
      }

      // Verify vehicle completed the scenario
      expect(totalFrames).toBe(240); // 4 seconds at 60 FPS
      expect(vehicle.isFunctional()).toBe(true);

      const telemetry = vehicle.getTelemetry();
      expect(telemetry.state.position).toBeDefined();
      expect(telemetry.performance.tireTemperature.every(temp => temp >= 25)).toBe(true);
    });

    it('should handle aggressive driving with stability control', () => {
      const vehicle = createTestVehicle('aggressive-1', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      // Aggressive driving: rapid acceleration and sharp turns
      vehicle.setControls({ throttle: 1, brake: 0, steering: 0 });

      // Accelerate to speed
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }

      // Sharp turn at speed
      vehicle.setControls({ throttle: 0.8, brake: 0, steering: 1 });

      let stabilityActivated = false;
      for (let i = 0; i < 120; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);

        const telemetry = vehicle.getTelemetry();
        if (telemetry.controlSystemStatus.stabilityControl) {
          stabilityActivated = true;
        }
      }

      // Stability control should have activated during aggressive maneuver
      const violations = vehicle.getTelemetry().violations;
      expect(stabilityActivated || violations.length > 0).toBe(true);
      expect(vehicle.isFunctional()).toBe(true);
    });

    it('should simulate realistic damage accumulation', () => {
      const vehicle = createTestVehicle('damage-test', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      const initialDamage = vehicle.getDamageState().totalDamage;

      // Simulate multiple collision events
      for (let collision = 0; collision < 5; collision++) {
        vehicle.applyDamage(0.1 + Math.random() * 0.1); // Random damage 10-20%

        // Drive between collisions
        vehicle.setControls({ throttle: 0.7, brake: 0, steering: 0.3 });
        for (let i = 0; i < 60; i++) {
          physicsWorld.step(1/60);
          vehicle.update(1/60);
        }
      }

      const finalDamage = vehicle.getDamageState().totalDamage;
      expect(finalDamage).toBeGreaterThan(initialDamage);

      // Check maintenance recommendations
      const recommendations = vehicle.getMaintenanceRecommendations();
      if (finalDamage > 0.3) {
        expect(recommendations.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Multi-Vehicle Scenarios', () => {
    it('should handle multiple vehicles simultaneously', () => {
      const vehicle1 = createTestVehicle('multi-1', new Vector3(-5, 1, 0));
      const vehicle2 = createTestVehicle('multi-2', new Vector3(5, 1, 0));
      vehicles.push(vehicle1, vehicle2);

      // Different driving patterns
      vehicle1.setControls({ throttle: 0.8, brake: 0, steering: 0.3 });
      vehicle2.setControls({ throttle: 0.6, brake: 0, steering: -0.5 });

      // Simulate both vehicles
      for (let i = 0; i < 120; i++) {
        physicsWorld.step(1/60);
        vehicle1.update(1/60);
        vehicle2.update(1/60);
      }

      // Both vehicles should be functional and have moved
      expect(vehicle1.isFunctional()).toBe(true);
      expect(vehicle2.isFunctional()).toBe(true);
      expect(vehicle1.getSpeed()).toBeGreaterThan(0);
      expect(vehicle2.getSpeed()).toBeGreaterThan(0);

      // Vehicles should be in different positions
      const pos1 = vehicle1.getPosition();
      const pos2 = vehicle2.getPosition();
      expect(pos1.distanceTo(pos2)).toBeGreaterThan(5);
    });

    it('should maintain performance with multiple vehicles', () => {
      // Create multiple vehicles
      for (let i = 0; i < 5; i++) {
        const vehicle = createTestVehicle(`perf-${i}`, new Vector3(i * 10, 1, 0));
        vehicles.push(vehicle);
      }

      const startTime = performance.now();

      // Simulate all vehicles for 2 seconds
      for (let frame = 0; frame < 120; frame++) {
        physicsWorld.step(1/60);

        vehicles.forEach((vehicle, index) => {
          vehicle.setControls({
            throttle: 0.5 + (index * 0.1),
            brake: 0,
            steering: Math.sin(frame * 0.1 + index) * 0.5
          });
          vehicle.update(1/60);
        });
      }

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Should handle 5 vehicles for 2 seconds efficiently
      expect(duration).toBeLessThan(2000); // Less than 2 seconds real time
      expect(vehicles.every(v => v.isFunctional())).toBe(true);
    });
  });

  describe('Physics Integration', () => {
    it('should maintain physics consistency over time', () => {
      const vehicle = createTestVehicle('physics-test', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      // Apply constant throttle
      vehicle.setControls({ throttle: 0.5, brake: 0, steering: 0 });

      const positions: Vector3[] = [];
      const velocities: Vector3[] = [];

      // Record state over time
      for (let i = 0; i < 300; i++) { // 5 seconds
        physicsWorld.step(1/60);
        vehicle.update(1/60);

        if (i % 30 === 0) { // Every 0.5 seconds
          positions.push(vehicle.getPosition().clone());
          velocities.push(vehicle.getVelocity().clone());
        }
      }

      // Verify consistent forward motion
      for (let i = 1; i < positions.length; i++) {
        const distance = positions[i].distanceTo(positions[i-1]);
        expect(distance).toBeGreaterThan(0); // Should keep moving forward
      }

      // Velocity should stabilize (not keep increasing indefinitely)
      const finalVelocity = velocities[velocities.length - 1].length();
      const midVelocity = velocities[Math.floor(velocities.length / 2)].length();
      expect(Math.abs(finalVelocity - midVelocity)).toBeLessThan(5); // Should not vary too much
    });

    it('should handle physics edge cases', () => {
      const vehicle = createTestVehicle('edge-case', new Vector3(0, 10, 0)); // Start high up
      vehicles.push(vehicle);

      // Let vehicle fall and settle
      for (let i = 0; i < 180; i++) { // 3 seconds
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }

      // Vehicle should have settled on ground
      const finalPosition = vehicle.getPosition();
      expect(finalPosition.y).toBeLessThan(5); // Should have fallen
      expect(finalPosition.y).toBeGreaterThan(0); // But not below ground

      // Should still be functional after fall
      expect(vehicle.isFunctional()).toBe(true);
    });
  });

  describe('Constraint System Integration', () => {
    it('should coordinate physics and constraints properly', () => {
      const vehicle = createTestVehicle('constraint-test', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      // Test rapid steering changes
      const steeringInputs = [1, -1, 1, -1, 0];
      
      for (const steering of steeringInputs) {
        vehicle.setControls({ throttle: 0.5, brake: 0, steering });

        for (let i = 0; i < 30; i++) {
          physicsWorld.step(1/60);
          vehicle.update(1/60);
        }
      }

      // Vehicle should remain stable despite rapid input changes
      expect(vehicle.isFunctional()).toBe(true);
      
      const telemetry = vehicle.getTelemetry();
      expect(telemetry.stability.stabilityFactor).toBeGreaterThan(0);
    });

    it('should handle constraint violations gracefully', () => {
      const vehicle = createTestVehicle('violation-test', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      // Force constraint violations with extreme inputs
      vehicle.setControls({ throttle: 1, brake: 1, steering: 1 }); // Conflicting inputs

      for (let i = 0; i < 120; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }

      // System should handle conflicting inputs without crashing
      expect(vehicle.isFunctional()).toBe(true);
      
      const telemetry = vehicle.getTelemetry();
      expect(telemetry.violations).toBeDefined();
    });
  });

  describe('Telemetry Integration', () => {
    it('should provide consistent telemetry across all systems', () => {
      const vehicle = createTestVehicle('telemetry-test', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      // Drive with varying inputs
      const inputs = [
        { throttle: 1, brake: 0, steering: 0 },
        { throttle: 0.5, brake: 0, steering: 0.8 },
        { throttle: 0, brake: 0.8, steering: 0 },
        { throttle: 0.3, brake: 0, steering: -0.5 }
      ];

      for (const input of inputs) {
        vehicle.setControls(input);

        for (let i = 0; i < 60; i++) {
          physicsWorld.step(1/60);
          vehicle.update(1/60);

          const telemetry = vehicle.getTelemetry();
          
          // Verify telemetry consistency
          expect(telemetry.state.speed).toBeGreaterThanOrEqual(0);
          expect(telemetry.stability.stabilityFactor).toBeGreaterThanOrEqual(0);
          expect(telemetry.stability.stabilityFactor).toBeLessThanOrEqual(1);
          expect(telemetry.performance.powerOutput).toBeGreaterThanOrEqual(0);
          expect(telemetry.performance.powerOutput).toBeLessThanOrEqual(1);
          
          // Temperature values should be reasonable
          telemetry.performance.tireTemperature.forEach(temp => {
            expect(temp).toBeGreaterThanOrEqual(0);
            expect(temp).toBeLessThan(200); // Reasonable max temperature
          });
        }
      }
    });
  });

  describe('System Stress Tests', () => {
    it('should handle extended simulation periods', () => {
      const vehicle = createTestVehicle('stress-test', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      // Run for 10 seconds of simulation time
      vehicle.setControls({ throttle: 0.7, brake: 0, steering: 0.2 });

      for (let i = 0; i < 600; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);

        // Periodically check system health
        if (i % 60 === 0) {
          expect(vehicle.isFunctional()).toBe(true);
          
          const telemetry = vehicle.getTelemetry();
          expect(isFinite(telemetry.state.position.x)).toBe(true);
          expect(isFinite(telemetry.state.position.y)).toBe(true);
          expect(isFinite(telemetry.state.position.z)).toBe(true);
        }
      }

      // Final system check
      const finalTelemetry = vehicle.getTelemetry();
      expect(finalTelemetry.state.speed).toBeGreaterThan(0);
      expect(vehicle.isFunctional()).toBe(true);
    });

    it('should recover from extreme conditions', () => {
      const vehicle = createTestVehicle('recovery-test', new Vector3(0, 1, 0));
      vehicles.push(vehicle);

      // Apply extreme damage
      vehicle.applyDamage(0.7);

      // Try to drive with heavy damage
      vehicle.setControls({ throttle: 1, brake: 0, steering: 0 });

      for (let i = 0; i < 120; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }

      // Vehicle should still respond, even if poorly
      const telemetry = vehicle.getTelemetry();
      expect(isFinite(telemetry.state.speed)).toBe(true);
      expect(telemetry.state.damage.totalDamage).toBeCloseTo(0.7, 1);

      // Repair and verify recovery
      vehicle.repair(0.5);
      
      for (let i = 0; i < 60; i++) {
        physicsWorld.step(1/60);
        vehicle.update(1/60);
      }

      expect(vehicle.getDamageState().totalDamage).toBeLessThan(0.7);
      expect(vehicle.isFunctional()).toBe(true);
    });
  });
});