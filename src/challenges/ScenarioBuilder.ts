import { EventEmitter } from 'events';
import { Vector3 } from 'three';
import { 
  ScenarioConfig, 
  ScenarioElement, 
  ChallengeConfig, 
  ChallengeObjective,
  ChallengeType,
  ChallengeDifficulty,
  ScoringConfig 
} from './types';

export class ScenarioBuilder extends EventEmitter {
  private scenario: ScenarioConfig;
  private elements: Map<string, ScenarioElement> = new Map();
  private nextElementId: number = 1;

  constructor(name: string = 'Custom Scenario', environment: string = 'default') {
    super();
    this.scenario = {
      id: this.generateId(),
      name,
      description: '',
      environment,
      elements: [],
      spawnPoints: [new Vector3(0, 0, 0)]
    };
  }

  private generateId(): string {
    return `scenario_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public setName(name: string): void {
    this.scenario.name = name;
    this.emit('scenarioUpdated', this.scenario);
  }

  public setDescription(description: string): void {
    this.scenario.description = description;
    this.emit('scenarioUpdated', this.scenario);
  }

  public setEnvironment(environment: string): void {
    this.scenario.environment = environment;
    this.emit('scenarioUpdated', this.scenario);
  }

  public setBoundaries(min: Vector3, max: Vector3): void {
    this.scenario.boundaries = { min, max };
    this.emit('scenarioUpdated', this.scenario);
  }

  public addSpawnPoint(position: Vector3): void {
    this.scenario.spawnPoints.push(position);
    this.emit('spawnPointAdded', position);
  }

  public removeSpawnPoint(index: number): void {
    if (index >= 0 && index < this.scenario.spawnPoints.length) {
      this.scenario.spawnPoints.splice(index, 1);
      this.emit('spawnPointRemoved', index);
    }
  }

  public addElement(
    type: ScenarioElement['type'],
    position: Vector3,
    rotation: Vector3 = new Vector3(),
    scale: Vector3 = new Vector3(1, 1, 1),
    properties: { [key: string]: any } = {}
  ): string {
    const element: ScenarioElement = {
      id: `element_${this.nextElementId++}`,
      type,
      position: position.clone(),
      rotation: rotation.clone(),
      scale: scale.clone(),
      properties: { ...properties }
    };

    this.elements.set(element.id, element);
    this.updateScenarioElements();
    this.emit('elementAdded', element);
    
    return element.id;
  }

  public updateElement(
    elementId: string,
    updates: Partial<Omit<ScenarioElement, 'id'>>
  ): void {
    const element = this.elements.get(elementId);
    if (!element) return;

    if (updates.position) element.position = updates.position.clone();
    if (updates.rotation) element.rotation = updates.rotation.clone();
    if (updates.scale) element.scale = updates.scale.clone();
    if (updates.properties) element.properties = { ...element.properties, ...updates.properties };
    if (updates.type) element.type = updates.type;

    this.elements.set(elementId, element);
    this.updateScenarioElements();
    this.emit('elementUpdated', element);
  }

  public removeElement(elementId: string): void {
    if (this.elements.delete(elementId)) {
      this.updateScenarioElements();
      this.emit('elementRemoved', elementId);
    }
  }

  public duplicateElement(elementId: string): string | null {
    const element = this.elements.get(elementId);
    if (!element) return null;

    const newPosition = element.position.clone().add(new Vector3(2, 0, 2));
    return this.addElement(
      element.type,
      newPosition,
      element.rotation.clone(),
      element.scale.clone(),
      { ...element.properties }
    );
  }

  private updateScenarioElements(): void {
    this.scenario.elements = Array.from(this.elements.values());
  }

  public addObstacle(position: Vector3, size: Vector3 = new Vector3(1, 1, 1)): string {
    return this.addElement('obstacle', position, new Vector3(), size, {
      destructible: false,
      material: 'concrete'
    });
  }

  public addCheckpoint(position: Vector3, radius: number = 3): string {
    return this.addElement('checkpoint', position, new Vector3(), new Vector3(1, 1, 1), {
      radius,
      required: true
    });
  }

  public addParkingSpot(position: Vector3, rotation: Vector3, size: Vector3 = new Vector3(2.5, 0.1, 5)): string {
    return this.addElement('parking_spot', position, rotation, size, {
      difficulty: 'medium',
      timeLimit: 120
    });
  }

  public addTrafficLight(position: Vector3, rotation: Vector3): string {
    return this.addElement('traffic_light', position, rotation, new Vector3(1, 1, 1), {
      initialState: 'red',
      cycleTime: 30,
      phases: ['red', 'yellow', 'green']
    });
  }

  public addNPCVehicle(position: Vector3, rotation: Vector3, vehicleType: string = 'sedan'): string {
    return this.addElement('npc_vehicle', position, rotation, new Vector3(1, 1, 1), {
      vehicleType,
      behavior: 'traffic_follower',
      speed: 30,
      route: []
    });
  }

  public createChallengeFromScenario(
    challengeType: ChallengeType,
    difficulty: ChallengeDifficulty,
    timeLimit?: number
  ): ChallengeConfig {
    const objectives = this.generateObjectivesFromElements(challengeType);
    const scoring = this.generateScoringConfig(difficulty, challengeType);

    const challenge: ChallengeConfig = {
      id: `challenge_${this.scenario.id}`,
      name: `${this.scenario.name} Challenge`,
      description: this.scenario.description || `A ${challengeType} challenge in ${this.scenario.name}`,
      type: challengeType,
      difficulty,
      objectives,
      environment: this.scenario.environment,
      timeLimit,
      scoring
    };

    return challenge;
  }

  private generateObjectivesFromElements(challengeType: ChallengeType): ChallengeObjective[] {
    const objectives: ChallengeObjective[] = [];
    let objectiveId = 1;

    this.elements.forEach(element => {
      switch (element.type) {
        case 'checkpoint':
          objectives.push({
            id: `checkpoint_${objectiveId++}`,
            type: 'reach_position',
            description: `Reach checkpoint at (${Math.round(element.position.x)}, ${Math.round(element.position.z)})`,
            position: element.position.clone(),
            radius: element.properties.radius || 3,
            completed: false,
            required: element.properties.required !== false
          });
          break;

        case 'parking_spot':
          if (challengeType === ChallengeType.PARKING) {
            objectives.push({
              id: `parking_${objectiveId++}`,
              type: 'park_vehicle',
              description: 'Park in the designated spot',
              position: element.position.clone(),
              radius: 2,
              completed: false,
              required: true
            });
          }
          break;
      }
    });

    // Add default objective if none found
    if (objectives.length === 0) {
      objectives.push({
        id: 'complete_scenario',
        type: 'reach_position',
        description: 'Complete the scenario',
        position: this.scenario.spawnPoints[0]?.clone() || new Vector3(0, 0, 0),
        radius: 5,
        completed: false,
        required: true
      });
    }

    return objectives;
  }

  private generateScoringConfig(difficulty: ChallengeDifficulty, challengeType: ChallengeType): ScoringConfig {
    const baseScores = {
      [ChallengeDifficulty.EASY]: 1000,
      [ChallengeDifficulty.MEDIUM]: 1500,
      [ChallengeDifficulty.HARD]: 2000,
      [ChallengeDifficulty.EXPERT]: 3000
    };

    const collisionPenalties = {
      [ChallengeDifficulty.EASY]: 50,
      [ChallengeDifficulty.MEDIUM]: 100,
      [ChallengeDifficulty.HARD]: 200,
      [ChallengeDifficulty.EXPERT]: 300
    };

    return {
      baseScore: baseScores[difficulty],
      timeBonus: challengeType === ChallengeType.TIME_TRIAL,
      damageePenalty: true,
      collisionPenalty: collisionPenalties[difficulty],
      completionBonus: baseScores[difficulty] * 0.5,
      perfectRunBonus: challengeType === ChallengeType.OBSTACLE_COURSE ? baseScores[difficulty] : undefined
    };
  }

  public getScenario(): ScenarioConfig {
    return { ...this.scenario, elements: Array.from(this.elements.values()) };
  }

  public getElements(): ScenarioElement[] {
    return Array.from(this.elements.values());
  }

  public getElementById(elementId: string): ScenarioElement | undefined {
    return this.elements.get(elementId);
  }

  public getElementsByType(type: ScenarioElement['type']): ScenarioElement[] {
    return Array.from(this.elements.values()).filter(element => element.type === type);
  }

  public clear(): void {
    this.elements.clear();
    this.scenario.elements = [];
    this.nextElementId = 1;
    this.emit('scenarioCleared');
  }

  public loadScenario(scenario: ScenarioConfig): void {
    this.scenario = { ...scenario };
    this.elements.clear();
    
    scenario.elements.forEach(element => {
      this.elements.set(element.id, { ...element });
    });

    // Update next element ID
    const maxId = Math.max(
      0,
      ...Array.from(this.elements.keys())
        .map(id => parseInt(id.split('_')[1]) || 0)
    );
    this.nextElementId = maxId + 1;

    this.emit('scenarioLoaded', scenario);
  }

  public exportScenario(): string {
    return JSON.stringify(this.getScenario(), null, 2);
  }

  public importScenario(data: string): void {
    try {
      const scenario = JSON.parse(data) as ScenarioConfig;
      this.loadScenario(scenario);
    } catch (error) {
      throw new Error('Invalid scenario data format');
    }
  }

  public validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.scenario.name.trim()) {
      errors.push('Scenario name is required');
    }

    if (this.scenario.spawnPoints.length === 0) {
      errors.push('At least one spawn point is required');
    }

    if (this.elements.size === 0) {
      errors.push('Scenario must contain at least one element');
    }

    // Check for overlapping elements
    const positions = Array.from(this.elements.values()).map(e => e.position);
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        if (positions[i].distanceTo(positions[j]) < 1) {
          errors.push('Some elements are too close to each other');
          break;
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}