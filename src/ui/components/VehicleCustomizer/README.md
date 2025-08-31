# Vehicle Customizer Component

The VehicleCustomizer is a comprehensive React component that provides a complete interface for customizing robotic vehicles in the simulation. It includes appearance customization, performance tuning, sensor configuration, and preset management.

## Features

- **Appearance Customization**: Body type selection, color picker, and vehicle scaling
- **Performance Tuning**: Adjustable parameters with real-time performance rating
- **Sensor Configuration**: Drag-and-drop sensor placement with property editing
- **Preset Management**: Save, load, and share vehicle configurations
- **Real-time Preview**: Live preview of customization changes
- **Data Persistence**: Local storage and export/import capabilities

## Usage

```tsx
import React, { useState } from 'react';
import { VehicleCustomizer, VehicleCustomizationConfig } from './components/VehicleCustomizer';

function App() {
  const [config, setConfig] = useState<VehicleCustomizationConfig>();

  const handleConfigChange = (newConfig: VehicleCustomizationConfig) => {
    setConfig(newConfig);
    // Apply configuration to your vehicle simulation
  };

  const handlePreview = (config: VehicleCustomizationConfig) => {
    // Update 3D preview with new configuration
    console.log('Preview config:', config);
  };

  const handleSave = (config: VehicleCustomizationConfig, name: string) => {
    // Save preset to your storage system
    console.log('Saving preset:', name, config);
  };

  const handleLoad = (presetId: string) => {
    // Load preset from your storage system
    console.log('Loading preset:', presetId);
  };

  return (
    <VehicleCustomizer
      onConfigChange={handleConfigChange}
      onPreview={handlePreview}
      onSave={handleSave}
      onLoad={handleLoad}
      presets={[]} // Your saved presets
    />
  );
}
```

## Configuration Structure

```tsx
interface VehicleCustomizationConfig {
  appearance: {
    color: string;           // Hex color code
    scale: Vector3;          // 3D scale factors
    bodyType: 'sedan' | 'suv' | 'sports' | 'truck';
  };
  performance: {
    maxSpeed: number;        // km/h
    acceleration: number;    // m/s²
    brakeForce: number;      // N
    steeringAngle: number;   // degrees
    mass: number;           // kg
  };
  sensors: SensorConfig[];   // Array of sensor configurations
}
```

## Sensor Configuration

The component supports three types of sensors:

- **Ultrasonic**: Short-range distance measurement
- **Camera**: Visual object detection and lane recognition
- **GPS**: Global positioning with configurable accuracy

Sensors can be placed using:
- Drag and drop onto the vehicle diagram
- Quick placement buttons for common positions
- Manual position adjustment via property editor

## Styling

The component uses CSS custom properties for theming:

```css
:root {
  --primary-color: #2196F3;
  --surface-color: #ffffff;
  --text-color: #333333;
  --border-color: #e0e0e0;
  /* ... other theme variables */
}
```

## Performance Features

- Real-time performance rating calculation
- Visual warnings for extreme parameter values
- Preset buttons for common configurations (Eco, Balanced, Sport)
- Calculated metrics (power-to-weight ratio, brake distance, turning radius)

## Accessibility

- Full keyboard navigation support
- Screen reader compatible with ARIA labels
- High contrast mode support
- Responsive design for mobile and desktop

## Testing

The component includes comprehensive tests covering:
- Unit tests for individual components
- Integration tests for component interaction
- Data persistence and validation tests
- Accessibility and responsive design tests

Run tests with:
```bash
npm test -- --testPathPattern="VehicleCustomizer"
```