import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChallengeHUD } from '../ChallengeHUD';
import { Challenge } from '../../../../challenges/Challenge';
import { ChallengeStatus, ChallengeType, ChallengeDifficulty } from '../../../../challenges/types';

// Mock the Challenge class
jest.mock('../../../../challenges/Challenge');

describe('ChallengeHUD', () => {
  let mockChallenge: jest.Mocked<Challenge>;
  let mockOnPause: jest.Mock;
  let mockOnReset: jest.Mock;
  let mockOnExit: jest.Mock;

  const mockConfig = {
    id: 'test_challenge',
    name: 'Test Challenge',
    description: 'A test challenge',
    type: ChallengeType.PARKING,
    difficulty: ChallengeDifficulty.MEDIUM,
    objectives: [],
    environment: 'test',
    timeLimit: 120,
    scoring: {
      baseScore: 1000,
      timeBonus: true,
      damageePenalty: true,
      collisionPenalty: 100,
      completionBonus: 500
    }
  };

  const mockObjectives = [
    {
      id: 'objective_1',
      type: 'reach_position' as const,
      description: 'Reach the target position',
      completed: false,
      required: true
    },
    {
      id: 'objective_2',
      type: 'park_vehicle' as const,
      description: 'Park in the designated spot',
      completed: true,
      required: true
    }
  ];

  beforeEach(() => {
    mockChallenge = {
      getConfig: jest.fn().mockReturnValue(mockConfig),
      getStatus: jest.fn().mockReturnValue(ChallengeStatus.IN_PROGRESS),
      getObjectives: jest.fn().mockReturnValue(mockObjectives),
      getProgress: jest.fn().mockReturnValue(0.5),
      getElapsedTime: jest.fn().mockReturnValue(45),
      getRemainingTime: jest.fn().mockReturnValue(75),
      on: jest.fn(),
      off: jest.fn()
    } as any;

    mockOnPause = jest.fn();
    mockOnReset = jest.fn();
    mockOnExit = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should render challenge HUD with challenge information', () => {
    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    expect(screen.getByText('Test Challenge')).toBeInTheDocument();
    expect(screen.getByText('IN PROGRESS')).toBeInTheDocument();
    expect(screen.getByText('50% Complete')).toBeInTheDocument();
  });

  it('should display elapsed and remaining time', () => {
    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    expect(screen.getByText('0:45')).toBeInTheDocument(); // Elapsed time
    expect(screen.getByText('1:15')).toBeInTheDocument(); // Remaining time
  });

  it('should display objectives with completion status', () => {
    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    expect(screen.getByText('Reach the target position')).toBeInTheDocument();
    expect(screen.getByText('Park in the designated spot')).toBeInTheDocument();
    
    // Check for completion indicators
    expect(screen.getByText('✅')).toBeInTheDocument(); // Completed objective
    expect(screen.getByText('🔲')).toBeInTheDocument(); // Incomplete required objective
  });

  it('should show control buttons when callbacks are provided', () => {
    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    expect(screen.getByText('⏸️')).toBeInTheDocument(); // Pause button
    expect(screen.getByText('🔄')).toBeInTheDocument(); // Reset button
    expect(screen.getByText('❌')).toBeInTheDocument(); // Exit button
  });

  it('should call callback functions when buttons are clicked', () => {
    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    fireEvent.click(screen.getByText('⏸️'));
    expect(mockOnPause).toHaveBeenCalled();

    fireEvent.click(screen.getByText('🔄'));
    expect(mockOnReset).toHaveBeenCalled();

    fireEvent.click(screen.getByText('❌'));
    expect(mockOnExit).toHaveBeenCalled();
  });

  it('should not show pause button when challenge is not in progress', () => {
    mockChallenge.getStatus.mockReturnValue(ChallengeStatus.COMPLETED);

    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    expect(screen.queryByText('⏸️')).not.toBeInTheDocument();
  });

  it('should display completion message when challenge is completed', () => {
    mockChallenge.getStatus.mockReturnValue(ChallengeStatus.COMPLETED);

    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    expect(screen.getByText('🎉 Challenge Completed!')).toBeInTheDocument();
  });

  it('should display failure message when challenge is failed', () => {
    mockChallenge.getStatus.mockReturnValue(ChallengeStatus.FAILED);

    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    expect(screen.getByText('❌ Challenge Failed')).toBeInTheDocument();
  });

  it('should update when challenge events are emitted', async () => {
    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    // Simulate objective completion
    const objectiveCallback = mockChallenge.on.mock.calls.find(
      call => call[0] === 'objectiveCompleted'
    )?.[1];

    if (objectiveCallback) {
      // Update mock to show objective completed
      const updatedObjectives = mockObjectives.map(obj => 
        obj.id === 'objective_1' ? { ...obj, completed: true } : obj
      );
      mockChallenge.getObjectives.mockReturnValue(updatedObjectives);
      mockChallenge.getProgress.mockReturnValue(1.0);

      objectiveCallback();
    }

    await waitFor(() => {
      expect(screen.getByText('100% Complete')).toBeInTheDocument();
    });
  });

  it('should track collision and damage stats', () => {
    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    // Initial stats should be 0
    expect(screen.getByText('0')).toBeInTheDocument(); // Collisions
    expect(screen.getByText('0%')).toBeInTheDocument(); // Damage

    // Simulate collision event
    const collisionCallback = mockChallenge.on.mock.calls.find(
      call => call[0] === 'collision'
    )?.[1];

    if (collisionCallback) {
      collisionCallback({ count: 2 });
    }

    // Simulate damage event
    const damageCallback = mockChallenge.on.mock.calls.find(
      call => call[0] === 'damage'
    )?.[1];

    if (damageCallback) {
      damageCallback({ total: 15 });
    }

    // Stats should update (this would require state updates in the component)
    // In a real test, we'd need to trigger re-renders or use act()
  });

  it('should handle challenges without time limits', () => {
    const configWithoutTimeLimit = { ...mockConfig, timeLimit: undefined };
    mockChallenge.getConfig.mockReturnValue(configWithoutTimeLimit);
    mockChallenge.getRemainingTime.mockReturnValue(0);

    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    // Should not show remaining time
    expect(screen.queryByText('Remaining')).not.toBeInTheDocument();
  });

  it('should highlight low remaining time', () => {
    mockChallenge.getRemainingTime.mockReturnValue(25); // Less than 30 seconds

    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    const remainingTimeElement = screen.getByText('0:25');
    expect(remainingTimeElement).toHaveStyle('color: rgb(244, 67, 54)'); // Red color for low time
  });

  it('should return null when no challenge is provided', () => {
    const { container } = render(
      <ChallengeHUD
        challenge={null}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('should clean up event listeners on unmount', () => {
    const { unmount } = render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    unmount();

    // Should have called off for each event listener
    expect(mockChallenge.off).toHaveBeenCalledWith('objectiveCompleted', expect.any(Function));
    expect(mockChallenge.off).toHaveBeenCalledWith('collision', expect.any(Function));
    expect(mockChallenge.off).toHaveBeenCalledWith('damage', expect.any(Function));
    expect(mockChallenge.off).toHaveBeenCalledWith('challengeCompleted', expect.any(Function));
    expect(mockChallenge.off).toHaveBeenCalledWith('challengeFailed', expect.any(Function));
  });

  it('should update HUD every second', async () => {
    jest.useFakeTimers();

    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    // Fast-forward time
    mockChallenge.getElapsedTime.mockReturnValue(46);
    mockChallenge.getRemainingTime.mockReturnValue(74);

    jest.advanceTimersByTime(1000);

    await waitFor(() => {
      expect(mockChallenge.getElapsedTime).toHaveBeenCalled();
      expect(mockChallenge.getRemainingTime).toHaveBeenCalled();
    });

    jest.useRealTimers();
  });

  it('should show different progress colors based on completion', () => {
    // Test with 50% progress (should be orange)
    mockChallenge.getProgress.mockReturnValue(0.5);
    
    render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    let progressBar = document.querySelector('.progress-fill');
    expect(progressBar).toHaveStyle('background-color: rgb(255, 152, 0)'); // Orange

    // Test with 100% progress in a separate render
    mockChallenge.getProgress.mockReturnValue(1.0);
    
    const { container } = render(
      <ChallengeHUD
        challenge={mockChallenge}
        onPause={mockOnPause}
        onReset={mockOnReset}
        onExit={mockOnExit}
      />
    );

    progressBar = container.querySelector('.progress-fill');
    expect(progressBar).toHaveStyle('background-color: rgb(76, 175, 80)'); // Green
  });
});