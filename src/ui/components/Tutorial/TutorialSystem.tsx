/**
 * Interactive tutorial system for the robotic car simulation
 * Provides step-by-step guidance for new users
 */

import React, { useState, useEffect, useCallback } from 'react';
import './TutorialSystem.css';

export interface TutorialStep {
  id: string;
  title: string;
  content: string;
  target?: string; // CSS selector for highlighting
  position?: 'top' | 'bottom' | 'left' | 'right';
  action?: 'click' | 'hover' | 'input' | 'wait';
  actionTarget?: string;
  validation?: () => boolean;
  onComplete?: () => void;
  skippable?: boolean;
}

export interface Tutorial {
  id: string;
  title: string;
  description: string;
  steps: TutorialStep[];
  category: 'basics' | 'controls' | 'ai' | 'customization' | 'advanced';
}

interface TutorialSystemProps {
  tutorials: Tutorial[];
  onComplete?: (tutorialId: string) => void;
  onSkip?: (tutorialId: string) => void;
}

export const TutorialSystem: React.FC<TutorialSystemProps> = ({
  tutorials,
  onComplete,
  onSkip
}) => {
  const [activeTutorial, setActiveTutorial] = useState<Tutorial | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [highlightedElement, setHighlightedElement] = useState<HTMLElement | null>(null);
  const [completedTutorials, setCompletedTutorials] = useState<Set<string>>(new Set());

  const currentStep = activeTutorial?.steps[currentStepIndex];

  // Load completed tutorials from localStorage
  useEffect(() => {
    const completed = localStorage.getItem('completedTutorials');
    if (completed) {
      setCompletedTutorials(new Set(JSON.parse(completed)));
    }
  }, []);

  // Save completed tutorials to localStorage
  const saveCompletedTutorials = useCallback((completed: Set<string>) => {
    localStorage.setItem('completedTutorials', JSON.stringify(Array.from(completed)));
  }, []);

  // Start a tutorial
  const startTutorial = useCallback((tutorial: Tutorial) => {
    setActiveTutorial(tutorial);
    setCurrentStepIndex(0);
    setIsVisible(true);
  }, []);

  // Go to next step
  const nextStep = useCallback(() => {
    if (!activeTutorial) return;

    if (currentStepIndex < activeTutorial.steps.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      // Tutorial completed
      const newCompleted = new Set(completedTutorials);
      newCompleted.add(activeTutorial.id);
      setCompletedTutorials(newCompleted);
      saveCompletedTutorials(newCompleted);
      
      onComplete?.(activeTutorial.id);
      closeTutorial();
    }
  }, [activeTutorial, currentStepIndex, completedTutorials, onComplete, saveCompletedTutorials]);

  // Go to previous step
  const previousStep = useCallback(() => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(prev => prev - 1);
    }
  }, [currentStepIndex]);

  // Skip tutorial
  const skipTutorial = useCallback(() => {
    if (!activeTutorial) return;
    
    onSkip?.(activeTutorial.id);
    closeTutorial();
  }, [activeTutorial, onSkip]);

  // Close tutorial
  const closeTutorial = useCallback(() => {
    setActiveTutorial(null);
    setCurrentStepIndex(0);
    setIsVisible(false);
    setHighlightedElement(null);
    removeHighlight();
  }, []);

  // Highlight target element
  useEffect(() => {
    if (!currentStep?.target || !isVisible) {
      removeHighlight();
      return;
    }

    const element = document.querySelector(currentStep.target) as HTMLElement;
    if (element) {
      setHighlightedElement(element);
      highlightElement(element);
    }

    return () => removeHighlight();
  }, [currentStep, isVisible]);

  // Handle step validation and auto-progression
  useEffect(() => {
    if (!currentStep || !currentStep.validation) return;

    const checkValidation = () => {
      if (currentStep.validation?.()) {
        currentStep.onComplete?.();
        setTimeout(nextStep, 1000); // Small delay before auto-advancing
      }
    };

    // Check validation periodically
    const interval = setInterval(checkValidation, 500);
    return () => clearInterval(interval);
  }, [currentStep, nextStep]);

  const highlightElement = (element: HTMLElement) => {
    element.classList.add('tutorial-highlight');
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const removeHighlight = () => {
    document.querySelectorAll('.tutorial-highlight').forEach(el => {
      el.classList.remove('tutorial-highlight');
    });
  };

  const getTooltipPosition = (): React.CSSProperties => {
    if (!highlightedElement || !currentStep) return {};

    const rect = highlightedElement.getBoundingClientRect();
    const position = currentStep.position || 'bottom';

    switch (position) {
      case 'top':
        return {
          top: rect.top - 10,
          left: rect.left + rect.width / 2,
          transform: 'translate(-50%, -100%)'
        };
      case 'bottom':
        return {
          top: rect.bottom + 10,
          left: rect.left + rect.width / 2,
          transform: 'translate(-50%, 0)'
        };
      case 'left':
        return {
          top: rect.top + rect.height / 2,
          left: rect.left - 10,
          transform: 'translate(-100%, -50%)'
        };
      case 'right':
        return {
          top: rect.top + rect.height / 2,
          left: rect.right + 10,
          transform: 'translate(0, -50%)'
        };
      default:
        return {
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)'
        };
    }
  };

  if (!isVisible || !activeTutorial || !currentStep) {
    return (
      <div className="tutorial-launcher">
        <button
          className="tutorial-launcher-button"
          onClick={() => setIsVisible(true)}
          title="Start Tutorial"
        >
          ?
        </button>
        
        {isVisible && !activeTutorial && (
          <div className="tutorial-selector">
            <div className="tutorial-selector-content">
              <h3>Choose a Tutorial</h3>
              <div className="tutorial-list">
                {tutorials.map(tutorial => (
                  <div
                    key={tutorial.id}
                    className={`tutorial-item ${completedTutorials.has(tutorial.id) ? 'completed' : ''}`}
                    onClick={() => startTutorial(tutorial)}
                  >
                    <h4>{tutorial.title}</h4>
                    <p>{tutorial.description}</p>
                    <span className="tutorial-category">{tutorial.category}</span>
                    {completedTutorials.has(tutorial.id) && (
                      <span className="tutorial-completed">✓</span>
                    )}
                  </div>
                ))}
              </div>
              <button onClick={() => setIsVisible(false)}>Close</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="tutorial-overlay" />
      <div className="tutorial-tooltip" style={getTooltipPosition()}>
        <div className="tutorial-header">
          <h4>{currentStep.title}</h4>
          <div className="tutorial-progress">
            {currentStepIndex + 1} / {activeTutorial.steps.length}
          </div>
        </div>
        
        <div className="tutorial-content">
          <p>{currentStep.content}</p>
        </div>
        
        <div className="tutorial-actions">
          <button
            onClick={previousStep}
            disabled={currentStepIndex === 0}
            className="tutorial-button secondary"
          >
            Previous
          </button>
          
          <div className="tutorial-actions-right">
            {currentStep.skippable !== false && (
              <button
                onClick={skipTutorial}
                className="tutorial-button tertiary"
              >
                Skip Tutorial
              </button>
            )}
            
            <button
              onClick={nextStep}
              className="tutorial-button primary"
            >
              {currentStepIndex === activeTutorial.steps.length - 1 ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

// Default tutorials
export const defaultTutorials: Tutorial[] = [
  {
    id: 'basics',
    title: 'Getting Started',
    description: 'Learn the basics of the robotic car simulation',
    category: 'basics',
    steps: [
      {
        id: 'welcome',
        title: 'Welcome!',
        content: 'Welcome to the Robotic Car Simulation! This tutorial will guide you through the basic features.',
        skippable: true
      },
      {
        id: 'scene',
        title: 'The 3D Scene',
        content: 'This is your 3D simulation environment. You can see your robotic car and the surrounding world.',
        target: 'canvas',
        position: 'top'
      },
      {
        id: 'controls',
        title: 'Basic Controls',
        content: 'Use WASD or arrow keys to control your car. Try moving around!',
        action: 'input',
        validation: () => {
          // Check if car has moved
          return true; // Simplified for demo
        }
      }
    ]
  },
  {
    id: 'vehicle-customization',
    title: 'Vehicle Customization',
    description: 'Learn how to customize your robotic car',
    category: 'customization',
    steps: [
      {
        id: 'customizer',
        title: 'Vehicle Customizer',
        content: 'Click on the Vehicle Customizer to modify your car\'s appearance and sensors.',
        target: '[data-tutorial="vehicle-customizer"]',
        position: 'right',
        action: 'click'
      },
      {
        id: 'color',
        title: 'Change Color',
        content: 'Try changing your car\'s color using the color picker.',
        target: '[data-tutorial="color-picker"]',
        position: 'left'
      }
    ]
  }
];

export default TutorialSystem;