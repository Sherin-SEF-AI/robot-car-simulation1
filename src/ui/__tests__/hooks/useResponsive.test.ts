import { renderHook, act } from '@testing-library/react';
import { useResponsive } from '../../hooks/useResponsive';

// Mock window dimensions
const mockWindowDimensions = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: height,
  });
};

describe('useResponsive', () => {
  beforeEach(() => {
    // Reset to default desktop size
    mockWindowDimensions(1280, 720);
  });

  it('should detect desktop screen size', () => {
    mockWindowDimensions(1280, 720);
    
    const { result } = renderHook(() => useResponsive());
    
    expect(result.current.isDesktop).toBe(true);
    expect(result.current.isTablet).toBe(false);
    expect(result.current.isMobile).toBe(false);
    expect(result.current.width).toBe(1280);
    expect(result.current.height).toBe(720);
  });

  it('should detect tablet screen size', () => {
    mockWindowDimensions(800, 600);
    
    const { result } = renderHook(() => useResponsive());
    
    expect(result.current.isDesktop).toBe(false);
    expect(result.current.isTablet).toBe(true);
    expect(result.current.isMobile).toBe(false);
    expect(result.current.width).toBe(800);
    expect(result.current.height).toBe(600);
  });

  it('should detect mobile screen size', () => {
    mockWindowDimensions(400, 800);
    
    const { result } = renderHook(() => useResponsive());
    
    expect(result.current.isDesktop).toBe(false);
    expect(result.current.isTablet).toBe(false);
    expect(result.current.isMobile).toBe(true);
    expect(result.current.width).toBe(400);
    expect(result.current.height).toBe(800);
  });

  it('should update on window resize', () => {
    mockWindowDimensions(1280, 720);
    
    const { result } = renderHook(() => useResponsive());
    
    expect(result.current.isDesktop).toBe(true);
    
    // Simulate window resize
    act(() => {
      mockWindowDimensions(400, 800);
      window.dispatchEvent(new Event('resize'));
    });
    
    expect(result.current.isMobile).toBe(true);
    expect(result.current.isDesktop).toBe(false);
    expect(result.current.width).toBe(400);
    expect(result.current.height).toBe(800);
  });

  it('should clean up event listener on unmount', () => {
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');
    
    const { unmount } = renderHook(() => useResponsive());
    
    unmount();
    
    expect(removeEventListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    
    removeEventListenerSpy.mockRestore();
  });
});