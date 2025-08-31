# Robotic Car Simulation

A comprehensive 3D web-based platform for controlling, programming, and simulating autonomous vehicles in realistic virtual environments.

## Features

- Realistic 3D car physics and movement simulation
- Multiple control modes (manual, semi-autonomous, fully autonomous)
- Advanced camera system with multiple perspectives
- Virtual sensor simulation (ultrasonic, GPS, camera, LIDAR)
- AI-driven pathfinding and obstacle avoidance
- Interactive 3D environments with weather effects
- Visual programming interface for behavior creation
- Multi-vehicle support and fleet management
- Challenge system with parking, time trials, and obstacle courses
- Data recording and replay functionality

## Technology Stack

- **Frontend**: React 18 with TypeScript
- **3D Graphics**: Three.js with WebGL
- **Physics**: Cannon.js physics engine
- **Build Tool**: Vite
- **Testing**: Jest with jsdom environment
- **Linting**: ESLint with TypeScript support

## Getting Started

### Prerequisites

- Node.js (version 16 or higher)
- npm or yarn package manager

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

### Development

Start the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:3000`

### Building

Build for production:
```bash
npm run build
```

### Testing

Run tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

### Linting

Check code quality:
```bash
npm run lint
```

Fix linting issues:
```bash
npm run lint:fix
```

## Project Structure

```
src/
├── core/           # Core simulation engine
├── physics/        # Physics simulation components
├── rendering/      # 3D rendering and graphics
├── ai/            # AI, pathfinding, and autonomous behavior
├── vehicles/      # Vehicle models, controllers, and sensors
├── environment/   # Environment, weather, and map systems
├── ui/           # User interface components and HUD
└── utils/        # Utility functions and helpers
```

## Requirements

This project addresses the following key requirements:
- **Requirement 9.5**: Responsive design and mobile device support
- **Requirement 9.6**: Progressive Web App functionality with offline capabilities

## License

MIT License