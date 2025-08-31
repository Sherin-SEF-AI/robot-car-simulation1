import { ScenarioBuilder } from '../ScenarioBuilder';
import { ChallengeType, ChallengeDifficulty } from '../types';
import { Vector3 } from 'three';

describe('ScenarioBuilder', () => {
  let scenarioBuilder: ScenarioBuilder;

  beforeEach(() => {
    scenarioBuilder = new ScenarioBuilder('Test Scenario', 'test_environment');
  });

  describe('initialization', () => {
    it('should create a scenario with default values', () => {
      const scenario = scenarioBuilder.getScenario();
      
      expect(scenario.name).toBe('Test Scenario');
      expect(scenario.environment).toBe('test_environment');
      expect(scenario.description).toBe('');
      expect(scenario.elements).toHaveLength(0);
      expect(scenario.spawnPoints).toHaveLength(1);
      expect(scenario.spawnPoints[0]).toEqual(new Vector3(0, 0, 0));
    });

    it('should generate unique scenario ID', () => {
      const builder1 = new ScenarioBuilder();
      const builder2 = new ScenarioBuilder();
      
      expect(builder1.getScenario().id).not.toBe(builder2.getScenario().id);
    });
  });

  describe('scenario configuration', () => {
    it('should update scenario name', () => {
      const updateSpy = jest.fn();
      scenarioBuilder.on('scenarioUpdated', updateSpy);

      scenarioBuilder.setName('Updated Name');
      
      expect(scenarioBuilder.getScenario().name).toBe('Updated Name');
      expect(updateSpy).toHaveBeenCalled();
    });

    it('should update scenario description', () => {
      const updateSpy = jest.fn();
      scenarioBuilder.on('scenarioUpdated', updateSpy);

      scenarioBuilder.setDescription('Test description');
      
      expect(scenarioBuilder.getScenario().description).toBe('Test description');
      expect(updateSpy).toHaveBeenCalled();
    });

    it('should update environment', () => {
      const updateSpy = jest.fn();
      scenarioBuilder.on('scenarioUpdated', updateSpy);

      scenarioBuilder.setEnvironment('city');
      
      expect(scenarioBuilder.getScenario().environment).toBe('city');
      expect(updateSpy).toHaveBeenCalled();
    });

    it('should set boundaries', () => {
      const min = new Vector3(-50, 0, -50);
      const max = new Vector3(50, 10, 50);
      
      scenarioBuilder.setBoundaries(min, max);
      
      const scenario = scenarioBuilder.getScenario();
      expect(scenario.boundaries?.min).toEqual(min);
      expect(scenario.boundaries?.max).toEqual(max);
    });
  });

  describe('spawn point management', () => {
    it('should add spawn points', () => {
      const addSpy = jest.fn();
      scenarioBuilder.on('spawnPointAdded', addSpy);

      const newSpawn = new Vector3(10, 0, 10);
      scenarioBuilder.addSpawnPoint(newSpawn);
      
      const spawnPoints = scenarioBuilder.getScenario().spawnPoints;
      expect(spawnPoints).toHaveLength(2);
      expect(spawnPoints[1]).toEqual(newSpawn);
      expect(addSpy).toHaveBeenCalledWith(newSpawn);
    });

    it('should remove spawn points', () => {
      const removeSpy = jest.fn();
      scenarioBuilder.on('spawnPointRemoved', removeSpy);

      scenarioBuilder.addSpawnPoint(new Vector3(10, 0, 10));
      scenarioBuilder.addSpawnPoint(new Vector3(20, 0, 20));
      
      scenarioBuilder.removeSpawnPoint(1); // Remove middle spawn point
      
      const spawnPoints = scenarioBuilder.getScenario().spawnPoints;
      expect(spawnPoints).toHaveLength(2);
      expect(removeSpy).toHaveBeenCalledWith(1);
    });

    it('should handle invalid spawn point removal', () => {
      const removeSpy = jest.fn();
      scenarioBuilder.on('spawnPointRemoved', removeSpy);

      scenarioBuilder.removeSpawnPoint(10); // Invalid index
      
      expect(removeSpy).not.toHaveBeenCalled();
    });
  });

  describe('element management', () => {
    it('should add elements', () => {
      const addSpy = jest.fn();
      scenarioBuilder.on('elementAdded', addSpy);

      const position = new Vector3(5, 0, 5);
      const elementId = scenarioBuilder.addElement('obstacle', position);
      
      expect(elementId).toBeDefined();
      expect(addSpy).toHaveBeenCalled();
      
      const elements = scenarioBuilder.getElements();
      expect(elements).toHaveLength(1);
      expect(elements[0].type).toBe('obstacle');
      expect(elements[0].position).toEqual(position);
    });

    it('should add elements with custom properties', () => {
      const position = new Vector3(10, 0, 10);
      const rotation = new Vector3(0, Math.PI / 2, 0);
      const scale = new Vector3(2, 1, 2);
      const properties = { material: 'metal', destructible: true };

      const elementId = scenarioBuilder.addElement('obstacle', position, rotation, scale, properties);
      
      const element = scenarioBuilder.getElementById(elementId);
      expect(element?.rotation).toEqual(rotation);
      expect(element?.scale).toEqual(scale);
      expect(element?.properties).toEqual(properties);
    });

    it('should update elements', () => {
      const updateSpy = jest.fn();
      scenarioBuilder.on('elementUpdated', updateSpy);

      const elementId = scenarioBuilder.addElement('checkpoint', new Vector3(0, 0, 0));
      const newPosition = new Vector3(15, 0, 15);
      
      scenarioBuilder.updateElement(elementId, { position: newPosition });
      
      const element = scenarioBuilder.getElementById(elementId);
      expect(element?.position).toEqual(newPosition);
      expect(updateSpy).toHaveBeenCalled();
    });

    it('should remove elements', () => {
      const removeSpy = jest.fn();
      scenarioBuilder.on('elementRemoved', removeSpy);

      const elementId = scenarioBuilder.addElement('obstacle', new Vector3(0, 0, 0));
      
      scenarioBuilder.removeElement(elementId);
      
      expect(scenarioBuilder.getElementById(elementId)).toBeUndefined();
      expect(removeSpy).toHaveBeenCalledWith(elementId);
    });

    it('should duplicate elements', () => {
      const originalId = scenarioBuilder.addElement('checkpoint', new Vector3(0, 0, 0));
      const duplicateId = scenarioBuilder.duplicateElement(originalId);
      
      expect(duplicateId).toBeDefined();
      expect(duplicateId).not.toBe(originalId);
      
      const elements = scenarioBuilder.getElements();
      expect(elements).toHaveLength(2);
      
      const duplicate = scenarioBuilder.getElementById(duplicateId!);
      expect(duplicate?.type).toBe('checkpoint');
      expect(duplicate?.position).toEqual(new Vector3(2, 0, 2)); // Offset position
    });

    it('should handle duplicate of non-existent element', () => {
      const result = scenarioBuilder.duplicateElement('non_existent');
      expect(result).toBeNull();
    });
  });

  describe('specialized element creation', () => {
    it('should add obstacles with default properties', () => {
      const position = new Vector3(10, 0, 10);
      const size = new Vector3(2, 2, 2);
      
      const elementId = scenarioBuilder.addObstacle(position, size);
      const element = scenarioBuilder.getElementById(elementId);
      
      expect(element?.type).toBe('obstacle');
      expect(element?.position).toEqual(position);
      expect(element?.scale).toEqual(size);
      expect(element?.properties.destructible).toBe(false);
      expect(element?.properties.material).toBe('concrete');
    });

    it('should add checkpoints with radius property', () => {
      const position = new Vector3(5, 0, 5);
      const radius = 4;
      
      const elementId = scenarioBuilder.addCheckpoint(position, radius);
      const element = scenarioBuilder.getElementById(elementId);
      
      expect(element?.type).toBe('checkpoint');
      expect(element?.properties.radius).toBe(radius);
      expect(element?.properties.required).toBe(true);
    });

    it('should add parking spots with orientation', () => {
      const position = new Vector3(0, 0, 0);
      const rotation = new Vector3(0, Math.PI / 4, 0);
      
      const elementId = scenarioBuilder.addParkingSpot(position, rotation);
      const element = scenarioBuilder.getElementById(elementId);
      
      expect(element?.type).toBe('parking_spot');
      expect(element?.rotation).toEqual(rotation);
      expect(element?.properties.difficulty).toBe('medium');
    });

    it('should add traffic lights with cycle properties', () => {
      const position = new Vector3(20, 0, 20);
      const rotation = new Vector3(0, 0, 0);
      
      const elementId = scenarioBuilder.addTrafficLight(position, rotation);
      const element = scenarioBuilder.getElementById(elementId);
      
      expect(element?.type).toBe('traffic_light');
      expect(element?.properties.initialState).toBe('red');
      expect(element?.properties.cycleTime).toBe(30);
      expect(element?.properties.phases).toEqual(['red', 'yellow', 'green']);
    });

    it('should add NPC vehicles with behavior properties', () => {
      const position = new Vector3(15, 0, 15);
      const rotation = new Vector3(0, Math.PI, 0);
      
      const elementId = scenarioBuilder.addNPCVehicle(position, rotation, 'truck');
      const element = scenarioBuilder.getElementById(elementId);
      
      expect(element?.type).toBe('npc_vehicle');
      expect(element?.properties.vehicleType).toBe('truck');
      expect(element?.properties.behavior).toBe('traffic_follower');
      expect(element?.properties.speed).toBe(30);
    });
  });

  describe('element querying', () => {
    beforeEach(() => {
      scenarioBuilder.addObstacle(new Vector3(0, 0, 0));
      scenarioBuilder.addCheckpoint(new Vector3(10, 0, 10));
      scenarioBuilder.addObstacle(new Vector3(20, 0, 20));
      scenarioBuilder.addParkingSpot(new Vector3(30, 0, 30), new Vector3(0, 0, 0));
    });

    it('should get elements by type', () => {
      const obstacles = scenarioBuilder.getElementsByType('obstacle');
      const checkpoints = scenarioBuilder.getElementsByType('checkpoint');
      const parkingSpots = scenarioBuilder.getElementsByType('parking_spot');
      
      expect(obstacles).toHaveLength(2);
      expect(checkpoints).toHaveLength(1);
      expect(parkingSpots).toHaveLength(1);
    });

    it('should get all elements', () => {
      const elements = scenarioBuilder.getElements();
      expect(elements).toHaveLength(4);
    });
  });

  describe('challenge generation', () => {
    beforeEach(() => {
      scenarioBuilder.addCheckpoint(new Vector3(10, 0, 10), 3);
      scenarioBuilder.addCheckpoint(new Vector3(20, 0, 20), 4);
      scenarioBuilder.addParkingSpot(new Vector3(30, 0, 30), new Vector3(0, 0, 0));
    });

    it('should create obstacle course challenge from scenario', () => {
      const challenge = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.OBSTACLE_COURSE,
        ChallengeDifficulty.MEDIUM,
        180
      );
      
      expect(challenge.type).toBe(ChallengeType.OBSTACLE_COURSE);
      expect(challenge.difficulty).toBe(ChallengeDifficulty.MEDIUM);
      expect(challenge.timeLimit).toBe(180);
      expect(challenge.objectives).toHaveLength(2); // Two checkpoints
      
      const checkpointObjectives = challenge.objectives.filter(obj => obj.type === 'reach_position');
      expect(checkpointObjectives).toHaveLength(2);
    });

    it('should create parking challenge from scenario', () => {
      const challenge = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.PARKING,
        ChallengeDifficulty.HARD
      );
      
      expect(challenge.type).toBe(ChallengeType.PARKING);
      expect(challenge.difficulty).toBe(ChallengeDifficulty.HARD);
      
      const parkingObjectives = challenge.objectives.filter(obj => obj.type === 'park_vehicle');
      expect(parkingObjectives).toHaveLength(1);
    });

    it('should generate appropriate scoring based on difficulty', () => {
      const easyChallenge = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.OBSTACLE_COURSE,
        ChallengeDifficulty.EASY
      );
      
      const expertChallenge = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.OBSTACLE_COURSE,
        ChallengeDifficulty.EXPERT
      );
      
      expect(expertChallenge.scoring.baseScore).toBeGreaterThan(easyChallenge.scoring.baseScore);
      expect(expertChallenge.scoring.collisionPenalty).toBeGreaterThan(easyChallenge.scoring.collisionPenalty);
    });

    it('should create default objective when no elements present', () => {
      const emptyBuilder = new ScenarioBuilder();
      const challenge = emptyBuilder.createChallengeFromScenario(
        ChallengeType.TIME_TRIAL,
        ChallengeDifficulty.MEDIUM
      );
      
      expect(challenge.objectives).toHaveLength(1);
      expect(challenge.objectives[0].type).toBe('reach_position');
      expect(challenge.objectives[0].description).toBe('Complete the scenario');
    });
  });

  describe('scenario operations', () => {
    it('should clear scenario', () => {
      const clearSpy = jest.fn();
      scenarioBuilder.on('scenarioCleared', clearSpy);

      scenarioBuilder.addObstacle(new Vector3(0, 0, 0));
      scenarioBuilder.addCheckpoint(new Vector3(10, 0, 10));
      
      scenarioBuilder.clear();
      
      expect(scenarioBuilder.getElements()).toHaveLength(0);
      expect(clearSpy).toHaveBeenCalled();
    });

    it('should load scenario', () => {
      const loadSpy = jest.fn();
      scenarioBuilder.on('scenarioLoaded', loadSpy);

      const testScenario = {
        id: 'test_scenario',
        name: 'Loaded Scenario',
        description: 'A loaded test scenario',
        environment: 'loaded_env',
        elements: [
          {
            id: 'element_1',
            type: 'obstacle' as const,
            position: new Vector3(5, 0, 5),
            rotation: new Vector3(0, 0, 0),
            scale: new Vector3(1, 1, 1),
            properties: {}
          }
        ],
        spawnPoints: [new Vector3(0, 0, 0), new Vector3(10, 0, 10)]
      };

      scenarioBuilder.loadScenario(testScenario);
      
      expect(scenarioBuilder.getScenario().name).toBe('Loaded Scenario');
      expect(scenarioBuilder.getElements()).toHaveLength(1);
      expect(loadSpy).toHaveBeenCalledWith(testScenario);
    });

    it('should export scenario as JSON', () => {
      scenarioBuilder.setName('Export Test');
      scenarioBuilder.addObstacle(new Vector3(5, 0, 5));
      
      const exported = scenarioBuilder.exportScenario();
      const parsed = JSON.parse(exported);
      
      expect(parsed.name).toBe('Export Test');
      expect(parsed.elements).toHaveLength(1);
    });

    it('should import scenario from JSON', () => {
      const scenarioData = {
        id: 'imported_scenario',
        name: 'Imported Scenario',
        description: 'Imported from JSON',
        environment: 'imported_env',
        elements: [],
        spawnPoints: [{ x: 0, y: 0, z: 0 }]
      };

      scenarioBuilder.importScenario(JSON.stringify(scenarioData));
      
      expect(scenarioBuilder.getScenario().name).toBe('Imported Scenario');
    });

    it('should handle invalid import data', () => {
      expect(() => {
        scenarioBuilder.importScenario('invalid json');
      }).toThrow('Invalid scenario data format');
    });
  });

  describe('validation', () => {
    it('should validate complete scenario', () => {
      scenarioBuilder.setName('Valid Scenario');
      scenarioBuilder.addObstacle(new Vector3(0, 0, 0));
      
      const validation = scenarioBuilder.validate();
      
      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should detect missing name', () => {
      scenarioBuilder.setName('');
      scenarioBuilder.addObstacle(new Vector3(0, 0, 0));
      
      const validation = scenarioBuilder.validate();
      
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('Scenario name is required');
    });

    it('should detect missing elements', () => {
      scenarioBuilder.setName('Valid Name');
      // No elements added
      
      const validation = scenarioBuilder.validate();
      
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('Scenario must contain at least one element');
    });

    it('should detect overlapping elements', () => {
      scenarioBuilder.setName('Valid Name');
      scenarioBuilder.addObstacle(new Vector3(0, 0, 0));
      scenarioBuilder.addObstacle(new Vector3(0.5, 0, 0.5)); // Very close to first obstacle
      
      const validation = scenarioBuilder.validate();
      
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('Some elements are too close to each other');
    });

    it('should validate scenario with proper spacing', () => {
      scenarioBuilder.setName('Valid Name');
      scenarioBuilder.addObstacle(new Vector3(0, 0, 0));
      scenarioBuilder.addObstacle(new Vector3(5, 0, 5)); // Properly spaced
      
      const validation = scenarioBuilder.validate();
      
      expect(validation.valid).toBe(true);
    });
  });
});