import * as THREE from 'three';
import { Vector3 } from 'three';
import { StateManager } from './StateManager';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Vehicle } from '../vehicles/Vehicle';

export interface SceneObject {
  id: string;
  object3D: THREE.Object3D;
  update?(deltaTime: number): void;
  dispose?(): void;
}

export class SceneManager {
  private canvas: HTMLCanvasElement;
  private stateManager: StateManager;
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private objects: Map<string, SceneObject> = new Map();
  private vehicles: Map<string, Vehicle> = new Map();
  private physicsWorld: PhysicsWorld;
  private isInitialized: boolean = false;

  constructor(canvas: HTMLCanvasElement, stateManager: StateManager) {
    this.canvas = canvas;
    this.stateManager = stateManager;
    this.scene = new THREE.Scene();

    // Initialize physics world
    this.physicsWorld = new PhysicsWorld({
      gravity: new Vector3(0, -9.82, 0),
      allowSleep: true
    });
    
    // Initialize camera with reasonable defaults
    this.camera = new THREE.PerspectiveCamera(
      75, // fov
      canvas.clientWidth / canvas.clientHeight, // aspect
      0.1, // near
      1000 // far
    );
    this.camera.position.set(0, 5, 10);
    this.camera.lookAt(0, 0, 0);

    // Initialize renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true
    });
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Handle canvas resize
    this.handleResize = this.handleResize.bind(this);
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // Set up basic lighting
      this.setupLighting();
      
      // Set up basic ground plane
      this.setupGround();

      // Listen for resize events
      window.addEventListener('resize', this.handleResize);
      
      // Listen for state changes
      this.stateManager.on('scene:addObject', this.handleAddObject.bind(this));
      this.stateManager.on('scene:removeObject', this.handleRemoveObject.bind(this));

      this.isInitialized = true;
      
      this.stateManager.emit('scene:initialized', {
        objectCount: this.objects.size,
        timestamp: performance.now()
      });
    } catch (error) {
      throw new Error(`Failed to initialize SceneManager: ${error}`);
    }
  }

  private setupLighting(): void {
    // Ambient light for general illumination
    const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
    this.scene.add(ambientLight);

    // Directional light for shadows and main lighting
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 5);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 50;
    directionalLight.shadow.camera.left = -20;
    directionalLight.shadow.camera.right = 20;
    directionalLight.shadow.camera.top = 20;
    directionalLight.shadow.camera.bottom = -20;
    
    this.scene.add(directionalLight);
  }

  private setupGround(): void {
    const groundGeometry = new THREE.PlaneGeometry(100, 100);
    const groundMaterial = new THREE.MeshLambertMaterial({ 
      color: 0x808080,
      transparent: true,
      opacity: 0.8
    });
    
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.name = 'ground';
    
    this.scene.add(ground);
  }

  private handleResize(): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    
    this.renderer.setSize(width, height);
    
    this.stateManager.emit('scene:resized', {
      width,
      height,
      timestamp: performance.now()
    });
  }

  private handleAddObject(data: { object: SceneObject }): void {
    this.addObject(data.object);
  }

  private handleRemoveObject(data: { id: string }): void {
    this.removeObject(data.id);
  }

  addObject(sceneObject: SceneObject): void {
    if (this.objects.has(sceneObject.id)) {
      console.warn(`Object with id ${sceneObject.id} already exists in scene`);
      return;
    }

    this.objects.set(sceneObject.id, sceneObject);
    this.scene.add(sceneObject.object3D);
    
    this.stateManager.emit('scene:objectAdded', {
      id: sceneObject.id,
      timestamp: performance.now()
    });
  }

  removeObject(id: string): void {
    const sceneObject = this.objects.get(id);
    if (!sceneObject) {
      console.warn(`Object with id ${id} not found in scene`);
      return;
    }

    this.scene.remove(sceneObject.object3D);
    this.objects.delete(id);
    
    // Clean up object if it has a dispose method
    if (sceneObject.dispose) {
      sceneObject.dispose();
    }
    
    this.stateManager.emit('scene:objectRemoved', {
      id,
      timestamp: performance.now()
    });
  }

  getObject(id: string): SceneObject | undefined {
    return this.objects.get(id);
  }

  getAllObjects(): SceneObject[] {
    return Array.from(this.objects.values());
  }

  /**
   * Add a vehicle to the scene
   */
  addVehicle(vehicle: Vehicle): void {
    const vehicleId = vehicle.getId();
    
    if (this.vehicles.has(vehicleId)) {
      console.warn(`Vehicle with id ${vehicleId} already exists in scene`);
      return;
    }

    this.vehicles.set(vehicleId, vehicle);
    
    // Create visual representation for the vehicle
    this.createVehicleVisual(vehicle);
    
    this.stateManager.emit('scene:vehicleAdded', {
      id: vehicleId,
      name: vehicle.getName(),
      timestamp: performance.now()
    });
  }

  /**
   * Remove a vehicle from the scene
   */
  removeVehicle(vehicle: Vehicle): void {
    const vehicleId = vehicle.getId();
    
    if (!this.vehicles.has(vehicleId)) {
      console.warn(`Vehicle with id ${vehicleId} not found in scene`);
      return;
    }

    // Remove visual representation
    this.removeObject(`vehicle_${vehicleId}`);
    
    this.vehicles.delete(vehicleId);
    
    this.stateManager.emit('scene:vehicleRemoved', {
      id: vehicleId,
      timestamp: performance.now()
    });
  }

  /**
   * Create visual representation for a vehicle
   */
  private createVehicleVisual(vehicle: Vehicle): void {
    const vehicleId = vehicle.getId();
    const position = vehicle.getPosition();
    
    // Create a simple box geometry for the vehicle body
    const bodyGeometry = new THREE.BoxGeometry(2, 1, 4);
    const bodyMaterial = new THREE.MeshLambertMaterial({ 
      color: 0x0066cc,
      transparent: true,
      opacity: 0.8
    });
    const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    
    // Create wheels
    const wheelGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8);
    const wheelMaterial = new THREE.MeshLambertMaterial({ color: 0x333333 });
    
    const wheels: THREE.Mesh[] = [];
    const wheelPositions = [
      { x: -0.8, y: -0.3, z: 1.2 },  // Front left
      { x: 0.8, y: -0.3, z: 1.2 },   // Front right
      { x: -0.8, y: -0.3, z: -1.2 }, // Rear left
      { x: 0.8, y: -0.3, z: -1.2 }   // Rear right
    ];
    
    wheelPositions.forEach((pos, index) => {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.position.set(pos.x, pos.y, pos.z);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      wheels.push(wheel);
    });
    
    // Create vehicle group
    const vehicleGroup = new THREE.Group();
    vehicleGroup.add(bodyMesh);
    wheels.forEach(wheel => vehicleGroup.add(wheel));
    
    vehicleGroup.position.copy(position);
    vehicleGroup.name = `vehicle_${vehicleId}`;
    
    // Create scene object wrapper
    const sceneObject: SceneObject = {
      id: `vehicle_${vehicleId}`,
      object3D: vehicleGroup,
      update: (deltaTime: number) => {
        // Update visual position and rotation from physics
        const currentPosition = vehicle.getPosition();
        const currentRotation = vehicle.getRotation();
        
        vehicleGroup.position.copy(currentPosition);
        vehicleGroup.quaternion.copy(currentRotation);
        
        // Update wheel rotation based on vehicle speed
        const speed = vehicle.getSpeed();
        const wheelRotation = (speed * deltaTime) / 0.3; // Approximate wheel circumference
        
        wheels.forEach((wheel, index) => {
          if (index < 2) { // Front wheels - add steering
            const telemetry = vehicle.getTelemetry();
            const steeringAngle = telemetry.state.steeringAngle || 0;
            wheel.rotation.y = steeringAngle;
          }
          wheel.rotation.x += wheelRotation;
        });
      },
      dispose: () => {
        bodyGeometry.dispose();
        bodyMaterial.dispose();
        wheelGeometry.dispose();
        wheelMaterial.dispose();
      }
    };
    
    this.addObject(sceneObject);
  }

  /**
   * Get vehicle by ID
   */
  getVehicle(vehicleId: string): Vehicle | undefined {
    return this.vehicles.get(vehicleId);
  }

  /**
   * Get all vehicles
   */
  getAllVehicles(): Vehicle[] {
    return Array.from(this.vehicles.values());
  }

  /**
   * Get physics world
   */
  getPhysicsWorld(): PhysicsWorld {
    return this.physicsWorld;
  }

  update(deltaTime: number): void {
    if (!this.isInitialized) {
      return;
    }

    // Update physics world
    this.physicsWorld.step(deltaTime);

    // Update all scene objects
    for (const sceneObject of this.objects.values()) {
      if (sceneObject.update) {
        try {
          sceneObject.update(deltaTime);
        } catch (error) {
          console.error(`Error updating scene object ${sceneObject.id}:`, error);
        }
      }
    }

    this.stateManager.emit('scene:updated', {
      deltaTime,
      objectCount: this.objects.size,
      vehicleCount: this.vehicles.size,
      timestamp: performance.now()
    });
  }

  render(interpolation: number = 1.0): void {
    if (!this.isInitialized) {
      return;
    }

    this.renderer.render(this.scene, this.camera);
    
    this.stateManager.emit('scene:rendered', {
      interpolation,
      timestamp: performance.now()
    });
  }

  reset(): void {
    // Clear all vehicles
    this.vehicles.clear();
    
    // Remove all objects
    const objectIds = Array.from(this.objects.keys());
    for (const id of objectIds) {
      this.removeObject(id);
    }

    // Clear physics world
    this.physicsWorld.clear();

    // Reset camera position
    this.camera.position.set(0, 5, 10);
    this.camera.lookAt(0, 0, 0);

    this.stateManager.emit('scene:reset', {
      timestamp: performance.now()
    });
  }

  dispose(): void {
    // Remove resize listener
    window.removeEventListener('resize', this.handleResize);

    // Clear vehicles
    this.vehicles.clear();

    // Dispose all objects
    for (const sceneObject of this.objects.values()) {
      if (sceneObject.dispose) {
        sceneObject.dispose();
      }
    }
    this.objects.clear();

    // Dispose physics world
    this.physicsWorld.dispose();

    // Dispose renderer
    this.renderer.dispose();

    this.isInitialized = false;
  }

  // Getters for external access
  get threeScene(): THREE.Scene {
    return this.scene;
  }

  get threeRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  get threeCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  get initialized(): boolean {
    return this.isInitialized;
  }
}