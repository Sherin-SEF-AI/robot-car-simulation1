import React from 'react';
import { useTheme, useUIState, useResponsive } from '../../hooks';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { MainContent } from './MainContent';
import { NotificationContainer } from '../Notifications/NotificationContainer';
import './Layout.css';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { theme } = useTheme();
  const { sidebarOpen } = useUIState();
  const { isMobile } = useResponsive();

  return (
    <div className={`layout layout--${theme.name}`} data-testid="layout">
      <Header />
      <div className="layout__body">
        <Sidebar isOpen={sidebarOpen} isMobile={isMobile} />
        <MainContent sidebarOpen={sidebarOpen && !isMobile}>
          {children}
        </MainContent>
      </div>
      <NotificationContainer />
    </div>
  );
};