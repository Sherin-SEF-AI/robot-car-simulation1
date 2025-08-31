/**
 * Tests for PerformanceDashboard component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PerformanceDashboard } from '../PerformanceDashboard';
import { PerformanceMonitor } from '../../../../core/PerformanceMonitor';
import { AdaptiveLODSystem } from '../../../../rendering/AdaptiveLODSystem';

// Mock the dependencies
jest.mock('../../../../core/PerformanceMonitor');
jest.mock('../../../../rendering/AdaptiveLODSystem');

describe('PerformanceDashboard', () => {
  let mockPerformanceMonitor: jest.Mocked<PerformanceMonitor>;
  let mockLODSystem: jest.Mocked<AdaptiveLODSystem>;

  const mockMetrics = {
    fps: 60,
    frameTime: 16.67,
    memoryUsage: { used: 50, total: 100, percentage: 50 },
    renderTime: 10,
    physicsTime: 3,
    aiTime: 2,
    drawCalls: 150,
    triangles: 25000,
    geometries: 50,
    textures: 20
  };

  const mockLODStats = {
    totalObjects: 100,
    visibleObjects: 75,
    lodDistribution: { 0: 25, 1: 30, 2: 20 },
    totalTriangles: 50000
  };

  beforeEach(() => {
    mockPerformanceMonitor = {
      onMetricsUpdate: jest.fn(),
      offMetricsUpdate: jest.fn(),
      getPerformanceGrade: jest.fn().mockReturnValue('good')
    } as any;

    mockLODSystem = {
      getStatistics: jest.fn().mockReturnValue(mockLODStats)
    } as any;

    // Mock canvas context
    const mockContext = {
      clearRect: jest.fn(),
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      beginPath: jest.fn(),
      moveTo: jest.fn(),
      lineTo: jest.fn(),
      stroke: jest.fn(),
      fillText: jest.fn(),
      measureText: jest.fn().mockReturnValue({ width: 50 })
    };

    HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue(mockContext);
  });

  const renderComponent = (props = {}) => {
    return render(
      <PerformanceDashboard
        performanceMonitor={mockPerformanceMonitor}
        lodSystem={mockLODSystem}
        isVisible={true}
        position="top-right"
        {...props}
      />
    );
  };

  describe('Rendering', () => {
    it('should render dashboard when visible', () => {
      renderComponent();
      
      // Should show FPS indicator
      expect(screen.getByText(/FPS/)).toBeInTheDocument();
    });

    it('should not render when not visible', () => {
      renderComponent({ isVisible: false });
      
      expect(screen.queryByText(/FPS/)).not.toBeInTheDocument();
    });

    it('should not render without metrics', () => {
      renderComponent();
      
      // Initially no metrics, so should not render
      expect(screen.queryByText(/FPS/)).not.toBeInTheDocument();
    });

    it('should apply correct position class', () => {
      const { container } = renderComponent({ position: 'bottom-left' });
      
      // Simulate metrics update to make component visible
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
      
      expect(container.firstChild).toHaveClass('bottom-left');
    });
  });

  describe('Metrics Display', () => {
    beforeEach(() => {
      renderComponent();
      // Simulate metrics update
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
    });

    it('should display FPS and frame time', () => {
      expect(screen.getByText('60 FPS')).toBeInTheDocument();
      expect(screen.getByText('16.7ms')).toBeInTheDocument();
    });

    it('should apply correct FPS color based on performance', () => {
      const fpsElement = screen.getByText('60 FPS');
      expect(fpsElement).toHaveStyle('color: #22c55e'); // Green for 60 FPS
    });

    it('should show expanded metrics when expanded', () => {
      fireEvent.click(screen.getByText('+'));
      
      expect(screen.getByText('Memory')).toBeInTheDocument();
      expect(screen.getByText('Render')).toBeInTheDocument();
      expect(screen.getByText('Physics')).toBeInTheDocument();
      expect(screen.getByText('AI')).toBeInTheDocument();
    });

    it('should format memory usage correctly', () => {
      fireEvent.click(screen.getByText('+'));
      
      expect(screen.getByText('50.0 MB')).toBeInTheDocument();
      expect(screen.getByText('(50.0%)')).toBeInTheDocument();
    });

    it('should display render statistics', () => {
      fireEvent.click(screen.getByText('+'));
      
      expect(screen.getByText('150')).toBeInTheDocument(); // Draw calls
      expect(screen.getByText('25,000')).toBeInTheDocument(); // Triangles
      expect(screen.getByText('50')).toBeInTheDocument(); // Geometries
      expect(screen.getByText('20')).toBeInTheDocument(); // Textures
    });
  });

  describe('LOD System Integration', () => {
    beforeEach(() => {
      renderComponent();
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
      fireEvent.click(screen.getByText('+'));
    });

    it('should display LOD statistics when LOD system is provided', () => {
      expect(screen.getByText('LOD System')).toBeInTheDocument();
      expect(screen.getByText('100')).toBeInTheDocument(); // Total objects
      expect(screen.getByText('75')).toBeInTheDocument(); // Visible objects
      expect(screen.getByText('50,000')).toBeInTheDocument(); // Total triangles
    });

    it('should display LOD distribution', () => {
      expect(screen.getByText('L0: 25')).toBeInTheDocument();
      expect(screen.getByText('L1: 30')).toBeInTheDocument();
      expect(screen.getByText('L2: 20')).toBeInTheDocument();
    });

    it('should not display LOD section without LOD system', () => {
      renderComponent({ lodSystem: undefined });
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
      fireEvent.click(screen.getByText('+'));
      
      expect(screen.queryByText('LOD System')).not.toBeInTheDocument();
    });
  });

  describe('Expand/Collapse', () => {
    beforeEach(() => {
      renderComponent();
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
    });

    it('should start collapsed', () => {
      expect(screen.getByText('+')).toBeInTheDocument();
      expect(screen.queryByText('Memory')).not.toBeInTheDocument();
    });

    it('should expand when clicked', () => {
      fireEvent.click(screen.getByText('+'));
      
      expect(screen.getByText('−')).toBeInTheDocument();
      expect(screen.getByText('Memory')).toBeInTheDocument();
    });

    it('should collapse when clicked again', () => {
      fireEvent.click(screen.getByText('+'));
      fireEvent.click(screen.getByText('−'));
      
      expect(screen.getByText('+')).toBeInTheDocument();
      expect(screen.queryByText('Memory')).not.toBeInTheDocument();
    });

    it('should apply expanded class when expanded', () => {
      const { container } = renderComponent();
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
      
      fireEvent.click(screen.getByText('+'));
      
      expect(container.firstChild).toHaveClass('expanded');
    });
  });

  describe('Performance Graph', () => {
    beforeEach(() => {
      renderComponent();
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
      fireEvent.click(screen.getByText('+'));
    });

    it('should show graph toggle button', () => {
      expect(screen.getByText('Show Graph')).toBeInTheDocument();
    });

    it('should toggle graph visibility', () => {
      fireEvent.click(screen.getByText('Show Graph'));
      
      expect(screen.getByText('Hide Graph')).toBeInTheDocument();
      expect(screen.getByRole('img')).toBeInTheDocument(); // Canvas element
    });

    it('should apply active class to graph toggle when active', () => {
      const toggleButton = screen.getByText('Show Graph');
      fireEvent.click(toggleButton);
      
      expect(toggleButton).toHaveClass('active');
    });

    it('should draw graph when canvas is available', () => {
      fireEvent.click(screen.getByText('Show Graph'));
      
      // Simulate another metrics update to trigger graph drawing
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback({ ...mockMetrics, fps: 55 });
      
      const canvas = screen.getByRole('img') as HTMLCanvasElement;
      const context = canvas.getContext('2d');
      
      expect(context?.clearRect).toHaveBeenCalled();
      expect(context?.stroke).toHaveBeenCalled();
    });
  });

  describe('Performance Grade', () => {
    beforeEach(() => {
      renderComponent();
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
      fireEvent.click(screen.getByText('+'));
    });

    it('should display performance grade', () => {
      expect(screen.getByText('Performance Grade:')).toBeInTheDocument();
      expect(screen.getByText('GOOD')).toBeInTheDocument();
    });

    it('should apply correct CSS class for grade', () => {
      const gradeElement = screen.getByText('GOOD');
      expect(gradeElement).toHaveClass('grade-good');
    });

    it('should update grade when performance changes', () => {
      mockPerformanceMonitor.getPerformanceGrade.mockReturnValue('excellent');
      
      // Trigger re-render with new metrics
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      metricsCallback(mockMetrics);
      
      expect(screen.getByText('EXCELLENT')).toBeInTheDocument();
    });
  });

  describe('FPS Color Coding', () => {
    const testCases = [
      { fps: 65, expectedColor: '#22c55e' }, // Green
      { fps: 50, expectedColor: '#3b82f6' }, // Blue
      { fps: 35, expectedColor: '#f59e0b' }, // Yellow
      { fps: 20, expectedColor: '#ef4444' }  // Red
    ];

    testCases.forEach(({ fps, expectedColor }) => {
      it(`should apply ${expectedColor} color for ${fps} FPS`, () => {
        renderComponent();
        const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
        metricsCallback({ ...mockMetrics, fps });
        
        const fpsElement = screen.getByText(`${fps} FPS`);
        expect(fpsElement).toHaveStyle(`color: ${expectedColor}`);
      });
    });
  });

  describe('Cleanup', () => {
    it('should unregister metrics callback on unmount', () => {
      const { unmount } = renderComponent();
      
      unmount();
      
      expect(mockPerformanceMonitor.offMetricsUpdate).toHaveBeenCalledWith('dashboard');
    });

    it('should not register callback when not visible', () => {
      renderComponent({ isVisible: false });
      
      expect(mockPerformanceMonitor.onMetricsUpdate).not.toHaveBeenCalled();
    });
  });

  describe('Responsive Design', () => {
    it('should handle different positions', () => {
      const positions = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
      
      positions.forEach(position => {
        const { container } = renderComponent({ position });
        const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
        metricsCallback(mockMetrics);
        
        expect(container.firstChild).toHaveClass(position);
      });
    });
  });

  describe('Data Updates', () => {
    it('should update metrics history for graph', () => {
      renderComponent();
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      
      // Send multiple metrics updates
      for (let i = 0; i < 5; i++) {
        metricsCallback({ ...mockMetrics, fps: 60 - i });
      }
      
      fireEvent.click(screen.getByText('+'));
      fireEvent.click(screen.getByText('Show Graph'));
      
      // Should have canvas for graph
      expect(screen.getByRole('img')).toBeInTheDocument();
    });

    it('should limit history to 60 data points', () => {
      renderComponent();
      const metricsCallback = mockPerformanceMonitor.onMetricsUpdate.mock.calls[0][1];
      
      // Send more than 60 updates
      for (let i = 0; i < 70; i++) {
        metricsCallback({ ...mockMetrics, fps: 60 });
      }
      
      // Should still work without issues
      expect(() => {
        fireEvent.click(screen.getByText('+'));
        fireEvent.click(screen.getByText('Show Graph'));
      }).not.toThrow();
    });
  });
});