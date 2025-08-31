/**
 * Tests for PerformanceSettings component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PerformanceSettings } from '../PerformanceSettings';
import { PerformanceMonitor } from '../../../../core/PerformanceMonitor';

// Mock the PerformanceMonitor
jest.mock('../../../../core/PerformanceMonitor');

describe('PerformanceSettings', () => {
  let mockPerformanceMonitor: jest.Mocked<PerformanceMonitor>;
  let mockOnSettingsChange: jest.Mock;
  let mockOnThresholdsChange: jest.Mock;

  beforeEach(() => {
    mockPerformanceMonitor = {
      getQualitySettings: jest.fn().mockReturnValue({
        renderScale: 1.0,
        shadowQuality: 'high',
        textureQuality: 'high',
        particleCount: 1000,
        lodBias: 1.0,
        antiAliasing: true,
        postProcessing: true
      }),
      getThresholds: jest.fn().mockReturnValue({
        minFPS: 30,
        maxMemoryUsage: 80,
        maxFrameTime: 33.33,
        maxRenderTime: 16.67
      }),
      setQualitySettings: jest.fn(),
      setThresholds: jest.fn(),
      setAutoOptimize: jest.fn(),
      getPerformanceGrade: jest.fn().mockReturnValue('good'),
      getRecommendations: jest.fn().mockReturnValue(['Test recommendation']),
      reset: jest.fn()
    } as any;

    mockOnSettingsChange = jest.fn();
    mockOnThresholdsChange = jest.fn();
  });

  const renderComponent = (props = {}) => {
    return render(
      <PerformanceSettings
        performanceMonitor={mockPerformanceMonitor}
        onSettingsChange={mockOnSettingsChange}
        onThresholdsChange={mockOnThresholdsChange}
        {...props}
      />
    );
  };

  describe('Rendering', () => {
    it('should render performance settings component', () => {
      renderComponent();
      
      expect(screen.getByText('Performance Settings')).toBeInTheDocument();
      expect(screen.getByText('Auto-optimize performance')).toBeInTheDocument();
    });

    it('should render all tabs', () => {
      renderComponent();
      
      expect(screen.getByText('Quality Settings')).toBeInTheDocument();
      expect(screen.getByText('Performance Thresholds')).toBeInTheDocument();
      expect(screen.getByText('Advanced')).toBeInTheDocument();
    });

    it('should show quality settings by default', () => {
      renderComponent();
      
      expect(screen.getByText('Render Scale:')).toBeInTheDocument();
      expect(screen.getByText('Shadow Quality:')).toBeInTheDocument();
      expect(screen.getByText('Texture Quality:')).toBeInTheDocument();
    });
  });

  describe('Auto-optimize Toggle', () => {
    it('should toggle auto-optimize setting', () => {
      renderComponent();
      
      const checkbox = screen.getByRole('checkbox', { name: /auto-optimize performance/i });
      expect(checkbox).toBeChecked();
      
      fireEvent.click(checkbox);
      expect(mockPerformanceMonitor.setAutoOptimize).toHaveBeenCalledWith(false);
    });
  });

  describe('Tab Navigation', () => {
    it('should switch to thresholds tab', () => {
      renderComponent();
      
      fireEvent.click(screen.getByText('Performance Thresholds'));
      
      expect(screen.getByText('Minimum FPS:')).toBeInTheDocument();
      expect(screen.getByText('Max Memory Usage:')).toBeInTheDocument();
    });

    it('should switch to advanced tab', () => {
      renderComponent();
      
      fireEvent.click(screen.getByText('Advanced'));
      
      expect(screen.getByText('Performance Monitoring')).toBeInTheDocument();
      expect(screen.getByText('Current Grade:')).toBeInTheDocument();
    });

    it('should highlight active tab', () => {
      renderComponent();
      
      const qualityTab = screen.getByText('Quality Settings');
      expect(qualityTab).toHaveClass('active');
      
      fireEvent.click(screen.getByText('Performance Thresholds'));
      
      expect(qualityTab).not.toHaveClass('active');
      expect(screen.getByText('Performance Thresholds')).toHaveClass('active');
    });
  });

  describe('Quality Settings', () => {
    it('should display current quality settings', () => {
      renderComponent();
      
      const renderScaleSlider = screen.getByDisplayValue('1');
      expect(renderScaleSlider).toBeInTheDocument();
      
      const shadowSelect = screen.getByDisplayValue('high');
      expect(shadowSelect).toBeInTheDocument();
    });

    it('should update render scale', () => {
      renderComponent();
      
      const renderScaleSlider = screen.getByDisplayValue('1');
      fireEvent.change(renderScaleSlider, { target: { value: '0.8' } });
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({ renderScale: 0.8 })
      );
      expect(mockOnSettingsChange).toHaveBeenCalled();
    });

    it('should update shadow quality', () => {
      renderComponent();
      
      const shadowSelect = screen.getByDisplayValue('high');
      fireEvent.change(shadowSelect, { target: { value: 'medium' } });
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({ shadowQuality: 'medium' })
      );
    });

    it('should update texture quality', () => {
      renderComponent();
      
      const textureSelect = screen.getByDisplayValue('high');
      fireEvent.change(textureSelect, { target: { value: 'low' } });
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({ textureQuality: 'low' })
      );
    });

    it('should update particle count', () => {
      renderComponent();
      
      const particleSlider = screen.getByDisplayValue('1000');
      fireEvent.change(particleSlider, { target: { value: '500' } });
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({ particleCount: 500 })
      );
    });

    it('should update LOD bias', () => {
      renderComponent();
      
      const lodSlider = screen.getByDisplayValue('1');
      fireEvent.change(lodSlider, { target: { value: '1.5' } });
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({ lodBias: 1.5 })
      );
    });

    it('should toggle anti-aliasing', () => {
      renderComponent();
      
      const aaCheckbox = screen.getByRole('checkbox', { name: /anti-aliasing/i });
      fireEvent.click(aaCheckbox);
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({ antiAliasing: false })
      );
    });

    it('should toggle post-processing', () => {
      renderComponent();
      
      const ppCheckbox = screen.getByRole('checkbox', { name: /post-processing/i });
      fireEvent.click(ppCheckbox);
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({ postProcessing: false })
      );
    });
  });

  describe('Preset Buttons', () => {
    it('should apply low preset', () => {
      renderComponent();
      
      fireEvent.click(screen.getByText('Low'));
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({
          renderScale: 0.7,
          shadowQuality: 'low',
          textureQuality: 'low',
          antiAliasing: false,
          postProcessing: false
        })
      );
    });

    it('should apply medium preset', () => {
      renderComponent();
      
      fireEvent.click(screen.getByText('Medium'));
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({
          renderScale: 0.85,
          shadowQuality: 'medium',
          textureQuality: 'medium'
        })
      );
    });

    it('should apply high preset', () => {
      renderComponent();
      
      fireEvent.click(screen.getByText('High'));
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({
          renderScale: 1.0,
          shadowQuality: 'high',
          textureQuality: 'high',
          antiAliasing: true,
          postProcessing: true
        })
      );
    });

    it('should apply ultra preset', () => {
      renderComponent();
      
      fireEvent.click(screen.getByText('Ultra'));
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({
          shadowQuality: 'ultra',
          textureQuality: 'ultra',
          particleCount: 2000
        })
      );
    });
  });

  describe('Performance Thresholds', () => {
    beforeEach(() => {
      renderComponent();
      fireEvent.click(screen.getByText('Performance Thresholds'));
    });

    it('should display current thresholds', () => {
      expect(screen.getByDisplayValue('30')).toBeInTheDocument(); // minFPS
      expect(screen.getByDisplayValue('80')).toBeInTheDocument(); // maxMemoryUsage
    });

    it('should update minimum FPS threshold', () => {
      const fpsSlider = screen.getByDisplayValue('30');
      fireEvent.change(fpsSlider, { target: { value: '45' } });
      
      expect(mockPerformanceMonitor.setThresholds).toHaveBeenCalledWith(
        expect.objectContaining({ minFPS: 45 })
      );
      expect(mockOnThresholdsChange).toHaveBeenCalled();
    });

    it('should update max memory usage threshold', () => {
      const memorySlider = screen.getByDisplayValue('80');
      fireEvent.change(memorySlider, { target: { value: '70' } });
      
      expect(mockPerformanceMonitor.setThresholds).toHaveBeenCalledWith(
        expect.objectContaining({ maxMemoryUsage: 70 })
      );
    });

    it('should show threshold descriptions', () => {
      expect(screen.getByText(/auto-optimization triggers when fps drops/i)).toBeInTheDocument();
      expect(screen.getByText(/auto-optimization triggers when memory usage exceeds/i)).toBeInTheDocument();
    });
  });

  describe('Advanced Tab', () => {
    beforeEach(() => {
      renderComponent();
      fireEvent.click(screen.getByText('Advanced'));
    });

    it('should display performance grade', () => {
      expect(screen.getByText('Current Grade:')).toBeInTheDocument();
      expect(screen.getByText('GOOD')).toBeInTheDocument();
    });

    it('should display recommendations', () => {
      expect(screen.getByText('Recommendations')).toBeInTheDocument();
      expect(screen.getByText('Test recommendation')).toBeInTheDocument();
    });

    it('should show empty state when no recommendations', () => {
      mockPerformanceMonitor.getRecommendations.mockReturnValue([]);
      renderComponent();
      fireEvent.click(screen.getByText('Advanced'));
      
      expect(screen.getByText(/no recommendations at this time/i)).toBeInTheDocument();
    });

    it('should reset to defaults', () => {
      fireEvent.click(screen.getByText('Reset to Defaults'));
      
      expect(mockPerformanceMonitor.setQualitySettings).toHaveBeenCalledWith(
        expect.objectContaining({
          renderScale: 1.0,
          shadowQuality: 'high',
          textureQuality: 'high',
          particleCount: 1000,
          lodBias: 1.0,
          antiAliasing: true,
          postProcessing: true
        })
      );
    });

    it('should reset performance history', () => {
      fireEvent.click(screen.getByText('Reset Performance History'));
      
      expect(mockPerformanceMonitor.reset).toHaveBeenCalled();
    });
  });

  describe('Performance Grade Styling', () => {
    it('should apply correct CSS class for performance grade', () => {
      mockPerformanceMonitor.getPerformanceGrade.mockReturnValue('excellent');
      renderComponent();
      fireEvent.click(screen.getByText('Advanced'));
      
      const gradeElement = screen.getByText('EXCELLENT');
      expect(gradeElement).toHaveClass('grade-excellent');
    });

    it('should handle different performance grades', () => {
      const grades = ['excellent', 'good', 'fair', 'poor'];
      
      grades.forEach(grade => {
        mockPerformanceMonitor.getPerformanceGrade.mockReturnValue(grade as any);
        renderComponent();
        fireEvent.click(screen.getByText('Advanced'));
        
        const gradeElement = screen.getByText(grade.toUpperCase());
        expect(gradeElement).toHaveClass(`grade-${grade}`);
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      renderComponent();
      
      const autoOptimizeCheckbox = screen.getByRole('checkbox', { name: /auto-optimize performance/i });
      expect(autoOptimizeCheckbox).toBeInTheDocument();
    });

    it('should support keyboard navigation', () => {
      renderComponent();
      
      const qualityTab = screen.getByText('Quality Settings');
      qualityTab.focus();
      
      expect(document.activeElement).toBe(qualityTab);
    });

    it('should have proper form labels', () => {
      renderComponent();
      
      expect(screen.getByText('Render Scale:')).toBeInTheDocument();
      expect(screen.getByText('Shadow Quality:')).toBeInTheDocument();
      expect(screen.getByText('Texture Quality:')).toBeInTheDocument();
    });
  });
});