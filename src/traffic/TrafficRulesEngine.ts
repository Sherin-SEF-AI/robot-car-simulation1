import { Vector3 } from 'three';
import { TrafficRule, TrafficRuleType, NPCVehicle } from './types';
import { TrafficLightSystem } from './TrafficLightSystem';
import { RoadSignSystem } from './RoadSignSystem';

export class TrafficRulesEngine {
  private trafficRules: Map<string, TrafficRule> = new Map();
  private trafficLightSystem: TrafficLightSystem;
  private roadSignSystem: RoadSignSystem;
  private ruleIdCounter: number = 0;

  constructor(trafficLightSystem: TrafficLightSystem, roadSignSystem: RoadSignSystem) {
    this.trafficLightSystem = trafficLightSystem;
    this.roadSignSystem = roadSignSystem;
    this.initializeDefaultRules();
  }

  private initializeDefaultRules(): void {
    // Stop sign rule
    this.addRule({
      id: 'stop_sign_rule',
      type: TrafficRuleType.STOP_SIGN,
      position: new Vector3(),
      radius: 20,
      priority: 10,
      condition: (vehicle: NPCVehicle) => {
        const stopSigns = this.roadSignSystem.getStopSigns(vehicle.position, 20);
        return stopSigns.length > 0;
      },
      action: (vehicle: NPCVehicle) => {
        vehicle.targetSpeed = 0;
        // Add stop duration logic
        setTimeout(() => {
          if (vehicle.currentSpeed < 1) {
            vehicle.targetSpeed = 30; // Resume driving
          }
        }, 3000); // Stop for 3 seconds
      }
    });

    // Traffic light rule
    this.addRule({
      id: 'traffic_light_rule',
      type: TrafficRuleType.TRAFFIC_LIGHT,
      position: new Vector3(),
      radius: 25,
      priority: 9,
      condition: (vehicle: NPCVehicle) => {
        const direction = vehicle.velocity.clone().normalize();
        return this.trafficLightSystem.shouldStop(vehicle.position, direction, 25);
      },
      action: (vehicle: NPCVehicle) => {
        vehicle.targetSpeed = 0;
      }
    });

    // Speed limit rule
    this.addRule({
      id: 'speed_limit_rule',
      type: TrafficRuleType.SPEED_LIMIT,
      position: new Vector3(),
      radius: 100,
      priority: 3,
      condition: (vehicle: NPCVehicle) => {
        const speedLimit = this.roadSignSystem.getSpeedLimit(vehicle.position, 100);
        return speedLimit !== null;
      },
      action: (vehicle: NPCVehicle) => {
        const speedLimit = this.roadSignSystem.getSpeedLimit(vehicle.position, 100);
        if (speedLimit && vehicle.targetSpeed > speedLimit) {
          vehicle.targetSpeed = speedLimit;
        }
      }
    });

    // Yield rule
    this.addRule({
      id: 'yield_rule',
      type: TrafficRuleType.YIELD,
      position: new Vector3(),
      radius: 15,
      priority: 7,
      condition: (vehicle: NPCVehicle) => {
        const direction = vehicle.velocity.clone().normalize();
        return this.roadSignSystem.shouldYield(vehicle.position, direction, 15);
      },
      action: (vehicle: NPCVehicle) => {
        // Check for oncoming traffic before proceeding
        if (this.hasOncomingTraffic(vehicle)) {
          vehicle.targetSpeed = 0;
        } else {
          vehicle.targetSpeed = Math.min(vehicle.targetSpeed, 20);
        }
      }
    });
  }

  public addRule(rule: TrafficRule): void {
    if (!rule.id) {
      rule.id = `rule_${this.ruleIdCounter++}`;
    }
    this.trafficRules.set(rule.id, rule);
  }

  public removeRule(id: string): void {
    this.trafficRules.delete(id);
  }

  public applyRules(vehicle: NPCVehicle, allVehicles: Map<string, NPCVehicle>): void {
    const applicableRules = this.getApplicableRules(vehicle);
    
    // Sort rules by priority (higher priority first)
    applicableRules.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    // Apply the highest priority rule that matches
    for (const rule of applicableRules) {
      if (!rule.condition || rule.condition(vehicle)) {
        rule.action(vehicle);
        break; // Only apply the highest priority rule
      }
    }

    // Apply additional safety rules
    this.applySafetyRules(vehicle, allVehicles);
  }

  private getApplicableRules(vehicle: NPCVehicle): TrafficRule[] {
    const applicable: TrafficRule[] = [];

    for (const rule of this.trafficRules.values()) {
      // Check if vehicle is within rule radius
      if (rule.radius === 0 || vehicle.position.distanceTo(rule.position) <= rule.radius) {
        applicable.push(rule);
      }
    }

    return applicable;
  }

  private applySafetyRules(vehicle: NPCVehicle, allVehicles: Map<string, NPCVehicle>): void {
    // Collision avoidance
    this.applyCollisionAvoidance(vehicle, allVehicles);
    
    // Minimum following distance
    this.applyFollowingDistance(vehicle, allVehicles);
    
    // Lane keeping (simplified)
    this.applyLaneKeeping(vehicle);
  }

  private applyCollisionAvoidance(vehicle: NPCVehicle, allVehicles: Map<string, NPCVehicle>): void {
    const safeDistance = 10;
    const direction = vehicle.velocity.clone().normalize();

    for (const [id, otherVehicle] of allVehicles) {
      if (id === vehicle.id) continue;

      const distance = vehicle.position.distanceTo(otherVehicle.position);
      if (distance < safeDistance) {
        // Check if other vehicle is in front
        const toOther = new Vector3().subVectors(otherVehicle.position, vehicle.position);
        const dot = direction.dot(toOther.normalize());

        if (dot > 0.5) { // Other vehicle is somewhat in front
          // Emergency braking
          vehicle.targetSpeed = 0;
          return;
        }
      }
    }
  }

  private applyFollowingDistance(vehicle: NPCVehicle, allVehicles: Map<string, NPCVehicle>): void {
    const followDistance = vehicle.behavior.followDistance;
    const direction = vehicle.velocity.clone().normalize();
    let closestVehicle: NPCVehicle | null = null;
    let closestDistance = Infinity;

    for (const [id, otherVehicle] of allVehicles) {
      if (id === vehicle.id) continue;

      const distance = vehicle.position.distanceTo(otherVehicle.position);
      const toOther = new Vector3().subVectors(otherVehicle.position, vehicle.position);
      const dot = direction.dot(toOther.normalize());

      // Check if vehicle is in front and closer than current closest
      if (dot > 0.7 && distance < closestDistance) {
        closestDistance = distance;
        closestVehicle = otherVehicle;
      }
    }

    if (closestVehicle && closestDistance < followDistance) {
      // Adjust speed based on lead vehicle
      const speedAdjustment = (followDistance - closestDistance) / followDistance;
      vehicle.targetSpeed = Math.max(0, closestVehicle.currentSpeed - speedAdjustment * 20);
    }
  }

  private applyLaneKeeping(vehicle: NPCVehicle): void {
    // Simplified lane keeping - ensure vehicle stays on route
    if (vehicle.route.length > vehicle.currentWaypoint) {
      const targetWaypoint = vehicle.route[vehicle.currentWaypoint];
      const distanceToWaypoint = vehicle.position.distanceTo(targetWaypoint);
      
      // If too far from waypoint, reduce speed to correct course
      if (distanceToWaypoint > 15) {
        vehicle.targetSpeed = Math.min(vehicle.targetSpeed, 20);
      }
    }
  }

  private hasOncomingTraffic(vehicle: NPCVehicle): boolean {
    // Simplified oncoming traffic detection
    // In a real implementation, this would check for vehicles in opposing lanes
    return Math.random() < 0.3; // 30% chance of oncoming traffic
  }

  public checkStopSignCompliance(vehicle: NPCVehicle): boolean {
    const stopSigns = this.roadSignSystem.getStopSigns(vehicle.position, 5);
    if (stopSigns.length > 0 && vehicle.currentSpeed > 1) {
      return false; // Vehicle should have stopped
    }
    return true;
  }

  public checkSpeedLimitCompliance(vehicle: NPCVehicle): boolean {
    const speedLimit = this.roadSignSystem.getSpeedLimit(vehicle.position, 50);
    if (speedLimit && vehicle.currentSpeed > speedLimit + 5) { // 5 km/h tolerance
      return false;
    }
    return true;
  }

  public checkTrafficLightCompliance(vehicle: NPCVehicle): boolean {
    const direction = vehicle.velocity.clone().normalize();
    if (this.trafficLightSystem.isRedLight(vehicle.position, direction, 10) && 
        vehicle.currentSpeed > 1) {
      return false; // Vehicle ran red light
    }
    return true;
  }

  public getViolations(vehicle: NPCVehicle): string[] {
    const violations: string[] = [];

    if (!this.checkStopSignCompliance(vehicle)) {
      violations.push('Failed to stop at stop sign');
    }

    if (!this.checkSpeedLimitCompliance(vehicle)) {
      violations.push('Exceeding speed limit');
    }

    if (!this.checkTrafficLightCompliance(vehicle)) {
      violations.push('Ran red light');
    }

    return violations;
  }

  public getRule(id: string): TrafficRule | undefined {
    return this.trafficRules.get(id);
  }

  public getRules(): Map<string, TrafficRule> {
    return this.trafficRules;
  }

  public clear(): void {
    this.trafficRules.clear();
    this.initializeDefaultRules();
  }
}