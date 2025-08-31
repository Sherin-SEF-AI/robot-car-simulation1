import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { NavigationMenu } from '../../components/Navigation/NavigationMenu';

// Mock the hooks
const mockSetActivePanel = jest.fn();

jest.mock('../../hooks', () => ({
  useUIState: jest.fn(),
}));

describe('NavigationMenu', () => {
  const mockUseUIState = require('../../hooks').useUIState as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseUIState.mockReturnValue({
      activePanel: null,
      setActivePanel: mockSetActivePanel,
    });
  });

  it('should render navigation menu', () => {
    render(<NavigationMenu />);
    
    expect(screen.getByTestId('navigation-menu')).toBeInTheDocument();
  });

  it('should render all navigation items', () => {
    render(<NavigationMenu />);
    
    expect(screen.getByTestId('nav-item-simulation')).toBeInTheDocument();
    expect(screen.getByTestId('nav-item-vehicles')).toBeInTheDocument();
    expect(screen.getByTestId('nav-item-environment')).toBeInTheDocument();
    expect(screen.getByTestId('nav-item-ai')).toBeInTheDocument();
    expect(screen.getByTestId('nav-item-sensors')).toBeInTheDocument();
    expect(screen.getByTestId('nav-item-telemetry')).toBeInTheDocument();
    expect(screen.getByTestId('nav-item-challenges')).toBeInTheDocument();
    expect(screen.getByTestId('nav-item-settings')).toBeInTheDocument();
  });

  it('should display correct labels and icons', () => {
    render(<NavigationMenu />);
    
    expect(screen.getByText('Simulation')).toBeInTheDocument();
    expect(screen.getByText('🚗')).toBeInTheDocument();
    expect(screen.getByText('Vehicles')).toBeInTheDocument();
    expect(screen.getByText('Environment')).toBeInTheDocument();
    expect(screen.getByText('🌍')).toBeInTheDocument();
  });

  it('should call setActivePanel when item is clicked', () => {
    render(<NavigationMenu />);
    
    fireEvent.click(screen.getByTestId('nav-item-simulation'));
    
    expect(mockSetActivePanel).toHaveBeenCalledWith('simulation');
  });

  it('should toggle panel when same item is clicked twice', () => {
    mockUseUIState.mockReturnValue({
      activePanel: 'simulation',
      setActivePanel: mockSetActivePanel,
    });

    render(<NavigationMenu />);
    
    fireEvent.click(screen.getByTestId('nav-item-simulation'));
    
    expect(mockSetActivePanel).toHaveBeenCalledWith(null);
  });

  it('should apply active class to active panel', () => {
    mockUseUIState.mockReturnValue({
      activePanel: 'vehicles',
      setActivePanel: mockSetActivePanel,
    });

    render(<NavigationMenu />);
    
    expect(screen.getByTestId('nav-item-vehicles')).toHaveClass('navigation-menu__button--active');
  });
});