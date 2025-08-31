import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { WeatherControls } from '../WeatherControls';
import { WeatherType } from '../../../../environment/types';

describe('WeatherControls', () => {
  const defaultProps = {
    currentWeather: 'clear' as WeatherType,
    onWeatherChange: jest.fn(),
    onDayNightToggle: jest.fn(),
    onTimeOfDayChange: jest.fn(),
    isDayNightEnabled: false,
    currentTimeOfDay: 0.5
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('should render weather controls header', () => {
      render(<WeatherControls {...defaultProps} />);
      expect(screen.getByText('Weather & Lighting')).toBeInTheDocument();
    });

    it('should render all weather options', () => {
      render(<WeatherControls {...defaultProps} />);
      
      expect(screen.getByText('Clear')).toBeInTheDocument();
      expect(screen.getByText('Rain')).toBeInTheDocument();
      expect(screen.getByText('Fog')).toBeInTheDocument();
      expect(screen.getByText('Storm')).toBeInTheDocument();
      expect(screen.getByText('Snow')).toBeInTheDocument();
    });

    it('should highlight current weather option', () => {
      render(<WeatherControls {...defaultProps} currentWeather="rain" />);
      
      const rainButton = screen.getByText('Rain').closest('button');
      expect(rainButton).toHaveClass('active');
    });

    it('should render day/night cycle controls', () => {
      render(<WeatherControls {...defaultProps} />);
      
      expect(screen.getByText('Day/Night Cycle')).toBeInTheDocument();
      expect(screen.getByLabelText('Enable Day/Night Cycle')).toBeInTheDocument();
      expect(screen.getByLabelText('Time of Day')).toBeInTheDocument();
    });

    it('should show weather settings for non-clear weather', () => {
      render(<WeatherControls {...defaultProps} currentWeather="rain" />);
      
      expect(screen.getByText('Weather Settings')).toBeInTheDocument();
      expect(screen.getByLabelText('Intensity')).toBeInTheDocument();
      expect(screen.getByLabelText('Wind Strength')).toBeInTheDocument();
      expect(screen.getByLabelText('Temperature')).toBeInTheDocument();
    });

    it('should hide weather settings for clear weather', () => {
      render(<WeatherControls {...defaultProps} currentWeather="clear" />);
      
      expect(screen.queryByText('Weather Settings')).not.toBeInTheDocument();
    });
  });

  describe('weather selection', () => {
    it('should call onWeatherChange when weather option is clicked', () => {
      render(<WeatherControls {...defaultProps} />);
      
      const rainButton = screen.getByText('Rain').closest('button');
      fireEvent.click(rainButton!);
      
      expect(defaultProps.onWeatherChange).toHaveBeenCalledWith('rain', expect.any(Object));
    });

    it('should call onWeatherChange with correct config', () => {
      render(<WeatherControls {...defaultProps} />);
      
      const stormButton = screen.getByText('Storm').closest('button');
      fireEvent.click(stormButton!);
      
      expect(defaultProps.onWeatherChange).toHaveBeenCalledWith('storm', {
        intensity: 0.5,
        windStrength: 0.3,
        temperature: 20
      });
    });
  });

  describe('weather settings', () => {
    beforeEach(() => {
      render(<WeatherControls {...defaultProps} currentWeather="rain" />);
    });

    it('should update intensity slider', async () => {
      const intensitySlider = screen.getByLabelText('Intensity');
      fireEvent.change(intensitySlider, { target: { value: '0.8' } });
      
      await waitFor(() => {
        const elements = screen.getAllByText('80%');
        expect(elements.length).toBeGreaterThan(0);
      });
    });

    it('should update wind strength slider', async () => {
      const windSlider = screen.getByLabelText('Wind Strength');
      fireEvent.change(windSlider, { target: { value: '0.7' } });
      
      await waitFor(() => {
        expect(screen.getByText('70%')).toBeInTheDocument();
      });
    });

    it('should update temperature slider', async () => {
      const tempSlider = screen.getByLabelText('Temperature');
      fireEvent.change(tempSlider, { target: { value: '15' } });
      
      await waitFor(() => {
        const elements = screen.getAllByText('15°C');
        expect(elements.length).toBeGreaterThan(0);
      });
    });

    it('should call onWeatherChange when settings change', async () => {
      const intensitySlider = screen.getByLabelText('Intensity');
      fireEvent.change(intensitySlider, { target: { value: '0.9' } });
      
      await waitFor(() => {
        expect(defaultProps.onWeatherChange).toHaveBeenCalled();
      });
    });
  });

  describe('day/night cycle controls', () => {
    it('should toggle day/night cycle', () => {
      render(<WeatherControls {...defaultProps} />);
      
      const toggleCheckbox = screen.getByLabelText('Enable Day/Night Cycle');
      fireEvent.click(toggleCheckbox);
      
      expect(defaultProps.onDayNightToggle).toHaveBeenCalledWith(true);
    });

    it('should update time of day', () => {
      render(<WeatherControls {...defaultProps} />);
      
      const timeSlider = screen.getByLabelText('Time of Day');
      fireEvent.change(timeSlider, { target: { value: '0.75' } });
      
      expect(defaultProps.onTimeOfDayChange).toHaveBeenCalledWith(0.75);
    });

    it('should disable time slider when day/night cycle is enabled', () => {
      render(<WeatherControls {...defaultProps} isDayNightEnabled={true} />);
      
      const timeSlider = screen.getByLabelText('Time of Day');
      expect(timeSlider).toBeDisabled();
    });

    it('should format time correctly', () => {
      render(<WeatherControls {...defaultProps} currentTimeOfDay={0.75} />);
      
      const timeElements = screen.getAllByText('18:00');
      expect(timeElements.length).toBeGreaterThan(0);
    });

    it('should format midnight correctly', () => {
      render(<WeatherControls {...defaultProps} currentTimeOfDay={0} />);
      
      const timeElements = screen.getAllByText('00:00');
      expect(timeElements.length).toBeGreaterThan(0);
    });

    it('should format noon correctly', () => {
      render(<WeatherControls {...defaultProps} currentTimeOfDay={0.5} />);
      
      const timeElements = screen.getAllByText('12:00');
      expect(timeElements.length).toBeGreaterThan(0);
    });
  });

  describe('weather info display', () => {
    it('should display current weather info', () => {
      render(<WeatherControls {...defaultProps} currentWeather="storm" />);
      
      expect(screen.getByText('storm')).toBeInTheDocument();
    });

    it('should display current time', () => {
      render(<WeatherControls {...defaultProps} currentTimeOfDay={0.25} />);
      
      const timeElements = screen.getAllByText('06:00');
      expect(timeElements.length).toBeGreaterThan(0);
    });

    it('should display weather intensity for non-clear weather', () => {
      render(<WeatherControls {...defaultProps} currentWeather="rain" />);
      
      // Should show intensity in info section
      const intensityElements = screen.getAllByText('50%');
      expect(intensityElements.length).toBeGreaterThan(0);
    });

    it('should not display weather intensity for clear weather', () => {
      render(<WeatherControls {...defaultProps} currentWeather="clear" />);
      
      // Should not show intensity info for clear weather
      expect(screen.queryByText('Intensity:')).not.toBeInTheDocument();
    });
  });

  describe('accessibility', () => {
    it('should have proper labels for all controls', () => {
      render(<WeatherControls {...defaultProps} currentWeather="rain" />);
      
      expect(screen.getByLabelText('Intensity')).toBeInTheDocument();
      expect(screen.getByLabelText('Wind Strength')).toBeInTheDocument();
      expect(screen.getByLabelText('Temperature')).toBeInTheDocument();
      expect(screen.getByLabelText('Enable Day/Night Cycle')).toBeInTheDocument();
      expect(screen.getByLabelText('Time of Day')).toBeInTheDocument();
    });

    it('should have proper button titles', () => {
      render(<WeatherControls {...defaultProps} />);
      
      const clearButton = screen.getByTitle('Clear');
      const rainButton = screen.getByTitle('Rain');
      
      expect(clearButton).toBeInTheDocument();
      expect(rainButton).toBeInTheDocument();
    });
  });

  describe('edge cases', () => {
    it('should handle extreme time values', () => {
      render(<WeatherControls {...defaultProps} currentTimeOfDay={0.999} />);
      
      const timeElements = screen.getAllByText('23:58');
      expect(timeElements.length).toBeGreaterThan(0);
    });

    it('should handle zero time value', () => {
      render(<WeatherControls {...defaultProps} currentTimeOfDay={0.001} />);
      
      const timeElements = screen.getAllByText('00:01');
      expect(timeElements.length).toBeGreaterThan(0);
    });

    it('should handle weather change to same weather type', () => {
      render(<WeatherControls {...defaultProps} currentWeather="rain" />);
      
      const rainButton = screen.getByText('Rain').closest('button');
      fireEvent.click(rainButton!);
      
      expect(defaultProps.onWeatherChange).toHaveBeenCalled();
    });
  });
});