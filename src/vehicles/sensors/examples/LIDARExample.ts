import { Vector3, Quaternion, Scene, BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import { LIDARSensor } from '../LIDARSensor';
import { LIDARVisualization } from '../../../rendering/LIDARVisualization';
import { LIDARConfig } from '../types';

/**
 * Example demonstrating LIDAR sensor usage and visualization
 */
export class LIDARExample {
  private scene: Scene;
  private lidarSensor: LIDARSensor;
  private visualization: LIDARVisualization;
  private obstacles: Mesh[] = [];

  constructor() {
    this.scene = new Scene();
    this.visualization = new LIDARVisualization(this.scene);
    
    // Create LIDAR configuration
    const lidarConfig: LIDARConfig = {
      id: 'example-lidar',
      type: 'lidar',
      enabled: true,
      updateRate: 20, // 20 Hz
      position: new Vector3(0, 2, 0), // 2m above ground
      rotation: new Quaternion(),
      maxRange: 100, // 100m range
      minRange: 0.1, // 10cm minimum
      horizontalFOV: 2 * Math.PI, // 360 degrees
      verticalFOV: Math.PI / 3, // 60 degrees vertical
      horizontalResolution: 1, // 1 point per degree
      verticalResolution: 2, // 2 points per degree
      scanRate: 10, // 10 Hz rotation
      accuracy: 0.02, // 2cm accuracy
      intensityNoise: 0.05, // 5% intensity noise
      enableVisualization: true,
      visualizationColor: '#ff0000'
    };

    this.lidarSensor = new LIDARSensor(lidarConfig);
    this.setupEnvironment();
  }

  /**
   * Initialize the LIDAR example
   */
  async initialize(): Promise<void> {
    await this.lidarSensor.initialize();
    this.lidarSensor.setSceneObjects(this.obstacles);
    
    console.log('LIDAR Example initialized');
    console.log('Sensor config:', this.lidarSensor.getConfig());
  }

  /**
   * Create a test environment with obstacles
   */
  private setupEnvironment(): void {
    const geometry = new BoxGeometry(2, 3, 2);
    const materials = [
      new MeshBasicMaterial({ color: 0xff0000 }), // Red
      new MeshBasicMaterial({ color: 0x00ff00 }), // Green
      new MeshBasicMaterial({ color: 0x0000ff }), // Blue
      new MeshBasicMaterial({ color: 0xffff00 }), // Yellow
      new MeshBasicMaterial({ color: 0xff00ff }), // Magenta
    ];

    // Create obstacles at various distances and angles
    const positions = [
      new Vector3(10, 0, 0),    // East
      new Vector3(-10, 0, 0),   // West
      new Vector3(0, 0, 15),    // North
      new Vector3(0, 0, -15),   // South
      new Vector3(7, 0, 7),     // Northeast
      new Vector3(-7, 0, 7),    // Northwest
      new Vector3(7, 0, -7),    // Southeast
      new Vector3(-7, 0, -7),   // Southwest
      new Vector3(25, 0, 5),    // Far obstacle
      new Vector3(3, 0, 3),     // Close obstacle
    ];

    positions.forEach((position, index) => {
      const material = materials[index % materials.length];
      const obstacle = new Mesh(geometry, material);
      obstacle.position.copy(position);
      obstacle.name = `obstacle-${index}`;
      
      this.obstacles.push(obstacle);
      this.scene.add(obstacle);
    });

    console.log(`Created ${this.obstacles.length} obstacles in the environment`);
  }

  /**
   * Update the LIDAR sensor and visualization
   */
  update(vehiclePosition: Vector3, vehicleRotation: Quaternion, deltaTime: number): void {
    // Update LIDAR sensor
    const reading = this.lidarSensor.update(
      vehiclePosition,
      vehicleRotation,
      new Vector3(0, 0, 0), // No velocity for this example
      deltaTime
    );

    if (reading) {
      // Update visualization
      this.visualization.updatePointCloud('example-lidar', reading);
      
      // Log some statistics periodically
      if (Math.random() < 0.1) { // 10% chance each update
        this.logStatistics();
      }
    }
  }

  /**
   * Log LIDAR statistics
   */
  private logStatistics(): void {
    const stats = this.lidarSensor.getStatistics();
    const visStats = this.visualization.getStatistics();
    
    console.log('LIDAR Statistics:');
    console.log(`  Points: ${stats.totalPoints}`);
    console.log(`  Avg Distance: ${stats.averageDistance.toFixed(2)}m`);
    console.log(`  Avg Intensity: ${stats.averageIntensity.toFixed(3)}`);
    console.log(`  Avg Confidence: ${stats.averageConfidence.toFixed(3)}`);
    console.log(`  Points/sec: ${stats.pointsPerSecond.toFixed(0)}`);
    console.log(`  Coverage: ${stats.coverageArea.toFixed(1)}m²`);
    console.log(`  Memory: ${visStats.memoryUsage.toFixed(2)}MB`);
  }

  /**
   * Demonstrate obstacle detection
   */
  demonstrateObstacleDetection(): void {
    const obstacles = this.lidarSensor.detectObstacles(2.0); // 2m clustering distance
    
    console.log(`Detected ${obstacles.length} obstacles:`);
    obstacles.forEach((obstacle, index) => {
      console.log(`  Obstacle ${index + 1}:`);
      console.log(`    Center: (${obstacle.center.x.toFixed(1)}, ${obstacle.center.y.toFixed(1)}, ${obstacle.center.z.toFixed(1)})`);
      console.log(`    Size: ${obstacle.size.x.toFixed(1)} x ${obstacle.size.y.toFixed(1)} x ${obstacle.size.z.toFixed(1)}m`);
      console.log(`    Points: ${obstacle.points.length}`);
      console.log(`    Confidence: ${obstacle.confidence.toFixed(3)}`);
    });
  }

  /**
   * Demonstrate occupancy grid generation
   */
  demonstrateOccupancyGrid(): void {
    const grid = this.lidarSensor.generateOccupancyGrid(0.5, 40, 40); // 0.5m resolution, 20x20m area
    
    let occupiedCells = 0;
    let totalOccupancy = 0;
    
    for (const row of grid) {
      for (const cell of row) {
        if (cell > 0) {
          occupiedCells++;
          totalOccupancy += cell;
        }
      }
    }
    
    console.log('Occupancy Grid:');
    console.log(`  Grid size: ${grid.length} x ${grid[0].length}`);
    console.log(`  Occupied cells: ${occupiedCells}`);
    console.log(`  Average occupancy: ${(totalOccupancy / occupiedCells).toFixed(3)}`);
  }

  /**
   * Demonstrate point cloud filtering
   */
  demonstrateFiltering(): void {
    const allPoints = this.lidarSensor.getLatestPointCloud();
    
    // Filter by distance
    const nearPoints = this.lidarSensor.filterPointsByDistance(0, 10);
    const farPoints = this.lidarSensor.filterPointsByDistance(10, 50);
    
    // Filter by intensity
    const highIntensityPoints = this.lidarSensor.filterPointsByIntensity(0.7, 1.0);
    const lowIntensityPoints = this.lidarSensor.filterPointsByIntensity(0.0, 0.3);
    
    // Filter by angle (front 90 degrees)
    const frontPoints = this.lidarSensor.filterPointsByAngle(
      -Math.PI / 4, Math.PI / 4, // ±45 degrees horizontal
      -Math.PI / 8, Math.PI / 8  // ±22.5 degrees vertical
    );
    
    console.log('Point Cloud Filtering:');
    console.log(`  Total points: ${allPoints.length}`);
    console.log(`  Near points (0-10m): ${nearPoints.length}`);
    console.log(`  Far points (10-50m): ${farPoints.length}`);
    console.log(`  High intensity (0.7-1.0): ${highIntensityPoints.length}`);
    console.log(`  Low intensity (0.0-0.3): ${lowIntensityPoints.length}`);
    console.log(`  Front sector (±45°): ${frontPoints.length}`);
  }

  /**
   * Change visualization settings
   */
  changeVisualizationMode(mode: 'distance' | 'intensity' | 'confidence'): void {
    this.visualization.setColorMode(mode);
    console.log(`Changed visualization mode to: ${mode}`);
  }

  /**
   * Adjust visualization settings
   */
  adjustVisualization(settings: {
    pointSize?: number;
    opacity?: number;
    maxPoints?: number;
  }): void {
    this.visualization.updateSettings(settings);
    console.log('Updated visualization settings:', settings);
  }

  /**
   * Get the Three.js scene for rendering
   */
  getScene(): Scene {
    return this.scene;
  }

  /**
   * Get the LIDAR visualization for external control
   */
  getVisualization(): LIDARVisualization {
    return this.visualization;
  }

  /**
   * Get the LIDAR sensor for external access
   */
  getSensor(): LIDARSensor {
    return this.lidarSensor;
  }

  /**
   * Run a complete demonstration
   */
  async runDemo(): Promise<void> {
    await this.initialize();
    
    console.log('\n=== LIDAR Demo Starting ===\n');
    
    // Simulate vehicle movement and LIDAR updates
    for (let i = 0; i < 20; i++) {
      const vehiclePosition = new Vector3(
        Math.sin(i * 0.2) * 5, // Move in a circle
        0,
        Math.cos(i * 0.2) * 5
      );
      
      const vehicleRotation = new Quaternion().setFromAxisAngle(
        new Vector3(0, 1, 0),
        i * 0.2
      );
      
      this.update(vehiclePosition, vehicleRotation, 100); // 100ms delta time
      
      // Demonstrate features periodically
      if (i === 5) {
        console.log('\n--- Obstacle Detection Demo ---');
        this.demonstrateObstacleDetection();
      }
      
      if (i === 10) {
        console.log('\n--- Occupancy Grid Demo ---');
        this.demonstrateOccupancyGrid();
      }
      
      if (i === 15) {
        console.log('\n--- Point Cloud Filtering Demo ---');
        this.demonstrateFiltering();
      }
    }
    
    // Test different visualization modes
    console.log('\n--- Visualization Modes Demo ---');
    this.changeVisualizationMode('distance');
    this.changeVisualizationMode('intensity');
    this.changeVisualizationMode('confidence');
    
    // Adjust visualization settings
    console.log('\n--- Visualization Settings Demo ---');
    this.adjustVisualization({
      pointSize: 0.1,
      opacity: 0.8,
      maxPoints: 5000
    });
    
    console.log('\n=== LIDAR Demo Complete ===\n');
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.lidarSensor.dispose();
    this.visualization.dispose();
    
    // Clean up obstacles
    this.obstacles.forEach(obstacle => {
      this.scene.remove(obstacle);
      obstacle.geometry.dispose();
      (obstacle.material as MeshBasicMaterial).dispose();
    });
    
    this.obstacles = [];
    
    console.log('LIDAR Example disposed');
  }
}

// Example usage:
// const example = new LIDARExample();
// example.runDemo().then(() => {
//   console.log('Demo completed successfully');
// }).catch(error => {
//   console.error('Demo failed:', error);
// });