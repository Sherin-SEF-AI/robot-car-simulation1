import React from 'react';
import { useAccessibilityContext } from './AccessibilityProvider';
import { Button } from '../Button';
import './AccessibilitySettings.css';

interface AccessibilitySettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccessibilitySettings: React.FC<AccessibilitySettingsProps> = ({
  isOpen,
  onClose,
}) => {
  const { settings, updateSetting, announce, playAudioCue } = useAccessibilityContext();

  if (!isOpen) return null;

  const handleToggle = (key: keyof typeof settings, value: boolean) => {
    updateSetting(key, value);
    playAudioCue(value ? 'success' : 'info');
    announce(`${key.replace(/([A-Z])/g, ' $1').toLowerCase()} ${value ? 'enabled' : 'disabled'}`);
  };

  const handleFontSizeChange = (size: typeof settings.fontSize) => {
    updateSetting('fontSize', size);
    playAudioCue('success');
    announce(`Font size changed to ${size}`);
  };

  return (
    <div
      className="accessibility-settings-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accessibility-settings-title"
    >
      <div className="accessibility-settings-panel">
        <header className="accessibility-settings-header">
          <h2 id="accessibility-settings-title">Accessibility Settings</h2>
          <Button
            onClick={onClose}
            aria-label="Close accessibility settings"
            className="close-button"
          >
            ×
          </Button>
        </header>

        <div className="accessibility-settings-content">
          <section className="settings-section">
            <h3>Visual Settings</h3>
            
            <div className="setting-item">
              <label className="setting-label">
                <input
                  type="checkbox"
                  checked={settings.highContrast}
                  onChange={(e) => handleToggle('highContrast', e.target.checked)}
                  aria-describedby="high-contrast-desc"
                />
                High Contrast Mode
              </label>
              <p id="high-contrast-desc" className="setting-description">
                Increases contrast for better visibility
              </p>
            </div>

            <div className="setting-item">
              <label className="setting-label">Font Size</label>
              <div className="font-size-options" role="radiogroup" aria-label="Font size options">
                {(['small', 'medium', 'large', 'extra-large'] as const).map((size) => (
                  <label key={size} className="radio-label">
                    <input
                      type="radio"
                      name="fontSize"
                      value={size}
                      checked={settings.fontSize === size}
                      onChange={() => handleFontSizeChange(size)}
                    />
                    {size.charAt(0).toUpperCase() + size.slice(1).replace('-', ' ')}
                  </label>
                ))}
              </div>
            </div>

            <div className="setting-item">
              <label className="setting-label">
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => handleToggle('reducedMotion', e.target.checked)}
                  aria-describedby="reduced-motion-desc"
                />
                Reduced Motion
              </label>
              <p id="reduced-motion-desc" className="setting-description">
                Minimizes animations and transitions
              </p>
            </div>
          </section>

          <section className="settings-section">
            <h3>Audio Settings</h3>
            
            <div className="setting-item">
              <label className="setting-label">
                <input
                  type="checkbox"
                  checked={settings.audioFeedback}
                  onChange={(e) => handleToggle('audioFeedback', e.target.checked)}
                  aria-describedby="audio-feedback-desc"
                />
                Audio Feedback
              </label>
              <p id="audio-feedback-desc" className="setting-description">
                Plays sounds for important events
              </p>
            </div>

            <div className="setting-item">
              <label className="setting-label">
                <input
                  type="checkbox"
                  checked={settings.voiceFeedback}
                  onChange={(e) => handleToggle('voiceFeedback', e.target.checked)}
                  aria-describedby="voice-feedback-desc"
                />
                Voice Feedback
              </label>
              <p id="voice-feedback-desc" className="setting-description">
                Announces important information using text-to-speech
              </p>
            </div>
          </section>

          <section className="settings-section">
            <h3>Navigation Settings</h3>
            
            <div className="setting-item">
              <label className="setting-label">
                <input
                  type="checkbox"
                  checked={settings.screenReaderEnabled}
                  onChange={(e) => handleToggle('screenReaderEnabled', e.target.checked)}
                  aria-describedby="screen-reader-desc"
                />
                Screen Reader Optimizations
              </label>
              <p id="screen-reader-desc" className="setting-description">
                Enhances compatibility with screen reading software
              </p>
            </div>
          </section>
        </div>

        <footer className="accessibility-settings-footer">
          <Button onClick={onClose} className="primary">
            Save Settings
          </Button>
        </footer>
      </div>
    </div>
  );
};