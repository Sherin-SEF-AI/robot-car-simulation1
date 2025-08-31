import { renderHook, act } from '@testing-library/react';
import { useTheme } from '../../hooks/useTheme';

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

describe('useTheme', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock document.documentElement.style.setProperty
    Object.defineProperty(document.documentElement, 'style', {
      value: {
        setProperty: jest.fn(),
      },
      writable: true,
    });
  });

  it('should initialize with light theme by default', () => {
    mockLocalStorage.getItem.mockReturnValue(null);
    
    const { result } = renderHook(() => useTheme());
    
    expect(result.current.currentTheme).toBe('light');
    expect(result.current.theme.name).toBe('light');
  });

  it('should initialize with saved theme from localStorage', () => {
    mockLocalStorage.getItem.mockReturnValue('dark');
    
    const { result } = renderHook(() => useTheme());
    
    expect(result.current.currentTheme).toBe('dark');
    expect(result.current.theme.name).toBe('dark');
  });

  it('should toggle theme correctly', () => {
    mockLocalStorage.getItem.mockReturnValue('light');
    
    const { result } = renderHook(() => useTheme());
    
    act(() => {
      result.current.toggleTheme();
    });
    
    expect(result.current.currentTheme).toBe('dark');
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('theme', 'dark');
  });

  it('should set theme correctly', () => {
    const { result } = renderHook(() => useTheme());
    
    act(() => {
      result.current.setTheme('dark');
    });
    
    expect(result.current.currentTheme).toBe('dark');
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('theme', 'dark');
  });

  it('should apply CSS variables to document root', () => {
    const { result } = renderHook(() => useTheme());
    
    expect(document.documentElement.style.setProperty).toHaveBeenCalledWith(
      '--color-primary',
      result.current.theme.colors.primary
    );
  });
});