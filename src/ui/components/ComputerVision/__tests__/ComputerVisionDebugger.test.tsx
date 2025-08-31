import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Vector3 } from 'three';
import { ComputerVisionDebugger } from '../ComputerVisionDebugger';
import { ComputerVision, VisionProcessingResult } from '../../../../ai/ComputerVision';

// Mock the ComputerVision class
jest.mock('../../../../ai/ComputerVision');

describe('ComputerVisionDebugger', () => {
  let mockComputerVision: jest.Mocked<ComputerVision>;
  let mockVisionResult: VisionProcessingResult;
  let mockOnToggle: jest.Mock;

  beforeEach(() => {
    mockComputerVision = {
      getStats: jest.fn(),
      getConfig: jest.fn(),
      updateConfig: jest.fn(),
      processFrame: jest.fn(),
      getTrackedObjects: jest.fn(),
      getBehaviorHistory: jest.fn(),
      getLearningData: jest.fn(),
      clearTrackingData: jest.fn(),
      getDebugCanvas: jest.fn()
    } as any;

    mockVisionResult = {
      detectedObjects: [
        {
          id: 'obj1',
          type: 'vehicle',
          position: new Vector3(5, 1, 10),
          size: new Vector3(2, 1.5, 4),
          confidence: 0.9,
          lastSeen: performance.now(),
          boundingBox: { x: 100, y: 50, width: 80, height: 60 }
        },
        {
          id: 'obj2',
          type: 'pedestrian',
          position: new Vector3(-2, 0.9, 8),
          size: new Vector3(0.5, 1.8, 0.3),
          confidence: 0.8,
          lastSeen: performance.now(),
          boundingBox: { x: 200, y: 100, width: 30, height: 50 }
        }
      ],
      trafficSigns: [
        {
          type: 'stop',
          position: new Vector3(3, 2, 15),
          distance: 15
        },
        {
          type: 'speed_limit',
          position: new Vector3(-1, 2, 20),
          value: 30,
          distance: 20
        }
      ],
      laneInfo: {
        leftBoundary: [new Vector3(-1.75, 0, 10), new Vector3(-1.75, 0, 20)],
        rightBoundary: [new Vector3(1.75, 0, 10), new Vector3(1.75, 0, 20)],
        centerLine: [new Vector3(0, 0, 10), new Vector3(0, 0, 20)],
        width: 3.5,
        lanePosition: 0.2
      },
      processingTime: 12.5,
      frameRate: 58,
      debugVisualization: {
        objectBoundingBoxes: [
          {
            id: 'obj1',
            type: 'vehicle',
            box: { x: 100, y: 50, width: 80, height: 60 },
            confidence: 0.9
          }
        ],
        processingStats: {
          laneDetectionTime: 3.2,
          objectDetectionTime: 5.8,
          signDetectionTime: 2.1,
          totalTime: 12.5
        }
      },
      behaviorAdaptations: [
        {
          type: 'speed_adjustment',
          confidence: 0.8,
          parameters: { speedReduction: 0.2 },
          reason: 'Objects detected nearby'
        },
        {
          type: 'lane_change',
          confidence: 0.6,
          parameters: { direction: -1 },
          reason: 'Lane drift correction'
        }
      ]
    };

    mockOnToggle = jest.fn();

    // Setup mock return values
    mockComputerVision.getStats.mockReturnValue({
      lastProcessingTime: 12.5,
      frameRate: 58,
      detectionRange: 100,
      trackedObjectCount: 2,
      behaviorAdaptationCount: 5,
      learningDataSize: 25
    });
  });

  describe('Visibility Toggle', () => {
    it('should render toggle button when not visible', () => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          isVisible={false}
          onToggle={mockOnToggle}
        />
      );

      const toggleButton = screen.getByText('CV Debug');
      expect(toggleButton).toBeInTheDocument();
      
      fireEvent.click(toggleButton);
      expect(mockOnToggle).toHaveBeenCalled();
    });

    it('should render full debugger when visible', () => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      expect(screen.getByText('Computer Vision Debugger')).toBeInTheDocument();
      expect(screen.getByText('×')).toBeInTheDocument(); // Close button
    });

    it('should call onToggle when close button is clicked', () => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      const closeButton = screen.getByText('×');
      fireEvent.click(closeButton);
      expect(mockOnToggle).toHaveBeenCalled();
    });
  });

  describe('Tab Navigation', () => {
    beforeEach(() => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );
    });

    it('should render all tab buttons', () => {
      expect(screen.getByText('Overview')).toBeInTheDocument();
      expect(screen.getByText('Lanes')).toBeInTheDocument();
      expect(screen.getByText('Objects')).toBeInTheDocument();
      expect(screen.getByText('Signs')).toBeInTheDocument();
      expect(screen.getByText('Performance')).toBeInTheDocument();
    });

    it('should switch tabs when clicked', () => {
      const lanesTab = screen.getByText('Lanes');
      fireEvent.click(lanesTab);
      
      expect(lanesTab).toHaveClass('active');
      expect(screen.getByText('Lane Information')).toBeInTheDocument();
    });

    it('should show overview tab by default', () => {
      const overviewTab = screen.getByText('Overview');
      expect(overviewTab).toHaveClass('active');
    });
  });

  describe('Overview Tab', () => {
    beforeEach(() => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );
    });

    it('should display frame rate', () => {
      expect(screen.getByText('58 FPS')).toBeInTheDocument();
    });

    it('should display processing time', () => {
      expect(screen.getByText('12.50 ms')).toBeInTheDocument();
    });

    it('should display detection range', () => {
      expect(screen.getByText('100 m')).toBeInTheDocument();
    });

    it('should display tracked object count', () => {
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    it('should display current frame information', () => {
      expect(screen.getByText('Objects: 2')).toBeInTheDocument();
      expect(screen.getByText('Traffic Signs: 2')).toBeInTheDocument();
      expect(screen.getByText('Lane Info: Available')).toBeInTheDocument();
      expect(screen.getByText('Adaptations: 2')).toBeInTheDocument();
    });
  });

  describe('Lanes Tab', () => {
    beforeEach(() => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );
      
      const lanesTab = screen.getByText('Lanes');
      fireEvent.click(lanesTab);
    });

    it('should display lane information', () => {
      expect(screen.getByText('Lane Information')).toBeInTheDocument();
      expect(screen.getByText('Width: 3.50 m')).toBeInTheDocument();
      expect(screen.getByText('Position: 0.200')).toBeInTheDocument();
    });

    it('should display lane boundary point counts', () => {
      expect(screen.getByText('Left Boundary Points: 2')).toBeInTheDocument();
      expect(screen.getByText('Right Boundary Points: 2')).toBeInTheDocument();
      expect(screen.getByText('Center Line Points: 2')).toBeInTheDocument();
    });

    it('should show vehicle position indicator', () => {
      const vehiclePosition = document.querySelector('.vehicle-position');
      expect(vehiclePosition).toBeInTheDocument();
      
      // Vehicle should be positioned based on lane position (0.2)
      const expectedLeft = (0.2 + 1) * 50; // 60%
      expect(vehiclePosition).toHaveStyle(`left: ${expectedLeft}%`);
    });
  });

  describe('Objects Tab', () => {
    beforeEach(() => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );
      
      const objectsTab = screen.getByText('Objects');
      fireEvent.click(objectsTab);
    });

    it('should display detected objects', () => {
      expect(screen.getByText('Detected Objects')).toBeInTheDocument();
      expect(screen.getByText('vehicle')).toBeInTheDocument();
      expect(screen.getByText('pedestrian')).toBeInTheDocument();
    });

    it('should display object confidence', () => {
      expect(screen.getByText('90.0%')).toBeInTheDocument();
      expect(screen.getByText('80.0%')).toBeInTheDocument();
    });

    it('should display object positions', () => {
      expect(screen.getByText('Position: (5.0, 1.0, 10.0)')).toBeInTheDocument();
      expect(screen.getByText('Position: (-2.0, 0.9, 8.0)')).toBeInTheDocument();
    });

    it('should display object sizes', () => {
      expect(screen.getByText('Size: 2.0 × 1.5 × 4.0 m')).toBeInTheDocument();
      expect(screen.getByText('Size: 0.5 × 1.8 × 0.3 m')).toBeInTheDocument();
    });
  });

  describe('Signs Tab', () => {
    beforeEach(() => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );
      
      const signsTab = screen.getByText('Signs');
      fireEvent.click(signsTab);
    });

    it('should display traffic signs', () => {
      expect(screen.getByText('Traffic Signs')).toBeInTheDocument();
      expect(screen.getByText('stop')).toBeInTheDocument();
      expect(screen.getByText('speed_limit')).toBeInTheDocument();
    });

    it('should display sign distances', () => {
      expect(screen.getByText('15.0 m')).toBeInTheDocument();
      expect(screen.getByText('20.0 m')).toBeInTheDocument();
    });

    it('should display sign positions', () => {
      expect(screen.getByText('Position: (3.0, 2.0, 15.0)')).toBeInTheDocument();
      expect(screen.getByText('Position: (-1.0, 2.0, 20.0)')).toBeInTheDocument();
    });

    it('should display speed limit value', () => {
      expect(screen.getByText('Value: 30')).toBeInTheDocument();
    });
  });

  describe('Performance Tab', () => {
    beforeEach(() => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );
      
      const performanceTab = screen.getByText('Performance');
      fireEvent.click(performanceTab);
    });

    it('should display performance metrics', () => {
      expect(screen.getByText('Performance Metrics')).toBeInTheDocument();
      expect(screen.getByText('3.20 ms')).toBeInTheDocument(); // Lane detection time
      expect(screen.getByText('5.80 ms')).toBeInTheDocument(); // Object detection time
      expect(screen.getByText('2.10 ms')).toBeInTheDocument(); // Sign detection time
      expect(screen.getByText('12.50 ms')).toBeInTheDocument(); // Total time
    });

    it('should display behavior adaptations', () => {
      expect(screen.getByText('Behavior Adaptations')).toBeInTheDocument();
      expect(screen.getByText('speed_adjustment')).toBeInTheDocument();
      expect(screen.getByText('lane_change')).toBeInTheDocument();
    });

    it('should display adaptation confidence', () => {
      expect(screen.getByText('80.0%')).toBeInTheDocument();
      expect(screen.getByText('60.0%')).toBeInTheDocument();
    });

    it('should display adaptation reasons', () => {
      expect(screen.getByText('Objects detected nearby')).toBeInTheDocument();
      expect(screen.getByText('Lane drift correction')).toBeInTheDocument();
    });

    it('should display adaptation parameters', () => {
      expect(screen.getByText('speedReduction: 0.20')).toBeInTheDocument();
      expect(screen.getByText('direction: -1.00')).toBeInTheDocument();
    });
  });

  describe('Canvas Rendering', () => {
    it('should render debug canvas', () => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      const canvas = document.querySelector('canvas');
      expect(canvas).toBeInTheDocument();
      expect(canvas).toHaveAttribute('width', '320');
      expect(canvas).toHaveAttribute('height', '240');
    });
  });

  describe('Statistics Updates', () => {
    it('should update statistics periodically', async () => {
      const { rerender } = render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={mockVisionResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      // Initial call
      expect(mockComputerVision.getStats).toHaveBeenCalled();

      // Update mock return value
      mockComputerVision.getStats.mockReturnValue({
        lastProcessingTime: 15.0,
        frameRate: 60,
        detectionRange: 100,
        trackedObjectCount: 3,
        behaviorAdaptationCount: 7,
        learningDataSize: 30
      });

      // Wait for update interval
      await waitFor(() => {
        expect(mockComputerVision.getStats).toHaveBeenCalledTimes(3);
      }, { timeout: 200 });
    });
  });

  describe('No Data Scenarios', () => {
    it('should handle missing vision result', () => {
      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      // Should still render without crashing
      expect(screen.getByText('Computer Vision Debugger')).toBeInTheDocument();
    });

    it('should handle empty objects list', () => {
      const emptyResult = {
        ...mockVisionResult,
        detectedObjects: []
      };

      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={emptyResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      const objectsTab = screen.getByText('Objects');
      fireEvent.click(objectsTab);

      expect(screen.getByText('No objects detected')).toBeInTheDocument();
    });

    it('should handle missing lane info', () => {
      const noLanesResult = {
        ...mockVisionResult,
        laneInfo: undefined
      };

      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={noLanesResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      const lanesTab = screen.getByText('Lanes');
      fireEvent.click(lanesTab);

      expect(screen.getByText('No lane information available')).toBeInTheDocument();
    });

    it('should handle empty traffic signs', () => {
      const noSignsResult = {
        ...mockVisionResult,
        trafficSigns: []
      };

      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={noSignsResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      const signsTab = screen.getByText('Signs');
      fireEvent.click(signsTab);

      expect(screen.getByText('No traffic signs detected')).toBeInTheDocument();
    });

    it('should handle missing behavior adaptations', () => {
      const noAdaptationsResult = {
        ...mockVisionResult,
        behaviorAdaptations: []
      };

      render(
        <ComputerVisionDebugger
          computerVision={mockComputerVision}
          visionResult={noAdaptationsResult}
          isVisible={true}
          onToggle={mockOnToggle}
        />
      );

      const performanceTab = screen.getByText('Performance');
      fireEvent.click(performanceTab);

      expect(screen.getByText('No behavior adaptations')).toBeInTheDocument();
    });
  });
});