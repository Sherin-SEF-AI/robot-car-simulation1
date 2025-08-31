import {
  BufferGeometry,
  BufferAttribute,
  Points,
  PointsMaterial,
  Color,
  Scene,
  Vector3
} from 'three';
import { LIDARPoint, LIDARReading } from '../vehicles/sensors/types';

/**
 * LIDAR point cloud visualization system
 * Renders 3D point clouds with color-coded distance data
 */
export class LIDARVisualization {
  private scene: Scene;
  private pointClouds: Map<string, Points> = new Map();
  private maxPoints: number = 100000; // Maximum points to render for performance
  private colorMode: 'distance' | 'intensity' | 'confidence' = 'distance';

  constructor(scene: Scene) {
    this.scene = scene;
  }

  /**
   * Update point cloud visualization from LIDAR reading
   */
  updatePointCloud(sensorId: string, reading: LIDARReading): void {
    // Get or create point cloud object first
    let pointCloud = this.pointClouds.get(sensorId);
    if (!pointCloud) {
      pointCloud = this.createPointCloudObject(sensorId);
      this.pointClouds.set(sensorId, pointCloud);
      this.scene.add(pointCloud);
    }

    if (!reading.isValid || reading.pointCloud.length === 0) {
      this.hidePointCloud(sensorId);
      return;
    }

    // Update geometry with new points
    this.updatePointCloudGeometry(pointCloud, reading.pointCloud, reading);
  }

  /**
   * Create a new point cloud object
   */
  private createPointCloudObject(sensorId: string): Points {
    const geometry = new BufferGeometry();
    const material = new PointsMaterial({
      size: 0.05,
      vertexColors: true,
      transparent: true,
      opacity: 0.8
    });

    const pointCloud = new Points(geometry, material);
    pointCloud.name = `lidar-${sensorId}`;
    pointCloud.frustumCulled = false; // Prevent culling for better performance

    return pointCloud;
  }

  /**
   * Update point cloud geometry with new data
   */
  private updatePointCloudGeometry(
    pointCloud: Points, 
    points: LIDARPoint[], 
    reading: LIDARReading
  ): void {
    // Limit points for performance
    const limitedPoints = points.slice(0, this.maxPoints);
    const pointCount = limitedPoints.length;

    if (pointCount === 0) return;

    // Create position and color arrays
    const positions = new Float32Array(pointCount * 3);
    const colors = new Float32Array(pointCount * 3);

    // Fill arrays with point data
    for (let i = 0; i < pointCount; i++) {
      const point = limitedPoints[i];
      const i3 = i * 3;

      // Position
      positions[i3] = point.position.x;
      positions[i3 + 1] = point.position.y;
      positions[i3 + 2] = point.position.z;

      // Color based on selected mode
      const color = this.getPointColor(point, reading);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }

    // Update geometry attributes
    const geometry = pointCloud.geometry as BufferGeometry;
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;

    // Update bounding sphere for frustum culling
    geometry.computeBoundingSphere();
  }

  /**
   * Get color for a point based on current color mode
   */
  private getPointColor(point: LIDARPoint, reading: LIDARReading): Color {
    const color = new Color();

    switch (this.colorMode) {
      case 'distance':
        // Color based on distance (blue = close, red = far)
        const normalizedDistance = point.distance / reading.maxRange;
        color.setHSL(0.7 * (1 - normalizedDistance), 1, 0.5);
        break;

      case 'intensity':
        // Color based on intensity (black = low, white = high)
        const intensity = Math.max(0, Math.min(1, point.intensity));
        color.setRGB(intensity, intensity, intensity);
        break;

      case 'confidence':
        // Color based on confidence (red = low, green = high)
        const confidence = Math.max(0, Math.min(1, point.confidence));
        color.setHSL(0.33 * confidence, 1, 0.5);
        break;

      default:
        color.setRGB(1, 1, 1); // White
    }

    // Apply transparency based on confidence
    color.multiplyScalar(point.confidence);

    return color;
  }

  /**
   * Set color mode for point cloud visualization
   */
  setColorMode(mode: 'distance' | 'intensity' | 'confidence'): void {
    this.colorMode = mode;
    
    // Update all existing point clouds
    for (const [sensorId, pointCloud] of this.pointClouds) {
      // Force update on next render
      if (pointCloud.geometry) {
        pointCloud.geometry.attributes.color.needsUpdate = true;
      }
    }
  }

  /**
   * Set maximum number of points to render
   */
  setMaxPoints(maxPoints: number): void {
    this.maxPoints = Math.max(1000, Math.min(1000000, maxPoints));
  }

  /**
   * Set point size for visualization
   */
  setPointSize(size: number): void {
    for (const pointCloud of this.pointClouds.values()) {
      const material = pointCloud.material as PointsMaterial;
      material.size = Math.max(0.01, Math.min(1.0, size));
    }
  }

  /**
   * Set opacity for point clouds
   */
  setOpacity(opacity: number): void {
    for (const pointCloud of this.pointClouds.values()) {
      const material = pointCloud.material as PointsMaterial;
      material.opacity = Math.max(0.1, Math.min(1.0, opacity));
    }
  }

  /**
   * Show point cloud for a sensor
   */
  showPointCloud(sensorId: string): void {
    const pointCloud = this.pointClouds.get(sensorId);
    if (pointCloud) {
      pointCloud.visible = true;
    }
  }

  /**
   * Hide point cloud for a sensor
   */
  hidePointCloud(sensorId: string): void {
    const pointCloud = this.pointClouds.get(sensorId);
    if (pointCloud) {
      pointCloud.visible = false;
    }
  }

  /**
   * Toggle point cloud visibility
   */
  togglePointCloud(sensorId: string): boolean {
    const pointCloud = this.pointClouds.get(sensorId);
    if (pointCloud) {
      pointCloud.visible = !pointCloud.visible;
      return pointCloud.visible;
    }
    return false;
  }

  /**
   * Remove point cloud for a sensor
   */
  removePointCloud(sensorId: string): void {
    const pointCloud = this.pointClouds.get(sensorId);
    if (pointCloud) {
      this.scene.remove(pointCloud);
      pointCloud.geometry.dispose();
      (pointCloud.material as PointsMaterial).dispose();
      this.pointClouds.delete(sensorId);
    }
  }

  /**
   * Clear all point clouds
   */
  clearAllPointClouds(): void {
    for (const [sensorId] of this.pointClouds) {
      this.removePointCloud(sensorId);
    }
  }

  /**
   * Get point cloud statistics
   */
  getStatistics(): {
    totalPointClouds: number;
    visiblePointClouds: number;
    totalPoints: number;
    memoryUsage: number; // Approximate in MB
  } {
    let totalPoints = 0;
    let visiblePointClouds = 0;
    
    for (const pointCloud of this.pointClouds.values()) {
      if (pointCloud.visible) {
        visiblePointClouds++;
      }
      
      if (pointCloud.geometry && pointCloud.geometry.attributes.position) {
        totalPoints += pointCloud.geometry.attributes.position.count;
      }
    }

    // Approximate memory usage (positions + colors, 4 bytes per float)
    const memoryUsage = (totalPoints * 6 * 4) / (1024 * 1024);

    return {
      totalPointClouds: this.pointClouds.size,
      visiblePointClouds,
      totalPoints,
      memoryUsage
    };
  }

  /**
   * Create a static point cloud from multiple readings (for analysis)
   */
  createStaticPointCloud(
    sensorId: string, 
    readings: LIDARReading[], 
    name: string = 'static'
  ): Points | null {
    if (readings.length === 0) return null;

    // Combine all points from readings
    const allPoints: LIDARPoint[] = [];
    for (const reading of readings) {
      allPoints.push(...reading.pointCloud);
    }

    if (allPoints.length === 0) return null;

    // Create geometry
    const geometry = new BufferGeometry();
    const positions = new Float32Array(allPoints.length * 3);
    const colors = new Float32Array(allPoints.length * 3);

    for (let i = 0; i < allPoints.length; i++) {
      const point = allPoints[i];
      const i3 = i * 3;

      positions[i3] = point.position.x;
      positions[i3 + 1] = point.position.y;
      positions[i3 + 2] = point.position.z;

      const color = this.getPointColor(point, readings[0]);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }

    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();

    // Create material and points object
    const material = new PointsMaterial({
      size: 0.03,
      vertexColors: true,
      transparent: true,
      opacity: 0.6
    });

    const pointCloud = new Points(geometry, material);
    pointCloud.name = `lidar-static-${name}`;

    return pointCloud;
  }

  /**
   * Export point cloud data for analysis
   */
  exportPointCloudData(sensorId: string): {
    positions: number[];
    colors: number[];
    pointCount: number;
  } | null {
    const pointCloud = this.pointClouds.get(sensorId);
    if (!pointCloud || !pointCloud.geometry) return null;

    const geometry = pointCloud.geometry as BufferGeometry;
    const positionAttribute = geometry.attributes.position;
    const colorAttribute = geometry.attributes.color;

    if (!positionAttribute || !colorAttribute) return null;

    return {
      positions: Array.from(positionAttribute.array),
      colors: Array.from(colorAttribute.array),
      pointCount: positionAttribute.count
    };
  }

  /**
   * Update visualization settings
   */
  updateSettings(settings: {
    colorMode?: 'distance' | 'intensity' | 'confidence';
    maxPoints?: number;
    pointSize?: number;
    opacity?: number;
  }): void {
    if (settings.colorMode !== undefined) {
      this.setColorMode(settings.colorMode);
    }
    if (settings.maxPoints !== undefined) {
      this.setMaxPoints(settings.maxPoints);
    }
    if (settings.pointSize !== undefined) {
      this.setPointSize(settings.pointSize);
    }
    if (settings.opacity !== undefined) {
      this.setOpacity(settings.opacity);
    }
  }

  /**
   * Dispose of all resources
   */
  dispose(): void {
    this.clearAllPointClouds();
  }
}