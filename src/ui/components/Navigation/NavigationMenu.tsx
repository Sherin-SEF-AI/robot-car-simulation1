import React from 'react';
import { useUIState } from '../../hooks';
import './NavigationMenu.css';

interface NavigationItem {
  id: string;
  label: string;
  icon: string;
  panel?: string;
  action?: () => void;
}

const navigationItems: NavigationItem[] = [
  { id: 'simulation', label: 'Simulation', icon: '🚗', panel: 'simulation' },
  { id: 'vehicles', label: 'Vehicles', icon: '⚙️', panel: 'vehicles' },
  { id: 'environment', label: 'Environment', icon: '🌍', panel: 'environment' },
  { id: 'ai', label: 'AI & Navigation', icon: '🧠', panel: 'ai' },
  { id: 'sensors', label: 'Sensors', icon: '📡', panel: 'sensors' },
  { id: 'telemetry', label: 'Telemetry', icon: '📊', panel: 'telemetry' },
  { id: 'challenges', label: 'Challenges', icon: '🏆', panel: 'challenges' },
  { id: 'settings', label: 'Settings', icon: '⚙️', panel: 'settings' },
];

export const NavigationMenu: React.FC = () => {
  const { activePanel, setActivePanel } = useUIState();

  const handleItemClick = (item: NavigationItem) => {
    if (item.action) {
      item.action();
    } else if (item.panel) {
      setActivePanel(activePanel === item.panel ? null : item.panel);
    }
  };

  return (
    <nav className="navigation-menu" data-testid="navigation-menu">
      <ul className="navigation-menu__list">
        {navigationItems.map((item) => (
          <li key={item.id} className="navigation-menu__item">
            <button
              className={`navigation-menu__button ${
                activePanel === item.panel ? 'navigation-menu__button--active' : ''
              }`}
              onClick={() => handleItemClick(item)}
              data-testid={`nav-item-${item.id}`}
            >
              <span className="navigation-menu__icon">{item.icon}</span>
              <span className="navigation-menu__label">{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};