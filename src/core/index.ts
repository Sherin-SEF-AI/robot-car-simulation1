export { SimulationEngine, SimulationState, type SimulationConfig } from './SimulationEngine';
export { SceneManager, type SceneObject } from './SceneManager';
export { StateManager, type EventCallback, type StateData } from './StateManager';
export { MultiVehicleScenario, ScenarioTemplates } from './MultiVehicleScenario';
export { MultiVehiclePerformanceMonitor } from './MultiVehiclePerformanceMonitor';
export { DataRecorder, type RecordingSession, type RecordingFrame } from './DataRecorder';
export { ReplaySystem, PlaybackState, type PlaybackControls, type ReplayAnalytics } from './ReplaySystem';
export { SessionManager, EXPORT_FORMATS, type SessionMetadata, type ExportFormat } from './SessionManager';
export { PWAManager, type PWAInstallPrompt, type NotificationOptions, type SyncData } from './PWAManager';
export { OfflineStorage, type StorageConfig, type StoredData, type AssetInfo } from './OfflineStorage';
export { PerformanceMonitor, type PerformanceMetrics, type PerformanceThresholds, type QualitySettings } from './PerformanceMonitor';
export { PerformanceProfiler, globalProfiler, startProfiling, stopProfiling, mark, measure, recordFrame, profileScope } from './PerformanceProfiler';

export type {
  ScenarioVehicle,
  ScenarioAction,
  ScenarioObjective,
  ScenarioConfig,
  ScenarioResult
} from './MultiVehicleScenario';

export type {
  PerformanceMetrics,
  PerformanceThresholds,
  OptimizationSettings
} from './MultiVehiclePerformanceMonitor';

// API Integration System
export * from '../api';