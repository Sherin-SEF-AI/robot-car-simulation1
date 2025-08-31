import * as THREE from 'three';
import { TerrainConfig, RoadSegment } from './types';

export class TerrainGenerator {
  private terrainMesh: THREE.Object3D | null = null;

  /**
   * Generate terrain based on configuration
   */
  async generate(config: TerrainConfig): Promise<THREE.Object3D> {
    const group = new THREE.Group();

    // Generate base terrain
    const terrain = this.generateBaseTerrain(config);
    group.add(terrain);

    // Add roads if specified
    if (config.roads && config.roadNetwork) {
      const roads = this.generateRoads(config.roadNetwork, config.roadWidth || 8);
      group.add(roads);
    }

    // Add parking spaces if specified
    if (config.parkingSpaces) {
      const parkingSpaces = this.generateParkingSpaces(config);
      group.add(parkingSpaces);
    }

    // Add track layout if specified
    if (config.trackLayout) {
      const track = this.generateTrack(config);
      group.add(track);
    }

    this.terrainMesh = group;
    return group;
  }

  /**
   * Clear terrain from scene
   */
  clear(scene: THREE.Scene): void {
    if (this.terrainMesh) {
      scene.remove(this.terrainMesh);
      // Dispose of geometries and materials to free memory
      this.terrainMesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (child.geometry) {
            child.geometry.dispose();
          }
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach(material => material.dispose());
            } else {
              child.material.dispose();
            }
          }
        }
      });
      this.terrainMesh = null;
    }
  }

  private generateBaseTerrain(config: TerrainConfig): THREE.Object3D {
    const size = config.size || 200;
    
    if (config.type === 'rough' && config.elevation) {
      return this.generateRoughTerrain(size);
    } else {
      return this.generateFlatTerrain(size);
    }
  }

  private generateFlatTerrain(size: number): THREE.Object3D {
    const geometry = new THREE.PlaneGeometry(size, size, 32, 32);
    const material = new THREE.MeshLambertMaterial({ 
      color: 0x4a5d23,  // Grass green
      side: THREE.DoubleSide 
    });
    
    const terrain = new THREE.Mesh(geometry, material);
    terrain.rotation.x = -Math.PI / 2; // Rotate to be horizontal
    terrain.receiveShadow = true;
    
    return terrain;
  }

  private generateRoughTerrain(size: number): THREE.Object3D {
    const geometry = new THREE.PlaneGeometry(size, size, 64, 64);
    const material = new THREE.MeshLambertMaterial({ 
      color: 0x8B7355,  // Brown dirt
      side: THREE.DoubleSide 
    });

    // Add height variation
    const vertices = geometry.attributes.position.array as Float32Array;
    for (let i = 2; i < vertices.length; i += 3) {
      vertices[i] += Math.random() * 3 - 1.5; // Random height variation
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();

    const terrain = new THREE.Mesh(geometry, material);
    terrain.rotation.x = -Math.PI / 2;
    terrain.receiveShadow = true;
    
    return terrain;
  }

  private generateRoads(roadNetwork: RoadSegment[], roadWidth: number): THREE.Object3D {
    const group = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ 
      color: 0x333333  // Dark gray asphalt
    });

    for (const segment of roadNetwork) {
      const road = this.createRoadSegment(segment, roadWidth, material);
      group.add(road);
    }

    return group;
  }

  private createRoadSegment(segment: RoadSegment, width: number, material: THREE.Material): THREE.Object3D {
    const start = segment.start;
    const end = segment.end;
    
    // Calculate road length and direction
    const direction = new THREE.Vector3().subVectors(end, start);
    const length = direction.length();
    
    // Create road geometry
    const geometry = new THREE.PlaneGeometry(width, length);
    const road = new THREE.Mesh(geometry, material);
    
    // Position and orient the road
    const center = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    road.position.copy(center);
    road.position.y = 0.01; // Slightly above terrain to prevent z-fighting
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = Math.atan2(direction.x, direction.z);
    
    road.receiveShadow = true;
    
    return road;
  }

  private generateParkingSpaces(config: TerrainConfig): THREE.Object3D {
    const group = new THREE.Group();
    const spaceWidth = 2.5;
    const spaceLength = 5;
    const spacesPerRow = 8;
    const rows = 3;

    const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });

    for (let row = 0; row < rows; row++) {
      for (let space = 0; space < spacesPerRow; space++) {
        const x = (space - spacesPerRow / 2) * spaceWidth;
        const z = (row - rows / 2) * spaceLength * 1.2;

        // Create parking space outline
        const outline = this.createParkingSpaceOutline(spaceWidth, spaceLength, lineMaterial);
        outline.position.set(x, 0.02, z);
        group.add(outline);
      }
    }

    return group;
  }

  private createParkingSpaceOutline(width: number, length: number, material: THREE.Material): THREE.Object3D {
    const group = new THREE.Group();
    const lineWidth = 0.1;

    // Create four lines for the parking space outline
    const lines = [
      { width: width, height: lineWidth, x: 0, z: -length/2 }, // Front
      { width: width, height: lineWidth, x: 0, z: length/2 },  // Back
      { width: lineWidth, height: length, x: -width/2, z: 0 }, // Left
      { width: lineWidth, height: length, x: width/2, z: 0 }   // Right
    ];

    for (const line of lines) {
      const geometry = new THREE.PlaneGeometry(line.width, line.height);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(line.x, 0, line.z);
      mesh.rotation.x = -Math.PI / 2;
      group.add(mesh);
    }

    return group;
  }

  private generateTrack(config: TerrainConfig): THREE.Object3D {
    const group = new THREE.Group();
    const trackWidth = config.roadWidth || 12;
    const material = new THREE.MeshLambertMaterial({ color: 0x222222 });

    if (config.trackLayout === 'oval') {
      const track = this.createOvalTrack(trackWidth, material);
      group.add(track);
    }

    return group;
  }

  private createOvalTrack(width: number, material: THREE.Material): THREE.Object3D {
    const group = new THREE.Group();
    const majorRadius = 80;
    const minorRadius = 40;
    const segments = 64;

    // Create oval track using multiple segments
    for (let i = 0; i < segments; i++) {
      const angle1 = (i / segments) * Math.PI * 2;
      const angle2 = ((i + 1) / segments) * Math.PI * 2;

      const x1 = Math.cos(angle1) * (majorRadius + minorRadius * Math.cos(angle1 * 2));
      const z1 = Math.sin(angle1) * minorRadius;
      const x2 = Math.cos(angle2) * (majorRadius + minorRadius * Math.cos(angle2 * 2));
      const z2 = Math.sin(angle2) * minorRadius;

      const segment = this.createRoadSegment(
        {
          start: new THREE.Vector3(x1, 0, z1),
          end: new THREE.Vector3(x2, 0, z2)
        },
        width,
        material
      );
      group.add(segment);
    }

    return group;
  }
}