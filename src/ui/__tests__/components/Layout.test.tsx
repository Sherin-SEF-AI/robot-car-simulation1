import React from 'react';
import { render, screen } from '@testing-library/react';
import { Layout } from '../../components/Layout/Layout';

// Mock the hooks
jest.mock('../../hooks', () => ({
  useTheme: () => ({
    theme: {
      name: 'light',
      colors: { primary: '#2563eb' },
      spacing: { md: '1rem' },
      typography: { fontFamily: 'sans-serif' },
    },
  }),
  useUIState: () => ({
    sidebarOpen: true,
    notifications: [],
  }),
  useResponsive: () => ({
    isMobile: false,
  }),
}));

describe('Layout', () => {
  it('should render layout with children', () => {
    render(
      <Layout>
        <div data-testid="test-content">Test Content</div>
      </Layout>
    );
    
    expect(screen.getByTestId('layout')).toBeInTheDocument();
    expect(screen.getByTestId('test-content')).toBeInTheDocument();
  });

  it('should render header component', () => {
    render(
      <Layout>
        <div>Content</div>
      </Layout>
    );
    
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });

  it('should render sidebar component', () => {
    render(
      <Layout>
        <div>Content</div>
      </Layout>
    );
    
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
  });

  it('should render main content component', () => {
    render(
      <Layout>
        <div>Content</div>
      </Layout>
    );
    
    expect(screen.getByTestId('main-content')).toBeInTheDocument();
  });

  it('should apply theme class', () => {
    render(
      <Layout>
        <div>Content</div>
      </Layout>
    );
    
    expect(screen.getByTestId('layout')).toHaveClass('layout--light');
  });
});