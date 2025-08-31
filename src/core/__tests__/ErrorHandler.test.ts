/**
 * Test suite for the ErrorHandler system
 */

import { ErrorHandler, ErrorCategory, ErrorSeverity } from '../ErrorHandler';

describe('ErrorHandler', () => {
  let errorHandler: ErrorHandler;

  beforeEach(() => {
    errorHandler = ErrorHandler.getInstance();
    errorHandler.clearErrors();
  });

  afterEach(() => {
    errorHandler.clearErrors();
  });

  describe('Error Reporting', () => {
    test('should report and store errors', () => {
      const errorId = errorHandler.reportError(
        ErrorCategory.PHYSICS,
        ErrorSeverity.HIGH,
        'Test physics error',
        { detail: 'test' }
      );

      expect(errorId).toBeDefined();
      expect(typeof errorId).toBe('string');

      const errors = errorHandler.getErrors();
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toBe('Test physics error');
      expect(errors[0].category).toBe(ErrorCategory.PHYSICS);
      expect(errors[0].severity).toBe(ErrorSeverity.HIGH);
    });

    test('should filter errors by category', () => {
      errorHandler.reportError(ErrorCategory.PHYSICS, ErrorSeverity.HIGH, 'Physics error');
      errorHandler.reportError(ErrorCategory.RENDERING, ErrorSeverity.MEDIUM, 'Rendering error');
      errorHandler.reportError(ErrorCategory.AI, ErrorSeverity.LOW, 'AI error');

      const physicsErrors = errorHandler.getErrors(ErrorCategory.PHYSICS);
      expect(physicsErrors).toHaveLength(1);
      expect(physicsErrors[0].category).toBe(ErrorCategory.PHYSICS);

      const renderingErrors = errorHandler.getErrors(ErrorCategory.RENDERING);
      expect(renderingErrors).toHaveLength(1);
      expect(renderingErrors[0].category).toBe(ErrorCategory.RENDERING);
    });

    test('should filter errors by severity', () => {
      errorHandler.reportError(ErrorCategory.PHYSICS, ErrorSeverity.HIGH, 'High error');
      errorHandler.reportError(ErrorCategory.RENDERING, ErrorSeverity.MEDIUM, 'Medium error');
      errorHandler.reportError(ErrorCategory.AI, ErrorSeverity.LOW, 'Low error');

      const highErrors = errorHandler.getErrors(undefined, ErrorSeverity.HIGH);
      expect(highErrors).toHaveLength(1);
      expect(highErrors[0].severity).toBe(ErrorSeverity.HIGH);

      const mediumErrors = errorHandler.getErrors(undefined, ErrorSeverity.MEDIUM);
      expect(mediumErrors).toHaveLength(1);
      expect(mediumErrors[0].severity).toBe(ErrorSeverity.MEDIUM);
    });
  });

  describe('Error Listeners', () => {
    test('should notify listeners when errors are reported', () => {
      const listener = jest.fn();
      errorHandler.addErrorListener(listener);

      errorHandler.reportError(
        ErrorCategory.SYSTEM,
        ErrorSeverity.CRITICAL,
        'Critical system error'
      );

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          category: ErrorCategory.SYSTEM,
          severity: ErrorSeverity.CRITICAL,
          message: 'Critical system error'
        })
      );
    });

    test('should remove listeners correctly', () => {
      const listener = jest.fn();
      errorHandler.addErrorListener(listener);
      errorHandler.removeErrorListener(listener);

      errorHandler.reportError(ErrorCategory.SYSTEM, ErrorSeverity.HIGH, 'Test error');

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('Error Recovery', () => {
    test('should register and use recovery strategies', async () => {
      const recoveryStrategy = {
        canRecover: jest.fn(() => true),
        recover: jest.fn(() => Promise.resolve(true)),
        getRecoveryMessage: jest.fn(() => 'Recovery successful')
      };

      errorHandler.registerRecoveryStrategy(ErrorCategory.PHYSICS, recoveryStrategy);

      errorHandler.reportError(
        ErrorCategory.PHYSICS,
        ErrorSeverity.MEDIUM,
        'Recoverable physics error'
      );

      // Wait for recovery attempt
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(recoveryStrategy.canRecover).toHaveBeenCalled();
      expect(recoveryStrategy.recover).toHaveBeenCalled();

      const errors = errorHandler.getErrors();
      expect(errors[0].recovered).toBe(true);
    });

    test('should not attempt recovery for critical errors', async () => {
      const recoveryStrategy = {
        canRecover: jest.fn(() => true),
        recover: jest.fn(() => Promise.resolve(true)),
        getRecoveryMessage: jest.fn(() => 'Recovery successful')
      };

      errorHandler.registerRecoveryStrategy(ErrorCategory.SYSTEM, recoveryStrategy);

      errorHandler.reportError(
        ErrorCategory.SYSTEM,
        ErrorSeverity.CRITICAL,
        'Critical system error'
      );

      // Wait to ensure no recovery attempt
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(recoveryStrategy.canRecover).not.toHaveBeenCalled();
      expect(recoveryStrategy.recover).not.toHaveBeenCalled();
    });
  });

  describe('Error Management', () => {
    test('should clear specific errors', () => {
      const errorId1 = errorHandler.reportError(ErrorCategory.PHYSICS, ErrorSeverity.HIGH, 'Error 1');
      const errorId2 = errorHandler.reportError(ErrorCategory.RENDERING, ErrorSeverity.MEDIUM, 'Error 2');

      expect(errorHandler.getErrors()).toHaveLength(2);

      errorHandler.clearErrors(errorId1);
      const remainingErrors = errorHandler.getErrors();
      expect(remainingErrors).toHaveLength(1);
      expect(remainingErrors[0].message).toBe('Error 2');
    });

    test('should clear all errors', () => {
      errorHandler.reportError(ErrorCategory.PHYSICS, ErrorSeverity.HIGH, 'Error 1');
      errorHandler.reportError(ErrorCategory.RENDERING, ErrorSeverity.MEDIUM, 'Error 2');
      errorHandler.reportError(ErrorCategory.AI, ErrorSeverity.LOW, 'Error 3');

      expect(errorHandler.getErrors()).toHaveLength(3);

      errorHandler.clearErrors();
      expect(errorHandler.getErrors()).toHaveLength(0);
    });

    test('should limit the number of stored errors', () => {
      // Report more than the maximum number of errors
      for (let i = 0; i < 150; i++) {
        errorHandler.reportError(ErrorCategory.SYSTEM, ErrorSeverity.LOW, `Error ${i}`);
      }

      const errors = errorHandler.getErrors();
      expect(errors.length).toBeLessThanOrEqual(100); // Default max is 100
    });
  });

  describe('Global Error Handling', () => {
    test('should handle unhandled promise rejections', () => {
      const listener = jest.fn();
      errorHandler.addErrorListener(listener);

      // Simulate unhandled promise rejection
      const event = new Event('unhandledrejection') as any;
      event.reason = new Error('Unhandled promise rejection');
      window.dispatchEvent(event);

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          category: ErrorCategory.SYSTEM,
          severity: ErrorSeverity.HIGH,
          message: 'Unhandled promise rejection'
        })
      );
    });

    test('should handle JavaScript errors', () => {
      const listener = jest.fn();
      errorHandler.addErrorListener(listener);

      // Simulate JavaScript error
      const event = new ErrorEvent('error', {
        message: 'JavaScript error',
        filename: 'test.js',
        lineno: 10,
        colno: 5,
        error: new Error('Test error')
      });
      window.dispatchEvent(event);

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          category: ErrorCategory.SYSTEM,
          severity: ErrorSeverity.HIGH,
          message: 'JavaScript error'
        })
      );
    });
  });
});