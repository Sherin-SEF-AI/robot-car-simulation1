export { Vehicle } from './Vehicle';
export { VehiclePhysics } from './VehiclePhysics';
export { VehicleConstraints } from './VehicleConstraints';
export { VehicleController } from './VehicleController';
export { KeyboardController } from './KeyboardController';
export { GamepadController } from './GamepadController';
export { ControllerManager } from './ControllerManager';
export { AutonomousController } from './AutonomousController';
export { VehicleCollisionSystem } from './VehicleCollisionSystem';

// Export sensor system
export * from './sensors';

export type {
  VehicleConfig,
  VehicleControlInput,
  VehicleTelemetry
} from './Vehicle';

export type {
  VehiclePhysicsConfig,
  TireConfig,
  SuspensionConfig,
  VehicleState,
  DamageState
} from './VehiclePhysics';

export type {
  ConstraintConfig,
  ConstraintViolation,
  StabilityMetrics
} from './VehicleConstraints';

export type {
  ControlMode,
  InputDevice,
  InputState,
  ControllerStatus,
  ControllerConfig
} from './VehicleController';

export type {
  KeyboardMapping,
  KeyboardControllerConfig
} from './KeyboardController';

export type {
  GamepadMapping,
  GamepadControllerConfig
} from './GamepadController';

export type {
  ControllerManagerConfig,
  TransitionState
} from './ControllerManager';

export type {
  AutonomousConfig,
  AutonomousStatus,
  NavigationCommand
} from './AutonomousController';

export type {
  VehicleCollisionData,
  CollisionAvoidanceConfig
} from './VehicleCollisionSystem';