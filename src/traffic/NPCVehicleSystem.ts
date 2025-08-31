import { Vector3, Object3D, BoxGeometry, MeshLambertMaterial, Mesh } from 'three';
import { NPCVehicle, NPCBehavior, NPCBehaviorType, NPCVehicleState, TrafficFlow } from './types';
import { PathPlanning } from '../ai/PathPlanning';

export class NPCVehicleSystem {
  private vehicles: Map<string, NPCVehicle> = new Map();
  private vehicleMeshes: Map<string, Object3D> = new Map();
  private pathPlanning: PathPlanning;
  private spawnPoints: Vector3[] = [];
  private routes: Vector3[][] = [];
  private trafficFlow: TrafficFlow;
  private lastSpawnTime: number = 0;
  private vehicleIdCounter: number = 0;

  constructor(pathPlanning: PathPlanning) {
    this.pathPlanning = pathPlanning;
    this.trafficFlow = {
      density: 0.5,
      averageSpeed: 50,
      spawnRate: 0.1,
      despawnDistance: 200,
      maxVehicles: 20
    };
  }

  public setSpawnPoints(points: Vector3[]): void {
    this.spawnPoints = points;
  }

  public setRoutes(routes: Vector3[][]): void {
    this.routes = routes;
  }

  public setTrafficFlow(flow: TrafficFlow): void {
    this.trafficFlow = flow;
  }

  public update(deltaTime: number, playerPosition: Vector3): void {
    this.updateVehicles(deltaTime, playerPosition);
    this.spawnVehicles(deltaTime);
    this.despawnDistantVehicles(playerPosition);
  }

  private updateVehicles(deltaTime: number, playerPosition: Vector3): void {
    for (const [id, vehicle] of this.vehicles) {
      this.updateVehicleBehavior(vehicle, deltaTime);
      this.updateVehicleMovement(vehicle, deltaTime);
      this.updateVehicleMesh(vehicle);
    }
  }

  private updateVehicleBehavior(vehicle: NPCVehicle, deltaTime: number): void {
    const now = Date.now();
    
    // Update decision making based on reaction time
    if (now - vehicle.lastDecision > vehicle.behavior.reactionTime * 1000) {
      this.makeVehicleDecision(vehicle);
      vehicle.lastDecision = now;
    }

    // Update vehicle state based on current conditions
    this.updateVehicleState(vehicle);
  }

  private makeVehicleDecision(vehicle: NPCVehicle): void {
    // Check for nearby vehicles
    const nearbyVehicles = this.getNearbyVehicles(vehicle, 50);
    
    // Adjust speed based on traffic
    if (nearbyVehicles.length > 0) {
      const leadVehicle = this.getLeadVehicle(vehicle, nearbyVehicles);
      if (leadVehicle) {
        this.followVehicle(vehicle, leadVehicle);
      }
    } else {
      // No traffic, drive at target speed
      vehicle.targetSpeed = this.trafficFlow.averageSpeed * this.getSpeedVariation(vehicle);
    }

    // Check if need to change lanes or turn
    this.checkLaneChange(vehicle);
    this.checkTurning(vehicle);
  }

  private updateVehicleState(vehicle: NPCVehicle): void {
    const distanceToWaypoint = vehicle.position.distanceTo(
      vehicle.route[vehicle.currentWaypoint] || vehicle.position
    );

    if (distanceToWaypoint < 5) {
      vehicle.currentWaypoint++;
      if (vehicle.currentWaypoint >= vehicle.route.length) {
        // Route completed, generate new route or remove vehicle
        this.generateNewRoute(vehicle);
      }
    }

    // Update state based on speed and conditions
    if (vehicle.currentSpeed < 1) {
      vehicle.state = NPCVehicleState.WAITING;
    } else if (Math.abs(vehicle.currentSpeed - vehicle.targetSpeed) > 10) {
      vehicle.state = vehicle.currentSpeed < vehicle.targetSpeed ? 
        NPCVehicleState.DRIVING : NPCVehicleState.STOPPING;
    } else {
      vehicle.state = NPCVehicleState.DRIVING;
    }
  }

  private updateVehicleMovement(vehicle: NPCVehicle, deltaTime: number): void {
    // Calculate target direction
    const targetWaypoint = vehicle.route[vehicle.currentWaypoint];
    if (!targetWaypoint) return;

    const direction = new Vector3()
      .subVectors(targetWaypoint, vehicle.position)
      .normalize();

    // Update speed based on target
    const speedDiff = vehicle.targetSpeed - vehicle.currentSpeed;
    const acceleration = Math.sign(speedDiff) * Math.min(
      Math.abs(speedDiff) / deltaTime,
      vehicle.behavior.maxAcceleration
    );

    vehicle.currentSpeed += acceleration * deltaTime;
    vehicle.currentSpeed = Math.max(0, vehicle.currentSpeed);

    // Update velocity
    vehicle.velocity.copy(direction).multiplyScalar(vehicle.currentSpeed);

    // Update position
    const movement = vehicle.velocity.clone().multiplyScalar(deltaTime);
    vehicle.position.add(movement);

    // Update rotation to face movement direction
    if (vehicle.velocity.length() > 0.1) {
      vehicle.rotation.y = Math.atan2(vehicle.velocity.x, vehicle.velocity.z);
    }
  }

  private updateVehicleMesh(vehicle: NPCVehicle): void {
    const mesh = this.vehicleMeshes.get(vehicle.id);
    if (mesh) {
      mesh.position.copy(vehicle.position);
      mesh.rotation.y = vehicle.rotation.y;
    }
  }

  private spawnVehicles(deltaTime: number): void {
    const now = Date.now();
    const timeSinceLastSpawn = (now - this.lastSpawnTime) / 1000;

    if (timeSinceLastSpawn > 1 / this.trafficFlow.spawnRate && 
        this.vehicles.size < this.trafficFlow.maxVehicles) {
      this.spawnVehicle();
      this.lastSpawnTime = now;
    }
  }

  private spawnVehicle(): void {
    if (this.spawnPoints.length === 0 || this.routes.length === 0) return;

    const spawnPoint = this.spawnPoints[Math.floor(Math.random() * this.spawnPoints.length)];
    const route = this.routes[Math.floor(Math.random() * this.routes.length)];
    
    const vehicle: NPCVehicle = {
      id: `npc_${this.vehicleIdCounter++}`,
      position: spawnPoint.clone(),
      velocity: new Vector3(),
      rotation: new Vector3(),
      targetSpeed: this.trafficFlow.averageSpeed * this.getRandomSpeedVariation(),
      currentSpeed: 0,
      route: route.map(point => point.clone()),
      currentWaypoint: 0,
      behavior: this.generateRandomBehavior(),
      state: NPCVehicleState.DRIVING,
      lastDecision: Date.now()
    };

    this.vehicles.set(vehicle.id, vehicle);
    this.createVehicleMesh(vehicle);
  }

  private createVehicleMesh(vehicle: NPCVehicle): void {
    const geometry = new BoxGeometry(4, 1.5, 2);
    const material = new MeshLambertMaterial({ 
      color: this.getRandomVehicleColor() 
    });
    const mesh = new Mesh(geometry, material);
    
    mesh.position.copy(vehicle.position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    this.vehicleMeshes.set(vehicle.id, mesh);
  }

  private despawnDistantVehicles(playerPosition: Vector3): void {
    const vehiclesToRemove: string[] = [];

    for (const [id, vehicle] of this.vehicles) {
      const distance = vehicle.position.distanceTo(playerPosition);
      if (distance > this.trafficFlow.despawnDistance) {
        vehiclesToRemove.push(id);
      }
    }

    vehiclesToRemove.forEach(id => this.removeVehicle(id));
  }

  private removeVehicle(id: string): void {
    this.vehicles.delete(id);
    const mesh = this.vehicleMeshes.get(id);
    if (mesh && mesh.parent) {
      mesh.parent.remove(mesh);
    }
    this.vehicleMeshes.delete(id);
  }

  private getNearbyVehicles(vehicle: NPCVehicle, radius: number): NPCVehicle[] {
    const nearby: NPCVehicle[] = [];
    
    for (const [id, otherVehicle] of this.vehicles) {
      if (id !== vehicle.id) {
        const distance = vehicle.position.distanceTo(otherVehicle.position);
        if (distance <= radius) {
          nearby.push(otherVehicle);
        }
      }
    }
    
    return nearby;
  }

  private getLeadVehicle(vehicle: NPCVehicle, nearbyVehicles: NPCVehicle[]): NPCVehicle | null {
    const direction = vehicle.velocity.clone().normalize();
    let leadVehicle: NPCVehicle | null = null;
    let minDistance = Infinity;

    for (const otherVehicle of nearbyVehicles) {
      const toOther = new Vector3().subVectors(otherVehicle.position, vehicle.position);
      const dot = direction.dot(toOther.normalize());
      
      // Check if vehicle is in front
      if (dot > 0.7) {
        const distance = vehicle.position.distanceTo(otherVehicle.position);
        if (distance < minDistance) {
          minDistance = distance;
          leadVehicle = otherVehicle;
        }
      }
    }

    return leadVehicle;
  }

  private followVehicle(vehicle: NPCVehicle, leadVehicle: NPCVehicle): void {
    const distance = vehicle.position.distanceTo(leadVehicle.position);
    const safeDistance = vehicle.behavior.followDistance;

    if (distance < safeDistance) {
      // Too close, slow down
      vehicle.targetSpeed = Math.max(0, leadVehicle.currentSpeed - 5);
    } else if (distance > safeDistance * 1.5) {
      // Safe distance, match speed
      vehicle.targetSpeed = leadVehicle.currentSpeed;
    }
  }

  private checkLaneChange(vehicle: NPCVehicle): void {
    // Simple lane change logic based on behavior
    if (Math.random() < vehicle.behavior.laneChangeFrequency * 0.01) {
      vehicle.state = NPCVehicleState.LANE_CHANGING;
      // Implement lane change logic here
    }
  }

  private checkTurning(vehicle: NPCVehicle): void {
    const targetWaypoint = vehicle.route[vehicle.currentWaypoint];
    if (!targetWaypoint) return;

    const distance = vehicle.position.distanceTo(targetWaypoint);
    if (distance < 20) {
      vehicle.state = NPCVehicleState.TURNING;
      vehicle.targetSpeed = Math.min(vehicle.targetSpeed, 20); // Slow down for turns
    }
  }

  private generateNewRoute(vehicle: NPCVehicle): void {
    if (this.routes.length > 0) {
      const newRoute = this.routes[Math.floor(Math.random() * this.routes.length)];
      vehicle.route = newRoute.map(point => point.clone());
      vehicle.currentWaypoint = 0;
    }
  }

  private generateRandomBehavior(): NPCBehavior {
    const behaviorTypes = Object.values(NPCBehaviorType);
    const type = behaviorTypes[Math.floor(Math.random() * behaviorTypes.length)];

    switch (type) {
      case NPCBehaviorType.CONSERVATIVE:
        return {
          type,
          followDistance: 25,
          reactionTime: 0.8,
          maxAcceleration: 2,
          maxDeceleration: 4,
          laneChangeFrequency: 0.1
        };
      case NPCBehaviorType.AGGRESSIVE:
        return {
          type,
          followDistance: 10,
          reactionTime: 0.3,
          maxAcceleration: 4,
          maxDeceleration: 6,
          laneChangeFrequency: 0.5
        };
      default: // NORMAL
        return {
          type,
          followDistance: 15,
          reactionTime: 0.5,
          maxAcceleration: 3,
          maxDeceleration: 5,
          laneChangeFrequency: 0.2
        };
    }
  }

  private getRandomSpeedVariation(): number {
    return 0.8 + Math.random() * 0.4; // 80% to 120% of average speed
  }

  private getSpeedVariation(vehicle: NPCVehicle): number {
    switch (vehicle.behavior.type) {
      case NPCBehaviorType.CONSERVATIVE:
        return 0.7 + Math.random() * 0.2; // 70-90%
      case NPCBehaviorType.AGGRESSIVE:
        return 1.1 + Math.random() * 0.3; // 110-140%
      default:
        return 0.9 + Math.random() * 0.2; // 90-110%
    }
  }

  private getRandomVehicleColor(): number {
    const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff, 0x00ffff, 0xffffff, 0x000000];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  public getVehicles(): Map<string, NPCVehicle> {
    return this.vehicles;
  }

  public getVehicleMeshes(): Map<string, Object3D> {
    return this.vehicleMeshes;
  }

  public addVehicleMeshesToScene(scene: Object3D): void {
    for (const mesh of this.vehicleMeshes.values()) {
      scene.add(mesh);
    }
  }

  public removeVehicleMeshesFromScene(scene: Object3D): void {
    for (const mesh of this.vehicleMeshes.values()) {
      scene.remove(mesh);
    }
  }

  public clear(): void {
    this.vehicles.clear();
    this.vehicleMeshes.clear();
  }
}