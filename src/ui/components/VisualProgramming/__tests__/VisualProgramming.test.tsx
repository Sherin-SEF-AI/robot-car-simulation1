import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { VisualProgramming } from '../VisualProgramming';
import { VisualProgram, GeneratedCode } from '../types';

// Mock the CSS import
jest.mock('../VisualProgramming.css', () => ({}));

// Mock the sub-components
jest.mock('../ProgrammingBlock', () => ({
  ProgrammingBlock: ({ block, onSelect, onMove, onDelete }: any) => (
    <div 
      data-testid={`block-${block.id}`}
      onClick={() => onSelect(block.id)}
    >
      <span>{block.name}</span>
      <button onClick={() => onDelete(block.id)}>Delete</button>
      <button onClick={() => onMove(block.id, { x: 100, y: 100 })}>Move</button>
    </div>
  )
}));

jest.mock('../BlockPalette', () => ({
  BlockPalette: ({ onBlockDragStart }: any) => (
    <div data-testid="block-palette">
      <div 
        draggable
        onDragStart={(e) => onBlockDragStart({ type: 'test_block', name: 'Test Block' }, e)}
      >
        Test Block
      </div>
    </div>
  )
}));

jest.mock('../ConnectionRenderer', () => ({
  ConnectionRenderer: ({ connections, previewConnection }: any) => (
    <div data-testid="connection-renderer">
      <span>Connections: {connections.length}</span>
      {previewConnection && <span>Preview active</span>}
    </div>
  )
}));

jest.mock('../BehaviorLibraryPanel', () => ({
  BehaviorLibraryPanel: ({ onLoadBehavior, onSaveBehavior }: any) => (
    <div data-testid="behavior-library">
      <button onClick={() => onLoadBehavior({ id: 'test', blocks: [], connections: [] })}>
        Load Test Behavior
      </button>
      <button onClick={() => onSaveBehavior('Test', 'Description', 'Category')}>
        Save Behavior
      </button>
    </div>
  )
}));

describe('VisualProgramming', () => {
  const mockOnProgramChange = jest.fn();
  const mockOnCodeGenerated = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderComponent = (props = {}) => {
    return render(
      <VisualProgramming
        onProgramChange={mockOnProgramChange}
        onCodeGenerated={mockOnCodeGenerated}
        {...props}
      />
    );
  };

  describe('initialization', () => {
    it('should render without crashing', () => {
      renderComponent();
      expect(screen.getByTestId('block-palette')).toBeInTheDocument();
    });

    it('should initialize with empty program', () => {
      renderComponent();
      expect(screen.getByText('Blocks: 0 | Connections: 0')).toBeInTheDocument();
    });

    it('should initialize with provided program', () => {
      const initialProgram: VisualProgram = {
        id: 'test_program',
        name: 'Test Program',
        description: 'Test',
        blocks: [
          {
            id: 'block1',
            type: 'test_block',
            category: 'action',
            name: 'Test Block',
            description: 'Test block',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      renderComponent({ initialProgram });
      expect(screen.getByText('Blocks: 1 | Connections: 0')).toBeInTheDocument();
      expect(screen.getByTestId('block-block1')).toBeInTheDocument();
    });
  });

  describe('toolbar functionality', () => {
    it('should toggle behavior library visibility', () => {
      renderComponent();
      
      const toggleButton = screen.getByText('Show Library');
      fireEvent.click(toggleButton);
      
      expect(screen.getByTestId('behavior-library')).toBeInTheDocument();
      expect(screen.getByText('Hide Library')).toBeInTheDocument();
    });

    it('should validate program', () => {
      // Mock window.alert
      const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
      
      renderComponent();
      
      const validateButton = screen.getByText('Validate');
      fireEvent.click(validateButton);
      
      expect(alertSpy).toHaveBeenCalledWith('Program is valid!');
      
      alertSpy.mockRestore();
    });

    it('should generate code', () => {
      renderComponent();
      
      const generateButton = screen.getByText('Generate Code');
      fireEvent.click(generateButton);
      
      expect(mockOnCodeGenerated).toHaveBeenCalled();
    });

    it('should clear canvas with confirmation', () => {
      // Mock window.confirm
      const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
      
      const initialProgram: VisualProgram = {
        id: 'test_program',
        name: 'Test Program',
        description: 'Test',
        blocks: [
          {
            id: 'block1',
            type: 'test_block',
            category: 'action',
            name: 'Test Block',
            description: 'Test block',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      renderComponent({ initialProgram });
      
      expect(screen.getByText('Blocks: 1 | Connections: 0')).toBeInTheDocument();
      
      const clearButton = screen.getByText('Clear Canvas');
      fireEvent.click(clearButton);
      
      expect(confirmSpy).toHaveBeenCalled();
      expect(screen.getByText('Blocks: 0 | Connections: 0')).toBeInTheDocument();
      
      confirmSpy.mockRestore();
    });
  });

  describe('block management', () => {
    it('should handle block selection', () => {
      const initialProgram: VisualProgram = {
        id: 'test_program',
        name: 'Test Program',
        description: 'Test',
        blocks: [
          {
            id: 'block1',
            type: 'test_block',
            category: 'action',
            name: 'Test Block',
            description: 'Test block',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      renderComponent({ initialProgram });
      
      const block = screen.getByTestId('block-block1');
      fireEvent.click(block);
      
      // Block selection is handled internally, we can't easily test the visual state
      // but we can verify the component doesn't crash
      expect(block).toBeInTheDocument();
    });

    it('should handle block deletion', async () => {
      const initialProgram: VisualProgram = {
        id: 'test_program',
        name: 'Test Program',
        description: 'Test',
        blocks: [
          {
            id: 'block1',
            type: 'test_block',
            category: 'action',
            name: 'Test Block',
            description: 'Test block',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      renderComponent({ initialProgram });
      
      expect(screen.getByText('Blocks: 1 | Connections: 0')).toBeInTheDocument();
      
      const deleteButton = screen.getByText('Delete');
      fireEvent.click(deleteButton);
      
      await waitFor(() => {
        expect(screen.getByText('Blocks: 0 | Connections: 0')).toBeInTheDocument();
      });
    });

    it('should handle block movement', async () => {
      const initialProgram: VisualProgram = {
        id: 'test_program',
        name: 'Test Program',
        description: 'Test',
        blocks: [
          {
            id: 'block1',
            type: 'test_block',
            category: 'action',
            name: 'Test Block',
            description: 'Test block',
            position: { x: 50, y: 50 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      renderComponent({ initialProgram });
      
      const moveButton = screen.getByText('Move');
      fireEvent.click(moveButton);
      
      // Movement is handled internally, verify component doesn't crash
      expect(screen.getByTestId('block-block1')).toBeInTheDocument();
    });
  });

  describe('behavior library integration', () => {
    it('should load behavior from library', async () => {
      renderComponent();
      
      // Show library
      const toggleButton = screen.getByText('Show Library');
      fireEvent.click(toggleButton);
      
      // Load behavior
      const loadButton = screen.getByText('Load Test Behavior');
      fireEvent.click(loadButton);
      
      // Library should be hidden after loading
      await waitFor(() => {
        expect(screen.queryByTestId('behavior-library')).not.toBeInTheDocument();
      });
    });

    it('should save behavior to library', () => {
      // Mock window.alert
      const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
      
      renderComponent();
      
      // Show library
      const toggleButton = screen.getByText('Show Library');
      fireEvent.click(toggleButton);
      
      // Save behavior
      const saveButton = screen.getByText('Save Behavior');
      fireEvent.click(saveButton);
      
      expect(alertSpy).toHaveBeenCalledWith('Behavior "Test" saved to library!');
      
      alertSpy.mockRestore();
    });
  });

  describe('canvas interactions', () => {
    it('should handle canvas drop events', () => {
      renderComponent();
      
      const canvas = document.querySelector('.visual-programming__canvas');
      expect(canvas).toBeInTheDocument();
      
      // Create a mock drop event
      const dropEvent = new Event('drop', {
        bubbles: true,
        cancelable: true
      }) as any;
      
      dropEvent.dataTransfer = {
        getData: jest.fn().mockReturnValue(JSON.stringify({
          type: 'test_block',
          category: 'action',
          name: 'Test Block',
          description: 'Test block',
          inputs: [],
          outputs: []
        }))
      };
      

      
      // Mock getBoundingClientRect
      Element.prototype.getBoundingClientRect = jest.fn(() => ({
        x: 0,
        y: 0,
        width: 800,
        height: 600,
        top: 0,
        left: 0,
        bottom: 600,
        right: 800,
        toJSON: () => {}
      }));
      
      fireEvent(canvas!, dropEvent);
      
      // Should create a new block
      expect(screen.getByText('Blocks: 1 | Connections: 0')).toBeInTheDocument();
    });

    it('should handle canvas mouse events', () => {
      renderComponent();
      
      const canvas = document.querySelector('.visual-programming__canvas');
      expect(canvas).toBeInTheDocument();
      
      // Test mouse down
      fireEvent.mouseDown(canvas!);
      
      // Test mouse move
      fireEvent.mouseMove(canvas!);
      
      // Test mouse up
      fireEvent.mouseUp(canvas!);
      
      // Component should not crash
      expect(canvas).toBeInTheDocument();
    });
  });

  describe('program change notifications', () => {
    it('should notify when program changes', async () => {
      const initialProgram: VisualProgram = {
        id: 'test_program',
        name: 'Test Program',
        description: 'Test',
        blocks: [
          {
            id: 'block1',
            type: 'test_block',
            category: 'action',
            name: 'Test Block',
            description: 'Test block',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      renderComponent({ initialProgram });
      
      // Delete a block to trigger program change
      const deleteButton = screen.getByText('Delete');
      fireEvent.click(deleteButton);
      
      await waitFor(() => {
        expect(mockOnProgramChange).toHaveBeenCalled();
      });
    });
  });

  describe('error handling', () => {
    it('should handle code generation errors gracefully', () => {
      // Mock window.alert
      const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
      
      // Create a program that will cause code generation to fail
      const invalidProgram: VisualProgram = {
        id: 'invalid_program',
        name: 'Invalid Program',
        description: 'Invalid program',
        blocks: [
          {
            id: 'block1',
            type: 'invalid_block_type',
            category: 'action',
            name: 'Invalid Block',
            description: 'Invalid block',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      renderComponent({ initialProgram: invalidProgram });
      
      const generateButton = screen.getByText('Generate Code');
      fireEvent.click(generateButton);
      
      expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('Code generation failed'));
      
      alertSpy.mockRestore();
    });
  });
});