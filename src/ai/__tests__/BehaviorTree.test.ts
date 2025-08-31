import { Vector3 } from 'three';
import {
  AutonomousBehaviorTree,
  BehaviorContext,
  EmergencyBrakeNode,
  TrafficRuleNode,
  LaneFollowingNode,
  PathFollowingNode,
  ParkingNode,
  NodeStatus
} from '../BehaviorTree';

describe('BehaviorTree', () => {
  let behaviorTree: AutonomousBehaviorTree;
  let mockContext: BehaviorContext;

  beforeEach(() => {
    behaviorTree = new AutonomousBehaviorTree();
    
    mockContext = {
      vehiclePosition: new Vector3(0, 0, 0),
      vehicleVelocity: new Vector3(0, 0, 5),
      vehicleHeading: new Vector3(0, 0, 1),
      currentSpeed: 5.0,
      obstacles: [],
      trafficSigns: [],
      deltaTime: 0.016
    };
  });

  describe('AutonomousBehaviorTree', () => {
    it('should initialize with default behavior tree structure', () => {
      expect(behaviorTree).toBeDefined();
      expect(behaviorTree.getLastExecutionTime()).toBe(0);
    });

    it('should execute behavior tree and return valid output', () => {
      const result = behaviorTree.execute(mockContext);
      
      expect(result).toBeDefined();
      expect(result.status).toBeDefined();
      expect(typeof result.throttle).toBe('number');
      expect(typeof result.brake).toBe('number');
      expect(typeof result.steering).toBe('number');
      expect(typeof result.emergencyBrake).toBe('boolean');
    });

    it('should update last execution time', () => {
      const beforeTime = performance.now();
      behaviorTree.execute(mockContext);
      const afterTime = performance.now();
      
      const lastExecution = behaviorTree.getLastExecutionTime();
      expect(lastExecution).toBeGreaterThanOrEqual(beforeTime);
      expect(lastExecution).toBeLessThanOrEqual(afterTime);
    });

    it('should find parking node in tree', () => {
      const parkingNode = behaviorTree.getParkingNode();
      expect(parkingNode).toBeInstanceOf(ParkingNode);
    });
  });

  describe('EmergencyBrakeNode', () => {
    let emergencyBrakeNode: EmergencyBrakeNode;

    beforeEach(() => {
      emergencyBrakeNode = new EmergencyBrakeNode();
    });

    it('should not trigger emergency brake when no obstacles', () => {
      const result = emergencyBrakeNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.FAILURE);
      expect(result.emergencyBrake).toBe(false);
    });

    it('should trigger emergency brake for close obstacle', () => {
      mockContext.obstacles = [{
        position: new Vector3(2, 0, 0), // Very close obstacle
        size: new Vector3(1, 1, 1),
        type: 'static'
      }];

      const result = emergencyBrakeNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.emergencyBrake).toBe(true);
      expect(result.brake).toBe(1.0);
      expect(result.throttle).toBe(0);
    });

    it('should trigger emergency brake for imminent collision', () => {
      mockContext.obstacles = [{
        position: new Vector3(6, 0, 0), // Further but fast approach
        size: new Vector3(1, 1, 1),
        type: 'static'
      }];
      mockContext.currentSpeed = 10.0; // High speed

      const result = emergencyBrakeNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.emergencyBrake).toBe(true);
    });
  });

  describe('TrafficRuleNode', () => {
    let trafficRuleNode: TrafficRuleNode;

    beforeEach(() => {
      trafficRuleNode = new TrafficRuleNode();
    });

    it('should not react when no traffic signs', () => {
      const result = trafficRuleNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.FAILURE);
    });

    it('should stop for stop sign', () => {
      mockContext.trafficSigns = [{
        type: 'stop',
        position: new Vector3(3, 0, 0),
        distance: 3.0
      }];
      mockContext.currentSpeed = 5.0;

      const result = trafficRuleNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.RUNNING);
      expect(result.brake).toBeGreaterThan(0);
      expect(result.throttle).toBe(0);
    });

    it('should stop for red traffic light', () => {
      mockContext.trafficSigns = [{
        type: 'traffic_light',
        position: new Vector3(4, 0, 0),
        distance: 4.0,
        state: 'red'
      }];

      const result = trafficRuleNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.brake).toBeGreaterThan(0);
    });

    it('should slow down for speed limit', () => {
      mockContext.trafficSigns = [{
        type: 'speed_limit',
        position: new Vector3(5, 0, 0),
        distance: 5.0,
        value: 3.0 // Lower than current speed
      }];
      mockContext.currentSpeed = 8.0;

      const result = trafficRuleNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.brake).toBeGreaterThan(0);
    });
  });

  describe('LaneFollowingNode', () => {
    let laneFollowingNode: LaneFollowingNode;

    beforeEach(() => {
      laneFollowingNode = new LaneFollowingNode();
    });

    it('should fail when no lane information', () => {
      const result = laneFollowingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.FAILURE);
    });

    it('should provide steering correction for lane centering', () => {
      mockContext.laneInfo = {
        centerLine: [
          new Vector3(0, 0, 5),
          new Vector3(0, 0, 10),
          new Vector3(0, 0, 15)
        ],
        leftBoundary: [
          new Vector3(-1.75, 0, 5),
          new Vector3(-1.75, 0, 10),
          new Vector3(-1.75, 0, 15)
        ],
        rightBoundary: [
          new Vector3(1.75, 0, 5),
          new Vector3(1.75, 0, 10),
          new Vector3(1.75, 0, 15)
        ],
        width: 3.5,
        lanePosition: 0.5 // Slightly right of center
      };

      const result = laneFollowingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.steering).toBeLessThan(0); // Should steer left to center
      expect(Math.abs(result.steering)).toBeLessThanOrEqual(Math.PI / 6);
    });

    it('should control speed appropriately', () => {
      mockContext.laneInfo = {
        centerLine: [new Vector3(0, 0, 5)],
        leftBoundary: [new Vector3(-1.75, 0, 5)],
        rightBoundary: [new Vector3(1.75, 0, 5)],
        width: 3.5,
        lanePosition: 0
      };
      mockContext.currentSpeed = 2.0; // Below target speed

      const result = laneFollowingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.throttle).toBeGreaterThan(0);
    });
  });

  describe('PathFollowingNode', () => {
    let pathFollowingNode: PathFollowingNode;

    beforeEach(() => {
      pathFollowingNode = new PathFollowingNode();
    });

    it('should fail when no path available', () => {
      const result = pathFollowingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.FAILURE);
    });

    it('should follow path with appropriate steering', () => {
      mockContext.pathPoints = [
        new Vector3(0, 0, 5),
        new Vector3(2, 0, 10), // Path curves right
        new Vector3(4, 0, 15)
      ];

      const result = pathFollowingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.steering).toBeGreaterThan(0); // Should steer right
      expect(Math.abs(result.steering)).toBeLessThanOrEqual(Math.PI / 4);
    });

    it('should control speed for path following', () => {
      mockContext.pathPoints = [new Vector3(0, 0, 10)];
      mockContext.currentSpeed = 2.0; // Below target

      const result = pathFollowingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.throttle).toBeGreaterThan(0);
    });

    it('should brake when reaching end of path', () => {
      mockContext.pathPoints = [new Vector3(0, 0, 1)]; // Very close
      mockContext.currentSpeed = 5.0;

      const result = pathFollowingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      expect(result.brake).toBeGreaterThan(0);
    });
  });

  describe('ParkingNode', () => {
    let parkingNode: ParkingNode;

    beforeEach(() => {
      parkingNode = new ParkingNode();
    });

    it('should fail when no parking target set', () => {
      const result = parkingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.FAILURE);
    });

    it('should approach parking target', () => {
      const parkingTarget = new Vector3(10, 0, 0);
      parkingNode.setParkingTarget(parkingTarget);

      const result = parkingNode.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.RUNNING);
      expect(result.throttle).toBeGreaterThan(0);
    });

    it('should complete parking when close to target', () => {
      const parkingTarget = new Vector3(0.5, 0, 0); // Very close
      parkingNode.setParkingTarget(parkingTarget);

      // Execute multiple times to go through parking phases
      let result = parkingNode.execute(mockContext);
      
      // Should eventually complete parking
      for (let i = 0; i < 10 && result.status !== NodeStatus.SUCCESS; i++) {
        result = parkingNode.execute(mockContext);
      }
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
    });
  });

  describe('Integration Tests', () => {
    it('should prioritize emergency brake over other behaviors', () => {
      mockContext.obstacles = [{
        position: new Vector3(1, 0, 0), // Very close
        size: new Vector3(1, 1, 1),
        type: 'static'
      }];
      mockContext.pathPoints = [new Vector3(0, 0, 10)]; // Has path to follow

      const result = behaviorTree.execute(mockContext);
      
      expect(result.emergencyBrake).toBe(true);
      expect(result.brake).toBe(1.0);
    });

    it('should follow traffic rules over path following', () => {
      mockContext.trafficSigns = [{
        type: 'stop',
        position: new Vector3(3, 0, 0),
        distance: 3.0
      }];
      mockContext.pathPoints = [new Vector3(0, 0, 10)];
      mockContext.currentSpeed = 5.0;

      const result = behaviorTree.execute(mockContext);
      
      expect(result.brake).toBeGreaterThan(0);
      expect(result.throttle).toBe(0);
    });

    it('should follow lanes when available over basic path following', () => {
      mockContext.laneInfo = {
        centerLine: [new Vector3(0, 0, 10)],
        leftBoundary: [new Vector3(-1.75, 0, 10)],
        rightBoundary: [new Vector3(1.75, 0, 10)],
        width: 3.5,
        lanePosition: 0
      };
      mockContext.pathPoints = [new Vector3(5, 0, 10)]; // Different from lane

      const result = behaviorTree.execute(mockContext);
      
      expect(result.status).toBe(NodeStatus.SUCCESS);
      // Should follow lane rather than path
    });
  });
});