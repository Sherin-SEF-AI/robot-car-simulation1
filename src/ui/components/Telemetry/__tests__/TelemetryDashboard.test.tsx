import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TelemetryDashboard } from '../TelemetryDashboard';
import { TelemetryRecorder } from '../TelemetryRecorder';
import { TelemetryData } from '../types';
import { Vector3 } from 'three';

// Mock CSS imports
jest.mock('../TelemetryDashboard.css', () => ({}));

// Mock canvas context
const mockGetContext = jest.fn();
const mockCanvasContext = {
  clearRect: jest.fn(),
  fillRect: jest.fn(),
  beginPath: jest.fn(),
  moveTo: jest.fn(),
  lineTo: jest.fn(),
  stroke: jest.fn(),
  set fillStyle(value) {},
  set strokeStyle(value) {},
  set lineWidth(value) {},
  set font(value) {},
  set textAlign(value) {},
  fillText: jest.fn()
};

beforeEach(() => {
  mockGetContext.mockReturnValue(mockCanvasContext);
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: mockGetContext,
    writable: true
  });
});

// Mock URL.createObjectURL and related APIs
const mockCreateObjectURL = jest.fn();
const mockRevokeObjectURL = jest.fn();
Object.defineProperty(global.URL, 'createObjectURL', {
  value: mockCreateObjectURL,
  writable: true
});
Object.defineProperty(global.URL, 'revokeObjectURL', {
  value: mockRevokeObjectURL,
  writable: true
});

// Mock document.createElement for download functionality
const mockClick = jest.fn();
const mockAppendChild = jest.fn();
const mockRemoveChild = jest.fn();
const originalCreateElement = document.createElement;

beforeEach(() => {
  document.createElement = jest.fn().mockImplementation((tagName) => {
    if (tagName === 'a') {
      return {
        href: '',
        download: '',
        click: mockClick,
        style: {}
      };
    }
    return originalCreateElement.call(document, tagName);
  });
  
  document.body.appendChild = mockAppendChild;
  document.body.removeChild = mockRemoveChild;
});

afterEach(() => {
  document.createElement = originalCreateElement;
  jest.clearAllMocks();
});

describe('TelemetryDashboard', () => {
  let mockRecorder: jest.Mocked<TelemetryRecorder>;
  let mockTelemetryData: TelemetryData;
  let mockOnExport: jest.Mock;

  beforeEach(() => {
    mockRecorder = {
      startRecording: jest.fn(),
      stopRecording: jest.fn(),
      getRecordingStatus: jest.fn(),
      getRecordings: jest.fn(),
      getRecording: jest.fn(),
      deleteRecording: jest.fn(),
      exportRecording: jest.fn(),
      getRecordingStats: jest.fn(),
      addDataPoint: jest.fn(),
      clearRecordings: jest.fn(),
      setSampleRate: jest.fn(),
      getSampleRate: jest.fn(),
      getMemoryUsage: jest.fn()
    } as any;

    mockTelemetryData = {
      timestamp: 1000,
      vehicleId: 'test-vehicle',
      position: new Vector3(10, 0, 5),
      velocity: new Vector3(15, 0, 0),
      speed: 54,
      acceleration: new Vector3(2, 0, 0),
      steering: 0.3,
      throttle: 0.7,
      brake: 0.1,
      rpm: 3500,
      gear: 3,
      fuelLevel: 0.8,
      engineTemperature: 92,
      tireTemperatures: [45, 47, 43, 46],
      brakeTemperatures: [85, 88, 82, 87],
      damage: {
        engine: 0.1,
        tires: 0.05,
        suspension: 0.02,
        body: 0.08,
        total: 0.25
      },
      performance: {
        fps: 58,
        frameTime: 17.2,
        memoryUsage: 145
      }
    };

    mockOnExport = jest.fn();

    // Default mock implementations
    mockRecorder.getRecordingStatus.mockReturnValue({
      isRecording: false,
      recordingId: null,
      duration: 0,
      dataPoints: 0
    });
    mockRecorder.getRecordings.mockReturnValue([]);
  });

  describe('Rendering', () => {
    it('should render dashboard with tabs', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      expect(screen.getByText('Telemetry Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Live Data')).toBeInTheDocument();
      expect(screen.getByText('Recordings')).toBeInTheDocument();
      expect(screen.getByText('Charts')).toBeInTheDocument();
    });

    it('should show live data tab by default', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      const liveTab = screen.getByText('Live Data');
      expect(liveTab).toHaveClass('active');
    });
  });

  describe('Live Data Tab', () => {
    it('should display recording controls', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      expect(screen.getByText('Not Recording')).toBeInTheDocument();
      expect(screen.getByText('Start Recording')).toBeInTheDocument();
    });

    it('should show recording status when recording', () => {
      mockRecorder.getRecordingStatus.mockReturnValue({
        isRecording: true,
        recordingId: 'test-recording',
        duration: 5000,
        dataPoints: 300
      });

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      expect(screen.getByText(/Recording: 0:05 \(300 points\)/)).toBeInTheDocument();
      expect(screen.getByText('Stop Recording')).toBeInTheDocument();
    });

    it('should start recording when button clicked', () => {
      mockRecorder.startRecording.mockReturnValue('new-recording-id');

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      const startButton = screen.getByText('Start Recording');
      fireEvent.click(startButton);

      expect(mockRecorder.startRecording).toHaveBeenCalledWith(
        'test-vehicle',
        expect.stringContaining('Recording')
      );
    });

    it('should stop recording when button clicked', () => {
      mockRecorder.getRecordingStatus.mockReturnValue({
        isRecording: true,
        recordingId: 'test-recording',
        duration: 5000,
        dataPoints: 300
      });

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      const stopButton = screen.getByText('Stop Recording');
      fireEvent.click(stopButton);

      expect(mockRecorder.stopRecording).toHaveBeenCalled();
    });

    it('should display telemetry data cards', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      expect(screen.getByText('Vehicle Status')).toBeInTheDocument();
      expect(screen.getByText('54.0 km/h')).toBeInTheDocument();
      expect(screen.getByText('3500')).toBeInTheDocument();

      expect(screen.getByText('Controls')).toBeInTheDocument();
      expect(screen.getByText('70%')).toBeInTheDocument(); // Throttle

      expect(screen.getByText('Temperatures')).toBeInTheDocument();
      expect(screen.getByText('92°C')).toBeInTheDocument(); // Engine temp

      expect(screen.getByText('Performance')).toBeInTheDocument();
      expect(screen.getByText('58')).toBeInTheDocument(); // FPS
    });

    it('should disable start recording when no telemetry data', () => {
      render(
        <TelemetryDashboard
          telemetryData={null}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      const startButton = screen.getByText('Start Recording');
      expect(startButton).toBeDisabled();
    });
  });

  describe('Recordings Tab', () => {
    const mockRecordings = [
      {
        id: 'recording1',
        name: 'Test Recording 1',
        startTime: 1000,
        endTime: 6000,
        duration: 5000,
        vehicleId: 'test-vehicle',
        data: [],
        metadata: {
          environment: 'city',
          weather: 'clear',
          controlMode: 'manual'
        }
      },
      {
        id: 'recording2',
        name: 'Test Recording 2',
        startTime: 2000,
        endTime: 8000,
        duration: 6000,
        vehicleId: 'test-vehicle',
        data: [],
        metadata: {
          environment: 'track',
          weather: 'rain',
          controlMode: 'autonomous'
        }
      }
    ];

    beforeEach(() => {
      mockRecorder.getRecordings.mockReturnValue(mockRecordings);
      mockRecorder.getRecordingStats.mockReturnValue({
        duration: 5000,
        dataPoints: 300,
        averageSpeed: 45.5,
        maxSpeed: 80.2,
        totalDistance: 1250.5,
        averageFPS: 59.8
      });
    });

    it('should switch to recordings tab', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      const recordingsTab = screen.getByText('Recordings');
      fireEvent.click(recordingsTab);

      expect(recordingsTab).toHaveClass('active');
      expect(screen.getByText('Recorded Sessions')).toBeInTheDocument();
    });

    it('should display recordings list', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Recordings'));

      expect(screen.getByText('Test Recording 1')).toBeInTheDocument();
      expect(screen.getByText('Test Recording 2')).toBeInTheDocument();
      expect(screen.getByText('Duration: 0:05')).toBeInTheDocument();
      expect(screen.getByText('Max Speed: 80.2 km/h')).toBeInTheDocument();
    });

    it('should show no recordings message when empty', () => {
      mockRecorder.getRecordings.mockReturnValue([]);

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Recordings'));

      expect(screen.getByText(/No recordings available/)).toBeInTheDocument();
    });

    it('should export recording as JSON', () => {
      mockRecorder.exportRecording.mockReturnValue('{"test": "data"}');
      mockCreateObjectURL.mockReturnValue('blob:test-url');

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Recordings'));
      
      const exportButtons = screen.getAllByText('Export JSON');
      fireEvent.click(exportButtons[0]);

      expect(mockRecorder.exportRecording).toHaveBeenCalledWith('recording1', {
        format: 'json',
        includeMetadata: true,
        includePerformance: true,
        includeSensors: true
      });
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(mockClick).toHaveBeenCalled();
    });

    it('should export recording as CSV', () => {
      mockRecorder.exportRecording.mockReturnValue('timestamp,speed\n1000,54');
      mockCreateObjectURL.mockReturnValue('blob:test-url');

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Recordings'));
      
      const exportButtons = screen.getAllByText('Export CSV');
      fireEvent.click(exportButtons[0]);

      expect(mockRecorder.exportRecording).toHaveBeenCalledWith('recording1', {
        format: 'csv',
        includeMetadata: true,
        includePerformance: true,
        includeSensors: true
      });
    });

    it('should delete recording with confirmation', () => {
      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(true);

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Recordings'));
      
      const deleteButtons = screen.getAllByText('Delete');
      fireEvent.click(deleteButtons[0]);

      expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to delete this recording?');
      expect(mockRecorder.deleteRecording).toHaveBeenCalledWith('recording1');

      // Restore original confirm
      window.confirm = originalConfirm;
    });

    it('should not delete recording if not confirmed', () => {
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(false);

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Recordings'));
      
      const deleteButtons = screen.getAllByText('Delete');
      fireEvent.click(deleteButtons[0]);

      expect(mockRecorder.deleteRecording).not.toHaveBeenCalled();

      window.confirm = originalConfirm;
    });

    it('should refresh recordings list', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Recordings'));
      
      const refreshButton = screen.getByText('Refresh');
      fireEvent.click(refreshButton);

      expect(mockRecorder.getRecordings).toHaveBeenCalled();
    });
  });

  describe('Charts Tab', () => {
    it('should switch to charts tab', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      const chartsTab = screen.getByText('Charts');
      fireEvent.click(chartsTab);

      expect(chartsTab).toHaveClass('active');
      expect(screen.getByText('Live Performance Charts')).toBeInTheDocument();
    });

    it('should render chart canvas', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Charts'));

      const canvas = document.querySelector('canvas');
      expect(canvas).toBeInTheDocument();
    });

    it('should show no data message initially', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Charts'));

      expect(screen.getByText(/No chart data available/)).toBeInTheDocument();
    });

    it('should clear chart data', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Charts'));
      
      const clearButton = screen.getByText('Clear Data');
      fireEvent.click(clearButton);

      // Should still show no data message after clearing
      expect(screen.getByText(/No chart data available/)).toBeInTheDocument();
    });
  });

  describe('Tab Navigation', () => {
    it('should switch between tabs correctly', () => {
      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      // Start with Live Data
      expect(screen.getByText('Live Data')).toHaveClass('active');

      // Switch to Recordings
      fireEvent.click(screen.getByText('Recordings'));
      expect(screen.getByText('Recordings')).toHaveClass('active');
      expect(screen.getByText('Live Data')).not.toHaveClass('active');

      // Switch to Charts
      fireEvent.click(screen.getByText('Charts'));
      expect(screen.getByText('Charts')).toHaveClass('active');
      expect(screen.getByText('Recordings')).not.toHaveClass('active');

      // Switch back to Live Data
      fireEvent.click(screen.getByText('Live Data'));
      expect(screen.getByText('Live Data')).toHaveClass('active');
      expect(screen.getByText('Charts')).not.toHaveClass('active');
    });
  });

  describe('Data Updates', () => {
    it('should update recording status periodically', async () => {
      jest.useFakeTimers();

      mockRecorder.getRecordingStatus
        .mockReturnValueOnce({
          isRecording: false,
          recordingId: null,
          duration: 0,
          dataPoints: 0
        })
        .mockReturnValueOnce({
          isRecording: true,
          recordingId: 'test-recording',
          duration: 1000,
          dataPoints: 60
        });

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      expect(screen.getByText('Not Recording')).toBeInTheDocument();

      // Fast forward 1 second
      jest.advanceTimersByTime(1000);

      await waitFor(() => {
        expect(screen.getByText(/Recording: 0:01/)).toBeInTheDocument();
      });

      jest.useRealTimers();
    });
  });

  describe('Error Handling', () => {
    it('should handle export errors gracefully', () => {
      mockRecorder.exportRecording.mockReturnValue(null);

      render(
        <TelemetryDashboard
          telemetryData={mockTelemetryData}
          recorder={mockRecorder}
          onExport={mockOnExport}
        />
      );

      fireEvent.click(screen.getByText('Recordings'));
      
      const exportButtons = screen.getAllByText('Export JSON');
      fireEvent.click(exportButtons[0]);

      // Should not create blob or trigger download
      expect(mockCreateObjectURL).not.toHaveBeenCalled();
      expect(mockClick).not.toHaveBeenCalled();
    });
  });
});