import { useState, useEffect } from 'react';
import { themes } from '../theme';

interface ResponsiveState {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  width: number;
  height: number;
}

export const useResponsive = () => {
  const [state, setState] = useState<ResponsiveState>(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    return {
      width,
      height,
      isMobile: width < parseInt(themes.light.breakpoints.mobile),
      isTablet: width >= parseInt(themes.light.breakpoints.mobile) && width < parseInt(themes.light.breakpoints.tablet),
      isDesktop: width >= parseInt(themes.light.breakpoints.desktop),
    };
  });

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      
      setState({
        width,
        height,
        isMobile: width < parseInt(themes.light.breakpoints.mobile),
        isTablet: width >= parseInt(themes.light.breakpoints.mobile) && width < parseInt(themes.light.breakpoints.tablet),
        isDesktop: width >= parseInt(themes.light.breakpoints.desktop),
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return state;
};