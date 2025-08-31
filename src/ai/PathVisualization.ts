import { 
  Scene, 
  Vector3, 
  BufferGeometry, 
  Line, 
  LineBasicMaterial, 
  SphereGeometry, 
  Mesh, 
  MeshBasicMaterial,
  BoxGeometry,
  Group,
  Color,
  BufferAttribute
} from 'three';
import { PathVisualization as PathVisualizationData, ObstacleInfo, Waypoint } from './types';

export interface VisualizationConfig {
  showPath: boolean;
  showNodes: boolean;
  showObstacles: boolean;
  showWaypoints: boolean;
  pathColor: string;
  nodeColor: string;
  obstacleColor: string;
  waypointColor: string;
  pathWidth: number;
  nodeSize: number;
  opacity: number;
}

export class PathVisualization {
  private scene: Scene;
  private config: VisualizationConfig;
  private visualizationGroup: Group;
  private pathLine: Line | null = null;
  private nodeObjects: Mesh[] = [];
  private obstacleObjects: Mesh[] = [];
  private waypointObjects: Mesh[] = [];

  constructor(scene: Scene, config: Partial<VisualizationConfig> = {}) {
    this.scene = scene;
    this.config = {
      showPath: true,
      showNodes: true,
      showObstacles: true,
      showWaypoints: true,
      pathColor: '#00ff00',
      nodeColor: '#0088ff',
      obstacleColor: '#ff4444',
      waypointColor: '#ffaa00',
      pathWidth: 2,
      nodeSize: 0.5,
      opacity: 0.8,
      ...config
    };

    this.visualizationGroup = new Group();
    this.visualizationGroup.name = 'PathVisualization';
    this.scene.add(this.visualizationGroup);
  }

  /**
   * Update visualization with new data
   */
  updateVisualization(data: PathVisualizationData, waypoints: Waypoint[] = []): void {
    this.clearVisualization();

    if (this.config.showPath && data.pathPoints.length > 0) {
      this.createPathVisualization(data.pathPoints);
    }

    if (this.config.showNodes && data.nodePositions.length > 0) {
      this.createNodeVisualization(data.nodePositions);
    }

    if (this.config.showObstacles && data.obstacles.length > 0) {
      this.createObstacleVisualization(data.obstacles);
    }

    if (this.config.showWaypoints && waypoints.length > 0) {
      this.createWaypointVisualization(waypoints);
    }

    if (data.currentTarget) {
      this.createTargetVisualization(data.currentTarget);
    }
  }

  /**
   * Create path line visualization
   */
  private createPathVisualization(pathPoints: Vector3[]): void {
    if (pathPoints.length < 2) return;

    const geometry = new BufferGeometry().setFromPoints(pathPoints);
    const material = new LineBasicMaterial({
      color: new Color(this.config.pathColor),
      linewidth: this.config.pathWidth,
      transparent: true,
      opacity: this.config.opacity
    });

    this.pathLine = new Line(geometry, material);
    this.pathLine.name = 'PathLine';
    this.visualizationGroup.add(this.pathLine);

    // Add direction indicators along the path
    this.createDirectionIndicators(pathPoints);
  }

  /**
   * Create direction indicators along the path
   */
  private createDirectionIndicators(pathPoints: Vector3[]): void {
    const indicatorSpacing = 5.0; // Place indicator every 5 units
    let accumulatedDistance = 0;

    for (let i = 1; i < pathPoints.length; i++) {
      const segmentLength = pathPoints[i - 1].distanceTo(pathPoints[i]);
      accumulatedDistance += segmentLength;

      if (accumulatedDistance >= indicatorSpacing) {
        const direction = pathPoints[i].clone().sub(pathPoints[i - 1]).normalize();
        this.createArrowIndicator(pathPoints[i - 1], direction);
        accumulatedDistance = 0;
      }
    }
  }

  /**
   * Create arrow indicator for path direction
   */
  private createArrowIndicator(position: Vector3, direction: Vector3): void {
    const arrowGeometry = new BufferGeometry();
    const arrowSize = 0.5;
    
    // Create simple arrow shape
    const vertices = new Float32Array([
      0, 0, 0,
      arrowSize, 0, -arrowSize * 0.3,
      arrowSize * 0.7, 0, 0,
      arrowSize, 0, arrowSize * 0.3,
      0, 0, 0
    ]);

    arrowGeometry.setAttribute('position', new BufferAttribute(vertices, 3));

    const arrowMaterial = new LineBasicMaterial({
      color: new Color(this.config.pathColor),
      transparent: true,
      opacity: this.config.opacity * 0.7
    });

    const arrow = new Line(arrowGeometry, arrowMaterial);
    arrow.position.copy(position);
    arrow.lookAt(position.clone().add(direction));
    arrow.name = 'DirectionArrow';

    this.visualizationGroup.add(arrow);
  }

  /**
   * Create node visualization
   */
  private createNodeVisualization(nodePositions: Vector3[]): void {
    const nodeGeometry = new SphereGeometry(this.config.nodeSize, 8, 6);
    const nodeMaterial = new MeshBasicMaterial({
      color: new Color(this.config.nodeColor),
      transparent: true,
      opacity: this.config.opacity
    });

    for (const position of nodePositions) {
      const nodeMesh = new Mesh(nodeGeometry, nodeMaterial);
      nodeMesh.position.copy(position);
      nodeMesh.name = 'PathNode';
      
      this.nodeObjects.push(nodeMesh);
      this.visualizationGroup.add(nodeMesh);
    }
  }

  /**
   * Create obstacle visualization
   */
  private createObstacleVisualization(obstacles: ObstacleInfo[]): void {
    for (const obstacle of obstacles) {
      const obstacleGeometry = new BoxGeometry(
        obstacle.size.x,
        obstacle.size.y,
        obstacle.size.z
      );

      const color = obstacle.type === 'dynamic' ? '#ff8844' : this.config.obstacleColor;
      const obstacleMaterial = new MeshBasicMaterial({
        color: new Color(color),
        transparent: true,
        opacity: this.config.opacity * 0.6,
        wireframe: true
      });

      const obstacleMesh = new Mesh(obstacleGeometry, obstacleMaterial);
      obstacleMesh.position.copy(obstacle.position);
      obstacleMesh.name = `Obstacle_${obstacle.type}`;

      // Add velocity indicator for dynamic obstacles
      if (obstacle.type === 'dynamic' && obstacle.velocity) {
        this.createVelocityIndicator(obstacle.position, obstacle.velocity);
      }

      this.obstacleObjects.push(obstacleMesh);
      this.visualizationGroup.add(obstacleMesh);
    }
  }

  /**
   * Create velocity indicator for dynamic obstacles
   */
  private createVelocityIndicator(position: Vector3, velocity: Vector3): void {
    if (velocity.length() < 0.1) return;

    const velocityEnd = position.clone().add(velocity.clone().multiplyScalar(2));
    const velocityGeometry = new BufferGeometry().setFromPoints([position, velocityEnd]);
    const velocityMaterial = new LineBasicMaterial({
      color: new Color('#ff00ff'),
      transparent: true,
      opacity: this.config.opacity
    });

    const velocityLine = new Line(velocityGeometry, velocityMaterial);
    velocityLine.name = 'VelocityIndicator';
    this.visualizationGroup.add(velocityLine);
  }

  /**
   * Create waypoint visualization
   */
  private createWaypointVisualization(waypoints: Waypoint[]): void {
    for (let i = 0; i < waypoints.length; i++) {
      const waypoint = waypoints[i];
      
      // Create waypoint marker
      const waypointGeometry = new SphereGeometry(waypoint.radius, 12, 8);
      const waypointColor = waypoint.completed ? '#888888' : this.getWaypointColor(waypoint.type);
      const waypointMaterial = new MeshBasicMaterial({
        color: new Color(waypointColor),
        transparent: true,
        opacity: waypoint.completed ? 0.3 : this.config.opacity * 0.5,
        wireframe: true
      });

      const waypointMesh = new Mesh(waypointGeometry, waypointMaterial);
      waypointMesh.position.copy(waypoint.position);
      waypointMesh.name = `Waypoint_${waypoint.type}_${i}`;

      // Add waypoint number label (simplified as a small sphere)
      const labelGeometry = new SphereGeometry(0.2, 6, 4);
      const labelMaterial = new MeshBasicMaterial({
        color: new Color('#ffffff'),
        transparent: true,
        opacity: this.config.opacity
      });

      const labelMesh = new Mesh(labelGeometry, labelMaterial);
      labelMesh.position.copy(waypoint.position);
      labelMesh.position.y += waypoint.radius + 0.5;
      labelMesh.name = `WaypointLabel_${i}`;

      this.waypointObjects.push(waypointMesh, labelMesh);
      this.visualizationGroup.add(waypointMesh, labelMesh);

      // Connect waypoints with lines
      if (i > 0) {
        const prevWaypoint = waypoints[i - 1];
        const connectionGeometry = new BufferGeometry().setFromPoints([
          prevWaypoint.position,
          waypoint.position
        ]);
        const connectionMaterial = new LineBasicMaterial({
          color: new Color('#666666'),
          transparent: true,
          opacity: this.config.opacity * 0.3
        });

        const connectionLine = new Line(connectionGeometry, connectionMaterial);
        connectionLine.name = 'WaypointConnection';
        this.visualizationGroup.add(connectionLine);
      }
    }
  }

  /**
   * Get color for waypoint based on type
   */
  private getWaypointColor(type: Waypoint['type']): string {
    switch (type) {
      case 'navigation': return this.config.waypointColor;
      case 'stop': return '#ff0000';
      case 'checkpoint': return '#00ff00';
      default: return this.config.waypointColor;
    }
  }

  /**
   * Create target visualization
   */
  private createTargetVisualization(target: Vector3): void {
    const targetGeometry = new SphereGeometry(1.0, 12, 8);
    const targetMaterial = new MeshBasicMaterial({
      color: new Color('#ff00ff'),
      transparent: true,
      opacity: this.config.opacity * 0.7,
      wireframe: true
    });

    const targetMesh = new Mesh(targetGeometry, targetMaterial);
    targetMesh.position.copy(target);
    targetMesh.name = 'CurrentTarget';

    // Add pulsing animation
    const scale = 1.0 + 0.2 * Math.sin(Date.now() * 0.005);
    targetMesh.scale.setScalar(scale);

    this.visualizationGroup.add(targetMesh);
  }

  /**
   * Clear all visualization objects
   */
  private clearVisualization(): void {
    // Remove all children from visualization group
    while (this.visualizationGroup.children.length > 0) {
      const child = this.visualizationGroup.children[0];
      this.visualizationGroup.remove(child);
      
      // Dispose of geometries and materials
      if (child instanceof Mesh || child instanceof Line) {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach(mat => mat.dispose());
          } else {
            child.material.dispose();
          }
        }
      }
    }

    // Clear object arrays
    this.pathLine = null;
    this.nodeObjects = [];
    this.obstacleObjects = [];
    this.waypointObjects = [];
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<VisualizationConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): VisualizationConfig {
    return { ...this.config };
  }

  /**
   * Show/hide visualization
   */
  setVisible(visible: boolean): void {
    this.visualizationGroup.visible = visible;
  }

  /**
   * Check if visualization is visible
   */
  isVisible(): boolean {
    return this.visualizationGroup.visible;
  }

  /**
   * Dispose of all resources
   */
  dispose(): void {
    this.clearVisualization();
    this.scene.remove(this.visualizationGroup);
  }
}