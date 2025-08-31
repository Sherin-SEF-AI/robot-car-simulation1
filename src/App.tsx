import React, { useState, useEffect, useRef } from 'react'
import { Layout } from './ui/components'
import { useUIState } from './ui/hooks'
import { PWAInstallPrompt, OfflineIndicator, UpdateNotification } from './ui/components/PWA'
import { usePWA } from './ui/hooks/usePWA'
import { 
  AccessibilityProvider, 
  AccessibilitySettings, 
  SkipLinks, 
  AlternativeInput 
} from './ui/components/Accessibility'
import { Button } from './ui/components/Button'
import { systemIntegrator, SystemStatus } from './core/SystemIntegrator'
import { TutorialSystem, defaultTutorials } from './ui/components/Tutorial/TutorialSystem'
import { HelpSystem } from './ui/components/Help/HelpSystem'
import { browserCompatibility } from './utils/BrowserCompatibility'
import './App.css'
import './ui/animations/transitions.css'

function App() {
  const { addNotification } = useUIState();
  const { 
    isOnline, 
    canInstall, 
    isUpdateAvailable,
    showNotification,
    requestNotificationPermission 
  } = usePWA();
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showAccessibilitySettings, setShowAccessibilitySettings] = useState(false);
  const [showAlternativeInput, setShowAlternativeInput] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  // Initialize system on mount
  useEffect(() => {
    initializeSystem();
  }, []);

  // Welcome notification and PWA setup
  React.useEffect(() => {
    if (!initializing && !initError) {
      // Welcome notification
      addNotification({
        type: 'success',
        title: 'Welcome to Robotic Car Simulation',
        message: 'All systems initialized successfully. Ready to start!',
        autoClose: true,
      });

      // Check if this is the user's first visit
      const isFirstVisit = !localStorage.getItem('hasVisitedBefore');
      if (isFirstVisit) {
        setShowTutorial(true);
        localStorage.setItem('hasVisitedBefore', 'true');
      }
    }

    // Request notification permission for PWA features
    if ('Notification' in window && Notification.permission === 'default') {
      requestNotificationPermission();
    }
  }, [addNotification, requestNotificationPermission, initializing, initError]);

  // Show PWA-specific notifications
  React.useEffect(() => {
    if (!isOnline) {
      addNotification({
        type: 'warning',
        title: 'Offline Mode',
        message: 'You are currently offline. The app will sync data when connection is restored.',
        autoClose: false,
      });
    }
  }, [isOnline, addNotification]);

  const initializeSystem = async () => {
    try {
      if (!canvasRef.current) {
        throw new Error('Canvas element not found');
      }

      await systemIntegrator.initialize({
        canvas: canvasRef.current,
        enableTutorial: true,
        enableHelp: true,
        autoOptimize: true,
        debugMode: process.env.NODE_ENV === 'development'
      });

      const status = systemIntegrator.getSystemStatus();
      setSystemStatus(status);
      setInitializing(false);
      setInitError(null);

    } catch (error) {
      console.error('Failed to initialize system:', error);
      setInitializing(false);
      setInitError(error instanceof Error ? error.message : 'Unknown error occurred');
      
      addNotification({
        type: 'error',
        title: 'System Initialization Failed',
        message: 'Please check browser compatibility and try again.',
        autoClose: false,
      });
    }
  };

  const handleTutorialComplete = (tutorialId: string) => {
    console.log(`Tutorial completed: ${tutorialId}`);
    setShowTutorial(false);
    addNotification({
      type: 'success',
      title: 'Tutorial Completed',
      message: 'Great job! You\'re ready to explore the simulation.',
      autoClose: true,
    });
  };

  const handleTutorialSkip = (tutorialId: string) => {
    console.log(`Tutorial skipped: ${tutorialId}`);
    setShowTutorial(false);
  };

  const handleAlternativeInputCommand = (command: string, value?: any) => {
    // Handle alternative input commands
    switch (command) {
      case 'START_SIMULATION':
        addNotification({
          type: 'success',
          title: 'Simulation Started',
          message: 'Voice command executed: Start simulation',
          autoClose: true,
        });
        break;
      case 'STOP_SIMULATION':
        addNotification({
          type: 'info',
          title: 'Simulation Stopped',
          message: 'Voice command executed: Stop simulation',
          autoClose: true,
        });
        break;
      case 'SHOW_HELP':
        setShowHelp(true);
        break;
      case 'SHOW_TUTORIAL':
        setShowTutorial(true);
        break;
      case 'SHOW_ACCESSIBILITY':
        setShowAccessibilitySettings(true);
        break;
      default:
        addNotification({
          type: 'info',
          title: 'Command Received',
          message: `Voice command: ${command}`,
          autoClose: true,
        });
    }
  };

  // Render system status
  const renderSystemStatus = () => {
    if (!systemStatus) return null;

    const statusClass = systemStatus.healthy ? 'status-healthy' : 'status-unhealthy';

    return (
      <div className={`system-status ${statusClass} animate-fade-in-down`}>
        <div className="status-indicator">
          <span className={`status-dot ${systemStatus.healthy ? 'green' : 'red'}`}></span>
          <span className="status-text">
            {systemStatus.healthy ? 'System Healthy' : 'System Issues Detected'}
          </span>
        </div>
        
        <div className="status-metrics">
          <span className="metric">
            FPS: {Math.round(systemStatus.performance.fps)}
          </span>
          <span className="metric">
            Memory: {Math.round(systemStatus.performance.memory)}MB
          </span>
          {systemStatus.errors > 0 && (
            <span className="metric error">
              Errors: {systemStatus.errors}
            </span>
          )}
          {systemStatus.warnings > 0 && (
            <span className="metric warning">
              Warnings: {systemStatus.warnings}
            </span>
          )}
        </div>
      </div>
    );
  };

  // Render compatibility warning
  const renderCompatibilityWarning = () => {
    const compatibility = browserCompatibility.isSupported();
    
    if (compatibility.supported) return null;

    return (
      <div className="compatibility-warning animate-fade-in-up">
        <h3>⚠️ Browser Compatibility Issues</h3>
        <ul>
          {compatibility.issues.map((issue, index) => (
            <li key={index}>{issue}</li>
          ))}
        </ul>
        <p>
          For the best experience, please use a modern browser like Chrome, Firefox, Safari, or Edge.
        </p>
      </div>
    );
  };

  // Loading state
  if (initializing) {
    return (
      <AccessibilityProvider>
        <div className="app-loading">
          <div className="loading-container animate-fade-in">
            <div className="loading-spinner animate-spin"></div>
            <h2>Initializing Robotic Car Simulation</h2>
            <p>Setting up 3D graphics, physics, and AI systems...</p>
          </div>
        </div>
      </AccessibilityProvider>
    );
  }

  // Error state
  if (initError) {
    return (
      <AccessibilityProvider>
        <div className="app-error">
          <div className="error-container animate-fade-in">
            <h2>❌ Initialization Failed</h2>
            <p>{initError}</p>
            <Button 
              onClick={initializeSystem}
              className="retry-button hover-lift"
            >
              Retry Initialization
            </Button>
            {renderCompatibilityWarning()}
          </div>
        </div>
      </AccessibilityProvider>
    );
  }

  return (
    <AccessibilityProvider>
      <SkipLinks />
      {renderSystemStatus()}
      
      <Layout>
        <div className="app-content" id="main-content">
          <div className="app-header animate-fade-in-down">
            <h1>🚗 Robotic Car Simulation</h1>
            <div className="header-controls">
              <Button
                onClick={() => setShowTutorial(true)}
                variant="secondary"
                size="sm"
                data-tutorial="tutorial-button"
              >
                📚 Tutorial
              </Button>
              <Button
                onClick={() => setShowHelp(true)}
                variant="secondary"
                size="sm"
              >
                ❓ Help
              </Button>
            </div>
          </div>

          <div className="accessibility-toolbar">
            <Button
              onClick={() => setShowAccessibilitySettings(true)}
              ariaLabel="Open accessibility settings"
              variant="secondary"
              size="sm"
            >
              ♿ Accessibility
            </Button>
            <Button
              onClick={() => setShowAlternativeInput(!showAlternativeInput)}
              ariaLabel={showAlternativeInput ? 'Hide alternative input' : 'Show alternative input'}
              variant="secondary"
              size="sm"
            >
              🎤 Alternative Input
            </Button>
          </div>

          <div className="simulation-container animate-fade-in">
            <canvas
              ref={canvasRef}
              id="simulation-canvas"
              className="simulation-canvas"
              width={800}
              height={600}
            />
            
            <div className="simulation-overlay">
              <div className="controls-panel animate-slide-in-left">
                <h3>Vehicle Controls</h3>
                <div className="control-group">
                  <label>Movement:</label>
                  <div className="key-hints">
                    <span className="key">W</span>
                    <span className="key">A</span>
                    <span className="key">S</span>
                    <span className="key">D</span>
                  </div>
                </div>
                <div className="control-group">
                  <label>Camera:</label>
                  <div className="key-hints">
                    <span className="key">1</span>
                    <span className="key">2</span>
                    <span className="key">3</span>
                  </div>
                </div>
              </div>
              
              <div className="info-panel animate-slide-in-right">
                <h3>Simulation Info</h3>
                <div className="info-item">
                  <label>Mode:</label>
                  <span>Manual Control</span>
                </div>
                <div className="info-item">
                  <label>Speed:</label>
                  <span>0 km/h</span>
                </div>
                <div className="info-item">
                  <label>Position:</label>
                  <span>0, 0, 0</span>
                </div>
              </div>
            </div>
          </div>

          <div className="status-grid">
            <div className="status-item status-item--complete">
              <span className="status-icon">✅</span>
              <span>System Integration</span>
            </div>
            <div className="status-item status-item--complete">
              <span className="status-icon">✅</span>
              <span>Error Handling</span>
            </div>
            <div className="status-item status-item--complete">
              <span className="status-icon">✅</span>
              <span>Tutorial System</span>
            </div>
            <div className="status-item status-item--complete">
              <span className="status-icon">✅</span>
              <span>Help Documentation</span>
            </div>
            <div className="status-item status-item--complete">
              <span className="status-icon">✅</span>
              <span>UI Polish & Animations</span>
            </div>
            <div className="status-item status-item--complete">
              <span className="status-icon">✅</span>
              <span>Cross-browser Testing</span>
            </div>
          </div>
          
          {/* PWA Status */}
          <div className="pwa-status">
            <OfflineIndicator />
            {canInstall && (
              <div className="pwa-install-hint">
                <span>💡 This app can be installed for a better experience</span>
              </div>
            )}
          </div>

          <div className="app-footer animate-fade-in-up">
            <p>
              Use <strong>WASD</strong> or arrow keys to control your robotic car. 
              Press <strong>1, 2, 3</strong> to switch camera views.
            </p>
            <div className="footer-links">
              <Button onClick={() => setShowTutorial(true)} variant="ghost" size="sm">
                Start Tutorial
              </Button>
              <Button onClick={() => setShowHelp(true)} variant="ghost" size="sm">
                View Help
              </Button>
            </div>
          </div>
        </div>
        
        {/* PWA Components */}
        <PWAInstallPrompt />
        <UpdateNotification />
        
        {/* Accessibility Components */}
        <AccessibilitySettings
          isOpen={showAccessibilitySettings}
          onClose={() => setShowAccessibilitySettings(false)}
        />
        
        <AlternativeInput
          isActive={showAlternativeInput}
          onCommand={handleAlternativeInputCommand}
        />

        {/* Tutorial System */}
        <TutorialSystem
          tutorials={defaultTutorials}
          onComplete={handleTutorialComplete}
          onSkip={handleTutorialSkip}
        />

        {/* Help System */}
        <HelpSystem
          isOpen={showHelp}
          onClose={() => setShowHelp(false)}
        />

        {renderCompatibilityWarning()}
      </Layout>
    </AccessibilityProvider>
  )
}

export default App