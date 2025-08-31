import * as THREE from 'three';
import { EnvironmentConfig, EnvironmentObject, TerrainConfig, RoadSegment } from './types';

export interface MapEditorConfig {
  gridSize: number;
  snapToGrid: boolean;
  showGrid: boolean;
  maxTerrainSize: number;
  maxObjects: number;
}

export interface HeightMapData {
  width: number;
  height: number;
  data: Float32Array;
  scale: number;
}

export interface SplinePoint {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  width: number;
}

export interface RoadSpline {
  id: string;
  points: SplinePoint[];
  type: 'road' | 'path' | 'track';
  material: string;
  closed: boolean;
}

export interface MapEditorState {
  mode: 'terrain' | 'objects' | 'roads' | 'lighting';
  selectedTool: string;
  selectedObject?: EnvironmentObject;
  selectedSpline?: RoadSpline;
  clipboard?: EnvironmentObject[];
  history: MapEditorAction[];
  historyIndex: number;
}

export interface MapEditorAction {
  type: 'add' | 'remove' | 'modify' | 'terrain_edit';
  data: any;
  timestamp: number;
}

export class MapEditor {
  private config: MapEditorConfig;
  private state: MapEditorState;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private renderer: THREE.WebGLRenderer;
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  private gridHelper?: THREE.GridHelper;
  private heightMapTexture?: THREE.DataTexture;
  private terrainMesh?: THREE.Mesh;
  private splines: Map<string, RoadSpline>;
  private objects: Map<string, EnvironmentObject>;

  constructor(
    scene: THREE.Scene,
    camera: THREE.Camera,
    renderer: THREE.WebGLRenderer,
    config: Partial<MapEditorConfig> = {}
  ) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.splines = new Map();
    this.objects = new Map();

    this.config = {
      gridSize: 1,
      snapToGrid: true,
      showGrid: true,
      maxTerrainSize: 1000,
      maxObjects: 500,
      ...config
    };

    this.state = {
      mode: 'terrain',
      selectedTool: 'select',
      history: [],
      historyIndex: -1
    };

    this.setupGrid();
    this.setupEventListeners();
  }

  private setupGrid(): void {
    if (this.config.showGrid) {
      this.gridHelper = new THREE.GridHelper(
        this.config.maxTerrainSize,
        this.config.maxTerrainSize / this.config.gridSize
      );
      this.gridHelper.material.opacity = 0.3;
      this.gridHelper.material.transparent = true;
      this.scene.add(this.gridHelper);
    }
  }

  private setupEventListeners(): void {
    this.renderer.domElement.addEventListener('click', this.onMouseClick.bind(this));
    this.renderer.domElement.addEventListener('mousemove', this.onMouseMove.bind(this));
    document.addEventListener('keydown', this.onKeyDown.bind(this));
  }

  private onMouseClick(event: MouseEvent): void {
    this.updateMousePosition(event);
    const intersects = this.getIntersections();

    switch (this.state.mode) {
      case 'objects':
        this.handleObjectClick(intersects);
        break;
      case 'roads':
        this.handleRoadClick(intersects);
        break;
      case 'terrain':
        this.handleTerrainClick(intersects);
        break;
    }
  }

  private onMouseMove(event: MouseEvent): void {
    this.updateMousePosition(event);
    
    if (this.state.selectedTool === 'terrain_brush' && event.buttons === 1) {
      this.paintTerrain();
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'Delete':
        this.deleteSelected();
        break;
      case 'z':
        if (event.ctrlKey) {
          event.shiftKey ? this.redo() : this.undo();
        }
        break;
      case 'c':
        if (event.ctrlKey) {
          this.copy();
        }
        break;
      case 'v':
        if (event.ctrlKey) {
          this.paste();
        }
        break;
    }
  }

  private updateMousePosition(event: MouseEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getIntersections(): THREE.Intersection[] {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    return this.raycaster.intersectObjects(this.scene.children, true);
  }

  private handleObjectClick(intersects: THREE.Intersection[]): void {
    if (intersects.length > 0) {
      const intersection = intersects[0];
      const position = intersection.point;

      if (this.config.snapToGrid) {
        position.x = Math.round(position.x / this.config.gridSize) * this.config.gridSize;
        position.z = Math.round(position.z / this.config.gridSize) * this.config.gridSize;
      }

      switch (this.state.selectedTool) {
        case 'place_object':
          this.placeObject(position);
          break;
        case 'select':
          this.selectObject(intersection.object);
          break;
      }
    }
  }

  private handleRoadClick(intersects: THREE.Intersection[]): void {
    if (intersects.length > 0) {
      const position = intersects[0].point;
      
      if (this.config.snapToGrid) {
        position.x = Math.round(position.x / this.config.gridSize) * this.config.gridSize;
        position.z = Math.round(position.z / this.config.gridSize) * this.config.gridSize;
      }

      this.addSplinePoint(position);
    }
  }

  private handleTerrainClick(intersects: THREE.Intersection[]): void {
    if (intersects.length > 0 && this.state.selectedTool === 'terrain_brush') {
      this.paintTerrain(intersects[0].point);
    }
  }

  // Terrain editing methods
  public createHeightMap(width: number, height: number): HeightMapData {
    const data = new Float32Array(width * height);
    return {
      width,
      height,
      data,
      scale: 1.0
    };
  }

  public updateHeightMap(heightMap: HeightMapData, x: number, y: number, radius: number, strength: number): void {
    const centerX = Math.floor(x);
    const centerY = Math.floor(y);
    
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = centerX + dx;
        const py = centerY + dy;
        
        if (px >= 0 && px < heightMap.width && py >= 0 && py < heightMap.height) {
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance <= radius) {
            const falloff = 1 - (distance / radius);
            const index = py * heightMap.width + px;
            heightMap.data[index] += strength * falloff;
          }
        }
      }
    }
    
    this.updateTerrainMesh(heightMap);
  }

  private updateTerrainMesh(heightMap: HeightMapData): void {
    if (!this.terrainMesh) {
      this.createTerrainMesh(heightMap);
      return;
    }

    const geometry = this.terrainMesh.geometry as THREE.PlaneGeometry;
    const positions = geometry.attributes.position.array as Float32Array;
    
    for (let i = 0; i < heightMap.data.length; i++) {
      positions[i * 3 + 1] = heightMap.data[i] * heightMap.scale;
    }
    
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  private createTerrainMesh(heightMap: HeightMapData): void {
    const geometry = new THREE.PlaneGeometry(
      this.config.maxTerrainSize,
      this.config.maxTerrainSize,
      heightMap.width - 1,
      heightMap.height - 1
    );
    
    geometry.rotateX(-Math.PI / 2);
    
    const material = new THREE.MeshLambertMaterial({
      color: 0x7cfc00,
      wireframe: false
    });
    
    this.terrainMesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.terrainMesh);
    
    this.updateTerrainMesh(heightMap);
  }

  private paintTerrain(position?: THREE.Vector3): void {
    if (!position || !this.terrainMesh) return;
    
    // Convert world position to heightmap coordinates
    const terrainSize = this.config.maxTerrainSize;
    const x = ((position.x + terrainSize / 2) / terrainSize) * 64; // Assuming 64x64 heightmap
    const y = ((position.z + terrainSize / 2) / terrainSize) * 64;
    
    // This would update the heightmap - simplified for now
    console.log('Painting terrain at:', x, y);
  }

  // Object placement methods
  private placeObject(position: THREE.Vector3): void {
    if (this.objects.size >= this.config.maxObjects) {
      console.warn('Maximum object limit reached');
      return;
    }

    const object: EnvironmentObject = {
      id: this.generateId(),
      type: 'generic',
      position: position.clone(),
      rotation: new THREE.Euler(),
      scale: new THREE.Vector3(1, 1, 1),
      dimensions: { width: 1, height: 1, depth: 1 }
    };

    this.addObject(object);
    this.addToHistory({
      type: 'add',
      data: { object: object },
      timestamp: Date.now()
    });
  }

  public addObject(object: EnvironmentObject): void {
    if (this.objects.size >= this.config.maxObjects) {
      console.warn('Maximum object limit reached');
      return;
    }
    
    this.objects.set(object.id, object);
    
    // Create visual representation
    const geometry = new THREE.BoxGeometry(
      object.dimensions?.width || 1,
      object.dimensions?.height || 1,
      object.dimensions?.depth || 1
    );
    const material = new THREE.MeshLambertMaterial({
      color: object.color || 0x888888
    });
    
    const mesh = new THREE.Mesh(geometry, material);
    
    // Handle missing properties gracefully
    if (object.position) {
      mesh.position.copy(object.position);
    }
    if (object.rotation) {
      mesh.rotation.copy(object.rotation);
    }
    if (object.scale) {
      mesh.scale.copy(object.scale);
    }
    
    mesh.userData = { objectId: object.id };
    
    object.mesh = mesh;
    this.scene.add(mesh);
  }



  private selectObject(mesh: THREE.Object3D): void {
    const objectId = mesh.userData?.objectId;
    if (objectId && this.objects.has(objectId)) {
      this.state.selectedObject = this.objects.get(objectId);
    }
  }

  private deleteSelected(): void {
    if (this.state.selectedObject) {
      this.removeObject(this.state.selectedObject.id);
      this.state.selectedObject = undefined;
    }
  }

  public removeObject(id: string): void {
    const object = this.objects.get(id);
    if (object && object.mesh) {
      this.scene.remove(object.mesh);
      this.objects.delete(id);
      
      this.addToHistory({
        type: 'remove',
        data: { object: object },
        timestamp: Date.now()
      });
    }
  }

  // Road/spline methods
  private addSplinePoint(position: THREE.Vector3): void {
    if (!this.state.selectedSpline) {
      this.state.selectedSpline = {
        id: this.generateId(),
        points: [],
        type: 'road',
        material: 'asphalt',
        closed: false
      };
      this.splines.set(this.state.selectedSpline.id, this.state.selectedSpline);
    }

    const point: SplinePoint = {
      position: position.clone(),
      tangent: new THREE.Vector3(1, 0, 0),
      width: 4.0
    };

    this.state.selectedSpline.points.push(point);
    this.updateSplineVisualization(this.state.selectedSpline);
  }

  private updateSplineVisualization(spline: RoadSpline): void {
    // Remove existing visualization
    const existingMesh = this.scene.getObjectByName(`spline_${spline.id}`);
    if (existingMesh) {
      this.scene.remove(existingMesh);
    }

    if (spline.points.length < 2) return;

    // Create spline curve
    const curve = this.createSplineCurve(spline);
    const points = curve.getPoints(50);
    
    // Create road geometry
    const geometry = new THREE.TubeGeometry(curve, 50, spline.points[0].width / 2, 8, spline.closed);
    const material = new THREE.MeshLambertMaterial({ color: 0x333333 });
    
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `spline_${spline.id}`;
    this.scene.add(mesh);
  }

  private createSplineCurve(spline: RoadSpline): THREE.CatmullRomCurve3 {
    const points = spline.points.map(p => p.position);
    return new THREE.CatmullRomCurve3(points, spline.closed);
  }

  public getRoadSegments(): RoadSegment[] {
    const segments: RoadSegment[] = [];
    
    this.splines.forEach(spline => {
      for (let i = 0; i < spline.points.length - 1; i++) {
        segments.push({
          start: spline.points[i].position.clone(),
          end: spline.points[i + 1].position.clone()
        });
      }
    });
    
    return segments;
  }

  // History management
  private addToHistory(action: MapEditorAction): void {
    // Remove any actions after current index
    this.state.history = this.state.history.slice(0, this.state.historyIndex + 1);
    this.state.history.push(action);
    this.state.historyIndex++;
    
    // Limit history size
    if (this.state.history.length > 50) {
      this.state.history.shift();
      this.state.historyIndex--;
    }
  }

  private undo(): void {
    if (this.state.historyIndex >= 0) {
      const action = this.state.history[this.state.historyIndex];
      this.revertAction(action);
      this.state.historyIndex--;
    }
  }

  private redo(): void {
    if (this.state.historyIndex < this.state.history.length - 1) {
      this.state.historyIndex++;
      const action = this.state.history[this.state.historyIndex];
      this.applyAction(action);
    }
  }

  private revertAction(action: MapEditorAction): void {
    switch (action.type) {
      case 'add':
        this.removeObject(action.data.object.id);
        break;
      case 'remove':
        this.addObject(action.data.object);
        break;
    }
  }

  private applyAction(action: MapEditorAction): void {
    switch (action.type) {
      case 'add':
        this.addObject(action.data.object);
        break;
      case 'remove':
        this.removeObject(action.data.object.id);
        break;
    }
  }

  // Clipboard operations
  private copy(): void {
    if (this.state.selectedObject) {
      this.state.clipboard = [{ ...this.state.selectedObject }];
    }
  }

  private paste(): void {
    if (this.state.clipboard && this.state.clipboard.length > 0) {
      this.state.clipboard.forEach(obj => {
        const newObj = {
          ...obj,
          id: this.generateId(),
          position: obj.position.clone().add(new THREE.Vector3(2, 0, 2))
        };
        this.addObject(newObj);
      });
    }
  }

  // Export/Import methods
  public exportMap(): EnvironmentConfig {
    const objects = Array.from(this.objects.values()).map(obj => ({
      ...obj,
      mesh: undefined // Remove Three.js objects for serialization
    }));

    return {
      preset: 'city', // Default preset
      terrain: {
        type: 'flat',
        size: this.config.maxTerrainSize,
        roads: this.splines.size > 0,
        roadNetwork: this.getRoadSegments()
      },
      lighting: {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(10, 10, 5),
        shadows: true
      },
      objects
    };
  }

  public importMap(config: EnvironmentConfig): void {
    // Clear existing objects
    this.clearMap();
    
    // Import objects
    if (config.objects && Array.isArray(config.objects)) {
      config.objects.forEach(obj => {
        this.addObject(obj);
      });
    }
    
    // Import roads if available
    if (config.terrain && config.terrain.roadNetwork) {
      this.importRoadNetwork(config.terrain.roadNetwork);
    }
  }

  private importRoadNetwork(segments: RoadSegment[]): void {
    // Convert road segments back to splines
    // This is a simplified implementation
    if (segments.length > 0) {
      const spline: RoadSpline = {
        id: this.generateId(),
        points: [],
        type: 'road',
        material: 'asphalt',
        closed: false
      };

      segments.forEach(segment => {
        spline.points.push({
          position: segment.start,
          tangent: new THREE.Vector3(1, 0, 0),
          width: 4.0
        });
      });

      // Add the last end point
      if (segments.length > 0) {
        const lastSegment = segments[segments.length - 1];
        spline.points.push({
          position: lastSegment.end,
          tangent: new THREE.Vector3(1, 0, 0),
          width: 4.0
        });
      }

      this.splines.set(spline.id, spline);
      this.updateSplineVisualization(spline);
    }
  }

  public clearMap(): void {
    // Remove all objects
    this.objects.forEach(obj => {
      if (obj.mesh) {
        this.scene.remove(obj.mesh);
      }
    });
    this.objects.clear();
    
    // Remove all splines
    this.splines.forEach(spline => {
      const mesh = this.scene.getObjectByName(`spline_${spline.id}`);
      if (mesh) {
        this.scene.remove(mesh);
      }
    });
    this.splines.clear();
    
    // Clear terrain
    if (this.terrainMesh) {
      this.scene.remove(this.terrainMesh);
      this.terrainMesh = undefined;
    }
    
    // Reset state
    this.state.selectedObject = undefined;
    this.state.selectedSpline = undefined;
    this.state.history = [];
    this.state.historyIndex = -1;
  }

  // Utility methods
  private generateId(): string {
    return `obj_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public setMode(mode: MapEditorState['mode']): void {
    this.state.mode = mode;
  }

  public setTool(tool: string): void {
    this.state.selectedTool = tool;
  }

  public getState(): MapEditorState {
    return { ...this.state };
  }

  public getConfig(): MapEditorConfig {
    return { ...this.config };
  }

  public updateConfig(config: Partial<MapEditorConfig>): void {
    this.config = { ...this.config, ...config };
    
    if (config.showGrid !== undefined) {
      if (config.showGrid && !this.gridHelper) {
        this.setupGrid();
      } else if (!config.showGrid && this.gridHelper) {
        this.scene.remove(this.gridHelper);
        this.gridHelper = undefined;
      }
    }
  }

  public dispose(): void {
    this.renderer.domElement.removeEventListener('click', this.onMouseClick.bind(this));
    this.renderer.domElement.removeEventListener('mousemove', this.onMouseMove.bind(this));
    document.removeEventListener('keydown', this.onKeyDown.bind(this));
    
    this.clearMap();
    
    if (this.gridHelper) {
      this.scene.remove(this.gridHelper);
    }
  }
}