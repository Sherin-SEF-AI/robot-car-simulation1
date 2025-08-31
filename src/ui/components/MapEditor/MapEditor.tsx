import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { MapEditor, MapEditorConfig, MapEditorState } from '../../../environment/MapEditor';
import { EnvironmentConfig } from '../../../environment/types';
import './MapEditor.css';

interface MapEditorProps {
  onMapChange?: (config: EnvironmentConfig) => void;
  onClose?: () => void;
  initialConfig?: EnvironmentConfig;
}

export const MapEditorComponent: React.FC<MapEditorProps> = ({
  onMapChange,
  onClose,
  initialConfig
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const editorRef = useRef<MapEditor | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const animationIdRef = useRef<number | null>(null);

  const [editorState, setEditorState] = useState<MapEditorState>({
    mode: 'terrain',
    selectedTool: 'select',
    history: [],
    historyIndex: -1
  });

  const [editorConfig, setEditorConfig] = useState<MapEditorConfig>({
    gridSize: 1,
    snapToGrid: true,
    showGrid: true,
    maxTerrainSize: 100,
    maxObjects: 200
  });

  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [exportData, setExportData] = useState<string>('');
  const [importData, setImportData] = useState<string>('');

  // Initialize Three.js scene and map editor
  useEffect(() => {
    if (!canvasRef.current) return;

    // Create scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB); // Sky blue
    sceneRef.current = scene;

    // Create camera
    const camera = new THREE.PerspectiveCamera(
      75,
      canvasRef.current.clientWidth / canvasRef.current.clientHeight,
      0.1,
      1000
    );
    camera.position.set(0, 20, 20);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Create renderer
    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true
    });
    renderer.setSize(canvasRef.current.clientWidth, canvasRef.current.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    // Add basic lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 5);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);

    // Create map editor
    const editor = new MapEditor(scene, camera, renderer, editorConfig);
    editorRef.current = editor;

    // Import initial config if provided
    if (initialConfig) {
      editor.importMap(initialConfig);
    }

    // Start render loop
    const animate = () => {
      animationIdRef.current = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    // Handle window resize
    const handleResize = () => {
      if (canvasRef.current && camera && renderer) {
        const width = canvasRef.current.clientWidth;
        const height = canvasRef.current.clientHeight;
        
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
      
      if (editorRef.current) {
        editorRef.current.dispose();
      }
      
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
    };
  }, []);

  // Update editor state when editor changes
  useEffect(() => {
    if (editorRef.current) {
      const updateState = () => {
        setEditorState(editorRef.current!.getState());
      };
      
      // Poll for state changes (in a real implementation, you'd use events)
      const interval = setInterval(updateState, 100);
      return () => clearInterval(interval);
    }
  }, []);

  const handleModeChange = useCallback((mode: MapEditorState['mode']) => {
    if (editorRef.current) {
      editorRef.current.setMode(mode);
      setEditorState(prev => ({ ...prev, mode }));
    }
  }, []);

  const handleToolChange = useCallback((tool: string) => {
    if (editorRef.current) {
      editorRef.current.setTool(tool);
      setEditorState(prev => ({ ...prev, selectedTool: tool }));
    }
  }, []);

  const handleConfigChange = useCallback((newConfig: Partial<MapEditorConfig>) => {
    const updatedConfig = { ...editorConfig, ...newConfig };
    setEditorConfig(updatedConfig);
    
    if (editorRef.current) {
      editorRef.current.updateConfig(newConfig);
    }
  }, [editorConfig]);

  const handleExport = useCallback(() => {
    if (editorRef.current) {
      const config = editorRef.current.exportMap();
      const jsonData = JSON.stringify(config, null, 2);
      setExportData(jsonData);
      setShowExportDialog(true);
    }
  }, []);

  const handleImport = useCallback(() => {
    setShowImportDialog(true);
  }, []);

  const handleImportConfirm = useCallback(() => {
    try {
      const config = JSON.parse(importData) as EnvironmentConfig;
      if (editorRef.current) {
        editorRef.current.importMap(config);
        if (onMapChange) {
          onMapChange(config);
        }
      }
      setShowImportDialog(false);
      setImportData('');
    } catch (error) {
      alert('Invalid JSON format');
    }
  }, [importData, onMapChange]);

  const handleSave = useCallback(() => {
    if (editorRef.current && onMapChange) {
      const config = editorRef.current.exportMap();
      onMapChange(config);
    }
  }, [onMapChange]);

  const handleClear = useCallback(() => {
    if (editorRef.current && confirm('Are you sure you want to clear the entire map?')) {
      editorRef.current.clearMap();
    }
  }, []);

  const downloadMap = useCallback(() => {
    const blob = new Blob([exportData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'map.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [exportData]);

  const uploadMap = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setImportData(content);
        handleImportConfirm();
      };
      reader.readAsText(file);
    }
  }, [handleImportConfirm]);

  return (
    <div className="map-editor">
      <div className="map-editor-header">
        <h2>Map Editor</h2>
        <div className="map-editor-actions">
          <button onClick={handleSave} className="btn btn-primary">
            Save
          </button>
          <button onClick={handleExport} className="btn btn-secondary">
            Export
          </button>
          <button onClick={handleImport} className="btn btn-secondary">
            Import
          </button>
          <button onClick={handleClear} className="btn btn-danger">
            Clear
          </button>
          {onClose && (
            <button onClick={onClose} className="btn btn-secondary">
              Close
            </button>
          )}
        </div>
      </div>

      <div className="map-editor-content">
        <div className="map-editor-sidebar">
          {/* Mode Selection */}
          <div className="editor-section">
            <h3>Mode</h3>
            <div className="mode-buttons">
              {(['terrain', 'objects', 'roads', 'lighting'] as const).map(mode => (
                <button
                  key={mode}
                  className={`btn ${editorState.mode === mode ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => handleModeChange(mode)}
                >
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Tool Selection */}
          <div className="editor-section">
            <h3>Tools</h3>
            <div className="tool-buttons">
              {editorState.mode === 'terrain' && (
                <>
                  <button
                    className={`btn ${editorState.selectedTool === 'select' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleToolChange('select')}
                  >
                    Select
                  </button>
                  <button
                    className={`btn ${editorState.selectedTool === 'terrain_brush' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleToolChange('terrain_brush')}
                  >
                    Terrain Brush
                  </button>
                </>
              )}
              
              {editorState.mode === 'objects' && (
                <>
                  <button
                    className={`btn ${editorState.selectedTool === 'select' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleToolChange('select')}
                  >
                    Select
                  </button>
                  <button
                    className={`btn ${editorState.selectedTool === 'place_object' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleToolChange('place_object')}
                  >
                    Place Object
                  </button>
                </>
              )}
              
              {editorState.mode === 'roads' && (
                <>
                  <button
                    className={`btn ${editorState.selectedTool === 'select' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleToolChange('select')}
                  >
                    Select
                  </button>
                  <button
                    className={`btn ${editorState.selectedTool === 'create_road' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleToolChange('create_road')}
                  >
                    Create Road
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Settings */}
          <div className="editor-section">
            <h3>Settings</h3>
            <div className="setting-item">
              <label>
                <input
                  type="checkbox"
                  checked={editorConfig.showGrid}
                  onChange={(e) => handleConfigChange({ showGrid: e.target.checked })}
                />
                Show Grid
              </label>
            </div>
            <div className="setting-item">
              <label>
                <input
                  type="checkbox"
                  checked={editorConfig.snapToGrid}
                  onChange={(e) => handleConfigChange({ snapToGrid: e.target.checked })}
                />
                Snap to Grid
              </label>
            </div>
            <div className="setting-item">
              <label>
                Grid Size:
                <input
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.5"
                  value={editorConfig.gridSize}
                  onChange={(e) => handleConfigChange({ gridSize: parseFloat(e.target.value) })}
                />
                <span>{editorConfig.gridSize}m</span>
              </label>
            </div>
          </div>

          {/* File Operations */}
          <div className="editor-section">
            <h3>File Operations</h3>
            <div className="file-buttons">
              <input
                type="file"
                accept=".json"
                onChange={uploadMap}
                style={{ display: 'none' }}
                id="file-upload"
              />
              <label htmlFor="file-upload" className="btn btn-secondary">
                Load File
              </label>
            </div>
          </div>
        </div>

        <div className="map-editor-viewport">
          <canvas
            ref={canvasRef}
            className="map-editor-canvas"
          />
          
          <div className="viewport-controls">
            <div className="camera-controls">
              <span>Camera: WASD to move, Mouse to look</span>
            </div>
          </div>
        </div>
      </div>

      {/* Export Dialog */}
      {showExportDialog && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Export Map</h3>
              <button onClick={() => setShowExportDialog(false)}>×</button>
            </div>
            <div className="modal-content">
              <textarea
                value={exportData}
                readOnly
                rows={20}
                cols={80}
                className="export-textarea"
              />
            </div>
            <div className="modal-footer">
              <button onClick={downloadMap} className="btn btn-primary">
                Download
              </button>
              <button onClick={() => setShowExportDialog(false)} className="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Dialog */}
      {showImportDialog && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Import Map</h3>
              <button onClick={() => setShowImportDialog(false)}>×</button>
            </div>
            <div className="modal-content">
              <textarea
                value={importData}
                onChange={(e) => setImportData(e.target.value)}
                placeholder="Paste map JSON data here..."
                rows={20}
                cols={80}
                className="import-textarea"
              />
            </div>
            <div className="modal-footer">
              <button onClick={handleImportConfirm} className="btn btn-primary">
                Import
              </button>
              <button onClick={() => setShowImportDialog(false)} className="btn btn-secondary">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MapEditorComponent;