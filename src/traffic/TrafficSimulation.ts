import { Vector3, Object3D } from 'three';
import { NPCVehicleSystem } from './NPCVehicleSystem';
import { TrafficLightSystem } from './TrafficLightSystem';
import { RoadSignSystem } from './RoadSignSystem';
import { TrafficRulesEngine } from './TrafficRulesEngine';
import { TrafficConfig, TrafficScenario, TrafficFlow, RoadSignType } from './types';
import { PathPlanning } from '../ai/PathPlanning';

export class TrafficSimulation {
  private npcVehicleSystem: NPCVehicleSystem;
  private trafficLightSystem: TrafficLightSystem;
  private roadSignSystem: RoadSignSystem;
  private trafficRulesEngine: TrafficRulesEngine;
  private pathPlanning: PathPlanning;
  private config: TrafficConfig;
  private isRunning: boolean = false;
  private scene: Object3D | null = null;

  constructor(pathPlanning: PathPlanning) {
    this.pathPlanning = pathPlanning;
    this.npcVehicleSystem = new NPCVehicleSystem(pathPlanning);
    this.trafficLightSystem = new TrafficLightSystem();
    this.roadSignSystem = new RoadSignSystem();
    this.trafficRulesEngine = new TrafficRulesEngine(
      this.trafficLightSystem, 
      this.roadSignSystem
    );

    this.config = {
      enabled: true,
      scenario: this.createDefaultScenario(),
      debugMode: false,
      visualizeRules: false,
      performanceMode: false
    };
  }

  public initialize(scene: Object3D): void {
    this.scene = scene;
    this.loadScenario(this.config.scenario);
  }

  public start(): void {
    if (!this.config.enabled) return;
    
    this.isRunning = true;
    
    if (this.scene) {
      this.npcVehicleSystem.addVehicleMeshesToScene(this.scene);
      this.trafficLightSystem.addTrafficLightMeshesToScene(this.scene);
      this.roadSignSystem.addRoadSignMeshesToScene(this.scene);
    }
  }

  public stop(): void {
    this.isRunning = false;
    
    if (this.scene) {
      this.npcVehicleSystem.removeVehicleMeshesFromScene(this.scene);
      this.trafficLightSystem.removeTrafficLightMeshesFromScene(this.scene);
      this.roadSignSystem.removeRoadSignMeshesFromScene(this.scene);
    }
  }

  public update(deltaTime: number, playerPosition: Vector3): void {
    if (!this.isRunning || !this.config.enabled) return;

    // Update traffic lights
    this.trafficLightSystem.update(deltaTime);

    // Update NPC vehicles
    this.npcVehicleSystem.update(deltaTime, playerPosition);

    // Apply traffic rules to all vehicles
    const vehicles = this.npcVehicleSystem.getVehicles();
    for (const vehicle of vehicles.values()) {
      this.trafficRulesEngine.applyRules(vehicle, vehicles);
    }

    // Performance optimization in performance mode
    if (this.config.performanceMode) {
      this.optimizePerformance(playerPosition);
    }
  }

  public loadScenario(scenario: TrafficScenario): void {
    this.clearCurrentScenario();
    
    // Load traffic lights
    for (const lightConfig of scenario.trafficLights) {
      this.trafficLightSystem.addTrafficLight(
        lightConfig.position,
        lightConfig.direction,
        lightConfig.duration
      );
    }

    // Load road signs
    for (const signConfig of scenario.roadSigns) {
      this.roadSignSystem.addRoadSign(
        signConfig.type,
        signConfig.position,
        signConfig.rotation,
        signConfig.speedLimit
      );
    }

    // Load traffic rules
    for (const rule of scenario.trafficRules) {
      this.trafficRulesEngine.addRule(rule);
    }

    // Configure NPC vehicle system
    this.npcVehicleSystem.setSpawnPoints(scenario.spawnPoints);
    this.npcVehicleSystem.setRoutes(scenario.routes);
    this.npcVehicleSystem.setTrafficFlow(scenario.trafficFlow);

    this.config.scenario = scenario;
  }

  private clearCurrentScenario(): void {
    this.npcVehicleSystem.clear();
    this.trafficLightSystem.clear();
    this.roadSignSystem.clear();
    this.trafficRulesEngine.clear();
  }

  private createDefaultScenario(): TrafficScenario {
    return {
      id: 'default',
      name: 'Default City Traffic',
      description: 'Basic city traffic scenario with traffic lights and road signs',
      trafficLights: [
        {
          id: 'light_1',
          position: new Vector3(0, 0, 50),
          state: 'red' as any,
          timer: 0,
          duration: { red: 30, yellow: 5, green: 25 },
          direction: new Vector3(0, 0, -1)
        },
        {
          id: 'light_2',
          position: new Vector3(50, 0, 0),
          state: 'green' as any,
          timer: 0,
          duration: { red: 30, yellow: 5, green: 25 },
          direction: new Vector3(-1, 0, 0)
        }
      ],
      roadSigns: [
        {
          id: 'stop_1',
          type: RoadSignType.STOP,
          position: new Vector3(-30, 0, 30),
          rotation: new Vector3(0, 0, 0)
        },
        {
          id: 'speed_1',
          type: RoadSignType.SPEED_LIMIT,
          position: new Vector3(30, 0, -30),
          rotation: new Vector3(0, Math.PI, 0),
          speedLimit: 50
        }
      ],
      trafficRules: [],
      trafficFlow: {
        density: 0.5,
        averageSpeed: 50,
        spawnRate: 0.1,
        despawnDistance: 200,
        maxVehicles: 15
      },
      spawnPoints: [
        new Vector3(-100, 0, 0),
        new Vector3(100, 0, 0),
        new Vector3(0, 0, -100),
        new Vector3(0, 0, 100)
      ],
      routes: [
        [
          new Vector3(-100, 0, 0),
          new Vector3(-50, 0, 0),
          new Vector3(0, 0, 0),
          new Vector3(50, 0, 0),
          new Vector3(100, 0, 0)
        ],
        [
          new Vector3(0, 0, -100),
          new Vector3(0, 0, -50),
          new Vector3(0, 0, 0),
          new Vector3(0, 0, 50),
          new Vector3(0, 0, 100)
        ]
      ]
    };
  }

  private optimizePerformance(playerPosition: Vector3): void {
    const vehicles = this.npcVehicleSystem.getVehicles();
    const maxDistance = 150;
    
    // Reduce update frequency for distant vehicles
    for (const vehicle of vehicles.values()) {
      const distance = vehicle.position.distanceTo(playerPosition);
      if (distance > maxDistance) {
        // Skip detailed updates for distant vehicles
        continue;
      }
    }
  }

  public setConfig(config: Partial<TrafficConfig>): void {
    this.config = { ...this.config, ...config };
    
    if (config.scenario) {
      this.loadScenario(config.scenario);
    }
  }

  public getConfig(): TrafficConfig {
    return { ...this.config };
  }

  public setTrafficDensity(density: number): void {
    const flow = { ...this.config.scenario.trafficFlow };
    flow.density = Math.max(0, Math.min(1, density));
    flow.spawnRate = flow.density * 0.2; // Adjust spawn rate based on density
    flow.maxVehicles = Math.floor(flow.density * 30);
    
    this.npcVehicleSystem.setTrafficFlow(flow);
    this.config.scenario.trafficFlow = flow;
  }

  public setAverageSpeed(speed: number): void {
    const flow = { ...this.config.scenario.trafficFlow };
    flow.averageSpeed = Math.max(10, Math.min(120, speed));
    
    this.npcVehicleSystem.setTrafficFlow(flow);
    this.config.scenario.trafficFlow = flow;
  }

  public addTrafficLight(position: Vector3, direction: Vector3): string {
    const id = this.trafficLightSystem.addTrafficLight(position, direction);
    
    // Add to current scenario
    const light = this.trafficLightSystem.getTrafficLight(id);
    if (light) {
      this.config.scenario.trafficLights.push(light);
    }
    
    return id;
  }

  public addRoadSign(type: RoadSignType, position: Vector3, speedLimit?: number): string {
    const id = this.roadSignSystem.addRoadSign(type, position, new Vector3(), speedLimit);
    
    // Add to current scenario
    const sign = this.roadSignSystem.getRoadSign(id);
    if (sign) {
      this.config.scenario.roadSigns.push(sign);
    }
    
    return id;
  }

  public getTrafficStatistics() {
    const vehicles = this.npcVehicleSystem.getVehicles();
    const totalVehicles = vehicles.size;
    let totalSpeed = 0;
    let violations = 0;

    for (const vehicle of vehicles.values()) {
      totalSpeed += vehicle.currentSpeed;
      const vehicleViolations = this.trafficRulesEngine.getViolations(vehicle);
      violations += vehicleViolations.length;
    }

    return {
      totalVehicles,
      averageSpeed: totalVehicles > 0 ? totalSpeed / totalVehicles : 0,
      violations,
      trafficLights: this.trafficLightSystem.getTrafficLights().size,
      roadSigns: this.roadSignSystem.getRoadSigns().size
    };
  }

  public getNPCVehicleSystem(): NPCVehicleSystem {
    return this.npcVehicleSystem;
  }

  public getTrafficLightSystem(): TrafficLightSystem {
    return this.trafficLightSystem;
  }

  public getRoadSignSystem(): RoadSignSystem {
    return this.roadSignSystem;
  }

  public getTrafficRulesEngine(): TrafficRulesEngine {
    return this.trafficRulesEngine;
  }

  public isEnabled(): boolean {
    return this.config.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
    
    if (enabled && !this.isRunning) {
      this.start();
    } else if (!enabled && this.isRunning) {
      this.stop();
    }
  }

  public dispose(): void {
    this.stop();
    this.clearCurrentScenario();
  }
}