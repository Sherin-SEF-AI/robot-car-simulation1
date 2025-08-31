# LIDAR Sensor Implementation

This document describes the LIDAR (Light Detection and Ranging) sensor implementation for the robotic car simulation.

## Overview

The LIDAR sensor system provides realistic 3D point cloud generation with configurable parameters for range, resolution, accuracy, and visualization. It includes both the sensor simulation and 3D visualization components.

## Components

### 1. LIDARSensor Class (`LIDARSensor.ts`)

The main LIDAR sensor implementation that generates 3D point clouds using raycasting.

**Key Features:**
- Configurable horizontal and vertical field of view
- Adjustable resolution (points per degree)
- Realistic noise simulation for distance and intensity
- Obstacle detection and clustering
- Occupancy grid generation
- Point cloud filtering capabilities
- Performance optimized raycasting

**Configuration Options:**
```typescript
interface LIDARConfig {
  id: string;
  type: 'lidar';
  enabled: boolean;
  updateRate: number; // Hz
  position: Vector3; // relative to vehicle
  rotation: Quaternion; // relative to vehicle
  maxRange: number; // meters
  minRange: number; // meters
  horizontalFOV: number; // radians (total horizontal field of view)
  verticalFOV: number; // radians (total vertical field of view)
  horizontalResolution: number; // points per degree horizontally
  verticalResolution: number; // points per degree vertically
  scanRate: number; // Hz (rotations per second for rotating LIDAR)
  accuracy: number; // meters (standard deviation for distance noise)
  intensityNoise: number; // 0-1 (noise level for intensity readings)
  enableVisualization: boolean;
  visualizationColor: string; // hex color
}
```

### 2. LIDARVisualization Class (`LIDARVisualization.ts`)

Handles 3D visualization of LIDAR point clouds with color-coded distance data.

**Key Features:**
- Real-time point cloud rendering
- Multiple color modes (distance, intensity, confidence)
- Performance optimization for large point clouds
- Configurable point size and opacity
- Memory management and cleanup
- Export capabilities for analysis

**Color Modes:**
- **Distance**: Blue (close) to Red (far)
- **Intensity**: Black (low) to White (high reflectance)
- **Confidence**: Red (low) to Green (high confidence)

### 3. Integration with Sensor Array

The LIDAR sensor integrates seamlessly with the existing sensor array system:

```typescript
// Add LIDAR to sensor array
const lidarConfig: LIDARConfig = {
  id: 'main-lidar',
  type: 'lidar',
  // ... other config options
};

const sensorArray = new SensorArray({
  sensors: [lidarConfig],
  fusionEnabled: true,
  fusionUpdateRate: 10
});

await sensorArray.initialize();
sensorArray.setSceneObjects(sceneObjects); // Set objects for raycasting
```

## Usage Examples

### Basic LIDAR Setup

```typescript
import { LIDARSensor, LIDARVisualization } from './path/to/sensors';

// Create LIDAR configuration
const config: LIDARConfig = {
  id: 'vehicle-lidar',
  type: 'lidar',
  enabled: true,
  updateRate: 20, // 20 Hz
  position: new Vector3(0, 2, 0), // 2m above vehicle
  rotation: new Quaternion(),
  maxRange: 100, // 100m range
  minRange: 0.1, // 10cm minimum
  horizontalFOV: 2 * Math.PI, // 360 degrees
  verticalFOV: Math.PI / 3, // 60 degrees
  horizontalResolution: 1, // 1 point per degree
  verticalResolution: 2, // 2 points per degree
  scanRate: 10, // 10 Hz rotation
  accuracy: 0.02, // 2cm accuracy
  intensityNoise: 0.05, // 5% noise
  enableVisualization: true,
  visualizationColor: '#ff0000'
};

// Create and initialize sensor
const lidarSensor = new LIDARSensor(config);
await lidarSensor.initialize();

// Set scene objects for raycasting
lidarSensor.setSceneObjects(sceneObjects);

// Create visualization
const visualization = new LIDARVisualization(scene);
```

### Real-time Updates

```typescript
// In your update loop
const reading = lidarSensor.update(
  vehiclePosition,
  vehicleRotation,
  vehicleVelocity,
  deltaTime
);

if (reading && reading.isValid) {
  // Update visualization
  visualization.updatePointCloud('vehicle-lidar', reading);
  
  // Process point cloud data
  console.log(`Generated ${reading.pointCloud.length} points`);
}
```

### Obstacle Detection

```typescript
// Detect obstacles using point cloud clustering
const obstacles = lidarSensor.detectObstacles(2.0); // 2m clustering distance

obstacles.forEach((obstacle, index) => {
  console.log(`Obstacle ${index}:`);
  console.log(`  Center: ${obstacle.center}`);
  console.log(`  Size: ${obstacle.size}`);
  console.log(`  Points: ${obstacle.points.length}`);
  console.log(`  Confidence: ${obstacle.confidence}`);
});
```

### Occupancy Grid Generation

```typescript
// Generate occupancy grid for mapping
const grid = lidarSensor.generateOccupancyGrid(
  0.1, // 10cm resolution
  100, // 100 cells width
  100  // 100 cells height
);

// Process grid data
for (let y = 0; y < grid.length; y++) {
  for (let x = 0; x < grid[y].length; x++) {
    const occupancy = grid[y][x];
    if (occupancy > 0.5) {
      console.log(`Occupied cell at (${x}, ${y}): ${occupancy}`);
    }
  }
}
```

### Point Cloud Filtering

```typescript
// Filter points by distance
const nearPoints = lidarSensor.filterPointsByDistance(0, 10); // 0-10m
const farPoints = lidarSensor.filterPointsByDistance(10, 50); // 10-50m

// Filter by intensity
const highReflectance = lidarSensor.filterPointsByIntensity(0.7, 1.0);

// Filter by angle (front sector)
const frontPoints = lidarSensor.filterPointsByAngle(
  -Math.PI / 4, Math.PI / 4, // ±45° horizontal
  -Math.PI / 8, Math.PI / 8  // ±22.5° vertical
);
```

### Visualization Control

```typescript
// Change color mode
visualization.setColorMode('distance'); // or 'intensity', 'confidence'

// Adjust visualization settings
visualization.updateSettings({
  pointSize: 0.05,
  opacity: 0.8,
  maxPoints: 10000
});

// Control visibility
visualization.showPointCloud('vehicle-lidar');
visualization.hidePointCloud('vehicle-lidar');
visualization.togglePointCloud('vehicle-lidar');
```

## Performance Considerations

### Optimization Settings

1. **Resolution**: Lower resolution reduces computational load
   ```typescript
   horizontalResolution: 0.5, // 0.5 points per degree
   verticalResolution: 1,     // 1 point per degree
   ```

2. **Update Rate**: Lower update rates improve performance
   ```typescript
   updateRate: 10, // 10 Hz instead of 20 Hz
   ```

3. **Range Limits**: Smaller ranges reduce raycasting overhead
   ```typescript
   maxRange: 50, // 50m instead of 100m
   ```

4. **Visualization Limits**: Limit rendered points for better frame rates
   ```typescript
   visualization.setMaxPoints(5000); // Limit to 5000 points
   ```

### Memory Management

- Point cloud history is automatically limited to prevent memory leaks
- Visualization automatically manages GPU resources
- Call `dispose()` on sensors and visualization when no longer needed

## Testing

The LIDAR implementation includes comprehensive tests:

- **Unit Tests**: `LIDARSensor.test.ts`
- **Visualization Tests**: `LIDARVisualization.test.ts`
- **Integration Tests**: `lidar-integration.test.ts`

Run tests with:
```bash
npm test -- --testPathPattern="LIDAR"
```

## Example Application

See `LIDARExample.ts` for a complete demonstration of LIDAR functionality including:
- Environment setup with obstacles
- Real-time point cloud generation
- Obstacle detection
- Occupancy grid mapping
- Visualization modes
- Performance monitoring

## Technical Details

### Point Cloud Data Structure

Each LIDAR point contains:
```typescript
interface LIDARPoint {
  position: Vector3;        // World coordinates
  distance: number;         // Distance from sensor (meters)
  intensity: number;        // Reflectance intensity (0-1)
  angle: {                  // Angular position
    horizontal: number;     // Horizontal angle (radians)
    vertical: number;       // Vertical angle (radians)
  };
  timestamp: number;        // Capture time
  confidence: number;       // Measurement confidence (0-1)
}
```

### Raycasting Implementation

The sensor uses Three.js raycasting for realistic physics:
- Spherical coordinate system for ray generation
- Material-based intensity calculation
- Distance-based confidence weighting
- Configurable noise simulation

### Visualization Rendering

Point clouds are rendered using Three.js Points objects:
- BufferGeometry for efficient GPU rendering
- Vertex colors for distance/intensity coding
- Automatic LOD management for performance
- Memory-efficient updates

## Requirements Compliance

This implementation satisfies **Requirement 8.1**:
> "WHEN LIDAR simulation is enabled THEN the system SHALL generate accurate 3D point cloud visualization"

The system provides:
- ✅ Accurate 3D point cloud generation
- ✅ Realistic LIDAR physics simulation
- ✅ Color-coded distance visualization
- ✅ Configurable range and resolution
- ✅ Obstacle detection and mapping
- ✅ Performance optimization
- ✅ Comprehensive testing coverage