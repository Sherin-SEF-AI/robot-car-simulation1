import { TelemetryRecorder } from '../TelemetryRecorder';
import { TelemetryData } from '../types';
import { Vector3 } from 'three';

// Mock performance.now for consistent testing
const mockPerformanceNow = jest.fn();
Object.defineProperty(global.performance, 'now', {
  value: mockPerformanceNow,
  writable: true
});

describe('TelemetryRecorder', () => {
  let recorder: TelemetryRecorder;
  let mockTelemetryData: TelemetryData;

  beforeEach(() => {
    recorder = new TelemetryRecorder();
    mockPerformanceNow.mockReturnValue(1000);

    mockTelemetryData = {
      timestamp: 1000,
      vehicleId: 'test-vehicle',
      position: new Vector3(0, 0, 0),
      velocity: new Vector3(0, 0, 0),
      speed: 0,
      acceleration: new Vector3(0, 0, 0),
      steering: 0,
      throttle: 0,
      brake: 0,
      rpm: 800,
      gear: 1,
      fuelLevel: 1.0,
      engineTemperature: 85,
      tireTemperatures: [25, 25, 25, 25],
      brakeTemperatures: [25, 25, 25, 25],
      damage: {
        engine: 0,
        tires: 0,
        suspension: 0,
        body: 0,
        total: 0
      },
      performance: {
        fps: 60,
        frameTime: 16.67,
        memoryUsage: 100
      }
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Recording Management', () => {
    it('should start recording and return recording ID', () => {
      const recordingId = recorder.startRecording('test-vehicle', 'Test Recording');
      
      expect(recordingId).toBeDefined();
      expect(typeof recordingId).toBe('string');
      
      const status = recorder.getRecordingStatus();
      expect(status.isRecording).toBe(true);
      expect(status.recordingId).toBe(recordingId);
    });

    it('should stop recording and return completed recording', () => {
      const recordingId = recorder.startRecording('test-vehicle');
      mockPerformanceNow.mockReturnValue(2000);
      
      const completedRecording = recorder.stopRecording();
      
      expect(completedRecording).toBeDefined();
      expect(completedRecording!.id).toBe(recordingId);
      expect(completedRecording!.duration).toBe(1000);
      
      const status = recorder.getRecordingStatus();
      expect(status.isRecording).toBe(false);
      expect(status.recordingId).toBeNull();
    });

    it('should stop previous recording when starting new one', () => {
      const firstId = recorder.startRecording('vehicle1');
      const secondId = recorder.startRecording('vehicle2');
      
      expect(firstId).not.toBe(secondId);
      
      const recordings = recorder.getRecordings();
      expect(recordings).toHaveLength(1);
      expect(recordings[0].id).toBe(firstId);
    });

    it('should return null when stopping without active recording', () => {
      const result = recorder.stopRecording();
      expect(result).toBeNull();
    });
  });

  describe('Data Collection', () => {
    it('should add data points to active recording', () => {
      const recordingId = recorder.startRecording('test-vehicle');
      
      recorder.addDataPoint(mockTelemetryData);
      recorder.addDataPoint({ ...mockTelemetryData, timestamp: 1100 });
      
      const status = recorder.getRecordingStatus();
      expect(status.dataPoints).toBe(2);
    });

    it('should not add data points when not recording', () => {
      recorder.addDataPoint(mockTelemetryData);
      
      const status = recorder.getRecordingStatus();
      expect(status.dataPoints).toBe(0);
    });

    it('should maintain rolling buffer when exceeding max data points', () => {
      const recordingId = recorder.startRecording('test-vehicle');
      
      // Add more than max data points (assuming max is set to a reasonable number)
      for (let i = 0; i < 220000; i++) {
        recorder.addDataPoint({ ...mockTelemetryData, timestamp: 1000 + i });
      }
      
      const status = recorder.getRecordingStatus();
      expect(status.dataPoints).toBeLessThanOrEqual(216000); // Max data points
    });
  });

  describe('Recording Retrieval', () => {
    it('should retrieve all recordings', () => {
      recorder.startRecording('vehicle1');
      recorder.stopRecording();
      
      recorder.startRecording('vehicle2');
      recorder.stopRecording();
      
      const recordings = recorder.getRecordings();
      expect(recordings).toHaveLength(2);
    });

    it('should retrieve specific recording by ID', () => {
      const recordingId = recorder.startRecording('test-vehicle', 'Test Recording');
      recorder.stopRecording();
      
      const recording = recorder.getRecording(recordingId);
      expect(recording).toBeDefined();
      expect(recording!.name).toBe('Test Recording');
    });

    it('should return null for non-existent recording', () => {
      const recording = recorder.getRecording('non-existent');
      expect(recording).toBeNull();
    });

    it('should delete recording successfully', () => {
      const recordingId = recorder.startRecording('test-vehicle');
      recorder.stopRecording();
      
      const deleted = recorder.deleteRecording(recordingId);
      expect(deleted).toBe(true);
      
      const recordings = recorder.getRecordings();
      expect(recordings).toHaveLength(0);
    });

    it('should return false when deleting non-existent recording', () => {
      const deleted = recorder.deleteRecording('non-existent');
      expect(deleted).toBe(false);
    });
  });

  describe('Data Export', () => {
    beforeEach(() => {
      const recordingId = recorder.startRecording('test-vehicle');
      recorder.addDataPoint(mockTelemetryData);
      recorder.addDataPoint({ ...mockTelemetryData, timestamp: 1100, speed: 50 });
      recorder.stopRecording();
    });

    it('should export recording as JSON', () => {
      const recordings = recorder.getRecordings();
      const recordingId = recordings[0].id;
      
      const exportData = recorder.exportRecording(recordingId, {
        format: 'json',
        includeMetadata: true,
        includePerformance: true,
        includeSensors: true
      });
      
      expect(exportData).toBeDefined();
      expect(typeof exportData).toBe('string');
      
      const parsed = JSON.parse(exportData!);
      expect(parsed.recording).toBeDefined();
      expect(parsed.data).toHaveLength(2);
    });

    it('should export recording as CSV', () => {
      const recordings = recorder.getRecordings();
      const recordingId = recordings[0].id;
      
      const exportData = recorder.exportRecording(recordingId, {
        format: 'csv',
        includeMetadata: false,
        includePerformance: true,
        includeSensors: false
      });
      
      expect(exportData).toBeDefined();
      expect(typeof exportData).toBe('string');
      expect(exportData!.includes('timestamp')).toBe(true);
      expect(exportData!.includes('vehicleId')).toBe(true);
    });

    it('should apply time range filter', () => {
      const recordings = recorder.getRecordings();
      const recordingId = recordings[0].id;
      
      const exportData = recorder.exportRecording(recordingId, {
        format: 'json',
        includeMetadata: true,
        includePerformance: true,
        includeSensors: true,
        timeRange: { start: 0, end: 50 }
      });
      
      const parsed = JSON.parse(exportData!);
      expect(parsed.data).toHaveLength(1); // Only first data point should be included
    });

    it('should return null for non-existent recording export', () => {
      const exportData = recorder.exportRecording('non-existent', {
        format: 'json',
        includeMetadata: true,
        includePerformance: true,
        includeSensors: true
      });
      
      expect(exportData).toBeNull();
    });
  });

  describe('Statistics', () => {
    beforeEach(() => {
      const recordingId = recorder.startRecording('test-vehicle');
      
      // Add test data with varying speeds
      recorder.addDataPoint({ ...mockTelemetryData, speed: 0, position: new Vector3(0, 0, 0) });
      recorder.addDataPoint({ ...mockTelemetryData, speed: 30, position: new Vector3(10, 0, 0) });
      recorder.addDataPoint({ ...mockTelemetryData, speed: 60, position: new Vector3(25, 0, 0) });
      recorder.addDataPoint({ ...mockTelemetryData, speed: 45, position: new Vector3(40, 0, 0) });
      
      recorder.stopRecording();
    });

    it('should calculate recording statistics', () => {
      const recordings = recorder.getRecordings();
      const recordingId = recordings[0].id;
      
      const stats = recorder.getRecordingStats(recordingId);
      
      expect(stats).toBeDefined();
      expect(stats!.dataPoints).toBe(4);
      expect(stats!.averageSpeed).toBe(33.75); // (0 + 30 + 60 + 45) / 4
      expect(stats!.maxSpeed).toBe(60);
      expect(stats!.totalDistance).toBeGreaterThan(0);
    });

    it('should return null for non-existent recording stats', () => {
      const stats = recorder.getRecordingStats('non-existent');
      expect(stats).toBeNull();
    });

    it('should return null for empty recording stats', () => {
      const recordingId = recorder.startRecording('empty-vehicle');
      recorder.stopRecording();
      
      const stats = recorder.getRecordingStats(recordingId);
      expect(stats).toBeNull();
    });
  });

  describe('Configuration', () => {
    it('should set and get sample rate', () => {
      recorder.setSampleRate(30);
      expect(recorder.getSampleRate()).toBe(30);
    });

    it('should clamp sample rate to valid range', () => {
      recorder.setSampleRate(0);
      expect(recorder.getSampleRate()).toBe(1);
      
      recorder.setSampleRate(200);
      expect(recorder.getSampleRate()).toBe(120);
    });

    it('should provide memory usage information', () => {
      const recordingId = recorder.startRecording('test-vehicle');
      recorder.addDataPoint(mockTelemetryData);
      recorder.stopRecording();
      
      const memoryUsage = recorder.getMemoryUsage();
      
      expect(memoryUsage.totalRecordings).toBe(1);
      expect(memoryUsage.totalDataPoints).toBe(1);
      expect(memoryUsage.estimatedMemoryMB).toBeGreaterThan(0);
    });
  });

  describe('Cleanup', () => {
    it('should clear all recordings', () => {
      recorder.startRecording('vehicle1');
      recorder.stopRecording();
      
      recorder.startRecording('vehicle2');
      recorder.stopRecording();
      
      recorder.clearRecordings();
      
      const recordings = recorder.getRecordings();
      expect(recordings).toHaveLength(0);
    });
  });
});