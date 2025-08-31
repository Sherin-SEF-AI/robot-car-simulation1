import { Vector3 } from 'three';

export enum NodeStatus {
  SUCCESS = 'success',
  FAILURE = 'failure',
  RUNNING = 'running'
}

export interface BehaviorContext {
  vehiclePosition: Vector3;
  vehicleVelocity: Vector3;
  vehicleHeading: Vector3;
  currentSpeed: number;
  targetPosition?: Vector3;
  pathPoints?: Vector3[];
  obstacles: any[];
  trafficSigns: TrafficSign[];
  laneInfo?: LaneInfo;
  deltaTime: number;
  [key: string]: any;
}

export interface TrafficSign {
  type: 'stop' | 'speed_limit' | 'traffic_light' | 'yield';
  position: Vector3;
  value?: number; // Speed limit value
  state?: 'red' | 'yellow' | 'green'; // Traffic light state
  distance: number;
}

export interface LaneInfo {
  centerLine: Vector3[];
  leftBoundary: Vector3[];
  rightBoundary: Vector3[];
  width: number;
  lanePosition: number; // -1 to 1, where 0 is center
}

export interface BehaviorOutput {
  throttle: number;
  brake: number;
  steering: number;
  emergencyBrake: boolean;
  status: NodeStatus;
  debugInfo?: string;
}

/**
 * Abstract base class for behavior tree nodes
 */
export abstract class BehaviorNode {
  protected children: BehaviorNode[] = [];
  protected name: string;

  constructor(name: string) {
    this.name = name;
  }

  abstract execute(context: BehaviorContext): BehaviorOutput;

  addChild(child: BehaviorNode): void {
    this.children.push(child);
  }

  getName(): string {
    return this.name;
  }
}

/**
 * Selector node - executes children until one succeeds
 */
export class SelectorNode extends BehaviorNode {
  execute(context: BehaviorContext): BehaviorOutput {
    for (const child of this.children) {
      const result = child.execute(context);
      if (result.status === NodeStatus.SUCCESS || result.status === NodeStatus.RUNNING) {
        return result;
      }
    }

    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.FAILURE,
      debugInfo: `Selector ${this.name}: All children failed`
    };
  }
}

/**
 * Sequence node - executes children in order until one fails
 */
export class SequenceNode extends BehaviorNode {
  execute(context: BehaviorContext): BehaviorOutput {
    for (const child of this.children) {
      const result = child.execute(context);
      if (result.status === NodeStatus.FAILURE) {
        return result;
      }
      if (result.status === NodeStatus.RUNNING) {
        return result;
      }
    }

    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.SUCCESS,
      debugInfo: `Sequence ${this.name}: All children succeeded`
    };
  }
}

/**
 * Emergency brake behavior - highest priority
 */
export class EmergencyBrakeNode extends BehaviorNode {
  private emergencyDistance: number = 3.0;

  constructor() {
    super('EmergencyBrake');
  }

  execute(context: BehaviorContext): BehaviorOutput {
    // Check for imminent collision
    for (const obstacle of context.obstacles) {
      const distance = context.vehiclePosition.distanceTo(obstacle.position);
      const timeToCollision = distance / Math.max(context.currentSpeed, 0.1);

      if (distance < this.emergencyDistance || timeToCollision < 1.0) {
        return {
          throttle: 0,
          brake: 1.0,
          steering: 0,
          emergencyBrake: true,
          status: NodeStatus.SUCCESS,
          debugInfo: `Emergency brake: obstacle at ${distance.toFixed(1)}m`
        };
      }
    }

    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.FAILURE
    };
  }
}

/**
 * Traffic rule compliance behavior
 */
export class TrafficRuleNode extends BehaviorNode {
  private stopDistance: number = 5.0;
  private stoppedTime: number = 0;
  private requiredStopTime: number = 2.0; // seconds

  constructor() {
    super('TrafficRule');
  }

  execute(context: BehaviorContext): BehaviorOutput {
    // Check for traffic signs
    for (const sign of context.trafficSigns) {
      if (sign.distance > 20.0) continue; // Too far away

      switch (sign.type) {
        case 'stop':
          return this.handleStopSign(sign, context);
        case 'traffic_light':
          return this.handleTrafficLight(sign, context);
        case 'speed_limit':
          return this.handleSpeedLimit(sign, context);
        case 'yield':
          return this.handleYield(sign, context);
      }
    }

    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.FAILURE
    };
  }

  private handleStopSign(sign: TrafficSign, context: BehaviorContext): BehaviorOutput {
    if (sign.distance <= this.stopDistance) {
      if (context.currentSpeed > 0.1) {
        // Need to stop
        return {
          throttle: 0,
          brake: 0.8,
          steering: 0,
          emergencyBrake: false,
          status: NodeStatus.RUNNING,
          debugInfo: `Stopping for stop sign at ${sign.distance.toFixed(1)}m`
        };
      } else {
        // Stopped, wait required time
        this.stoppedTime += context.deltaTime;
        if (this.stoppedTime >= this.requiredStopTime) {
          this.stoppedTime = 0;
          return {
            throttle: 0,
            brake: 0,
            steering: 0,
            emergencyBrake: false,
            status: NodeStatus.FAILURE // Allow other behaviors to take over
          };
        } else {
          return {
            throttle: 0,
            brake: 0.2,
            steering: 0,
            emergencyBrake: false,
            status: NodeStatus.RUNNING,
            debugInfo: `Waiting at stop sign: ${(this.requiredStopTime - this.stoppedTime).toFixed(1)}s`
          };
        }
      }
    }

    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.FAILURE
    };
  }

  private handleTrafficLight(sign: TrafficSign, context: BehaviorContext): BehaviorOutput {
    if (sign.distance <= this.stopDistance && sign.state === 'red') {
      return {
        throttle: 0,
        brake: 0.6,
        steering: 0,
        emergencyBrake: false,
        status: NodeStatus.SUCCESS,
        debugInfo: `Stopping for red light at ${sign.distance.toFixed(1)}m`
      };
    }

    if (sign.distance <= this.stopDistance && sign.state === 'yellow' && context.currentSpeed > 5.0) {
      // Try to stop if we have time
      const stoppingDistance = (context.currentSpeed * context.currentSpeed) / (2 * 8); // Assuming 8 m/s² deceleration
      if (stoppingDistance < sign.distance) {
        return {
          throttle: 0,
          brake: 0.7,
          steering: 0,
          emergencyBrake: false,
          status: NodeStatus.SUCCESS,
          debugInfo: `Stopping for yellow light at ${sign.distance.toFixed(1)}m`
        };
      }
    }

    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.FAILURE
    };
  }

  private handleSpeedLimit(sign: TrafficSign, context: BehaviorContext): BehaviorOutput {
    const speedLimit = sign.value || 15; // Default speed limit
    if (context.currentSpeed > speedLimit) {
      const brakeIntensity = Math.min(0.5, (context.currentSpeed - speedLimit) / speedLimit);
      return {
        throttle: 0,
        brake: brakeIntensity,
        steering: 0,
        emergencyBrake: false,
        status: NodeStatus.SUCCESS,
        debugInfo: `Slowing for speed limit: ${speedLimit} m/s`
      };
    }

    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.FAILURE
    };
  }

  private handleYield(sign: TrafficSign, context: BehaviorContext): BehaviorOutput {
    // Check for other vehicles in intersection
    const hasTraffic = context.obstacles.some(obstacle => 
      obstacle.position.distanceTo(sign.position) < 10.0
    );

    if (hasTraffic && sign.distance <= this.stopDistance) {
      return {
        throttle: 0,
        brake: 0.4,
        steering: 0,
        emergencyBrake: false,
        status: NodeStatus.SUCCESS,
        debugInfo: `Yielding to traffic at ${sign.distance.toFixed(1)}m`
      };
    }

    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.FAILURE
    };
  }
}

/**
 * Lane following behavior
 */
export class LaneFollowingNode extends BehaviorNode {
  private targetSpeed: number = 10.0; // m/s
  private maxSteeringAngle: number = Math.PI / 6; // 30 degrees

  constructor() {
    super('LaneFollowing');
  }

  execute(context: BehaviorContext): BehaviorOutput {
    if (!context.laneInfo) {
      return {
        throttle: 0,
        brake: 0,
        steering: 0,
        emergencyBrake: false,
        status: NodeStatus.FAILURE,
        debugInfo: 'No lane information available'
      };
    }

    const laneInfo = context.laneInfo;
    
    // Calculate steering to stay in lane center
    const steeringCorrection = this.calculateLaneCorrection(laneInfo, context);
    
    // Calculate throttle/brake for speed control
    const speedControl = this.calculateSpeedControl(context);

    return {
      throttle: speedControl.throttle,
      brake: speedControl.brake,
      steering: steeringCorrection,
      emergencyBrake: false,
      status: NodeStatus.SUCCESS,
      debugInfo: `Lane following: pos=${laneInfo.lanePosition.toFixed(2)}, steering=${steeringCorrection.toFixed(2)}`
    };
  }

  private calculateLaneCorrection(laneInfo: LaneInfo, context: BehaviorContext): number {
    // Simple proportional controller for lane centering
    const lateralError = laneInfo.lanePosition; // -1 to 1, 0 is center
    const steeringGain = 0.5;
    
    let steeringCorrection = -lateralError * steeringGain;
    
    // Add heading correction if we have lane center line
    if (laneInfo.centerLine.length > 1) {
      const lookAheadDistance = 10.0;
      const lookAheadPoint = this.findLookAheadPoint(laneInfo.centerLine, context.vehiclePosition, lookAheadDistance);
      
      if (lookAheadPoint) {
        const toTarget = lookAheadPoint.clone().sub(context.vehiclePosition);
        const targetHeading = Math.atan2(toTarget.x, toTarget.z);
        const currentHeading = Math.atan2(context.vehicleHeading.x, context.vehicleHeading.z);
        const headingError = this.normalizeAngle(targetHeading - currentHeading);
        
        steeringCorrection += headingError * 0.3;
      }
    }

    return Math.max(-this.maxSteeringAngle, Math.min(this.maxSteeringAngle, steeringCorrection));
  }

  private findLookAheadPoint(centerLine: Vector3[], vehiclePos: Vector3, lookAheadDistance: number): Vector3 | null {
    let closestIndex = 0;
    let closestDistance = Infinity;

    // Find closest point on center line
    for (let i = 0; i < centerLine.length; i++) {
      const distance = vehiclePos.distanceTo(centerLine[i]);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = i;
      }
    }

    // Find look-ahead point
    let accumulatedDistance = 0;
    for (let i = closestIndex; i < centerLine.length - 1; i++) {
      const segmentLength = centerLine[i].distanceTo(centerLine[i + 1]);
      if (accumulatedDistance + segmentLength >= lookAheadDistance) {
        const ratio = (lookAheadDistance - accumulatedDistance) / segmentLength;
        return centerLine[i].clone().lerp(centerLine[i + 1], ratio);
      }
      accumulatedDistance += segmentLength;
    }

    return centerLine[centerLine.length - 1] || null;
  }

  private calculateSpeedControl(context: BehaviorContext): { throttle: number; brake: number } {
    const speedError = this.targetSpeed - context.currentSpeed;
    
    if (speedError > 0.5) {
      // Need to accelerate
      const throttle = Math.min(0.6, speedError / this.targetSpeed);
      return { throttle, brake: 0 };
    } else if (speedError < -0.5) {
      // Need to brake
      const brake = Math.min(0.4, Math.abs(speedError) / this.targetSpeed);
      return { throttle: 0, brake };
    } else {
      // Maintain speed
      return { throttle: 0.1, brake: 0 };
    }
  }

  private normalizeAngle(angle: number): number {
    while (angle > Math.PI) angle -= 2 * Math.PI;
    while (angle < -Math.PI) angle += 2 * Math.PI;
    return angle;
  }
}

/**
 * Path following behavior
 */
export class PathFollowingNode extends BehaviorNode {
  private targetSpeed: number = 8.0;
  private lookAheadDistance: number = 5.0;

  constructor() {
    super('PathFollowing');
  }

  execute(context: BehaviorContext): BehaviorOutput {
    if (!context.pathPoints || context.pathPoints.length === 0) {
      return {
        throttle: 0,
        brake: 0,
        steering: 0,
        emergencyBrake: false,
        status: NodeStatus.FAILURE,
        debugInfo: 'No path available'
      };
    }

    const targetPoint = this.findLookAheadPoint(context.pathPoints, context.vehiclePosition);
    if (!targetPoint) {
      return {
        throttle: 0,
        brake: 0.3,
        steering: 0,
        emergencyBrake: false,
        status: NodeStatus.SUCCESS,
        debugInfo: 'Reached end of path'
      };
    }

    const steering = this.calculateSteering(context.vehiclePosition, context.vehicleHeading, targetPoint);
    const speedControl = this.calculateSpeedControl(context.currentSpeed);

    return {
      throttle: speedControl.throttle,
      brake: speedControl.brake,
      steering,
      emergencyBrake: false,
      status: NodeStatus.SUCCESS,
      debugInfo: `Following path to ${targetPoint.x.toFixed(1)}, ${targetPoint.z.toFixed(1)}`
    };
  }

  private findLookAheadPoint(pathPoints: Vector3[], vehiclePos: Vector3): Vector3 | null {
    let closestIndex = 0;
    let closestDistance = Infinity;

    // Find closest point on path
    for (let i = 0; i < pathPoints.length; i++) {
      const distance = vehiclePos.distanceTo(pathPoints[i]);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = i;
      }
    }

    // Find look-ahead point
    let accumulatedDistance = 0;
    for (let i = closestIndex; i < pathPoints.length - 1; i++) {
      const segmentLength = pathPoints[i].distanceTo(pathPoints[i + 1]);
      if (accumulatedDistance + segmentLength >= this.lookAheadDistance) {
        const ratio = (this.lookAheadDistance - accumulatedDistance) / segmentLength;
        return pathPoints[i].clone().lerp(pathPoints[i + 1], ratio);
      }
      accumulatedDistance += segmentLength;
    }

    return pathPoints[pathPoints.length - 1] || null;
  }

  private calculateSteering(vehiclePos: Vector3, vehicleHeading: Vector3, targetPoint: Vector3): number {
    const toTarget = targetPoint.clone().sub(vehiclePos);
    const targetHeading = Math.atan2(toTarget.x, toTarget.z);
    const currentHeading = Math.atan2(vehicleHeading.x, vehicleHeading.z);
    
    let steeringAngle = targetHeading - currentHeading;
    
    // Normalize angle
    while (steeringAngle > Math.PI) steeringAngle -= 2 * Math.PI;
    while (steeringAngle < -Math.PI) steeringAngle += 2 * Math.PI;
    
    // Limit steering angle
    const maxSteering = Math.PI / 4; // 45 degrees
    return Math.max(-maxSteering, Math.min(maxSteering, steeringAngle));
  }

  private calculateSpeedControl(currentSpeed: number): { throttle: number; brake: number } {
    const speedError = this.targetSpeed - currentSpeed;
    
    if (speedError > 0.5) {
      return { throttle: Math.min(0.5, speedError / this.targetSpeed), brake: 0 };
    } else if (speedError < -0.5) {
      return { throttle: 0, brake: Math.min(0.3, Math.abs(speedError) / this.targetSpeed) };
    } else {
      return { throttle: 0.1, brake: 0 };
    }
  }
}

/**
 * Parking behavior for autonomous parking
 */
export class ParkingNode extends BehaviorNode {
  private parkingTarget?: Vector3;
  private parkingPhase: 'approach' | 'align' | 'reverse' | 'complete' = 'approach';

  constructor() {
    super('Parking');
  }

  execute(context: BehaviorContext): BehaviorOutput {
    if (!this.parkingTarget) {
      return {
        throttle: 0,
        brake: 0,
        steering: 0,
        emergencyBrake: false,
        status: NodeStatus.FAILURE,
        debugInfo: 'No parking target set'
      };
    }

    switch (this.parkingPhase) {
      case 'approach':
        return this.executeApproach(context);
      case 'align':
        return this.executeAlign(context);
      case 'reverse':
        return this.executeReverse(context);
      case 'complete':
        return {
          throttle: 0,
          brake: 0.2,
          steering: 0,
          emergencyBrake: false,
          status: NodeStatus.SUCCESS,
          debugInfo: 'Parking complete'
        };
    }
  }

  setParkingTarget(target: Vector3): void {
    this.parkingTarget = target;
    this.parkingPhase = 'approach';
  }

  private executeApproach(context: BehaviorContext): BehaviorOutput {
    if (!this.parkingTarget) return this.failureResult();

    const distance = context.vehiclePosition.distanceTo(this.parkingTarget);
    
    if (distance < 3.0) {
      this.parkingPhase = 'align';
      return this.executeAlign(context);
    }

    const steering = this.calculateSteering(context.vehiclePosition, context.vehicleHeading, this.parkingTarget);
    
    return {
      throttle: 0.2,
      brake: 0,
      steering,
      emergencyBrake: false,
      status: NodeStatus.RUNNING,
      debugInfo: `Approaching parking spot: ${distance.toFixed(1)}m`
    };
  }

  private executeAlign(context: BehaviorContext): BehaviorOutput {
    // Simplified alignment - in real implementation would be more complex
    this.parkingPhase = 'reverse';
    return {
      throttle: 0,
      brake: 0.1,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.RUNNING,
      debugInfo: 'Aligning for parking'
    };
  }

  private executeReverse(context: BehaviorContext): BehaviorOutput {
    if (!this.parkingTarget) return this.failureResult();

    const distance = context.vehiclePosition.distanceTo(this.parkingTarget);
    
    if (distance < 1.0) {
      this.parkingPhase = 'complete';
      return {
        throttle: 0,
        brake: 0.2,
        steering: 0,
        emergencyBrake: false,
        status: NodeStatus.SUCCESS,
        debugInfo: 'Parking complete'
      };
    }

    return {
      throttle: -0.1, // Reverse
      brake: 0,
      steering: 0.2, // Slight steering for parking
      emergencyBrake: false,
      status: NodeStatus.RUNNING,
      debugInfo: `Reversing into spot: ${distance.toFixed(1)}m`
    };
  }

  private calculateSteering(vehiclePos: Vector3, vehicleHeading: Vector3, targetPoint: Vector3): number {
    const toTarget = targetPoint.clone().sub(vehiclePos);
    const targetHeading = Math.atan2(toTarget.x, toTarget.z);
    const currentHeading = Math.atan2(vehicleHeading.x, vehicleHeading.z);
    
    let steeringAngle = targetHeading - currentHeading;
    
    // Normalize angle
    while (steeringAngle > Math.PI) steeringAngle -= 2 * Math.PI;
    while (steeringAngle < -Math.PI) steeringAngle += 2 * Math.PI;
    
    return Math.max(-Math.PI / 4, Math.min(Math.PI / 4, steeringAngle));
  }

  private failureResult(): BehaviorOutput {
    return {
      throttle: 0,
      brake: 0,
      steering: 0,
      emergencyBrake: false,
      status: NodeStatus.FAILURE,
      debugInfo: 'Parking failed'
    };
  }
}

/**
 * Main behavior tree for autonomous driving
 */
export class AutonomousBehaviorTree {
  private rootNode: BehaviorNode;
  private lastExecutionTime: number = 0;

  constructor() {
    this.buildBehaviorTree();
  }

  private buildBehaviorTree(): void {
    // Priority-based selector tree
    this.rootNode = new SelectorNode('Root');

    // Highest priority: Emergency brake
    this.rootNode.addChild(new EmergencyBrakeNode());

    // Second priority: Traffic rules
    this.rootNode.addChild(new TrafficRuleNode());

    // Third priority: Lane following (if lane info available)
    this.rootNode.addChild(new LaneFollowingNode());

    // Fourth priority: Path following
    this.rootNode.addChild(new PathFollowingNode());

    // Lowest priority: Parking (when activated)
    this.rootNode.addChild(new ParkingNode());
  }

  execute(context: BehaviorContext): BehaviorOutput {
    this.lastExecutionTime = performance.now();
    return this.rootNode.execute(context);
  }

  getLastExecutionTime(): number {
    return this.lastExecutionTime;
  }

  getParkingNode(): ParkingNode | null {
    // Find parking node in tree
    const findParkingNode = (node: BehaviorNode): ParkingNode | null => {
      if (node instanceof ParkingNode) {
        return node;
      }
      if ('children' in node) {
        for (const child of (node as any).children) {
          const result = findParkingNode(child);
          if (result) return result;
        }
      }
      return null;
    };

    return findParkingNode(this.rootNode);
  }
}