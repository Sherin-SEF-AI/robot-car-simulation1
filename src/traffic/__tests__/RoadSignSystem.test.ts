import { Vector3 } from 'three';
import { RoadSignSystem } from '../RoadSignSystem';
import { RoadSignType } from '../types';

describe('RoadSignSystem', () => {
  let roadSignSystem: RoadSignSystem;

  beforeEach(() => {
    roadSignSystem = new RoadSignSystem();
  });

  afterEach(() => {
    roadSignSystem.clear();
  });

  describe('road sign creation', () => {
    it('should add stop sign', () => {
      const position = new Vector3(10, 0, 10);
      const rotation = new Vector3(0, Math.PI / 2, 0);
      
      const id = roadSignSystem.addRoadSign(RoadSignType.STOP, position, rotation);
      
      expect(id).toBeDefined();
      expect(typeof id).toBe('string');
      
      const sign = roadSignSystem.getRoadSign(id);
      expect(sign).toBeDefined();
      expect(sign!.type).toBe(RoadSignType.STOP);
      expect(sign!.position).toEqual(position);
      expect(sign!.rotation).toEqual(rotation);
      expect(sign!.priority).toBe(10); // Stop signs have high priority
    });

    it('should add speed limit sign with speed value', () => {
      const position = new Vector3(0, 0, 0);
      const speedLimit = 60;
      
      const id = roadSignSystem.addRoadSign(
        RoadSignType.SPEED_LIMIT, 
        position, 
        new Vector3(), 
        speedLimit
      );
      
      const sign = roadSignSystem.getRoadSign(id);
      expect(sign!.type).toBe(RoadSignType.SPEED_LIMIT);
      expect(sign!.speedLimit).toBe(speedLimit);
      expect(sign!.priority).toBe(5);
    });

    it('should add yield sign', () => {
      const position = new Vector3(5, 0, 5);
      
      const id = roadSignSystem.addRoadSign(RoadSignType.YIELD, position);
      
      const sign = roadSignSystem.getRoadSign(id);
      expect(sign!.type).toBe(RoadSignType.YIELD);
      expect(sign!.priority).toBe(8);
    });

    it('should create mesh for road sign', () => {
      const position = new Vector3(0, 0, 0);
      
      const id = roadSignSystem.addRoadSign(RoadSignType.STOP, position);
      const meshes = roadSignSystem.getRoadSignMeshes();
      
      expect(meshes.has(id)).toBe(true);
      expect(meshes.get(id)).toBeDefined();
    });
  });

  describe('road sign removal', () => {
    it('should remove road sign and its mesh', () => {
      const position = new Vector3(0, 0, 0);
      
      const id = roadSignSystem.addRoadSign(RoadSignType.STOP, position);
      
      expect(roadSignSystem.getRoadSign(id)).toBeDefined();
      expect(roadSignSystem.getRoadSignMeshes().has(id)).toBe(true);
      
      roadSignSystem.removeRoadSign(id);
      
      expect(roadSignSystem.getRoadSign(id)).toBeUndefined();
      expect(roadSignSystem.getRoadSignMeshes().has(id)).toBe(false);
    });
  });

  describe('visible signs detection', () => {
    it('should find visible signs within view distance', () => {
      const position1 = new Vector3(10, 0, 0);
      const position2 = new Vector3(0, 0, 10);
      const position3 = new Vector3(100, 0, 0); // Far away
      
      roadSignSystem.addRoadSign(RoadSignType.STOP, position1);
      roadSignSystem.addRoadSign(RoadSignType.YIELD, position2);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, position3, new Vector3(), 50);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleDirection = new Vector3(1, 0, 0);
      const viewDistance = 50;
      
      const visibleSigns = roadSignSystem.getVisibleSigns(
        vehiclePosition, 
        vehicleDirection, 
        viewDistance
      );
      
      expect(visibleSigns.length).toBe(2); // Only first two should be visible
      expect(visibleSigns.some(sign => sign.type === RoadSignType.STOP)).toBe(true);
      expect(visibleSigns.some(sign => sign.type === RoadSignType.YIELD)).toBe(true);
    });

    it('should sort visible signs by priority and distance', () => {
      const stopPosition = new Vector3(20, 0, 0);
      const yieldPosition = new Vector3(10, 0, 0); // Closer but lower priority
      
      roadSignSystem.addRoadSign(RoadSignType.STOP, stopPosition);
      roadSignSystem.addRoadSign(RoadSignType.YIELD, yieldPosition);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleDirection = new Vector3(1, 0, 0);
      
      const visibleSigns = roadSignSystem.getVisibleSigns(
        vehiclePosition, 
        vehicleDirection, 
        50
      );
      
      expect(visibleSigns.length).toBe(2);
      expect(visibleSigns[0].type).toBe(RoadSignType.STOP); // Higher priority first
    });

    it('should not include signs behind vehicle', () => {
      const frontPosition = new Vector3(10, 0, 0);
      const behindPosition = new Vector3(-10, 0, 0);
      
      roadSignSystem.addRoadSign(RoadSignType.STOP, frontPosition);
      roadSignSystem.addRoadSign(RoadSignType.YIELD, behindPosition);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleDirection = new Vector3(1, 0, 0); // Moving forward
      
      const visibleSigns = roadSignSystem.getVisibleSigns(
        vehiclePosition, 
        vehicleDirection, 
        50
      );
      
      expect(visibleSigns.length).toBe(1);
      expect(visibleSigns[0].type).toBe(RoadSignType.STOP);
    });
  });

  describe('stop sign detection', () => {
    it('should find stop signs within radius', () => {
      const position1 = new Vector3(5, 0, 0);
      const position2 = new Vector3(0, 0, 5);
      const position3 = new Vector3(50, 0, 0); // Far away
      
      roadSignSystem.addRoadSign(RoadSignType.STOP, position1);
      roadSignSystem.addRoadSign(RoadSignType.STOP, position2);
      roadSignSystem.addRoadSign(RoadSignType.STOP, position3);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const stopSigns = roadSignSystem.getStopSigns(vehiclePosition, 10);
      
      expect(stopSigns.length).toBe(2);
    });

    it('should not find non-stop signs', () => {
      const position = new Vector3(5, 0, 0);
      
      roadSignSystem.addRoadSign(RoadSignType.YIELD, position);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, position, new Vector3(), 50);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const stopSigns = roadSignSystem.getStopSigns(vehiclePosition, 10);
      
      expect(stopSigns.length).toBe(0);
    });
  });

  describe('speed limit detection', () => {
    it('should find closest speed limit', () => {
      const position1 = new Vector3(10, 0, 0);
      const position2 = new Vector3(20, 0, 0);
      
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, position1, new Vector3(), 50);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, position2, new Vector3(), 70);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const speedLimit = roadSignSystem.getSpeedLimit(vehiclePosition, 50);
      
      expect(speedLimit).toBe(50); // Closer sign
    });

    it('should return null when no speed limit signs in range', () => {
      const position = new Vector3(100, 0, 0);
      
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, position, new Vector3(), 50);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const speedLimit = roadSignSystem.getSpeedLimit(vehiclePosition, 50);
      
      expect(speedLimit).toBeNull();
    });

    it('should ignore non-speed-limit signs', () => {
      const position = new Vector3(10, 0, 0);
      
      roadSignSystem.addRoadSign(RoadSignType.STOP, position);
      roadSignSystem.addRoadSign(RoadSignType.YIELD, position);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const speedLimit = roadSignSystem.getSpeedLimit(vehiclePosition, 50);
      
      expect(speedLimit).toBeNull();
    });
  });

  describe('yield sign detection', () => {
    it('should detect when vehicle should yield', () => {
      const position = new Vector3(10, 0, 0);
      
      roadSignSystem.addRoadSign(RoadSignType.YIELD, position);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleDirection = new Vector3(1, 0, 0); // Moving toward yield sign
      
      const shouldYield = roadSignSystem.shouldYield(vehiclePosition, vehicleDirection, 15);
      
      expect(shouldYield).toBe(true);
    });

    it('should not yield when moving away from sign', () => {
      const position = new Vector3(10, 0, 0);
      
      roadSignSystem.addRoadSign(RoadSignType.YIELD, position);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleDirection = new Vector3(-1, 0, 0); // Moving away
      
      const shouldYield = roadSignSystem.shouldYield(vehiclePosition, vehicleDirection, 15);
      
      expect(shouldYield).toBe(false);
    });

    it('should not yield when too far from yield sign', () => {
      const position = new Vector3(50, 0, 0);
      
      roadSignSystem.addRoadSign(RoadSignType.YIELD, position);
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleDirection = new Vector3(1, 0, 0);
      
      const shouldYield = roadSignSystem.shouldYield(vehiclePosition, vehicleDirection, 15);
      
      expect(shouldYield).toBe(false);
    });
  });

  describe('multiple sign types', () => {
    it('should handle different sign types correctly', () => {
      const positions = [
        new Vector3(10, 0, 0),
        new Vector3(20, 0, 0),
        new Vector3(30, 0, 0),
        new Vector3(40, 0, 0)
      ];
      
      roadSignSystem.addRoadSign(RoadSignType.STOP, positions[0]);
      roadSignSystem.addRoadSign(RoadSignType.YIELD, positions[1]);
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, positions[2], new Vector3(), 60);
      roadSignSystem.addRoadSign(RoadSignType.NO_ENTRY, positions[3]);
      
      const signs = roadSignSystem.getRoadSigns();
      expect(signs.size).toBe(4);
      
      const signTypes = Array.from(signs.values()).map(sign => sign.type);
      expect(signTypes).toContain(RoadSignType.STOP);
      expect(signTypes).toContain(RoadSignType.YIELD);
      expect(signTypes).toContain(RoadSignType.SPEED_LIMIT);
      expect(signTypes).toContain(RoadSignType.NO_ENTRY);
    });
  });

  describe('clear functionality', () => {
    it('should clear all road signs and meshes', () => {
      roadSignSystem.addRoadSign(RoadSignType.STOP, new Vector3(0, 0, 0));
      roadSignSystem.addRoadSign(RoadSignType.YIELD, new Vector3(10, 0, 0));
      roadSignSystem.addRoadSign(RoadSignType.SPEED_LIMIT, new Vector3(20, 0, 0), new Vector3(), 50);
      
      expect(roadSignSystem.getRoadSigns().size).toBe(3);
      expect(roadSignSystem.getRoadSignMeshes().size).toBe(3);
      
      roadSignSystem.clear();
      
      expect(roadSignSystem.getRoadSigns().size).toBe(0);
      expect(roadSignSystem.getRoadSignMeshes().size).toBe(0);
    });
  });
});