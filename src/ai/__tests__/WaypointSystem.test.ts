import { Vector3 } from 'three';
import { WaypointSystem } from '../WaypointSystem';
import { PathPlanning } from '../PathPlanning';
import { PathNode, RoadEdge } from '../types';

describe('WaypointSystem', () => {
  let waypointSystem: WaypointSystem;
  let pathPlanning: PathPlanning;

  beforeEach(() => {
    pathPlanning = new PathPlanning();
    waypointSystem = new WaypointSystem(pathPlanning, {
      arrivalRadius: 2.0,
      maxWaypoints: 10,
      autoAdvance: true,
      loopPath: false
    });

    // Set up a simple road network
    const nodes: PathNode[] = [
      { id: 'A', position: new Vector3(0, 0, 0), connections: [], type: 'road' },
      { id: 'B', position: new Vector3(10, 0, 0), connections: [], type: 'road' },
      { id: 'C', position: new Vector3(20, 0, 0), connections: [], type: 'road' }
    ];

    const edges: RoadEdge[] = [
      { id: 'AB', from: 'A', to: 'B', distance: 10, cost: 10, bidirectional: true },
      { id: 'BC', from: 'B', to: 'C', distance: 10, cost: 10, bidirectional: true }
    ];

    nodes.forEach(node => pathPlanning.addNode(node));
    edges.forEach(edge => pathPlanning.addEdge(edge));
  });

  describe('Waypoint Management', () => {
    it('should add waypoints', () => {
      const waypointId = waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      
      expect(waypointId).toBeDefined();
      expect(typeof waypointId).toBe('string');
      
      const waypoints = waypointSystem.getWaypoints();
      expect(waypoints).toHaveLength(1);
      expect(waypoints[0].position).toEqual(new Vector3(5, 0, 0));
    });

    it('should remove waypoints by ID', () => {
      const waypointId = waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      expect(waypointSystem.getWaypoints()).toHaveLength(1);

      const removed = waypointSystem.removeWaypoint(waypointId);
      expect(removed).toBe(true);
      expect(waypointSystem.getWaypoints()).toHaveLength(0);
    });

    it('should return false when removing non-existent waypoint', () => {
      const removed = waypointSystem.removeWaypoint('non-existent');
      expect(removed).toBe(false);
    });

    it('should clear all waypoints', () => {
      waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      waypointSystem.addWaypoint(new Vector3(15, 0, 0));
      expect(waypointSystem.getWaypoints()).toHaveLength(2);

      waypointSystem.clearWaypoints();
      expect(waypointSystem.getWaypoints()).toHaveLength(0);
    });

    it('should enforce maximum waypoint limit', () => {
      const config = waypointSystem.getConfig();
      
      // Add waypoints up to the limit
      for (let i = 0; i < config.maxWaypoints; i++) {
        waypointSystem.addWaypoint(new Vector3(i, 0, 0));
      }

      // Adding one more should throw an error
      expect(() => {
        waypointSystem.addWaypoint(new Vector3(100, 0, 0));
      }).toThrow();
    });

    it('should support different waypoint types', () => {
      const navId = waypointSystem.addWaypoint(new Vector3(5, 0, 0), 'navigation');
      const stopId = waypointSystem.addWaypoint(new Vector3(10, 0, 0), 'stop');
      const checkId = waypointSystem.addWaypoint(new Vector3(15, 0, 0), 'checkpoint');

      const waypoints = waypointSystem.getWaypoints();
      expect(waypoints.find(w => w.id === navId)?.type).toBe('navigation');
      expect(waypoints.find(w => w.id === stopId)?.type).toBe('stop');
      expect(waypoints.find(w => w.id === checkId)?.type).toBe('checkpoint');
    });
  });

  describe('Navigation Control', () => {
    beforeEach(() => {
      waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      waypointSystem.addWaypoint(new Vector3(15, 0, 0));
    });

    it('should start navigation', () => {
      const started = waypointSystem.start();
      expect(started).toBe(true);

      const status = waypointSystem.getStatus();
      expect(status.isActive).toBe(true);
      expect(status.currentIndex).toBe(0);
    });

    it('should not start navigation without waypoints', () => {
      waypointSystem.clearWaypoints();
      const started = waypointSystem.start();
      expect(started).toBe(false);
    });

    it('should stop navigation', () => {
      waypointSystem.start();
      waypointSystem.stop();

      const status = waypointSystem.getStatus();
      expect(status.isActive).toBe(false);
    });

    it('should advance to next waypoint manually', () => {
      waypointSystem.start();
      
      const advanced = waypointSystem.advanceToNextWaypoint();
      expect(advanced).toBe(true);

      const status = waypointSystem.getStatus();
      expect(status.currentIndex).toBe(1);
    });

    it('should go to previous waypoint', () => {
      waypointSystem.start();
      waypointSystem.advanceToNextWaypoint();
      
      const previous = waypointSystem.previousWaypoint();
      expect(previous).toBe(true);

      const status = waypointSystem.getStatus();
      expect(status.currentIndex).toBe(0);
    });
  });

  describe('Waypoint Navigation', () => {
    beforeEach(() => {
      waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      waypointSystem.addWaypoint(new Vector3(15, 0, 0));
      waypointSystem.start();
    });

    it('should provide target position and path', () => {
      const vehiclePos = new Vector3(0, 0, 0);
      const update = waypointSystem.update(vehiclePos);

      expect(update.targetPosition).toBeDefined();
      expect(update.currentWaypoint).toBeDefined();
      expect(update.path).toBeDefined();
      expect(update.isComplete).toBe(false);
    });

    it('should auto-advance when reaching waypoint', () => {
      const vehiclePos = new Vector3(5, 0, 0); // At first waypoint
      
      const update1 = waypointSystem.update(vehiclePos);
      expect(update1.currentWaypoint?.completed).toBe(true);

      const status = waypointSystem.getStatus();
      expect(status.currentIndex).toBe(1); // Advanced to second waypoint
    });

    it('should complete navigation when all waypoints reached', () => {
      // Reach first waypoint
      waypointSystem.update(new Vector3(5, 0, 0));
      
      // Reach second waypoint
      const update = waypointSystem.update(new Vector3(15, 0, 0));
      
      expect(update.isComplete).toBe(true);
    });

    it('should handle loop path configuration', () => {
      waypointSystem.updateConfig({ loopPath: true });
      
      // Complete all waypoints
      waypointSystem.update(new Vector3(5, 0, 0));
      waypointSystem.update(new Vector3(15, 0, 0));
      
      const status = waypointSystem.getStatus();
      expect(status.currentIndex).toBe(0); // Should loop back to start
    });
  });

  describe('Waypoint Status and Progress', () => {
    beforeEach(() => {
      waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      waypointSystem.addWaypoint(new Vector3(15, 0, 0));
      waypointSystem.addWaypoint(new Vector3(25, 0, 0));
    });

    it('should track navigation status', () => {
      const status = waypointSystem.getStatus();
      
      expect(status.isActive).toBe(false);
      expect(status.currentIndex).toBe(0);
      expect(status.totalWaypoints).toBe(3);
      expect(status.completedWaypoints).toBe(0);
      expect(status.progress).toBe(0);
    });

    it('should update progress as waypoints are completed', () => {
      waypointSystem.start();
      
      // Complete first waypoint
      waypointSystem.update(new Vector3(5, 0, 0));
      
      const status = waypointSystem.getStatus();
      expect(status.completedWaypoints).toBe(1);
      expect(status.progress).toBeCloseTo(1/3, 2);
    });

    it('should estimate completion time', () => {
      waypointSystem.start();
      
      const estimatedTime = waypointSystem.getEstimatedCompletionTime(new Vector3(0, 0, 0));
      expect(estimatedTime).toBeGreaterThan(0);
    });

    it('should return zero completion time with no waypoints', () => {
      waypointSystem.clearWaypoints();
      
      const estimatedTime = waypointSystem.getEstimatedCompletionTime(new Vector3(0, 0, 0));
      expect(estimatedTime).toBe(0);
    });
  });

  describe('Waypoint Manipulation', () => {
    it('should get waypoint by ID', () => {
      const waypointId = waypointSystem.addWaypoint(new Vector3(5, 0, 0), 'stop');
      
      const waypoint = waypointSystem.getWaypoint(waypointId);
      expect(waypoint).toBeDefined();
      expect(waypoint?.id).toBe(waypointId);
      expect(waypoint?.type).toBe('stop');
    });

    it('should return null for non-existent waypoint', () => {
      const waypoint = waypointSystem.getWaypoint('non-existent');
      expect(waypoint).toBeNull();
    });

    it('should update waypoint position', () => {
      const waypointId = waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      const newPosition = new Vector3(10, 0, 0);
      
      const updated = waypointSystem.updateWaypointPosition(waypointId, newPosition);
      expect(updated).toBe(true);

      const waypoint = waypointSystem.getWaypoint(waypointId);
      expect(waypoint?.position).toEqual(newPosition);
    });

    it('should return false when updating non-existent waypoint', () => {
      const updated = waypointSystem.updateWaypointPosition('non-existent', new Vector3(0, 0, 0));
      expect(updated).toBe(false);
    });

    it('should mark waypoint as completed', () => {
      const waypointId = waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      
      const marked = waypointSystem.markWaypointCompleted(waypointId);
      expect(marked).toBe(true);

      const waypoint = waypointSystem.getWaypoint(waypointId);
      expect(waypoint?.completed).toBe(true);
    });
  });

  describe('Configuration Management', () => {
    it('should update configuration', () => {
      const newConfig = {
        arrivalRadius: 5.0,
        autoAdvance: false,
        loopPath: true
      };

      waypointSystem.updateConfig(newConfig);
      const config = waypointSystem.getConfig();

      expect(config.arrivalRadius).toBe(5.0);
      expect(config.autoAdvance).toBe(false);
      expect(config.loopPath).toBe(true);
    });

    it('should update waypoint radii when arrival radius changes', () => {
      const waypointId = waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      
      waypointSystem.updateConfig({ arrivalRadius: 3.0 });
      
      const waypoint = waypointSystem.getWaypoint(waypointId);
      expect(waypoint?.radius).toBe(3.0);
    });

    it('should preserve existing config values when partially updating', () => {
      const originalConfig = waypointSystem.getConfig();
      
      waypointSystem.updateConfig({ arrivalRadius: 5.0 });
      const updatedConfig = waypointSystem.getConfig();

      expect(updatedConfig.arrivalRadius).toBe(5.0);
      expect(updatedConfig.maxWaypoints).toBe(originalConfig.maxWaypoints);
      expect(updatedConfig.autoAdvance).toBe(originalConfig.autoAdvance);
    });
  });

  describe('Edge Cases', () => {
    it('should handle navigation without auto-advance', () => {
      waypointSystem.updateConfig({ autoAdvance: false });
      waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      waypointSystem.start();

      // Reach waypoint but don't auto-advance
      const update = waypointSystem.update(new Vector3(5, 0, 0));
      
      expect(update.currentWaypoint?.completed).toBe(true);
      
      const status = waypointSystem.getStatus();
      expect(status.currentIndex).toBe(0); // Should not advance
    });

    it('should handle update when not active', () => {
      waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      // Don't start navigation
      
      const update = waypointSystem.update(new Vector3(0, 0, 0));
      
      expect(update.targetPosition).toBeNull();
      expect(update.currentWaypoint).toBeNull();
      expect(update.isComplete).toBe(true);
    });

    it('should handle current waypoint index adjustment when removing waypoints', () => {
      waypointSystem.addWaypoint(new Vector3(5, 0, 0));
      const secondId = waypointSystem.addWaypoint(new Vector3(15, 0, 0));
      waypointSystem.addWaypoint(new Vector3(25, 0, 0));
      
      waypointSystem.start();
      waypointSystem.advanceToNextWaypoint(); // Move to index 1
      
      // Remove waypoint at index 0
      waypointSystem.removeWaypoint(secondId);
      
      const status = waypointSystem.getStatus();
      expect(status.currentIndex).toBe(0); // Should adjust index
    });
  });
});