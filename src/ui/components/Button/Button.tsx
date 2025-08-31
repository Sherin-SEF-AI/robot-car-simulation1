import React from 'react';
import { useAccessibilityContext } from '../Accessibility/AccessibilityProvider';
import './Button.css';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  children: React.ReactNode;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  soundOnClick?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  className = '',
  ariaLabel,
  ariaDescribedBy,
  soundOnClick = true,
  onClick,
  ...props
}) => {
  const { playAudioCue } = useAccessibilityContext();

  const classes = [
    'button',
    `button--${variant}`,
    `button--${size}`,
    loading && 'button--loading',
    className,
  ].filter(Boolean).join(' ');

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (soundOnClick) {
      playAudioCue('success');
    }
    
    if (onClick) {
      onClick(event);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      if (soundOnClick) {
        playAudioCue('success');
      }
    }
  };

  return (
    <button
      className={classes}
      disabled={disabled || loading}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      aria-busy={loading}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      {...props}
    >
      {loading && <span className="button__spinner" />}
      <span className={loading ? 'button__content--hidden' : 'button__content'}>
        {children}
      </span>
      {loading && <span className="sr-only">Loading, please wait</span>}
    </button>
  );
};