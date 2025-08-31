import * as THREE from 'three';

export interface LightingConfig {
  ambientIntensity?: number;
  directionalIntensity?: number;
  shadowMapSize?: number;
  shadowCameraNear?: number;
  shadowCameraFar?: number;
  shadowCameraSize?: number;
  enableShadows?: boolean;
}

export class LightingSystem {
  private scene: THREE.Scene;
  private ambientLight: THREE.AmbientLight;
  private directionalLight: THREE.DirectionalLight;
  private shadowCamera: THREE.OrthographicCamera;
  private config: Required<LightingConfig>;

  constructor(scene: THREE.Scene, config: LightingConfig = {}) {
    this.scene = scene;
    this.config = {
      ambientIntensity: config.ambientIntensity ?? 0.4,
      directionalIntensity: config.directionalIntensity ?? 1.0,
      shadowMapSize: config.shadowMapSize ?? 2048,
      shadowCameraNear: config.shadowCameraNear ?? 0.1,
      shadowCameraFar: config.shadowCameraFar ?? 100,
      shadowCameraSize: config.shadowCameraSize ?? 50,
      enableShadows: config.enableShadows ?? true
    };

    this.initializeLights();
  }

  private initializeLights(): void {
    // Ambient light for general illumination
    this.ambientLight = new THREE.AmbientLight(0x404040, this.config.ambientIntensity);
    this.scene.add(this.ambientLight);

    // Directional light (sun) with shadows
    this.directionalLight = new THREE.DirectionalLight(0xffffff, this.config.directionalIntensity);
    this.directionalLight.position.set(10, 20, 5);
    this.directionalLight.target.position.set(0, 0, 0);

    if (this.config.enableShadows) {
      this.setupShadows();
    }

    this.scene.add(this.directionalLight);
    this.scene.add(this.directionalLight.target);
  }

  private setupShadows(): void {
    this.directionalLight.castShadow = true;
    
    // Configure shadow map
    this.directionalLight.shadow.mapSize.width = this.config.shadowMapSize;
    this.directionalLight.shadow.mapSize.height = this.config.shadowMapSize;
    
    // Configure shadow camera
    const shadowCamera = this.directionalLight.shadow.camera as THREE.OrthographicCamera;
    shadowCamera.near = this.config.shadowCameraNear;
    shadowCamera.far = this.config.shadowCameraFar;
    shadowCamera.left = -this.config.shadowCameraSize;
    shadowCamera.right = this.config.shadowCameraSize;
    shadowCamera.top = this.config.shadowCameraSize;
    shadowCamera.bottom = -this.config.shadowCameraSize;
    
    // Improve shadow quality
    this.directionalLight.shadow.bias = -0.0001;
    this.directionalLight.shadow.normalBias = 0.02;
    
    this.shadowCamera = shadowCamera;
  }

  public setAmbientIntensity(intensity: number): void {
    this.config.ambientIntensity = intensity;
    this.ambientLight.intensity = intensity;
  }

  public setDirectionalIntensity(intensity: number): void {
    this.config.directionalIntensity = intensity;
    this.directionalLight.intensity = intensity;
  }

  public setDirectionalPosition(x: number, y: number, z: number): void {
    this.directionalLight.position.set(x, y, z);
  }

  public setDirectionalTarget(x: number, y: number, z: number): void {
    this.directionalLight.target.position.set(x, y, z);
  }

  public enableShadows(enable: boolean): void {
    this.config.enableShadows = enable;
    this.directionalLight.castShadow = enable;
  }

  public updateShadowCamera(target: THREE.Vector3, size: number = this.config.shadowCameraSize): void {
    if (!this.shadowCamera) return;

    // Update shadow camera to follow target
    this.directionalLight.target.position.copy(target);
    
    // Position shadow camera relative to target
    const lightDirection = new THREE.Vector3()
      .subVectors(this.directionalLight.position, target)
      .normalize();
    
    this.shadowCamera.position.copy(target).add(lightDirection.multiplyScalar(size));
    this.shadowCamera.lookAt(target);
    
    // Update shadow camera bounds
    this.shadowCamera.left = -size;
    this.shadowCamera.right = size;
    this.shadowCamera.top = size;
    this.shadowCamera.bottom = -size;
    this.shadowCamera.updateProjectionMatrix();
  }

  public setTimeOfDay(hour: number): void {
    // hour should be 0-24
    const normalizedHour = ((hour % 24) + 24) % 24;
    
    // Calculate sun position based on time
    const sunAngle = (normalizedHour - 12) * (Math.PI / 12); // -π to π
    const sunHeight = Math.sin(sunAngle * 0.5) * 20 + 5; // 5 to 25
    const sunDistance = 30;
    
    const x = Math.cos(sunAngle) * sunDistance;
    const y = Math.max(sunHeight, 1); // Minimum height of 1
    const z = Math.sin(sunAngle) * sunDistance * 0.3;
    
    this.setDirectionalPosition(x, y, z);
    
    // Adjust light intensity based on sun height
    const dayIntensity = Math.max(0.1, Math.sin(Math.max(0, sunHeight - 1) * Math.PI / 24));
    this.setDirectionalIntensity(dayIntensity * this.config.directionalIntensity);
    
    // Adjust ambient light for night/day
    const ambientIntensity = Math.max(0.1, dayIntensity * 0.5);
    this.setAmbientIntensity(ambientIntensity * this.config.ambientIntensity);
    
    // Adjust light color based on time
    const sunColor = this.getSunColor(normalizedHour);
    this.directionalLight.color.setHex(sunColor);
  }

  private getSunColor(hour: number): number {
    if (hour >= 6 && hour <= 18) {
      // Daytime - white to yellow
      const dayProgress = Math.abs(hour - 12) / 6; // 0 at noon, 1 at 6am/6pm
      return dayProgress < 0.5 ? 0xffffff : 0xfff4e6;
    } else {
      // Nighttime - blue tint
      return 0x404080;
    }
  }

  public addPointLight(position: THREE.Vector3, color: number = 0xffffff, intensity: number = 1, distance: number = 0): THREE.PointLight {
    const pointLight = new THREE.PointLight(color, intensity, distance);
    pointLight.position.copy(position);
    this.scene.add(pointLight);
    return pointLight;
  }

  public addSpotLight(
    position: THREE.Vector3, 
    target: THREE.Vector3, 
    color: number = 0xffffff, 
    intensity: number = 1, 
    distance: number = 0, 
    angle: number = Math.PI / 3, 
    penumbra: number = 0
  ): THREE.SpotLight {
    const spotLight = new THREE.SpotLight(color, intensity, distance, angle, penumbra);
    spotLight.position.copy(position);
    spotLight.target.position.copy(target);
    
    if (this.config.enableShadows) {
      spotLight.castShadow = true;
      spotLight.shadow.mapSize.width = 1024;
      spotLight.shadow.mapSize.height = 1024;
    }
    
    this.scene.add(spotLight);
    this.scene.add(spotLight.target);
    return spotLight;
  }

  public dispose(): void {
    if (this.ambientLight) {
      this.scene.remove(this.ambientLight);
    }
    if (this.directionalLight) {
      this.scene.remove(this.directionalLight);
      this.scene.remove(this.directionalLight.target);
    }
  }
}