import React, { useState } from 'react';
import { COLOR_OPTIONS } from './constants';

interface ColorPickerProps {
  selectedColor: string;
  onColorChange: (color: string) => void;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({
  selectedColor,
  onColorChange
}) => {
  const [customColor, setCustomColor] = useState(selectedColor);
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  const handlePresetColorClick = (color: string) => {
    onColorChange(color);
    setCustomColor(color);
  };

  const handleCustomColorChange = (color: string) => {
    setCustomColor(color);
    onColorChange(color);
  };

  return (
    <div className="color-picker">
      <div className="preset-colors">
        {COLOR_OPTIONS.map((colorOption) => (
          <div
            key={colorOption.value}
            className={`color-option ${selectedColor === colorOption.value ? 'selected' : ''}`}
            style={{ backgroundColor: colorOption.preview }}
            onClick={() => handlePresetColorClick(colorOption.value)}
            title={colorOption.name}
          >
            {selectedColor === colorOption.value && (
              <div className="selected-indicator">✓</div>
            )}
          </div>
        ))}
      </div>

      <div className="custom-color-section">
        <button
          className={`custom-color-toggle ${showCustomPicker ? 'active' : ''}`}
          onClick={() => setShowCustomPicker(!showCustomPicker)}
        >
          🎨 Custom Color
        </button>

        {showCustomPicker && (
          <div className="custom-color-picker">
            <input
              type="color"
              value={customColor}
              onChange={(e) => handleCustomColorChange(e.target.value)}
              className="color-input"
            />
            <input
              type="text"
              value={customColor}
              onChange={(e) => handleCustomColorChange(e.target.value)}
              className="color-text-input"
              placeholder="#FF0000"
              pattern="^#[0-9A-Fa-f]{6}$"
            />
          </div>
        )}
      </div>

      <div className="color-preview">
        <div className="preview-label">Current Color:</div>
        <div
          className="color-preview-swatch"
          style={{ backgroundColor: selectedColor }}
        >
          <span className="color-value">{selectedColor}</span>
        </div>
      </div>
    </div>
  );
};