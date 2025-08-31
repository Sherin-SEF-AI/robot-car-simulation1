import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MapEditorComponent } from '../MapEditor';
import { EnvironmentConfig } from '../../../../environment/types';
import * as THREE from 'three';

// Mock Three.js
jest.mock('three', () => ({
  ...jest.requireActual('three'),
  WebGLRenderer: jest.fn().mockImplementation(() => ({
    domElement: {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      clientWidth: 800,
      clientHeight: 600
    },
    setSize: jest.fn(),
    render: jest.fn(),
    dispose: jest.fn(),
    shadowMap: {
      enabled: false,
      type: 'PCFSoftShadowMap'
    }
  })),
  Scene: jest.fn().mockImplementation(() => ({
    add: jest.fn(),
    remove: jest.fn(),
    children: [],
    background: null
  })),
  PerspectiveCamera: jest.fn().mockImplementation(() => ({
    position: { set: jest.fn() },
    lookAt: jest.fn(),
    aspect: 1,
    updateProjectionMatrix: jest.fn()
  })),
  AmbientLight: jest.fn().mockImplementation(() => ({})),
  DirectionalLight: jest.fn().mockImplementation(() => ({
    position: { set: jest.fn() },
    castShadow: true,
    shadow: {
      mapSize: { width: 2048, height: 2048 }
    }
  })),
  Color: jest.fn(),
  Vector3: jest.fn().mockImplementation((x = 0, y = 0, z = 0) => ({ x, y, z, clone: jest.fn() })),
  Euler: jest.fn().mockImplementation(() => ({ x: 0, y: 0, z: 0 }))
}));

// Mock MapEditor
jest.mock('../../../../environment/MapEditor', () => ({
  MapEditor: jest.fn().mockImplementation(() => ({
    getState: jest.fn(() => ({
      mode: 'terrain',
      selectedTool: 'select',
      history: [],
      historyIndex: -1
    })),
    getConfig: jest.fn(() => ({
      gridSize: 1,
      snapToGrid: true,
      showGrid: true,
      maxTerrainSize: 100,
      maxObjects: 200
    })),
    setMode: jest.fn(),
    setTool: jest.fn(),
    updateConfig: jest.fn(),
    exportMap: jest.fn(() => ({
      preset: 'city',
      terrain: { type: 'flat', size: 100 },
      lighting: { ambientIntensity: 0.4, directionalIntensity: 0.8, directionalPosition: new THREE.Vector3(), shadows: true },
      objects: []
    })),
    importMap: jest.fn(),
    clearMap: jest.fn(),
    dispose: jest.fn()
  }))
}));

// Mock requestAnimationFrame
global.requestAnimationFrame = jest.fn((cb) => {
  setTimeout(cb, 16);
  return 1;
});

global.cancelAnimationFrame = jest.fn();

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

describe('MapEditorComponent', () => {
  const mockOnMapChange = jest.fn();
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render without crashing', () => {
    render(<MapEditorComponent />);
    
    expect(screen.getByText('Map Editor')).toBeInTheDocument();
    expect(screen.getByText('Mode')).toBeInTheDocument();
    expect(screen.getByText('Tools')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('should render with all mode buttons', () => {
    render(<MapEditorComponent />);
    
    expect(screen.getByText('Terrain')).toBeInTheDocument();
    expect(screen.getByText('Objects')).toBeInTheDocument();
    expect(screen.getByText('Roads')).toBeInTheDocument();
    expect(screen.getByText('Lighting')).toBeInTheDocument();
  });

  it('should render action buttons', () => {
    render(<MapEditorComponent onMapChange={mockOnMapChange} onClose={mockOnClose} />);
    
    expect(screen.getByText('Save')).toBeInTheDocument();
    expect(screen.getByText('Export')).toBeInTheDocument();
    expect(screen.getByText('Import')).toBeInTheDocument();
    expect(screen.getByText('Clear')).toBeInTheDocument();
    expect(screen.getByText('Close')).toBeInTheDocument();
  });

  it('should handle mode changes', () => {
    render(<MapEditorComponent />);
    
    const objectsButton = screen.getByText('Objects');
    fireEvent.click(objectsButton);
    
    // The button should be highlighted (have primary class)
    expect(objectsButton).toHaveClass('btn-primary');
  });

  it('should show terrain tools when in terrain mode', () => {
    render(<MapEditorComponent />);
    
    // Should show terrain-specific tools
    expect(screen.getByText('Select')).toBeInTheDocument();
    expect(screen.getByText('Terrain Brush')).toBeInTheDocument();
  });

  it('should show object tools when in objects mode', () => {
    render(<MapEditorComponent />);
    
    const objectsButton = screen.getByText('Objects');
    fireEvent.click(objectsButton);
    
    // Should show object-specific tools
    expect(screen.getByText('Select')).toBeInTheDocument();
    expect(screen.getByText('Place Object')).toBeInTheDocument();
  });

  it('should show road tools when in roads mode', () => {
    render(<MapEditorComponent />);
    
    const roadsButton = screen.getByText('Roads');
    fireEvent.click(roadsButton);
    
    // Should show road-specific tools
    expect(screen.getByText('Select')).toBeInTheDocument();
    expect(screen.getByText('Create Road')).toBeInTheDocument();
  });

  it('should handle settings changes', () => {
    render(<MapEditorComponent />);
    
    const showGridCheckbox = screen.getByLabelText('Show Grid');
    const snapToGridCheckbox = screen.getByLabelText('Snap to Grid');
    
    expect(showGridCheckbox).toBeChecked();
    expect(snapToGridCheckbox).toBeChecked();
    
    fireEvent.click(showGridCheckbox);
    expect(showGridCheckbox).not.toBeChecked();
    
    fireEvent.click(snapToGridCheckbox);
    expect(snapToGridCheckbox).not.toBeChecked();
  });

  it('should handle grid size changes', () => {
    render(<MapEditorComponent />);
    
    const gridSizeSlider = screen.getByDisplayValue('1');
    fireEvent.change(gridSizeSlider, { target: { value: '2' } });
    
    expect(screen.getByText('2m')).toBeInTheDocument();
  });

  it('should handle save action', () => {
    render(<MapEditorComponent onMapChange={mockOnMapChange} />);
    
    const saveButton = screen.getByText('Save');
    fireEvent.click(saveButton);
    
    expect(mockOnMapChange).toHaveBeenCalled();
  });

  it('should handle export action', () => {
    render(<MapEditorComponent />);
    
    const exportButton = screen.getByText('Export');
    fireEvent.click(exportButton);
    
    // Should show export dialog
    expect(screen.getByText('Export Map')).toBeInTheDocument();
    expect(screen.getByText('Download')).toBeInTheDocument();
  });

  it('should handle import action', () => {
    render(<MapEditorComponent />);
    
    const importButton = screen.getByText('Import');
    fireEvent.click(importButton);
    
    // Should show import dialog
    expect(screen.getByText('Import Map')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Paste map JSON data here...')).toBeInTheDocument();
  });

  it('should handle clear action with confirmation', () => {
    // Mock window.confirm
    const originalConfirm = window.confirm;
    window.confirm = jest.fn(() => true);
    
    render(<MapEditorComponent />);
    
    const clearButton = screen.getByText('Clear');
    fireEvent.click(clearButton);
    
    expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to clear the entire map?');
    
    // Restore original confirm
    window.confirm = originalConfirm;
  });

  it('should handle close action', () => {
    render(<MapEditorComponent onClose={mockOnClose} />);
    
    const closeButton = screen.getByText('Close');
    fireEvent.click(closeButton);
    
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should handle export dialog interactions', () => {
    render(<MapEditorComponent />);
    
    // Open export dialog
    const exportButton = screen.getByText('Export');
    fireEvent.click(exportButton);
    
    // Should show export data
    const exportTextarea = screen.getByDisplayValue(/"preset": "city"/);
    expect(exportTextarea).toBeInTheDocument();
    expect(exportTextarea).toHaveAttribute('readonly');
    
    // Test download button
    const downloadButton = screen.getByText('Download');
    fireEvent.click(downloadButton);
    
    expect(global.URL.createObjectURL).toHaveBeenCalled();
    
    // Test close button
    const closeButton = screen.getAllByText('Close')[1]; // Second close button (in modal)
    fireEvent.click(closeButton);
    
    expect(screen.queryByText('Export Map')).not.toBeInTheDocument();
  });

  it('should handle import dialog interactions', () => {
    render(<MapEditorComponent onMapChange={mockOnMapChange} />);
    
    // Open import dialog
    const importButton = screen.getByText('Import');
    fireEvent.click(importButton);
    
    const importTextarea = screen.getByPlaceholderText('Paste map JSON data here...');
    const testData = JSON.stringify({
      preset: 'city',
      terrain: { type: 'flat', size: 100 },
      lighting: { ambientIntensity: 0.4, directionalIntensity: 0.8, directionalPosition: { x: 0, y: 0, z: 0 }, shadows: true },
      objects: []
    });
    
    fireEvent.change(importTextarea, { target: { value: testData } });
    
    const importConfirmButton = screen.getByRole('button', { name: 'Import' });
    fireEvent.click(importConfirmButton);
    
    expect(mockOnMapChange).toHaveBeenCalled();
    expect(screen.queryByText('Import Map')).not.toBeInTheDocument();
  });

  it('should handle invalid JSON in import dialog', () => {
    // Mock alert
    const originalAlert = window.alert;
    window.alert = jest.fn();
    
    render(<MapEditorComponent />);
    
    // Open import dialog
    const importButton = screen.getByText('Import');
    fireEvent.click(importButton);
    
    const importTextarea = screen.getByPlaceholderText('Paste map JSON data here...');
    fireEvent.change(importTextarea, { target: { value: 'invalid json' } });
    
    const importConfirmButton = screen.getByRole('button', { name: 'Import' });
    fireEvent.click(importConfirmButton);
    
    expect(window.alert).toHaveBeenCalledWith('Invalid JSON format');
    
    // Restore original alert
    window.alert = originalAlert;
  });

  it('should handle file upload', () => {
    render(<MapEditorComponent onMapChange={mockOnMapChange} />);
    
    const fileInput = screen.getByLabelText('Load File');
    const testFile = new File(['{"test": "data"}'], 'test.json', { type: 'application/json' });
    
    // Mock FileReader
    const mockFileReader = {
      readAsText: jest.fn(),
      onload: null as any,
      result: '{"preset": "city", "terrain": {"type": "flat", "size": 100}, "lighting": {"ambientIntensity": 0.4, "directionalIntensity": 0.8, "directionalPosition": {"x": 0, "y": 0, "z": 0}, "shadows": true}, "objects": []}'
    };
    
    global.FileReader = jest.fn(() => mockFileReader) as any;
    
    fireEvent.change(fileInput, { target: { files: [testFile] } });
    
    expect(mockFileReader.readAsText).toHaveBeenCalledWith(testFile);
    
    // Simulate file load completion
    mockFileReader.onload({ target: { result: mockFileReader.result } });
    
    expect(mockOnMapChange).toHaveBeenCalled();
  });

  it('should render canvas element', () => {
    render(<MapEditorComponent />);
    
    const canvas = screen.getByRole('img'); // Canvas elements have img role by default
    expect(canvas).toBeInTheDocument();
    expect(canvas).toHaveClass('map-editor-canvas');
  });

  it('should show viewport controls', () => {
    render(<MapEditorComponent />);
    
    expect(screen.getByText('Camera: WASD to move, Mouse to look')).toBeInTheDocument();
  });

  it('should handle window resize', async () => {
    render(<MapEditorComponent />);
    
    // Trigger window resize
    fireEvent(window, new Event('resize'));
    
    // Should not throw errors
    await waitFor(() => {
      expect(true).toBe(true); // Just verify no errors occurred
    });
  });

  it('should initialize with provided config', () => {
    const initialConfig: EnvironmentConfig = {
      preset: 'racing_track',
      terrain: {
        type: 'track',
        size: 200,
        trackLayout: 'circuit'
      },
      lighting: {
        ambientIntensity: 0.3,
        directionalIntensity: 0.9,
        directionalPosition: new THREE.Vector3(5, 15, 10),
        shadows: true
      },
      objects: [
        {
          id: 'test-object',
          type: 'building',
          position: new THREE.Vector3(10, 0, 10),
          rotation: new THREE.Euler(),
          scale: new THREE.Vector3(1, 1, 1)
        }
      ]
    };
    
    render(<MapEditorComponent initialConfig={initialConfig} />);
    
    // Component should render without errors
    expect(screen.getByText('Map Editor')).toBeInTheDocument();
  });

  it('should cleanup on unmount', () => {
    const { unmount } = render(<MapEditorComponent />);
    
    unmount();
    
    expect(global.cancelAnimationFrame).toHaveBeenCalled();
  });
});