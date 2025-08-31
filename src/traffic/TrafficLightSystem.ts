import { Vector3, Object3D, CylinderGeometry, MeshLambertMaterial, Mesh, Group } from 'three';
import { TrafficLight, TrafficLightState, TrafficLightDuration } from './types';

export class TrafficLightSystem {
  private trafficLights: Map<string, TrafficLight> = new Map();
  private lightMeshes: Map<string, Object3D> = new Map();
  private lightIdCounter: number = 0;

  public addTrafficLight(
    position: Vector3, 
    direction: Vector3, 
    duration?: TrafficLightDuration
  ): string {
    const id = `traffic_light_${this.lightIdCounter++}`;
    
    const trafficLight: TrafficLight = {
      id,
      position: position.clone(),
      state: TrafficLightState.RED,
      timer: 0,
      duration: duration || {
        red: 30,
        yellow: 5,
        green: 25
      },
      direction: direction.clone().normalize()
    };

    this.trafficLights.set(id, trafficLight);
    this.createTrafficLightMesh(trafficLight);
    
    return id;
  }

  public removeTrafficLight(id: string): void {
    this.trafficLights.delete(id);
    const mesh = this.lightMeshes.get(id);
    if (mesh && mesh.parent) {
      mesh.parent.remove(mesh);
    }
    this.lightMeshes.delete(id);
  }

  public update(deltaTime: number): void {
    for (const [id, light] of this.trafficLights) {
      this.updateTrafficLight(light, deltaTime);
      this.updateTrafficLightMesh(light);
    }
  }

  private updateTrafficLight(light: TrafficLight, deltaTime: number): void {
    light.timer += deltaTime;

    const currentDuration = this.getCurrentStateDuration(light);
    
    if (light.timer >= currentDuration) {
      light.timer = 0;
      light.state = this.getNextState(light.state);
    }
  }

  private getCurrentStateDuration(light: TrafficLight): number {
    switch (light.state) {
      case TrafficLightState.RED:
        return light.duration.red;
      case TrafficLightState.YELLOW:
        return light.duration.yellow;
      case TrafficLightState.GREEN:
        return light.duration.green;
      default:
        return light.duration.red;
    }
  }

  private getNextState(currentState: TrafficLightState): TrafficLightState {
    switch (currentState) {
      case TrafficLightState.RED:
        return TrafficLightState.GREEN;
      case TrafficLightState.GREEN:
        return TrafficLightState.YELLOW;
      case TrafficLightState.YELLOW:
        return TrafficLightState.RED;
      default:
        return TrafficLightState.RED;
    }
  }

  private createTrafficLightMesh(light: TrafficLight): void {
    const group = new Group();
    
    // Create pole
    const poleGeometry = new CylinderGeometry(0.1, 0.1, 8);
    const poleMaterial = new MeshLambertMaterial({ color: 0x333333 });
    const pole = new Mesh(poleGeometry, poleMaterial);
    pole.position.y = 4;
    group.add(pole);

    // Create light housing
    const housingGeometry = new CylinderGeometry(0.8, 0.8, 2.5);
    const housingMaterial = new MeshLambertMaterial({ color: 0x222222 });
    const housing = new Mesh(housingGeometry, housingMaterial);
    housing.position.y = 8.5;
    housing.rotation.x = Math.PI / 2;
    group.add(housing);

    // Create individual lights
    const lightGeometry = new CylinderGeometry(0.3, 0.3, 0.1);
    
    // Red light
    const redMaterial = new MeshLambertMaterial({ color: 0x660000 });
    const redLight = new Mesh(lightGeometry, redMaterial);
    redLight.position.set(0, 9.2, 0.6);
    redLight.rotation.x = Math.PI / 2;
    group.add(redLight);

    // Yellow light
    const yellowMaterial = new MeshLambertMaterial({ color: 0x666600 });
    const yellowLight = new Mesh(lightGeometry, yellowMaterial);
    yellowLight.position.set(0, 8.5, 0.6);
    yellowLight.rotation.x = Math.PI / 2;
    group.add(yellowLight);

    // Green light
    const greenMaterial = new MeshLambertMaterial({ color: 0x006600 });
    const greenLight = new Mesh(lightGeometry, greenMaterial);
    greenLight.position.set(0, 7.8, 0.6);
    greenLight.rotation.x = Math.PI / 2;
    group.add(greenLight);

    // Position and orient the traffic light
    group.position.copy(light.position);
    
    // Orient towards direction
    const angle = Math.atan2(light.direction.x, light.direction.z);
    group.rotation.y = angle;

    // Store references to individual lights for color updates
    (group as any).redLight = redLight;
    (group as any).yellowLight = yellowLight;
    (group as any).greenLight = greenLight;

    this.lightMeshes.set(light.id, group);
  }

  private updateTrafficLightMesh(light: TrafficLight): void {
    const mesh = this.lightMeshes.get(light.id) as any;
    if (!mesh) return;

    // Reset all lights to dim
    mesh.redLight.material.color.setHex(0x660000);
    mesh.yellowLight.material.color.setHex(0x666600);
    mesh.greenLight.material.color.setHex(0x006600);

    // Brighten the active light
    switch (light.state) {
      case TrafficLightState.RED:
        mesh.redLight.material.color.setHex(0xff0000);
        break;
      case TrafficLightState.YELLOW:
        mesh.yellowLight.material.color.setHex(0xffff00);
        break;
      case TrafficLightState.GREEN:
        mesh.greenLight.material.color.setHex(0x00ff00);
        break;
    }
  }

  public getTrafficLight(id: string): TrafficLight | undefined {
    return this.trafficLights.get(id);
  }

  public getTrafficLights(): Map<string, TrafficLight> {
    return this.trafficLights;
  }

  public getTrafficLightMeshes(): Map<string, Object3D> {
    return this.lightMeshes;
  }

  public getTrafficLightAtPosition(position: Vector3, radius: number = 10): TrafficLight | null {
    for (const light of this.trafficLights.values()) {
      if (light.position.distanceTo(position) <= radius) {
        return light;
      }
    }
    return null;
  }

  public isRedLight(position: Vector3, direction: Vector3, radius: number = 15): boolean {
    for (const light of this.trafficLights.values()) {
      const distance = light.position.distanceTo(position);
      if (distance <= radius) {
        // Check if vehicle is approaching from the correct direction
        const toLight = new Vector3().subVectors(light.position, position).normalize();
        const dot = direction.dot(toLight);
        
        if (dot > 0.7 && light.state === TrafficLightState.RED) {
          return true;
        }
      }
    }
    return false;
  }

  public shouldStop(position: Vector3, direction: Vector3, radius: number = 15): boolean {
    for (const light of this.trafficLights.values()) {
      const distance = light.position.distanceTo(position);
      if (distance <= radius) {
        // Check if vehicle is approaching from the correct direction
        const toLight = new Vector3().subVectors(light.position, position).normalize();
        const dot = direction.dot(toLight);
        
        if (dot > 0.7) {
          return light.state === TrafficLightState.RED || 
                 (light.state === TrafficLightState.YELLOW && distance <= 15);
        }
      }
    }
    return false;
  }

  public addTrafficLightMeshesToScene(scene: Object3D): void {
    for (const mesh of this.lightMeshes.values()) {
      scene.add(mesh);
    }
  }

  public removeTrafficLightMeshesFromScene(scene: Object3D): void {
    for (const mesh of this.lightMeshes.values()) {
      scene.remove(mesh);
    }
  }

  public setTrafficLightState(id: string, state: TrafficLightState): void {
    const light = this.trafficLights.get(id);
    if (light) {
      light.state = state;
      light.timer = 0; // Reset timer when manually setting state
    }
  }

  public setTrafficLightDuration(id: string, duration: TrafficLightDuration): void {
    const light = this.trafficLights.get(id);
    if (light) {
      light.duration = duration;
    }
  }

  public clear(): void {
    this.trafficLights.clear();
    this.lightMeshes.clear();
  }
}