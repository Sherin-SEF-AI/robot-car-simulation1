import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { PhysicsWorld } from './PhysicsWorld';

export interface DebugRenderOptions {
  showBodies: boolean;
  showContacts: boolean;
  showConstraints: boolean;
  showBoundingBoxes: boolean;
  showVelocities: boolean;
  contactPointSize: number;
  velocityScale: number;
  wireframe: boolean;
}

/**
 * Physics debug renderer for visualizing Cannon.js physics simulation
 * Provides visual debugging tools for development
 */
export class PhysicsDebugRenderer {
  private scene: THREE.Scene;
  private physicsWorld: PhysicsWorld;
  private debugMeshes: Map<CANNON.Body, THREE.Mesh> = new Map();
  private contactPoints: THREE.Points[] = [];
  private velocityArrows: THREE.ArrowHelper[] = [];
  private constraintLines: THREE.Line[] = [];
  private options: DebugRenderOptions;
  private materials: {
    body: THREE.MeshBasicMaterial;
    contact: THREE.PointsMaterial;
    constraint: THREE.LineBasicMaterial;
    boundingBox: THREE.LineBasicMaterial;
  };

  constructor(scene: THREE.Scene, physicsWorld: PhysicsWorld, options?: Partial<DebugRenderOptions>) {
    this.scene = scene;
    this.physicsWorld = physicsWorld;
    this.options = {
      showBodies: true,
      showContacts: true,
      showConstraints: true,
      showBoundingBoxes: false,
      showVelocities: false,
      contactPointSize: 0.1,
      velocityScale: 1.0,
      wireframe: true,
      ...options
    };

    this.initializeMaterials();
  }

  /**
   * Initialize debug materials
   */
  private initializeMaterials(): void {
    this.materials = {
      body: new THREE.MeshBasicMaterial({
        color: 0x00ff00,
        wireframe: this.options.wireframe,
        transparent: true,
        opacity: 0.3
      }),
      contact: new THREE.PointsMaterial({
        color: 0xff0000,
        size: this.options.contactPointSize,
        sizeAttenuation: false
      }),
      constraint: new THREE.LineBasicMaterial({
        color: 0x0000ff,
        linewidth: 2
      }),
      boundingBox: new THREE.LineBasicMaterial({
        color: 0xffff00,
        linewidth: 1
      })
    };
  }

  /**
   * Update debug visualization
   */
  update(): void {
    if (!this.physicsWorld.isDebugMode()) {
      this.hideAll();
      return;
    }

    this.updateBodies();
    this.updateContacts();
    this.updateConstraints();
    this.updateVelocities();
  }

  /**
   * Update body debug meshes
   */
  private updateBodies(): void {
    if (!this.options.showBodies) {
      this.hideBodies();
      return;
    }

    const world = this.physicsWorld.getWorld();
    const currentBodies = new Set<CANNON.Body>();

    // Update existing and create new debug meshes
    world.bodies.forEach(body => {
      currentBodies.add(body);
      
      if (!this.debugMeshes.has(body)) {
        const debugMesh = this.createDebugMesh(body);
        if (debugMesh) {
          this.debugMeshes.set(body, debugMesh);
          this.scene.add(debugMesh);
        }
      }

      const debugMesh = this.debugMeshes.get(body);
      if (debugMesh) {
        this.updateMeshFromBody(debugMesh, body);
      }
    });

    // Remove debug meshes for bodies that no longer exist
    this.debugMeshes.forEach((mesh, body) => {
      if (!currentBodies.has(body)) {
        this.scene.remove(mesh);
        this.debugMeshes.delete(body);
        mesh.geometry.dispose();
      }
    });
  }

  /**
   * Create debug mesh for a physics body
   */
  private createDebugMesh(body: CANNON.Body): THREE.Mesh | null {
    if (!body.shapes.length) return null;

    const shape = body.shapes[0]; // Use first shape for simplicity
    let geometry: THREE.BufferGeometry | null = null;

    switch (shape.type) {
      case CANNON.Shape.types.BOX:
        const boxShape = shape as CANNON.Box;
        geometry = new THREE.BoxGeometry(
          boxShape.halfExtents.x * 2,
          boxShape.halfExtents.y * 2,
          boxShape.halfExtents.z * 2
        );
        break;

      case CANNON.Shape.types.SPHERE:
        const sphereShape = shape as CANNON.Sphere;
        geometry = new THREE.SphereGeometry(sphereShape.radius, 8, 6);
        break;

      case CANNON.Shape.types.CYLINDER:
        const cylinderShape = shape as CANNON.Cylinder;
        geometry = new THREE.CylinderGeometry(
          cylinderShape.radiusTop,
          cylinderShape.radiusBottom,
          cylinderShape.height,
          8
        );
        break;

      case CANNON.Shape.types.PLANE:
        geometry = new THREE.PlaneGeometry(100, 100);
        break;

      default:
        // For unsupported shapes, create a simple box
        geometry = new THREE.BoxGeometry(1, 1, 1);
        break;
    }

    if (!geometry) return null;

    return new THREE.Mesh(geometry, this.materials.body.clone());
  }

  /**
   * Update debug mesh position and rotation from physics body
   */
  private updateMeshFromBody(mesh: THREE.Mesh, body: CANNON.Body): void {
    mesh.position.copy(body.position as any);
    mesh.quaternion.copy(body.quaternion as any);
  }

  /**
   * Update contact point visualization
   */
  private updateContacts(): void {
    // Clear existing contact points
    this.contactPoints.forEach(points => {
      this.scene.remove(points);
      points.geometry.dispose();
    });
    this.contactPoints = [];

    if (!this.options.showContacts) return;

    const world = this.physicsWorld.getWorld();
    const contactGeometry = new THREE.BufferGeometry();
    const positions: number[] = [];

    world.contacts.forEach(contact => {
      // Add contact point positions
      positions.push(
        contact.ri.x + contact.bi.position.x,
        contact.ri.y + contact.bi.position.y,
        contact.ri.z + contact.bi.position.z
      );
      positions.push(
        contact.rj.x + contact.bj.position.x,
        contact.rj.y + contact.bj.position.y,
        contact.rj.z + contact.bj.position.z
      );
    });

    if (positions.length > 0) {
      contactGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const contactPoints = new THREE.Points(contactGeometry, this.materials.contact);
      this.scene.add(contactPoints);
      this.contactPoints.push(contactPoints);
    }
  }

  /**
   * Update constraint visualization
   */
  private updateConstraints(): void {
    // Clear existing constraint lines
    this.constraintLines.forEach(line => {
      this.scene.remove(line);
      line.geometry.dispose();
    });
    this.constraintLines = [];

    if (!this.options.showConstraints) return;

    const world = this.physicsWorld.getWorld();
    
    world.constraints.forEach(constraint => {
      const geometry = new THREE.BufferGeometry();
      const positions: number[] = [];

      // Add constraint connection points
      if (constraint.bodyA && constraint.bodyB) {
        positions.push(
          constraint.bodyA.position.x,
          constraint.bodyA.position.y,
          constraint.bodyA.position.z,
          constraint.bodyB.position.x,
          constraint.bodyB.position.y,
          constraint.bodyB.position.z
        );

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        const line = new THREE.Line(geometry, this.materials.constraint);
        this.scene.add(line);
        this.constraintLines.push(line);
      }
    });
  }

  /**
   * Update velocity arrow visualization
   */
  private updateVelocities(): void {
    // Clear existing velocity arrows
    this.velocityArrows.forEach(arrow => {
      this.scene.remove(arrow);
    });
    this.velocityArrows = [];

    if (!this.options.showVelocities) return;

    const world = this.physicsWorld.getWorld();

    world.bodies.forEach(body => {
      const velocity = body.velocity;
      const speed = velocity.length();

      if (speed > 0.1) { // Only show arrows for bodies with significant velocity
        const direction = velocity.clone().normalize();
        const origin = body.position.clone();
        const length = speed * this.options.velocityScale;

        const arrow = new THREE.ArrowHelper(
          direction as any,
          origin as any,
          length,
          0xff00ff,
          length * 0.2,
          length * 0.1
        );

        this.scene.add(arrow);
        this.velocityArrows.push(arrow);
      }
    });
  }

  /**
   * Hide all debug visualizations
   */
  private hideAll(): void {
    this.hideBodies();
    this.hideContacts();
    this.hideConstraints();
    this.hideVelocities();
  }

  /**
   * Hide body debug meshes
   */
  private hideBodies(): void {
    this.debugMeshes.forEach(mesh => {
      mesh.visible = false;
    });
  }

  /**
   * Hide contact points
   */
  private hideContacts(): void {
    this.contactPoints.forEach(points => {
      this.scene.remove(points);
      points.geometry.dispose();
    });
    this.contactPoints = [];
  }

  /**
   * Hide constraints
   */
  private hideConstraints(): void {
    this.constraintLines.forEach(line => {
      this.scene.remove(line);
      line.geometry.dispose();
    });
    this.constraintLines = [];
  }

  /**
   * Hide velocity arrows
   */
  private hideVelocities(): void {
    this.velocityArrows.forEach(arrow => {
      this.scene.remove(arrow);
    });
    this.velocityArrows = [];
  }

  /**
   * Update debug render options
   */
  updateOptions(options: Partial<DebugRenderOptions>): void {
    this.options = { ...this.options, ...options };
    
    // Update materials if needed
    this.materials.body.wireframe = this.options.wireframe;
    this.materials.contact.size = this.options.contactPointSize;
  }

  /**
   * Get current debug render options
   */
  getOptions(): DebugRenderOptions {
    return { ...this.options };
  }

  /**
   * Dispose of debug renderer and clean up resources
   */
  dispose(): void {
    this.hideAll();
    
    // Dispose of materials
    Object.values(this.materials).forEach(material => {
      material.dispose();
    });

    // Clear debug meshes
    this.debugMeshes.forEach(mesh => {
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(mat => mat.dispose());
      } else {
        mesh.material.dispose();
      }
    });
    this.debugMeshes.clear();
  }
}