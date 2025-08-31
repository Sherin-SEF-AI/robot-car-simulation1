import { Vector3, Object3D, PlaneGeometry, MeshLambertMaterial, Mesh, Group, CylinderGeometry, CanvasTexture } from 'three';
import { RoadSign, RoadSignType } from './types';

export class RoadSignSystem {
  private roadSigns: Map<string, RoadSign> = new Map();
  private signMeshes: Map<string, Object3D> = new Map();
  private signIdCounter: number = 0;

  public addRoadSign(
    type: RoadSignType,
    position: Vector3,
    rotation: Vector3 = new Vector3(),
    speedLimit?: number
  ): string {
    const id = `road_sign_${this.signIdCounter++}`;
    
    const roadSign: RoadSign = {
      id,
      type,
      position: position.clone(),
      rotation: rotation.clone(),
      speedLimit,
      priority: this.getSignPriority(type)
    };

    this.roadSigns.set(id, roadSign);
    this.createRoadSignMesh(roadSign);
    
    return id;
  }

  public removeRoadSign(id: string): void {
    this.roadSigns.delete(id);
    const mesh = this.signMeshes.get(id);
    if (mesh && mesh.parent) {
      mesh.parent.remove(mesh);
    }
    this.signMeshes.delete(id);
  }

  private getSignPriority(type: RoadSignType): number {
    switch (type) {
      case RoadSignType.STOP:
        return 10;
      case RoadSignType.YIELD:
        return 8;
      case RoadSignType.SPEED_LIMIT:
        return 5;
      case RoadSignType.NO_ENTRY:
        return 9;
      default:
        return 3;
    }
  }

  private createRoadSignMesh(sign: RoadSign): void {
    const group = new Group();
    
    // Create pole
    const poleGeometry = new CylinderGeometry(0.05, 0.05, 3);
    const poleMaterial = new MeshLambertMaterial({ color: 0x888888 });
    const pole = new Mesh(poleGeometry, poleMaterial);
    pole.position.y = 1.5;
    group.add(pole);

    // Create sign based on type
    const signMesh = this.createSignMesh(sign);
    signMesh.position.y = 3.2;
    group.add(signMesh);

    // Position and orient the sign
    group.position.copy(sign.position);
    group.rotation.setFromVector3(sign.rotation);

    this.signMeshes.set(sign.id, group);
  }

  private createSignMesh(sign: RoadSign): Mesh {
    let geometry: PlaneGeometry;
    let texture: CanvasTexture;

    switch (sign.type) {
      case RoadSignType.STOP:
        geometry = new PlaneGeometry(1.5, 1.5);
        texture = this.createStopSignTexture();
        break;
      case RoadSignType.YIELD:
        geometry = new PlaneGeometry(1.5, 1.3);
        texture = this.createYieldSignTexture();
        break;
      case RoadSignType.SPEED_LIMIT:
        geometry = new PlaneGeometry(1.2, 1.5);
        texture = this.createSpeedLimitTexture(sign.speedLimit || 50);
        break;
      case RoadSignType.NO_ENTRY:
        geometry = new PlaneGeometry(1.5, 1.5);
        texture = this.createNoEntryTexture();
        break;
      default:
        geometry = new PlaneGeometry(1.2, 1.2);
        texture = this.createGenericSignTexture(sign.type);
    }

    const material = new MeshLambertMaterial({ map: texture });
    const mesh = new Mesh(geometry, material);
    
    return mesh;
  }

  private createStopSignTexture(): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      // Fallback for test environment
      return new CanvasTexture(canvas);
    }

    // Red octagon background
    ctx.fillStyle = '#ff0000';
    ctx.beginPath();
    const centerX = 128;
    const centerY = 128;
    const radius = 100;
    
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // White border
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.stroke();

    // STOP text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', centerX, centerY);

    return new CanvasTexture(canvas);
  }

  private createYieldSignTexture(): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 220;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      // Fallback for test environment
      return new CanvasTexture(canvas);
    }

    // Yellow triangle background
    ctx.fillStyle = '#ffff00';
    ctx.beginPath();
    ctx.moveTo(128, 20);
    ctx.lineTo(220, 180);
    ctx.lineTo(36, 180);
    ctx.closePath();
    ctx.fill();

    // Red border
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 8;
    ctx.stroke();

    // YIELD text
    ctx.fillStyle = '#ff0000';
    ctx.font = 'bold 32px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YIELD', 128, 130);

    return new CanvasTexture(canvas);
  }

  private createSpeedLimitTexture(speedLimit: number): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      // Fallback for test environment
      return new CanvasTexture(canvas);
    }

    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 200, 256);

    // Black border
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 200, 256);

    // SPEED LIMIT text
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPEED', 100, 60);
    ctx.fillText('LIMIT', 100, 90);

    // Speed number
    ctx.font = 'bold 72px Arial';
    ctx.fillText(speedLimit.toString(), 100, 160);

    // KM/H text
    ctx.font = 'bold 20px Arial';
    ctx.fillText('KM/H', 100, 220);

    return new CanvasTexture(canvas);
  }

  private createNoEntryTexture(): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      // Fallback for test environment
      return new CanvasTexture(canvas);
    }

    // White circle background
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(128, 128, 100, 0, 2 * Math.PI);
    ctx.fill();

    // Red border
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 12;
    ctx.stroke();

    // Red horizontal bar
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(50, 115, 156, 26);

    return new CanvasTexture(canvas);
  }

  private createGenericSignTexture(type: RoadSignType): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      // Fallback for test environment
      return new CanvasTexture(canvas);
    }

    // Blue background
    ctx.fillStyle = '#0066cc';
    ctx.fillRect(0, 0, 200, 200);

    // White border
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 200, 200);

    // Sign type text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const text = type.replace('_', ' ').toUpperCase();
    ctx.fillText(text, 100, 100);

    return new CanvasTexture(canvas);
  }

  public getRoadSign(id: string): RoadSign | undefined {
    return this.roadSigns.get(id);
  }

  public getRoadSigns(): Map<string, RoadSign> {
    return this.roadSigns;
  }

  public getRoadSignMeshes(): Map<string, Object3D> {
    return this.signMeshes;
  }

  public getVisibleSigns(position: Vector3, direction: Vector3, viewDistance: number = 50): RoadSign[] {
    const visibleSigns: RoadSign[] = [];

    for (const sign of this.roadSigns.values()) {
      const distance = position.distanceTo(sign.position);
      if (distance <= viewDistance) {
        // Check if sign is in front of the vehicle
        const toSign = new Vector3().subVectors(sign.position, position);
        if (toSign.length() > 0) {
          toSign.normalize();
          const dot = direction.dot(toSign);
          
          if (dot > 0.1) { // Sign is somewhat in front (more lenient)
            visibleSigns.push(sign);
          }
        }
      }
    }

    // Sort by priority and distance
    return visibleSigns.sort((a, b) => {
      const priorityDiff = (b.priority || 0) - (a.priority || 0);
      if (priorityDiff !== 0) return priorityDiff;
      
      const distanceA = position.distanceTo(a.position);
      const distanceB = position.distanceTo(b.position);
      return distanceA - distanceB;
    });
  }

  public getStopSigns(position: Vector3, radius: number = 20): RoadSign[] {
    return Array.from(this.roadSigns.values()).filter(sign => 
      sign.type === RoadSignType.STOP && 
      sign.position.distanceTo(position) <= radius
    );
  }

  public getSpeedLimit(position: Vector3, radius: number = 100): number | null {
    let closestSpeedLimit: number | null = null;
    let closestDistance = Infinity;

    for (const sign of this.roadSigns.values()) {
      if (sign.type === RoadSignType.SPEED_LIMIT && sign.speedLimit) {
        const distance = position.distanceTo(sign.position);
        if (distance <= radius && distance < closestDistance) {
          closestDistance = distance;
          closestSpeedLimit = sign.speedLimit;
        }
      }
    }

    return closestSpeedLimit;
  }

  public shouldYield(position: Vector3, direction: Vector3, radius: number = 15): boolean {
    for (const sign of this.roadSigns.values()) {
      if (sign.type === RoadSignType.YIELD) {
        const distance = position.distanceTo(sign.position);
        if (distance <= radius) {
          // Check if approaching the yield sign
          const toSign = new Vector3().subVectors(sign.position, position).normalize();
          const dot = direction.dot(toSign);
          
          if (dot > 0.7) {
            return true;
          }
        }
      }
    }
    return false;
  }

  public addRoadSignMeshesToScene(scene: Object3D): void {
    for (const mesh of this.signMeshes.values()) {
      scene.add(mesh);
    }
  }

  public removeRoadSignMeshesFromScene(scene: Object3D): void {
    for (const mesh of this.signMeshes.values()) {
      scene.remove(mesh);
    }
  }

  public clear(): void {
    this.roadSigns.clear();
    this.signMeshes.clear();
  }
}