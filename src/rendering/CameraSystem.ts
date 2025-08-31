import * as THREE from 'three';

export enum CameraMode {
  THIRD_PERSON = 'third-person',
  FIRST_PERSON = 'first-person',
  DRONE = 'drone',
  FREE_ROAM = 'free-roam'
}

export interface CameraConfig {
  fov?: number;
  near?: number;
  far?: number;
  aspect?: number;
}

export interface ThirdPersonConfig {
  distance: number;
  height: number;
  angle: number;
  smoothness: number;
}

export interface FirstPersonConfig {
  height: number;
  forwardOffset: number;
}

export interface DroneConfig {
  height: number;
  followDistance: number;
  smoothness: number;
}

export interface FreeRoamConfig {
  moveSpeed: number;
  rotateSpeed: number;
  smoothness: number;
}

export interface SplitScreenConfig {
  enabled: boolean;
  layout: 'horizontal' | 'vertical' | 'quad';
  cameras: CameraMode[];
}

export interface CameraSystemConfig {
  camera?: CameraConfig;
  thirdPerson?: ThirdPersonConfig;
  firstPerson?: FirstPersonConfig;
  drone?: DroneConfig;
  freeRoam?: FreeRoamConfig;
  splitScreen?: SplitScreenConfig;
  collisionDetection?: boolean;
}

export class CameraSystem {
  private cameras: Map<CameraMode, THREE.PerspectiveCamera> = new Map();
  private activeCamera: THREE.PerspectiveCamera;
  private currentMode: CameraMode = CameraMode.THIRD_PERSON;
  private target: THREE.Object3D | null = null;
  private config: Required<CameraSystemConfig>;
  
  // Camera transition
  private isTransitioning: boolean = false;
  private transitionDuration: number = 1000; // ms
  private transitionStartTime: number = 0;
  private transitionFromPosition: THREE.Vector3 = new THREE.Vector3();
  private transitionFromRotation: THREE.Euler = new THREE.Euler();
  private transitionToPosition: THREE.Vector3 = new THREE.Vector3();
  private transitionToRotation: THREE.Euler = new THREE.Euler();

  // Free roam controls
  private keys: Set<string> = new Set();
  private mousePosition: THREE.Vector2 = new THREE.Vector2();
  private isMouseDown: boolean = false;
  private freeRoamVelocity: THREE.Vector3 = new THREE.Vector3();

  // Event listener references
  private keyDownHandler: (event: KeyboardEvent) => void;
  private keyUpHandler: (event: KeyboardEvent) => void;
  private mouseDownHandler: (event: MouseEvent) => void;
  private mouseUpHandler: (event: MouseEvent) => void;
  private mouseMoveHandler: (event: MouseEvent) => void;
  private contextMenuHandler: (event: Event) => void;

  // Collision detection
  private raycaster: THREE.Raycaster = new THREE.Raycaster();
  private collisionObjects: THREE.Object3D[] = [];

  // Split screen
  private splitScreenViewports: THREE.Vector4[] = [];
  private splitScreenCameras: THREE.PerspectiveCamera[] = [];

  constructor(config: CameraSystemConfig = {}) {
    this.config = this.mergeConfig(config);
    this.initializeCameras();
    this.setupEventListeners();
    this.activeCamera = this.cameras.get(CameraMode.THIRD_PERSON)!;
    this.updateSplitScreenViewports();
  }

  public initialize(): void {
    // Update all camera aspects based on current viewport
    this.updateCameraAspects();
  }

  public setTarget(target: THREE.Object3D): void {
    this.target = target;
  }

  public getActiveCamera(): THREE.PerspectiveCamera {
    return this.activeCamera;
  }

  public getCurrentMode(): CameraMode {
    return this.currentMode;
  }

  public switchCamera(mode: CameraMode, smooth: boolean = true): void {
    if (mode === this.currentMode || this.isTransitioning) {
      return;
    }

    const newCamera = this.cameras.get(mode);
    if (!newCamera) {
      console.warn(`Camera mode ${mode} not found`);
      return;
    }

    if (smooth) {
      this.startTransition(mode);
    } else {
      this.currentMode = mode;
      this.activeCamera = newCamera;
      this.updateCameraPosition();
    }
  }

  public update(deltaTime: number): void {
    if (this.isTransitioning) {
      this.updateTransition();
    } else {
      this.updateCameraPosition();
    }

    if (this.currentMode === CameraMode.FREE_ROAM) {
      this.updateFreeRoamMovement(deltaTime);
    }

    if (this.config.collisionDetection) {
      this.handleCameraCollision();
    }
  }

  public resize(width: number, height: number): void {
    const aspect = width / height;
    this.config.camera.aspect = aspect;
    
    this.cameras.forEach(camera => {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    });

    this.updateSplitScreenViewports();
  }

  public setSplitScreenEnabled(enabled: boolean): void {
    this.config.splitScreen.enabled = enabled;
    this.updateSplitScreenViewports();
    this.updateSplitScreenCameras();
  }

  public setSplitScreenLayout(layout: 'horizontal' | 'vertical' | 'quad'): void {
    this.config.splitScreen.layout = layout;
    this.updateSplitScreenViewports();
  }

  public getSplitScreenCameras(): THREE.PerspectiveCamera[] {
    return this.config.splitScreen.enabled ? this.splitScreenCameras : [this.activeCamera];
  }

  public getSplitScreenViewports(): THREE.Vector4[] {
    return this.config.splitScreen.enabled ? this.splitScreenViewports : [new THREE.Vector4(0, 0, 1, 1)];
  }

  public addCollisionObject(object: THREE.Object3D): void {
    this.collisionObjects.push(object);
  }

  public removeCollisionObject(object: THREE.Object3D): void {
    const index = this.collisionObjects.indexOf(object);
    if (index !== -1) {
      this.collisionObjects.splice(index, 1);
    }
  }

  public dispose(): void {
    this.removeEventListeners();
    this.cameras.clear();
    this.collisionObjects.length = 0;
  }

  private mergeConfig(config: CameraSystemConfig): Required<CameraSystemConfig> {
    return {
      camera: {
        fov: 75,
        near: 0.1,
        far: 1000,
        aspect: window.innerWidth / window.innerHeight,
        ...config.camera
      },
      thirdPerson: {
        distance: 10,
        height: 5,
        angle: 0.3,
        smoothness: 0.1,
        ...config.thirdPerson
      },
      firstPerson: {
        height: 1.8,
        forwardOffset: 0.5,
        ...config.firstPerson
      },
      drone: {
        height: 20,
        followDistance: 15,
        smoothness: 0.05,
        ...config.drone
      },
      freeRoam: {
        moveSpeed: 10,
        rotateSpeed: 0.002,
        smoothness: 0.1,
        ...config.freeRoam
      },
      splitScreen: {
        enabled: false,
        layout: 'horizontal',
        cameras: [CameraMode.THIRD_PERSON, CameraMode.FIRST_PERSON],
        ...config.splitScreen
      },
      collisionDetection: config.collisionDetection ?? true
    };
  }

  private initializeCameras(): void {
    const cameraConfig = this.config.camera;
    
    // Create cameras for each mode
    Object.values(CameraMode).forEach(mode => {
      const camera = new THREE.PerspectiveCamera(
        cameraConfig.fov,
        cameraConfig.aspect,
        cameraConfig.near,
        cameraConfig.far
      );
      this.cameras.set(mode, camera);
    });

    // Initialize split screen cameras
    this.updateSplitScreenCameras();
  }

  private updateCameraAspects(): void {
    const aspect = this.config.camera.aspect;
    this.cameras.forEach(camera => {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    });
  }

  private updateCameraPosition(): void {
    if (!this.target) return;

    const camera = this.activeCamera;
    const targetPosition = this.target.position;
    const targetRotation = this.target.rotation;

    switch (this.currentMode) {
      case CameraMode.THIRD_PERSON:
        this.updateThirdPersonCamera(camera, targetPosition, targetRotation);
        break;
      case CameraMode.FIRST_PERSON:
        this.updateFirstPersonCamera(camera, targetPosition, targetRotation);
        break;
      case CameraMode.DRONE:
        this.updateDroneCamera(camera, targetPosition);
        break;
      case CameraMode.FREE_ROAM:
        // Free roam camera position is handled in updateFreeRoamMovement
        break;
    }
  }

  private updateThirdPersonCamera(camera: THREE.PerspectiveCamera, targetPos: THREE.Vector3, targetRot: THREE.Euler): void {
    const config = this.config.thirdPerson;
    
    // Calculate desired position behind the target
    const offset = new THREE.Vector3(0, config.height, -config.distance);
    offset.applyEuler(new THREE.Euler(config.angle, targetRot.y, 0));
    
    const desiredPosition = targetPos.clone().add(offset);
    
    // Smooth camera movement
    camera.position.lerp(desiredPosition, config.smoothness);
    camera.lookAt(targetPos.clone().add(new THREE.Vector3(0, config.height * 0.5, 0)));
  }

  private updateFirstPersonCamera(camera: THREE.PerspectiveCamera, targetPos: THREE.Vector3, targetRot: THREE.Euler): void {
    const config = this.config.firstPerson;
    
    // Position camera at driver's eye level
    const offset = new THREE.Vector3(0, config.height, config.forwardOffset);
    // Don't apply rotation to the offset for first person - just add height and forward offset
    
    camera.position.copy(targetPos);
    camera.position.y += config.height;
    camera.position.z += config.forwardOffset;
    camera.rotation.copy(targetRot);
  }

  private updateDroneCamera(camera: THREE.PerspectiveCamera, targetPos: THREE.Vector3): void {
    const config = this.config.drone;
    
    // Position camera above and behind the target
    const desiredPosition = new THREE.Vector3(
      targetPos.x,
      targetPos.y + config.height,
      targetPos.z - config.followDistance
    );
    
    camera.position.lerp(desiredPosition, config.smoothness);
    camera.lookAt(targetPos);
  }

  private updateFreeRoamMovement(deltaTime: number): void {
    const camera = this.activeCamera;
    const config = this.config.freeRoam;
    
    // Handle keyboard movement
    const moveVector = new THREE.Vector3();
    
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveVector.z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveVector.z += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveVector.x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveVector.x += 1;
    if (this.keys.has('KeyQ')) moveVector.y -= 1;
    if (this.keys.has('KeyE')) moveVector.y += 1;
    
    if (moveVector.length() > 0) {
      moveVector.normalize();
      moveVector.multiplyScalar(config.moveSpeed * deltaTime);
      moveVector.applyQuaternion(camera.quaternion);
      
      this.freeRoamVelocity.lerp(moveVector, config.smoothness);
    } else {
      this.freeRoamVelocity.multiplyScalar(0.9); // Damping
    }
    
    camera.position.add(this.freeRoamVelocity);
  }

  private targetMode: CameraMode | null = null;

  private startTransition(toMode: CameraMode): void {
    const fromCamera = this.activeCamera;
    const toCamera = this.cameras.get(toMode)!;
    
    // Store target mode for later
    this.targetMode = toMode;
    
    // Update target camera position before transition
    const previousMode = this.currentMode;
    this.currentMode = toMode;
    this.activeCamera = toCamera;
    this.updateCameraPosition();
    
    // Store transition data
    this.transitionFromPosition.copy(fromCamera.position);
    this.transitionFromRotation.copy(fromCamera.rotation);
    this.transitionToPosition.copy(toCamera.position);
    this.transitionToRotation.copy(toCamera.rotation);
    
    // Restore previous state for smooth transition
    this.currentMode = previousMode;
    this.activeCamera = fromCamera;
    
    this.isTransitioning = true;
    this.transitionStartTime = performance.now();
  }

  private updateTransition(): void {
    const elapsed = performance.now() - this.transitionStartTime;
    const progress = Math.min(elapsed / this.transitionDuration, 1);
    
    // Use easing function for smooth transition
    const easedProgress = this.easeInOutCubic(progress);
    
    // Interpolate position and rotation
    this.activeCamera.position.lerpVectors(
      this.transitionFromPosition,
      this.transitionToPosition,
      easedProgress
    );
    
    // Interpolate rotation using quaternions for smooth rotation
    const fromQuaternion = new THREE.Quaternion().setFromEuler(this.transitionFromRotation);
    const toQuaternion = new THREE.Quaternion().setFromEuler(this.transitionToRotation);
    const currentQuaternion = new THREE.Quaternion().slerpQuaternions(fromQuaternion, toQuaternion, easedProgress);
    
    this.activeCamera.setRotationFromQuaternion(currentQuaternion);
    
    if (progress >= 1) {
      this.isTransitioning = false;
      // Switch to the target camera mode
      if (this.targetMode) {
        this.currentMode = this.targetMode;
        this.activeCamera = this.cameras.get(this.targetMode)!;
        this.targetMode = null;
      }
    }
  }

  private findModeByCamera(targetCamera: THREE.PerspectiveCamera): CameraMode | null {
    for (const [mode, cam] of this.cameras.entries()) {
      if (cam === targetCamera) return mode;
    }
    return null;
  }

  private easeInOutCubic(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  private handleCameraCollision(): void {
    if (this.collisionObjects.length === 0 || !this.target) return;
    
    const camera = this.activeCamera;
    const targetPosition = this.target.position;
    
    // Cast ray from target to camera
    const direction = camera.position.clone().sub(targetPosition).normalize();
    this.raycaster.set(targetPosition, direction);
    
    const intersections = this.raycaster.intersectObjects(this.collisionObjects, true);
    
    if (intersections.length > 0) {
      const intersection = intersections[0];
      const distance = intersection.distance;
      const maxDistance = targetPosition.distanceTo(camera.position);
      
      if (distance < maxDistance) {
        // Move camera closer to avoid collision
        const safeDistance = Math.max(distance - 0.5, 1); // Keep 0.5 unit buffer
        const safePosition = targetPosition.clone().add(direction.multiplyScalar(safeDistance));
        camera.position.copy(safePosition);
      }
    }
  }

  private updateSplitScreenViewports(): void {
    if (!this.config.splitScreen.enabled) {
      this.splitScreenViewports = [new THREE.Vector4(0, 0, 1, 1)];
      return;
    }

    const layout = this.config.splitScreen.layout;
    this.splitScreenViewports = [];

    switch (layout) {
      case 'horizontal':
        this.splitScreenViewports.push(
          new THREE.Vector4(0, 0.5, 1, 0.5), // Top half
          new THREE.Vector4(0, 0, 1, 0.5)    // Bottom half
        );
        break;
      case 'vertical':
        this.splitScreenViewports.push(
          new THREE.Vector4(0, 0, 0.5, 1),   // Left half
          new THREE.Vector4(0.5, 0, 0.5, 1) // Right half
        );
        break;
      case 'quad':
        this.splitScreenViewports.push(
          new THREE.Vector4(0, 0.5, 0.5, 0.5), // Top left
          new THREE.Vector4(0.5, 0.5, 0.5, 0.5), // Top right
          new THREE.Vector4(0, 0, 0.5, 0.5),   // Bottom left
          new THREE.Vector4(0.5, 0, 0.5, 0.5)  // Bottom right
        );
        break;
    }
  }

  private updateSplitScreenCameras(): void {
    this.splitScreenCameras = [];
    
    if (this.config.splitScreen.enabled) {
      this.config.splitScreen.cameras.forEach(mode => {
        const camera = this.cameras.get(mode);
        if (camera) {
          this.splitScreenCameras.push(camera);
        }
      });
    }
    
    // Ensure we always have at least one camera
    if (this.splitScreenCameras.length === 0) {
      this.splitScreenCameras.push(this.activeCamera);
    }
  }

  private setupEventListeners(): void {
    // Bind event handlers
    this.keyDownHandler = this.onKeyDown.bind(this);
    this.keyUpHandler = this.onKeyUp.bind(this);
    this.mouseDownHandler = this.onMouseDown.bind(this);
    this.mouseUpHandler = this.onMouseUp.bind(this);
    this.mouseMoveHandler = this.onMouseMove.bind(this);
    this.contextMenuHandler = (e) => e.preventDefault();

    // Keyboard events for free roam
    document.addEventListener('keydown', this.keyDownHandler);
    document.addEventListener('keyup', this.keyUpHandler);
    
    // Mouse events for free roam
    document.addEventListener('mousedown', this.mouseDownHandler);
    document.addEventListener('mouseup', this.mouseUpHandler);
    document.addEventListener('mousemove', this.mouseMoveHandler);
    
    // Prevent context menu on right click
    document.addEventListener('contextmenu', this.contextMenuHandler);
  }

  private removeEventListeners(): void {
    document.removeEventListener('keydown', this.keyDownHandler);
    document.removeEventListener('keyup', this.keyUpHandler);
    document.removeEventListener('mousedown', this.mouseDownHandler);
    document.removeEventListener('mouseup', this.mouseUpHandler);
    document.removeEventListener('mousemove', this.mouseMoveHandler);
    document.removeEventListener('contextmenu', this.contextMenuHandler);
  }

  private onKeyDown(event: KeyboardEvent): void {
    this.keys.add(event.code);
  }

  private onKeyUp(event: KeyboardEvent): void {
    this.keys.delete(event.code);
  }

  private onMouseDown(event: MouseEvent): void {
    if (this.currentMode === CameraMode.FREE_ROAM) {
      this.isMouseDown = true;
      this.mousePosition.set(event.clientX, event.clientY);
    }
  }

  private onMouseUp(): void {
    this.isMouseDown = false;
  }

  private onMouseMove(event: MouseEvent): void {
    if (this.currentMode === CameraMode.FREE_ROAM && this.isMouseDown) {
      const deltaX = event.clientX - this.mousePosition.x;
      const deltaY = event.clientY - this.mousePosition.y;
      
      const camera = this.activeCamera;
      const config = this.config.freeRoam;
      
      // Rotate camera based on mouse movement
      camera.rotation.y -= deltaX * config.rotateSpeed;
      
      // Calculate new X rotation and clamp it
      const newRotationX = camera.rotation.x - deltaY * config.rotateSpeed;
      camera.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, newRotationX));
      
      this.mousePosition.set(event.clientX, event.clientY);
    }
  }
}