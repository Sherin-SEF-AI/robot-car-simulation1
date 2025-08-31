import React from 'react';
import './MainContent.css';

interface MainContentProps {
  children: React.ReactNode;
  sidebarOpen: boolean;
}

export const MainContent: React.FC<MainContentProps> = ({ children, sidebarOpen }) => {
  return (
    <main 
      className={`main-content ${sidebarOpen ? 'main-content--sidebar-open' : 'main-content--sidebar-closed'}`}
      data-testid="main-content"
    >
      <div className="main-content__inner">
        {children}
      </div>
    </main>
  );
};