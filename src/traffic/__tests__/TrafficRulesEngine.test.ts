import { Vector3 } from 'three';
import { TrafficRulesEngine } from '../TrafficRulesEngine';
import { TrafficLightSystem } from '../TrafficLightSystem';
import { RoadSignSystem } from '../RoadSignSystem';
import { NPCVehicle, NPCBehaviorType, NPCVehicleState, TrafficRule, TrafficRuleType, RoadSignType } from '../types';

describe('TrafficRulesEngine', () => {
  let trafficRulesEngine: TrafficRulesEngine;
  let trafficLightSystem: TrafficLightSystem;
  let roadSignSystem: RoadSignSystem;

  beforeEach(() => {
    trafficLightSystem = new TrafficLightSystem();
    roadSignSystem = new RoadSignSystem();
    trafficRulesEngine = new TrafficRulesEngine(trafficLightSystem, roadSignSystem);
  });

  afterEach(() => {
    trafficRulesEngine.clear();
    trafficLightSystem.clear();
    roadSignSystem.clear();
  });

  const createTestVehicle = (
    position: Vector3 = new Vector3(0, 0, 0),
    velocity: Vector3 = new Vector3(0, 0, 10)
  ): NPCVehicle => ({
    id: 'test_vehicle',
    position: position.clone(),
    velocity: velocity.clone(),
    rotation: new Vector3(),
    targetSpeed: 50,
    currentSpeed: velocity.length(),
    route: [position.clone(), new Vector3(0, 0, 100)],
    currentWaypoint: 0,
    behavior: {
      type: NPCBehaviorType.NORMAL,
      followDistance: 15,
      reactionTime: 0.5,
      maxAcceleration: 3,
      maxDeceleration: 5,
      laneChangeFrequency: 0.2
    },
    state: NPCVehicleState.DRIVING,
    lastDecision: Date.now()
  });

  describe('rule management', () => {
    it('should add custom rules', () => {
      const rule: TrafficRule = {
        id: 'test_rule',
        type: TrafficRuleType.SPEED_LIMIT,
        position: new Vector3(0, 0, 0),
        radius: 50,
        priority: 5,
        condition: () => true,
        action: (vehicle) => { vehicle.targetSpeed = 30; }
      };

      trafficRulesEngine.addRule(rule);
      
      const retrievedRule = trafficRulesEngine.getRule('test_rule');
      expect(retrievedRule).toBeDefined();
      expect(retrievedRule!.type).toBe(TrafficRuleType.SPEED_LIMIT);
    });

    it('should remove rules', () => {
      const rule: TrafficRule = {
        id: 'test_rule',
        type: TrafficRuleType.SPEED_LIMIT,
        position: new Vector3(0, 0, 0),
        radius: 50,
        priority: 5,
        condition: () => true,
        action: () => {}
      };

      trafficRulesEngine.addRule(rule);
      expect(trafficRulesEngine.getRule('test_rule')).toBeDefined();

      trafficRulesEngine.removeRule('test_rule');
      expect(trafficRulesEngine.getRule('test_rule')).toBeUndefined();
    });
  });

  describe('stop sign compliance', () => {
    it('should apply stop sign rule', () => {
      const stopPosition = new Vector3(0, 0, 10);
      roadSignSystem.addRoadSign(RoadSignType.STOP, stopPosition);

      const vehicle = createTestVehicle(new Vector3(0, 0, 5), new Vector3(0, 0, 10));
      const allVehicles = new Map([['test_vehicle', vehicle]]);

      trafficRulesEngine.applyRules(vehicle, allVehicles);

      expect(vehicle.targetSpeed).toBe(0);
    });

    it('should check stop sign compliance', () => {
      const stopPosition = new Vector3(0, 0, 0);
      roadSignSystem.addRoadSign(RoadSignType.STOP, stopPosition);

      // Vehicle moving at stop sign - non-compliant
      const movingVehicle = createTestVehicle(new Vector3(0, 0, 0), new Vector3(0, 0, 5));
      movingVehicle.currentSpeed = 5;
      expect(trafficRulesEngine.checkStopSignCompliance(movingVehicle)).toBe(false);

      // Vehicle stopped at stop sign - compliant
      const stoppedVehicle = createTestVehicle(new Vector3(0, 0, 0), new Vector3(0, 0, 0));
      stoppedVehicle.currentSpeed = 0;
      expect(trafficRulesEngine.checkStopSignCompliance(stoppedVehicle)).toBe(true);
    });
  });

  describe('traffic light compliance', () => {
    it('should apply traffic light rule', () => {
      const lightPosition = new Vector3(0, 0, 20);
      const lightDirection = new Vector3(0, 0, -1);
      const lightId = trafficLightSystem.addTrafficLight(lightPosition, lightDirection);
      
      // Set light to red
      trafficLightSystem.setTrafficLightState(lightId, 'red' as any);

      const vehicle = createTestVehicle(new Vector3(0, 0, 10), new Vector3(0, 0, 10));
      const allVehicles = new Map([['test_vehicle', vehicle]]);

      trafficRulesEngine.applyRules(vehicle, allVehicles);

      expect(vehicle.targetSpeed).toBe(0);
    });

    it('should check traffic light compliance', () => {
      const lightPosition = new Vector3(0, 0, 10);
      const lightDirection = new Vector3(0, 0, -1);
      const lightId = trafficLightSystem.addTrafficLight(lightPosition, lightDirection);
      trafficLightSystem.setTrafficLightState(lightId, 'red' as any);

      // Vehicle running red light - non-compliant
      const runningVehicle = createTestVehicle(new Vector3(0, 0, 5), new Vector3(0, 0, 10));
      runningVehicle.currentSpeed = 10;
      expect(trafficRulesEngine.checkTrafficLightCompliance(runningVehicle)).toBe(false);

      // Vehicle stopped at red light - compliant
      const stoppedVehicle = createTestVehicle(new Vector3(0, 0, 5), new Vector3(0, 0, 0));
      stoppedVehicle.currentSpeed = 0;
      expect(trafficRulesEngine.checkTrafficLightCompliance(stoppedVehicle)).toBe(true);
    });
  });

  describe('speed limit compliance', () => {
    it('should apply speed limit rule', () => {
      const signPosition = new Vector3(0, 0, 0);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, signPosition, new Vector3(), 30);

      const vehicle = createTestVehicle(new Vector3(0, 0, 0), new Vector3(0, 0, 20));
      vehicle.targetSpeed = 60; // Exceeding speed limit
      const allVehicles = new Map([['test_vehicle', vehicle]]);

      trafficRulesEngine.applyRules(vehicle, allVehicles);

      expect(vehicle.targetSpeed).toBe(30);
    });

    it('should check speed limit compliance', () => {
      const signPosition = new Vector3(0, 0, 0);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, signPosition, new Vector3(), 50);

      // Vehicle exceeding speed limit - non-compliant
      const speedingVehicle = createTestVehicle(new Vector3(0, 0, 0));
      speedingVehicle.currentSpeed = 60;
      expect(trafficRulesEngine.checkSpeedLimitCompliance(speedingVehicle)).toBe(false);

      // Vehicle within speed limit - compliant
      const compliantVehicle = createTestVehicle(new Vector3(0, 0, 0));
      compliantVehicle.currentSpeed = 45;
      expect(trafficRulesEngine.checkSpeedLimitCompliance(compliantVehicle)).toBe(true);
    });
  });

  describe('yield rule compliance', () => {
    it('should apply yield rule', () => {
      const yieldPosition = new Vector3(0, 0, 10);
      roadSignSystem.addRoadSign(RoadSignType.YIELD, yieldPosition);

      const vehicle = createTestVehicle(new Vector3(0, 0, 5), new Vector3(0, 0, 10));
      const allVehicles = new Map([['test_vehicle', vehicle]]);

      trafficRulesEngine.applyRules(vehicle, allVehicles);

      // Vehicle should either stop or slow down at yield sign
      expect(vehicle.targetSpeed).toBeLessThanOrEqual(20);
    });
  });

  describe('collision avoidance', () => {
    it('should apply emergency braking for imminent collision', () => {
      const vehicle1 = createTestVehicle(new Vector3(0, 0, 0), new Vector3(0, 0, 10));
      const vehicle2 = createTestVehicle(new Vector3(0, 0, 5), new Vector3(0, 0, 0)); // Stationary vehicle ahead

      const allVehicles = new Map([
        ['vehicle1', vehicle1],
        ['vehicle2', vehicle2]
      ]);

      trafficRulesEngine.applyRules(vehicle1, allVehicles);

      expect(vehicle1.targetSpeed).toBe(0); // Emergency braking
    });

    it('should maintain following distance', () => {
      const vehicle1 = createTestVehicle(new Vector3(0, 0, 0), new Vector3(0, 0, 10));
      const vehicle2 = createTestVehicle(new Vector3(0, 0, 12), new Vector3(0, 0, 8)); // Slower vehicle ahead

      const allVehicles = new Map([
        ['vehicle1', vehicle1],
        ['vehicle2', vehicle2]
      ]);

      const initialSpeed = vehicle1.targetSpeed;
      trafficRulesEngine.applyRules(vehicle1, allVehicles);

      expect(vehicle1.targetSpeed).toBeLessThan(initialSpeed);
    });
  });

  describe('rule priority', () => {
    it('should apply highest priority rule first', () => {
      // Add both stop sign (priority 10) and speed limit (priority 5)
      const position = new Vector3(0, 0, 0);
      roadSignSystem.addRoadSign(RoadSignType.STOP, position);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, position, new Vector3(), 30);

      const vehicle = createTestVehicle(position, new Vector3(0, 0, 10));
      const allVehicles = new Map([['test_vehicle', vehicle]]);

      trafficRulesEngine.applyRules(vehicle, allVehicles);

      // Stop sign should take priority over speed limit
      expect(vehicle.targetSpeed).toBe(0);
    });
  });

  describe('violation detection', () => {
    it('should detect multiple violations', () => {
      // Set up stop sign and speed limit
      const position = new Vector3(0, 0, 0);
      roadSignSystem.addRoadSign(RoadSignType.STOP, position);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, position, new Vector3(), 30);

      // Vehicle violating both rules
      const vehicle = createTestVehicle(position, new Vector3(0, 0, 20));
      vehicle.currentSpeed = 60; // Speeding and not stopping

      const violations = trafficRulesEngine.getViolations(vehicle);

      expect(violations.length).toBeGreaterThan(0);
      expect(violations.some(v => v.includes('stop'))).toBe(true);
      expect(violations.some(v => v.includes('speed'))).toBe(true);
    });

    it('should detect no violations for compliant vehicle', () => {
      const position = new Vector3(0, 0, 0);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, position, new Vector3(), 50);

      // Compliant vehicle
      const vehicle = createTestVehicle(position, new Vector3(0, 0, 10));
      vehicle.currentSpeed = 40; // Within speed limit

      const violations = trafficRulesEngine.getViolations(vehicle);

      expect(violations.length).toBe(0);
    });
  });

  describe('lane keeping', () => {
    it('should slow down vehicle when far from waypoint', () => {
      const vehicle = createTestVehicle(new Vector3(0, 0, 0), new Vector3(0, 0, 10));
      vehicle.route = [new Vector3(50, 0, 0)]; // Waypoint far to the side
      vehicle.currentWaypoint = 0;

      const allVehicles = new Map([['test_vehicle', vehicle]]);
      const initialSpeed = vehicle.targetSpeed;

      trafficRulesEngine.applyRules(vehicle, allVehicles);

      expect(vehicle.targetSpeed).toBeLessThanOrEqual(initialSpeed);
    });
  });

  describe('clear functionality', () => {
    it('should clear custom rules but keep default rules', () => {
      const customRule: TrafficRule = {
        id: 'custom_rule',
        type: TrafficRuleType.SPEED_LIMIT,
        position: new Vector3(0, 0, 0),
        radius: 50,
        priority: 5,
        condition: () => true,
        action: () => {}
      };

      trafficRulesEngine.addRule(customRule);
      const rulesBeforeClear = trafficRulesEngine.getRules().size;

      trafficRulesEngine.clear();
      const rulesAfterClear = trafficRulesEngine.getRules().size;

      // Should have default rules after clear
      expect(rulesAfterClear).toBeGreaterThan(0);
      expect(trafficRulesEngine.getRule('custom_rule')).toBeUndefined();
    });
  });
});