import React, { useState, useCallback } from 'react';
import { WeatherType, WeatherConfig } from '../../../environment/types';
import './WeatherControls.css';

interface WeatherControlsProps {
  currentWeather: WeatherType;
  onWeatherChange: (weather: WeatherType, config?: Partial<WeatherConfig>) => void;
  onDayNightToggle: (enabled: boolean) => void;
  onTimeOfDayChange: (time: number) => void;
  isDayNightEnabled: boolean;
  currentTimeOfDay: number;
}

export const WeatherControls: React.FC<WeatherControlsProps> = ({
  currentWeather,
  onWeatherChange,
  onDayNightToggle,
  onTimeOfDayChange,
  isDayNightEnabled,
  currentTimeOfDay
}) => {
  const [intensity, setIntensity] = useState(0.5);
  const [windStrength, setWindStrength] = useState(0.3);
  const [temperature, setTemperature] = useState(20);

  const weatherOptions: { value: WeatherType; label: string; icon: string }[] = [
    { value: 'clear', label: 'Clear', icon: '☀️' },
    { value: 'rain', label: 'Rain', icon: '🌧️' },
    { value: 'fog', label: 'Fog', icon: '🌫️' },
    { value: 'storm', label: 'Storm', icon: '⛈️' },
    { value: 'snow', label: 'Snow', icon: '❄️' }
  ];

  const handleWeatherChange = useCallback((weather: WeatherType) => {
    const config: Partial<WeatherConfig> = {
      intensity,
      windStrength,
      temperature
    };
    onWeatherChange(weather, config);
  }, [intensity, windStrength, temperature, onWeatherChange]);

  const handleIntensityChange = useCallback((value: number) => {
    setIntensity(value);
    if (currentWeather !== 'clear') {
      handleWeatherChange(currentWeather);
    }
  }, [currentWeather, handleWeatherChange]);

  const handleWindStrengthChange = useCallback((value: number) => {
    setWindStrength(value);
    if (currentWeather !== 'clear') {
      handleWeatherChange(currentWeather);
    }
  }, [currentWeather, handleWeatherChange]);

  const handleTemperatureChange = useCallback((value: number) => {
    setTemperature(value);
    if (currentWeather !== 'clear') {
      handleWeatherChange(currentWeather);
    }
  }, [currentWeather, handleWeatherChange]);

  const formatTimeOfDay = (time: number): string => {
    const hours = Math.floor(time * 24);
    const minutes = Math.floor((time * 24 - hours) * 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  return (
    <div className="weather-controls">
      <div className="weather-controls__header">
        <h3>Weather & Lighting</h3>
      </div>

      <div className="weather-controls__section">
        <h4>Weather Conditions</h4>
        <div className="weather-options">
          {weatherOptions.map((option) => (
            <button
              key={option.value}
              className={`weather-option ${currentWeather === option.value ? 'active' : ''}`}
              onClick={() => handleWeatherChange(option.value)}
              title={option.label}
            >
              <span className="weather-option__icon">{option.icon}</span>
              <span className="weather-option__label">{option.label}</span>
            </button>
          ))}
        </div>
      </div>

      {currentWeather !== 'clear' && (
        <div className="weather-controls__section">
          <h4>Weather Settings</h4>
          
          <div className="control-group">
            <label htmlFor="intensity">Intensity</label>
            <input
              id="intensity"
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={intensity}
              onChange={(e) => handleIntensityChange(parseFloat(e.target.value))}
            />
            <span className="control-value">{Math.round(intensity * 100)}%</span>
          </div>

          <div className="control-group">
            <label htmlFor="wind-strength">Wind Strength</label>
            <input
              id="wind-strength"
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={windStrength}
              onChange={(e) => handleWindStrengthChange(parseFloat(e.target.value))}
            />
            <span className="control-value">{Math.round(windStrength * 100)}%</span>
          </div>

          <div className="control-group">
            <label htmlFor="temperature">Temperature</label>
            <input
              id="temperature"
              type="range"
              min="-20"
              max="40"
              step="1"
              value={temperature}
              onChange={(e) => handleTemperatureChange(parseInt(e.target.value))}
            />
            <span className="control-value">{temperature}°C</span>
          </div>
        </div>
      )}

      <div className="weather-controls__section">
        <h4>Day/Night Cycle</h4>
        
        <div className="control-group">
          <label htmlFor="day-night-toggle">Enable Day/Night Cycle</label>
          <input
            id="day-night-toggle"
            type="checkbox"
            checked={isDayNightEnabled}
            onChange={(e) => onDayNightToggle(e.target.checked)}
          />
        </div>

        <div className="control-group">
          <label htmlFor="time-of-day">Time of Day</label>
          <input
            id="time-of-day"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={currentTimeOfDay}
            onChange={(e) => onTimeOfDayChange(parseFloat(e.target.value))}
            disabled={isDayNightEnabled}
          />
          <span className="control-value">{formatTimeOfDay(currentTimeOfDay)}</span>
        </div>
      </div>

      <div className="weather-controls__info">
        <div className="weather-info">
          <div className="weather-info__item">
            <span className="label">Current Weather:</span>
            <span className="value">{currentWeather}</span>
          </div>
          <div className="weather-info__item">
            <span className="label">Time:</span>
            <span className="value">{formatTimeOfDay(currentTimeOfDay)}</span>
          </div>
          {currentWeather !== 'clear' && (
            <>
              <div className="weather-info__item">
                <span className="label">Intensity:</span>
                <span className="value">{Math.round(intensity * 100)}%</span>
              </div>
              <div className="weather-info__item">
                <span className="label">Temperature:</span>
                <span className="value">{temperature}°C</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default WeatherControls;