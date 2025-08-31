import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Header } from '../../components/Layout/Header';

// Mock the hooks
const mockToggleTheme = jest.fn();
const mockToggleSidebar = jest.fn();

jest.mock('../../hooks', () => ({
  useTheme: () => ({
    toggleTheme: mockToggleTheme,
    currentTheme: 'light',
  }),
  useUIState: () => ({
    toggleSidebar: mockToggleSidebar,
  }),
}));

describe('Header', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render header with title', () => {
    render(<Header />);
    
    expect(screen.getByTestId('header')).toBeInTheDocument();
    expect(screen.getByText('Robotic Car Simulation')).toBeInTheDocument();
  });

  it('should render sidebar toggle button', () => {
    render(<Header />);
    
    expect(screen.getByTestId('sidebar-toggle')).toBeInTheDocument();
    expect(screen.getByLabelText('Toggle sidebar')).toBeInTheDocument();
  });

  it('should render theme toggle button', () => {
    render(<Header />);
    
    expect(screen.getByTestId('theme-toggle')).toBeInTheDocument();
    expect(screen.getByLabelText('Switch to dark theme')).toBeInTheDocument();
  });

  it('should call toggleSidebar when sidebar button is clicked', () => {
    render(<Header />);
    
    fireEvent.click(screen.getByTestId('sidebar-toggle'));
    
    expect(mockToggleSidebar).toHaveBeenCalledTimes(1);
  });

  it('should call toggleTheme when theme button is clicked', () => {
    render(<Header />);
    
    fireEvent.click(screen.getByTestId('theme-toggle'));
    
    expect(mockToggleTheme).toHaveBeenCalledTimes(1);
  });

  it('should show correct theme icon for light theme', () => {
    render(<Header />);
    
    expect(screen.getByText('🌙')).toBeInTheDocument();
  });
});