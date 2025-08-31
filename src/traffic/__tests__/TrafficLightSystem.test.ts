import { Vector3 } from 'three';
import { TrafficLightSystem } from '../TrafficLightSystem';
import { TrafficLightState } from '../types';

describe('TrafficLightSystem', () => {
  let trafficLightSystem: TrafficLightSystem;

  beforeEach(() => {
    trafficLightSystem = new TrafficLightSystem();
  });

  afterEach(() => {
    trafficLightSystem.clear();
  });

  describe('traffic light creation', () => {
    it('should add traffic light with default duration', () => {
      const position = new Vector3(10, 0, 10);
      const direction = new Vector3(0, 0, 1);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      
      expect(id).toBeDefined();
      expect(typeof id).toBe('string');
      
      const light = trafficLightSystem.getTrafficLight(id);
      expect(light).toBeDefined();
      expect(light!.position).toEqual(position);
      expect(light!.direction).toEqual(direction.normalize());
      expect(light!.state).toBe(TrafficLightState.RED);
    });

    it('should add traffic light with custom duration', () => {
      const position = new Vector3(0, 0, 0);
      const direction = new Vector3(1, 0, 0);
      const duration = { red: 45, yellow: 3, green: 30 };
      
      const id = trafficLightSystem.addTrafficLight(position, direction, duration);
      const light = trafficLightSystem.getTrafficLight(id);
      
      expect(light!.duration).toEqual(duration);
    });

    it('should create mesh for traffic light', () => {
      const position = new Vector3(5, 0, 5);
      const direction = new Vector3(0, 0, -1);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      const meshes = trafficLightSystem.getTrafficLightMeshes();
      
      expect(meshes.has(id)).toBe(true);
      expect(meshes.get(id)).toBeDefined();
    });
  });

  describe('traffic light removal', () => {
    it('should remove traffic light and its mesh', () => {
      const position = new Vector3(0, 0, 0);
      const direction = new Vector3(1, 0, 0);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      
      expect(trafficLightSystem.getTrafficLight(id)).toBeDefined();
      expect(trafficLightSystem.getTrafficLightMeshes().has(id)).toBe(true);
      
      trafficLightSystem.removeTrafficLight(id);
      
      expect(trafficLightSystem.getTrafficLight(id)).toBeUndefined();
      expect(trafficLightSystem.getTrafficLightMeshes().has(id)).toBe(false);
    });
  });

  describe('traffic light state transitions', () => {
    it('should transition from red to green', () => {
      const position = new Vector3(0, 0, 0);
      const direction = new Vector3(1, 0, 0);
      const duration = { red: 1, yellow: 1, green: 1 }; // Short durations for testing
      
      const id = trafficLightSystem.addTrafficLight(position, direction, duration);
      const light = trafficLightSystem.getTrafficLight(id)!;
      
      expect(light.state).toBe(TrafficLightState.RED);
      
      // Update for red duration
      trafficLightSystem.update(1.1); // Slightly more than red duration
      
      expect(light.state).toBe(TrafficLightState.GREEN);
    });

    it('should transition from green to yellow', () => {
      const position = new Vector3(0, 0, 0);
      const direction = new Vector3(1, 0, 0);
      const duration = { red: 1, yellow: 1, green: 1 };
      
      const id = trafficLightSystem.addTrafficLight(position, direction, duration);
      const light = trafficLightSystem.getTrafficLight(id)!;
      
      // Set to green state
      light.state = TrafficLightState.GREEN;
      light.timer = 0;
      
      trafficLightSystem.update(1.1);
      
      expect(light.state).toBe(TrafficLightState.YELLOW);
    });

    it('should transition from yellow to red', () => {
      const position = new Vector3(0, 0, 0);
      const direction = new Vector3(1, 0, 0);
      const duration = { red: 1, yellow: 1, green: 1 };
      
      const id = trafficLightSystem.addTrafficLight(position, direction, duration);
      const light = trafficLightSystem.getTrafficLight(id)!;
      
      // Set to yellow state
      light.state = TrafficLightState.YELLOW;
      light.timer = 0;
      
      trafficLightSystem.update(1.1);
      
      expect(light.state).toBe(TrafficLightState.RED);
    });

    it('should reset timer on state transition', () => {
      const position = new Vector3(0, 0, 0);
      const direction = new Vector3(1, 0, 0);
      const duration = { red: 2, yellow: 1, green: 2 };
      
      const id = trafficLightSystem.addTrafficLight(position, direction, duration);
      const light = trafficLightSystem.getTrafficLight(id)!;
      
      // Update to just before transition
      trafficLightSystem.update(1.9);
      expect(light.timer).toBeCloseTo(1.9, 1);
      expect(light.state).toBe(TrafficLightState.RED);
      
      // Update to trigger transition
      trafficLightSystem.update(0.2);
      expect(light.timer).toBeCloseTo(0.1, 1); // Timer should reset
      expect(light.state).toBe(TrafficLightState.GREEN);
    });
  });

  describe('traffic light queries', () => {
    it('should find traffic light at position', () => {
      const position = new Vector3(10, 0, 10);
      const direction = new Vector3(0, 0, 1);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      
      const foundLight = trafficLightSystem.getTrafficLightAtPosition(
        new Vector3(12, 0, 12), 5
      );
      
      expect(foundLight).toBeDefined();
      expect(foundLight!.id).toBe(id);
    });

    it('should not find traffic light outside radius', () => {
      const position = new Vector3(10, 0, 10);
      const direction = new Vector3(0, 0, 1);
      
      trafficLightSystem.addTrafficLight(position, direction);
      
      const foundLight = trafficLightSystem.getTrafficLightAtPosition(
        new Vector3(50, 0, 50), 5
      );
      
      expect(foundLight).toBeNull();
    });

    it('should detect red light for approaching vehicle', () => {
      const position = new Vector3(0, 0, 10);
      const direction = new Vector3(0, 0, -1);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      const light = trafficLightSystem.getTrafficLight(id)!;
      light.state = TrafficLightState.RED;
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleDirection = new Vector3(0, 0, 1);
      
      const isRedLight = trafficLightSystem.isRedLight(
        vehiclePosition, vehicleDirection, 15
      );
      
      expect(isRedLight).toBe(true);
    });

    it('should not detect red light when not approaching', () => {
      const position = new Vector3(0, 0, 10);
      const direction = new Vector3(0, 0, -1);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      const light = trafficLightSystem.getTrafficLight(id)!;
      light.state = TrafficLightState.RED;
      
      const vehiclePosition = new Vector3(0, 0, 0);
      const vehicleDirection = new Vector3(0, 0, -1); // Moving away
      
      const isRedLight = trafficLightSystem.isRedLight(
        vehiclePosition, vehicleDirection, 15
      );
      
      expect(isRedLight).toBe(false);
    });

    it('should determine when vehicle should stop', () => {
      const position = new Vector3(0, 0, 20);
      const direction = new Vector3(0, 0, -1);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      const light = trafficLightSystem.getTrafficLight(id)!;
      
      const vehiclePosition = new Vector3(0, 0, 10);
      const vehicleDirection = new Vector3(0, 0, 1);
      
      // Test red light
      light.state = TrafficLightState.RED;
      expect(trafficLightSystem.shouldStop(vehiclePosition, vehicleDirection, 15)).toBe(true);
      
      // Test yellow light close to intersection
      light.state = TrafficLightState.YELLOW;
      expect(trafficLightSystem.shouldStop(vehiclePosition, vehicleDirection, 15)).toBe(true);
      
      // Test green light
      light.state = TrafficLightState.GREEN;
      expect(trafficLightSystem.shouldStop(vehiclePosition, vehicleDirection, 15)).toBe(false);
    });
  });

  describe('manual state control', () => {
    it('should manually set traffic light state', () => {
      const position = new Vector3(0, 0, 0);
      const direction = new Vector3(1, 0, 0);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      const light = trafficLightSystem.getTrafficLight(id)!;
      
      expect(light.state).toBe(TrafficLightState.RED);
      
      trafficLightSystem.setTrafficLightState(id, TrafficLightState.GREEN);
      
      expect(light.state).toBe(TrafficLightState.GREEN);
      expect(light.timer).toBe(0); // Timer should reset
    });

    it('should manually set traffic light duration', () => {
      const position = new Vector3(0, 0, 0);
      const direction = new Vector3(1, 0, 0);
      
      const id = trafficLightSystem.addTrafficLight(position, direction);
      const newDuration = { red: 60, yellow: 10, green: 50 };
      
      trafficLightSystem.setTrafficLightDuration(id, newDuration);
      
      const light = trafficLightSystem.getTrafficLight(id)!;
      expect(light.duration).toEqual(newDuration);
    });
  });

  describe('multiple traffic lights', () => {
    it('should handle multiple traffic lights independently', () => {
      const light1Id = trafficLightSystem.addTrafficLight(
        new Vector3(0, 0, 0),
        new Vector3(1, 0, 0),
        { red: 1, yellow: 1, green: 1 }
      );
      
      const light2Id = trafficLightSystem.addTrafficLight(
        new Vector3(10, 0, 0),
        new Vector3(0, 0, 1),
        { red: 2, yellow: 1, green: 2 }
      );
      
      const light1 = trafficLightSystem.getTrafficLight(light1Id)!;
      const light2 = trafficLightSystem.getTrafficLight(light2Id)!;
      
      // Both start as red
      expect(light1.state).toBe(TrafficLightState.RED);
      expect(light2.state).toBe(TrafficLightState.RED);
      
      // Update for 1.1 seconds
      trafficLightSystem.update(1.1);
      
      // Light1 should transition to green, light2 should still be red
      expect(light1.state).toBe(TrafficLightState.GREEN);
      expect(light2.state).toBe(TrafficLightState.RED);
      
      // Update for another 1 second
      trafficLightSystem.update(1.0);
      
      // Light2 should now transition to green
      expect(light2.state).toBe(TrafficLightState.GREEN);
    });
  });

  describe('clear functionality', () => {
    it('should clear all traffic lights and meshes', () => {
      trafficLightSystem.addTrafficLight(new Vector3(0, 0, 0), new Vector3(1, 0, 0));
      trafficLightSystem.addTrafficLight(new Vector3(10, 0, 0), new Vector3(0, 0, 1));
      
      expect(trafficLightSystem.getTrafficLights().size).toBe(2);
      expect(trafficLightSystem.getTrafficLightMeshes().size).toBe(2);
      
      trafficLightSystem.clear();
      
      expect(trafficLightSystem.getTrafficLights().size).toBe(0);
      expect(trafficLightSystem.getTrafficLightMeshes().size).toBe(0);
    });
  });
});