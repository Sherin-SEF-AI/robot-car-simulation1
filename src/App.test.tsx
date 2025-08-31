import { render, screen } from '@testing-library/react';
import App from './App';

describe('App Component', () => {
  test('renders robotic car simulation title', () => {
    render(<App />);
    const titleElement = screen.getByText(/Robotic Car Simulation/i);
    expect(titleElement).toBeInTheDocument();
  });

  test('renders project description', () => {
    render(<App />);
    const descriptionElement = screen.getByText(/comprehensive 3D web-based platform/i);
    expect(descriptionElement).toBeInTheDocument();
  });

  test('shows initialization status', () => {
    render(<App />);
    const statusElement = screen.getByText(/Project foundation initialized/i);
    expect(statusElement).toBeInTheDocument();
  });
});