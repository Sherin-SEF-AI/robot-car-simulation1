import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '../../components/Button/Button';

describe('Button', () => {
  it('should render button with children', () => {
    render(<Button>Click me</Button>);
    
    expect(screen.getByRole('button')).toBeInTheDocument();
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('should apply primary variant by default', () => {
    render(<Button>Button</Button>);
    
    expect(screen.getByRole('button')).toHaveClass('button--primary');
  });

  it('should apply correct variant class', () => {
    render(<Button variant="secondary">Button</Button>);
    
    expect(screen.getByRole('button')).toHaveClass('button--secondary');
  });

  it('should apply correct size class', () => {
    render(<Button size="lg">Button</Button>);
    
    expect(screen.getByRole('button')).toHaveClass('button--lg');
  });

  it('should handle click events', () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Button</Button>);
    
    fireEvent.click(screen.getByRole('button'));
    
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('should be disabled when disabled prop is true', () => {
    render(<Button disabled>Button</Button>);
    
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('should show loading state', () => {
    render(<Button loading>Button</Button>);
    
    const button = screen.getByRole('button');
    expect(button).toHaveClass('button--loading');
    expect(button).toBeDisabled();
    expect(screen.getByText('Button')).toHaveClass('button__content--hidden');
  });

  it('should not trigger click when loading', () => {
    const handleClick = jest.fn();
    render(<Button loading onClick={handleClick}>Button</Button>);
    
    fireEvent.click(screen.getByRole('button'));
    
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('should apply custom className', () => {
    render(<Button className="custom-class">Button</Button>);
    
    expect(screen.getByRole('button')).toHaveClass('custom-class');
  });

  it('should pass through other props', () => {
    render(<Button data-testid="custom-button" aria-label="Custom button">Button</Button>);
    
    expect(screen.getByTestId('custom-button')).toBeInTheDocument();
    expect(screen.getByLabelText('Custom button')).toBeInTheDocument();
  });
});