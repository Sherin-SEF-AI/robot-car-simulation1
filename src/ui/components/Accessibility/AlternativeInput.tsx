import React, { useState, useEffect, useCallback } from 'react';
import { useAccessibilityContext } from './AccessibilityProvider';
import './AlternativeInput.css';

interface AlternativeInputProps {
  onCommand: (command: string, value?: any) => void;
  isActive: boolean;
}

interface VoiceCommand {
  command: string;
  action: string;
  description: string;
}

const VOICE_COMMANDS: VoiceCommand[] = [
  { command: 'start simulation', action: 'START_SIMULATION', description: 'Start the simulation' },
  { command: 'stop simulation', action: 'STOP_SIMULATION', description: 'Stop the simulation' },
  { command: 'pause simulation', action: 'PAUSE_SIMULATION', description: 'Pause the simulation' },
  { command: 'reset simulation', action: 'RESET_SIMULATION', description: 'Reset the simulation' },
  { command: 'move forward', action: 'MOVE_FORWARD', description: 'Move vehicle forward' },
  { command: 'move backward', action: 'MOVE_BACKWARD', description: 'Move vehicle backward' },
  { command: 'turn left', action: 'TURN_LEFT', description: 'Turn vehicle left' },
  { command: 'turn right', action: 'TURN_RIGHT', description: 'Turn right' },
  { command: 'stop vehicle', action: 'STOP_VEHICLE', description: 'Stop the vehicle' },
  { command: 'switch camera', action: 'SWITCH_CAMERA', description: 'Switch camera view' },
  { command: 'show telemetry', action: 'SHOW_TELEMETRY', description: 'Show telemetry data' },
  { command: 'hide telemetry', action: 'HIDE_TELEMETRY', description: 'Hide telemetry data' },
  { command: 'autonomous mode', action: 'AUTONOMOUS_MODE', description: 'Enable autonomous driving' },
  { command: 'manual mode', action: 'MANUAL_MODE', description: 'Enable manual control' },
  { command: 'help', action: 'SHOW_HELP', description: 'Show available commands' },
];

export const AlternativeInput: React.FC<AlternativeInputProps> = ({
  onCommand,
  isActive,
}) => {
  const { announce, playAudioCue, settings } = useAccessibilityContext();
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<SpeechRecognition | null>(null);
  const [dwellTime, setDwellTime] = useState(0);
  const [hoveredElement, setHoveredElement] = useState<string | null>(null);
  const [eyeTrackingEnabled, setEyeTrackingEnabled] = useState(false);

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      
      recognitionInstance.continuous = true;
      recognitionInstance.interimResults = false;
      recognitionInstance.lang = 'en-US';

      recognitionInstance.onresult = (event) => {
        const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase().trim();
        handleVoiceCommand(transcript);
      };

      recognitionInstance.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        announce('Voice recognition error occurred', 'assertive');
        playAudioCue('error');
        setIsListening(false);
      };

      recognitionInstance.onend = () => {
        setIsListening(false);
      };

      setRecognition(recognitionInstance);
    }
  }, []);

  const handleVoiceCommand = useCallback((transcript: string) => {
    const matchedCommand = VOICE_COMMANDS.find(cmd => 
      transcript.includes(cmd.command)
    );

    if (matchedCommand) {
      onCommand(matchedCommand.action);
      announce(`Executing: ${matchedCommand.description}`);
      playAudioCue('success');
    } else {
      announce('Command not recognized. Say "help" for available commands.');
      playAudioCue('warning');
    }
  }, [onCommand, announce, playAudioCue]);

  const startVoiceRecognition = () => {
    if (recognition && !isListening) {
      recognition.start();
      setIsListening(true);
      announce('Voice recognition started. Speak your command.');
      playAudioCue('info');
    }
  };

  const stopVoiceRecognition = () => {
    if (recognition && isListening) {
      recognition.stop();
      setIsListening(false);
      announce('Voice recognition stopped.');
      playAudioCue('info');
    }
  };

  const showVoiceCommands = () => {
    const commandList = VOICE_COMMANDS.map(cmd => cmd.command).join(', ');
    announce(`Available voice commands: ${commandList}`);
  };

  // Dwell time selection (eye tracking simulation)
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (eyeTrackingEnabled && hoveredElement) {
      interval = setInterval(() => {
        setDwellTime(prev => {
          const newTime = prev + 100;
          if (newTime >= 2000) { // 2 seconds dwell time
            // Simulate click on hovered element
            const element = document.querySelector(`[data-dwell-target="${hoveredElement}"]`) as HTMLElement;
            if (element) {
              element.click();
              announce(`Activated ${hoveredElement} using dwell selection`);
              playAudioCue('success');
            }
            setDwellTime(0);
            setHoveredElement(null);
            return 0;
          }
          return newTime;
        });
      }, 100);
    } else {
      setDwellTime(0);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [eyeTrackingEnabled, hoveredElement, announce, playAudioCue]);

  // Switch control navigation
  const [switchIndex, setSwitchIndex] = useState(0);
  const [switchElements, setSwitchElements] = useState<HTMLElement[]>([]);

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll('[data-switch-target]')) as HTMLElement[];
    setSwitchElements(elements);
  }, []);

  const handleSwitchNavigation = useCallback((direction: 'next' | 'previous' | 'select') => {
    if (switchElements.length === 0) return;

    switch (direction) {
      case 'next':
        setSwitchIndex(prev => (prev + 1) % switchElements.length);
        break;
      case 'previous':
        setSwitchIndex(prev => prev === 0 ? switchElements.length - 1 : prev - 1);
        break;
      case 'select':
        const currentElement = switchElements[switchIndex];
        if (currentElement) {
          currentElement.click();
          announce(`Activated ${currentElement.getAttribute('aria-label') || 'element'}`);
          playAudioCue('success');
        }
        break;
    }

    // Highlight current element
    switchElements.forEach((el, index) => {
      el.classList.toggle('switch-highlighted', index === switchIndex);
    });

    if (direction !== 'select') {
      const currentElement = switchElements[switchIndex];
      announce(`Focused on ${currentElement.getAttribute('aria-label') || 'element'}`);
      playAudioCue('info');
    }
  }, [switchElements, switchIndex, announce, playAudioCue]);

  // Keyboard shortcuts for alternative input
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isActive) return;

      // Voice recognition toggle (Ctrl + Shift + V)
      if (event.ctrlKey && event.shiftKey && event.key === 'V') {
        event.preventDefault();
        if (isListening) {
          stopVoiceRecognition();
        } else {
          startVoiceRecognition();
        }
      }

      // Switch control navigation
      if (event.key === 'F1') {
        event.preventDefault();
        handleSwitchNavigation('next');
      }
      if (event.key === 'F2') {
        event.preventDefault();
        handleSwitchNavigation('previous');
      }
      if (event.key === 'F3') {
        event.preventDefault();
        handleSwitchNavigation('select');
      }

      // Show help
      if (event.key === 'F4') {
        event.preventDefault();
        showVoiceCommands();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isActive, isListening, handleSwitchNavigation]);

  if (!isActive) return null;

  return (
    <div className="alternative-input-panel">
      <h3>Alternative Input Methods</h3>
      
      <div className="input-method">
        <h4>Voice Control</h4>
        <div className="voice-controls">
          <button
            onClick={isListening ? stopVoiceRecognition : startVoiceRecognition}
            className={`voice-button ${isListening ? 'listening' : ''}`}
            aria-label={isListening ? 'Stop voice recognition' : 'Start voice recognition'}
            data-switch-target="voice-toggle"
          >
            {isListening ? 'Stop Listening' : 'Start Listening'}
          </button>
          <button
            onClick={showVoiceCommands}
            aria-label="Show available voice commands"
            data-switch-target="voice-help"
          >
            Show Commands
          </button>
        </div>
        {isListening && (
          <div className="listening-indicator" aria-live="polite">
            Listening for voice commands...
          </div>
        )}
      </div>

      <div className="input-method">
        <h4>Switch Control</h4>
        <div className="switch-controls">
          <p>Use F1/F2 to navigate, F3 to select</p>
          <div className="switch-indicators">
            <span>Current: {switchIndex + 1} of {switchElements.length}</span>
          </div>
        </div>
      </div>

      <div className="input-method">
        <h4>Dwell Selection</h4>
        <label>
          <input
            type="checkbox"
            checked={eyeTrackingEnabled}
            onChange={(e) => setEyeTrackingEnabled(e.target.checked)}
            aria-describedby="dwell-help"
          />
          Enable Dwell Selection (2 second hover)
        </label>
        <p id="dwell-help" className="help-text">
          Hover over elements for 2 seconds to activate them
        </p>
        {dwellTime > 0 && (
          <div className="dwell-progress">
            <div 
              className="dwell-bar" 
              style={{ width: `${(dwellTime / 2000) * 100}%` }}
            />
          </div>
        )}
      </div>

      <div className="keyboard-shortcuts">
        <h4>Keyboard Shortcuts</h4>
        <ul>
          <li><kbd>Ctrl+Shift+V</kbd> - Toggle voice recognition</li>
          <li><kbd>F1</kbd> - Next switch element</li>
          <li><kbd>F2</kbd> - Previous switch element</li>
          <li><kbd>F3</kbd> - Select switch element</li>
          <li><kbd>F4</kbd> - Show voice commands</li>
        </ul>
      </div>
    </div>
  );
};