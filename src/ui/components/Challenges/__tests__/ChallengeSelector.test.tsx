import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChallengeSelector } from '../ChallengeSelector';
import { ChallengeManager } from '../../../../challenges/ChallengeManager';
import { ChallengeType, ChallengeDifficulty, ChallengeStatus } from '../../../../challenges/types';

// Mock the ChallengeManager
jest.mock('../../../../challenges/ChallengeManager');

describe('ChallengeSelector', () => {
  let mockChallengeManager: jest.Mocked<ChallengeManager>;
  let mockOnChallengeSelect: jest.Mock;
  let mockOnCreateCustom: jest.Mock;

  const mockChallenges = [
    {
      id: 'parking_basic',
      name: 'Basic Parking',
      description: 'Park your vehicle in the designated spot',
      type: ChallengeType.PARKING,
      difficulty: ChallengeDifficulty.EASY,
      objectives: [
        {
          id: 'park_objective',
          type: 'park_vehicle',
          description: 'Park in spot',
          completed: false,
          required: true
        }
      ],
      environment: 'parking_lot',
      timeLimit: 120,
      scoring: {
        baseScore: 1000,
        timeBonus: true,
        damageePenalty: true,
        collisionPenalty: 100,
        completionBonus: 500
      }
    },
    {
      id: 'time_trial_circuit',
      name: 'Circuit Time Trial',
      description: 'Complete the circuit as fast as possible',
      type: ChallengeType.TIME_TRIAL,
      difficulty: ChallengeDifficulty.MEDIUM,
      objectives: [
        {
          id: 'complete_lap',
          type: 'reach_position',
          description: 'Complete lap',
          completed: false,
          required: true
        }
      ],
      environment: 'racing_track',
      timeLimit: 300,
      scoring: {
        baseScore: 2000,
        timeBonus: true,
        damageePenalty: true,
        collisionPenalty: 200,
        completionBonus: 1000
      }
    }
  ];

  const mockProgress = new Map([
    ['parking_basic', {
      challengeId: 'parking_basic',
      status: ChallengeStatus.COMPLETED,
      bestScore: 1500,
      bestTime: 45.5,
      attempts: 3,
      lastAttempt: Date.now()
    }],
    ['time_trial_circuit', {
      challengeId: 'time_trial_circuit',
      status: ChallengeStatus.NOT_STARTED,
      bestScore: 0,
      bestTime: Infinity,
      attempts: 0,
      lastAttempt: 0
    }]
  ]);

  beforeEach(() => {
    mockChallengeManager = {
      getUnlockedChallenges: jest.fn().mockReturnValue(mockChallenges),
      getProgress: jest.fn().mockImplementation((id) => mockProgress.get(id)),
      on: jest.fn(),
      off: jest.fn()
    } as any;

    mockOnChallengeSelect = jest.fn();
    mockOnCreateCustom = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should render challenge selector with challenges', () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    expect(screen.getByText('Select Challenge')).toBeInTheDocument();
    expect(screen.getByText('Basic Parking')).toBeInTheDocument();
    expect(screen.getByText('Circuit Time Trial')).toBeInTheDocument();
    expect(screen.getByText('Create Custom Challenge')).toBeInTheDocument();
  });

  it('should display challenge information correctly', () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    // Check parking challenge
    expect(screen.getByText('Park your vehicle in the designated spot')).toBeInTheDocument();
    expect(screen.getByText('easy')).toBeInTheDocument();
    expect(screen.getAllByText('1 objective')[0]).toBeInTheDocument();
    expect(screen.getByText('⏰ 2:00')).toBeInTheDocument();

    // Check time trial challenge
    expect(screen.getByText('Complete the circuit as fast as possible')).toBeInTheDocument();
    expect(screen.getByText('medium')).toBeInTheDocument();
    expect(screen.getByText('⏰ 5:00')).toBeInTheDocument();
  });

  it('should show progress for completed challenges', () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    // Should show completed status for parking challenge
    expect(screen.getByText('✅ Completed')).toBeInTheDocument();
    expect(screen.getByText('1,500')).toBeInTheDocument(); // Best score
    expect(screen.getByText('0:45')).toBeInTheDocument(); // Best time
    expect(screen.getByText('3')).toBeInTheDocument(); // Attempts
  });

  it('should filter challenges by difficulty', async () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    const difficultySelect = screen.getByDisplayValue('All Difficulties');
    fireEvent.change(difficultySelect, { target: { value: 'easy' } });

    await waitFor(() => {
      expect(screen.getByText('Basic Parking')).toBeInTheDocument();
      expect(screen.queryByText('Circuit Time Trial')).not.toBeInTheDocument();
    });
  });

  it('should filter challenges by type', async () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    const typeSelect = screen.getByDisplayValue('All Types');
    fireEvent.change(typeSelect, { target: { value: 'time_trial' } });

    await waitFor(() => {
      expect(screen.queryByText('Basic Parking')).not.toBeInTheDocument();
      expect(screen.getByText('Circuit Time Trial')).toBeInTheDocument();
    });
  });

  it('should filter challenges by search term', async () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search challenges...');
    fireEvent.change(searchInput, { target: { value: 'parking' } });

    await waitFor(() => {
      expect(screen.getByText('Basic Parking')).toBeInTheDocument();
      expect(screen.queryByText('Circuit Time Trial')).not.toBeInTheDocument();
    });
  });

  it('should call onChallengeSelect when challenge is clicked', () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    const parkingChallenge = screen.getByText('Basic Parking').closest('.challenge-card');
    fireEvent.click(parkingChallenge!);

    expect(mockOnChallengeSelect).toHaveBeenCalledWith('parking_basic');
  });

  it('should call onCreateCustom when create button is clicked', () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    const createButton = screen.getByText('Create Custom Challenge');
    fireEvent.click(createButton);

    expect(mockOnCreateCustom).toHaveBeenCalled();
  });

  it('should show empty state when no challenges match filters', async () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search challenges...');
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });

    await waitFor(() => {
      expect(screen.getByText('No challenges found matching your criteria.')).toBeInTheDocument();
      expect(screen.getByText('Clear search')).toBeInTheDocument();
    });
  });

  it('should clear search when clear button is clicked', async () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search challenges...');
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });

    await waitFor(() => {
      expect(screen.getByText('Clear search')).toBeInTheDocument();
    });

    const clearButton = screen.getByText('Clear search');
    fireEvent.click(clearButton);

    await waitFor(() => {
      expect(screen.getByText('Basic Parking')).toBeInTheDocument();
      expect(screen.getByText('Circuit Time Trial')).toBeInTheDocument();
    });
  });

  it('should update when challenges are unlocked', async () => {
    const { rerender } = render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    // Simulate challenge unlocked event
    const onCallback = mockChallengeManager.on.mock.calls.find(
      call => call[0] === 'challengeUnlocked'
    )?.[1];

    if (onCallback) {
      // Add new challenge to mock return
      const newChallenge = {
        id: 'advanced_parking',
        name: 'Advanced Parking',
        description: 'Advanced parking challenge',
        type: ChallengeType.PARKING,
        difficulty: ChallengeDifficulty.HARD,
        objectives: [],
        environment: 'city',
        scoring: { baseScore: 1500, timeBonus: false, damageePenalty: true, collisionPenalty: 150, completionBonus: 750 }
      };

      mockChallengeManager.getUnlockedChallenges.mockReturnValue([...mockChallenges, newChallenge]);
      onCallback();
    }

    rerender(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Advanced Parking')).toBeInTheDocument();
    });
  });

  it('should handle challenges without time limits', () => {
    const challengesWithoutTimeLimit = [
      {
        ...mockChallenges[0],
        timeLimit: undefined
      }
    ];

    mockChallengeManager.getUnlockedChallenges.mockReturnValue(challengesWithoutTimeLimit);

    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    // Should not show time limit for challenges without one
    expect(screen.queryByText('⏰')).not.toBeInTheDocument();
  });

  it('should display correct icons for different challenge types', () => {
    render(
      <ChallengeSelector
        challengeManager={mockChallengeManager}
        onChallengeSelect={mockOnChallengeSelect}
        onCreateCustom={mockOnCreateCustom}
      />
    );

    // Check for parking icon (🅿️) and time trial icon (⏱️)
    const challengeCards = screen.getAllByText(/🅿️|⏱️/);
    expect(challengeCards.length).toBeGreaterThan(0);
  });
});