import React from 'react';
import { useTheme, useUIState } from '../../hooks';
import { Button } from '../Button';
import './Header.css';

export const Header: React.FC = () => {
  const { toggleTheme, currentTheme } = useTheme();
  const { toggleSidebar, sidebarOpen } = useUIState();

  return (
    <header className="header" data-testid="header">
      <div className="header__left">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleSidebar}
          className="header__menu-button"
          data-testid="sidebar-toggle"
          aria-label="Toggle sidebar"
        >
          {sidebarOpen ? '✕' : '☰'}
        </Button>
        <h1 className="header__title">Robotic Car Simulation</h1>
      </div>
      
      <div className="header__right">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleTheme}
          className="header__theme-button"
          data-testid="theme-toggle"
          aria-label={`Switch to ${currentTheme === 'light' ? 'dark' : 'light'} theme`}
        >
          {currentTheme === 'light' ? '🌙' : '☀️'}
        </Button>
      </div>
    </header>
  );
};