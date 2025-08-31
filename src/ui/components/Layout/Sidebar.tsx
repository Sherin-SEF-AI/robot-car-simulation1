import React from 'react';
import { NavigationMenu } from '../Navigation';
import './Sidebar.css';

interface SidebarProps {
  isOpen: boolean;
  isMobile: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, isMobile }) => {
  return (
    <>
      {/* Mobile overlay */}
      {isMobile && isOpen && (
        <div className="sidebar__overlay" data-testid="sidebar-overlay" />
      )}
      
      <aside 
        className={`sidebar ${isOpen ? 'sidebar--open' : 'sidebar--closed'} ${isMobile ? 'sidebar--mobile' : ''}`}
        data-testid="sidebar"
      >
        <div className="sidebar__content">
          <NavigationMenu />
        </div>
      </aside>
    </>
  );
};