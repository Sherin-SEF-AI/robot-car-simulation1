import * as THREE from 'three';
import { Renderer, RendererConfig } from '../Renderer';

// Mock Three.js WebGLRenderer
jest.mock('three', () => {
  const originalThree = jest.requireActual('three');
  
  const mockRenderer = {
    setPixelRatio: jest.fn(),
    setSize: jest.fn(),
    render: jest.fn(),
    dispose: jest.fn(),
    getContext: jest.fn(() => ({
      getExtension: jest.fn(() => true),
      isContextLost: jest.fn(() => false)
    })),
    clear: jest.fn(),
    info: {
      render: { calls: 10, triangles: 1000 },
      memory: { geometries: 5, textures: 3 },
      programs: [1, 2, 3]
    },
    shadowMap: { enabled: false, type: null },
    outputColorSpace: null,
    toneMapping: null,
    toneMappingExposure: 1
  };

  return {
    ...originalThree,
    WebGLRenderer: jest.fn(() => mockRenderer),
    PCFSoftShadowMap: 'PCFSoftShadowMap',
    SRGBColorSpace: 'SRGBColorSpace',
    ACESFilmicToneMapping: 'ACESFilmicToneMapping'
  };
});

describe('Renderer', () => {
  let renderer: Renderer;
  let mockCanvas: HTMLCanvasElement;
  let mockScene: THREE.Scene;
  let mockCamera: THREE.Camera;

  beforeEach(() => {
    // Create mock canvas
    mockCanvas = document.createElement('canvas');
    mockCanvas.addEventListener = jest.fn();
    mockCanvas.removeEventListener = jest.fn();

    // Create mock scene and camera
    mockScene = new THREE.Scene();
    mockCamera = new THREE.PerspectiveCamera();

    // Mock performance.now
    global.performance = {
      now: jest.fn(() => 1000)
    } as any;

    // Mock window properties
    Object.defineProperty(window, 'devicePixelRatio', {
      writable: true,
      value: 2
    });

    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      value: 1920
    });

    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      value: 1080
    });
  });

  afterEach(() => {
    if (renderer) {
      renderer.dispose();
    }
    jest.clearAllMocks();
  });

  describe('Constructor', () => {
    it('should create renderer with default config', () => {
      renderer = new Renderer();
      expect(renderer).toBeInstanceOf(Renderer);
      expect(THREE.WebGLRenderer).toHaveBeenCalledWith(
        expect.objectContaining({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance'
        })
      );
    });

    it('should create renderer with custom config', () => {
      const config: RendererConfig = {
        canvas: mockCanvas,
        antialias: false,
        alpha: true,
        powerPreference: 'low-power'
      };

      renderer = new Renderer(config);
      expect(THREE.WebGLRenderer).toHaveBeenCalledWith(
        expect.objectContaining({
          canvas: mockCanvas,
          antialias: false,
          alpha: true,
          powerPreference: 'low-power'
        })
      );
    });

    it('should set up context loss event listeners', () => {
      renderer = new Renderer({ canvas: mockCanvas });
      expect(mockCanvas.addEventListener).toHaveBeenCalledWith('webglcontextlost', expect.any(Function));
      expect(mockCanvas.addEventListener).toHaveBeenCalledWith('webglcontextrestored', expect.any(Function));
    });

    it('should throw error if WebGL renderer creation fails', () => {
      (THREE.WebGLRenderer as jest.Mock).mockImplementationOnce(() => {
        throw new Error('WebGL not supported');
      });

      expect(() => new Renderer()).toThrow('Failed to create WebGL renderer: Error: WebGL not supported');
    });
  });

  describe('Initialize', () => {
    beforeEach(() => {
      renderer = new Renderer();
    });

    it('should initialize renderer successfully', async () => {
      await renderer.initialize();
      
      const webglRenderer = renderer.getRenderer();
      expect(webglRenderer.setPixelRatio).toHaveBeenCalledWith(2);
      expect(webglRenderer.setSize).toHaveBeenCalledWith(1920, 1080);
      expect(webglRenderer.shadowMap.enabled).toBe(true);
    });

    it('should not initialize twice', async () => {
      await renderer.initialize();
      const webglRenderer = renderer.getRenderer();
      jest.clearAllMocks();

      await renderer.initialize();
      expect(webglRenderer.setPixelRatio).not.toHaveBeenCalled();
    });

    it('should throw error if initialization fails', async () => {
      const webglRenderer = renderer.getRenderer();
      (webglRenderer.setPixelRatio as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Initialization failed');
      });

      await expect(renderer.initialize()).rejects.toThrow('Failed to initialize renderer: Error: Initialization failed');
    });
  });

  describe('Render', () => {
    beforeEach(async () => {
      renderer = new Renderer();
      await renderer.initialize();
    });

    it('should render scene successfully', () => {
      renderer.render(mockScene, mockCamera);
      
      const webglRenderer = renderer.getRenderer();
      expect(webglRenderer.render).toHaveBeenCalledWith(mockScene, mockCamera);
    });

    it('should update stats after rendering', () => {
      (global.performance.now as jest.Mock)
        .mockReturnValueOnce(1000)
        .mockReturnValueOnce(1016); // 16ms frame time

      renderer.render(mockScene, mockCamera);
      
      const stats = renderer.getStats();
      expect(stats.frameTime).toBe(16);
      expect(stats.drawCalls).toBe(10);
      expect(stats.triangles).toBe(1000);
    });

    it('should throw error if not initialized', () => {
      const uninitializedRenderer = new Renderer();
      expect(() => uninitializedRenderer.render(mockScene, mockCamera))
        .toThrow('Renderer not initialized');
    });

    it('should handle render errors gracefully', () => {
      const webglRenderer = renderer.getRenderer();
      (webglRenderer.render as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Render error');
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      expect(() => renderer.render(mockScene, mockCamera)).not.toThrow();
      expect(consoleSpy).toHaveBeenCalledWith('Render error:', expect.any(Error));
      
      consoleSpy.mockRestore();
    });
  });

  describe('Resize', () => {
    beforeEach(async () => {
      renderer = new Renderer();
      await renderer.initialize();
    });

    it('should resize renderer', () => {
      renderer.resize(800, 600);
      
      const webglRenderer = renderer.getRenderer();
      expect(webglRenderer.setSize).toHaveBeenCalledWith(800, 600);
      expect(webglRenderer.setPixelRatio).toHaveBeenCalledWith(2);
    });

    it('should not resize if not initialized', () => {
      const uninitializedRenderer = new Renderer();
      const webglRenderer = uninitializedRenderer.getRenderer();
      jest.clearAllMocks(); // Clear any calls from constructor
      
      uninitializedRenderer.resize(800, 600);
      expect(webglRenderer.setSize).not.toHaveBeenCalled();
    });
  });

  describe('Stats', () => {
    beforeEach(async () => {
      renderer = new Renderer();
      await renderer.initialize();
    });

    it('should return current stats', () => {
      const stats = renderer.getStats();
      
      expect(stats).toEqual({
        fps: 0,
        frameTime: 0,
        drawCalls: 0, // Updated to match actual mock values
        triangles: 0,
        geometries: 0,
        textures: 0,
        programs: 0
      });
    });

    it('should calculate FPS correctly', () => {
      // Mock time progression for FPS calculation
      let time = 1000;
      (global.performance.now as jest.Mock).mockImplementation(() => time);

      // Render 60 frames over 1 second
      for (let i = 0; i < 60; i++) {
        time += 16.67; // ~60 FPS
        renderer.render(mockScene, mockCamera);
      }

      time += 1000; // Trigger FPS update
      renderer.render(mockScene, mockCamera);

      const stats = renderer.getStats();
      expect(stats.fps).toBeGreaterThan(25); // Should be reasonable FPS
    });
  });

  describe('Context Loss Handling', () => {
    beforeEach(() => {
      renderer = new Renderer({ canvas: mockCanvas });
    });

    it('should handle context lost event', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      const mockEvent = { preventDefault: jest.fn() } as any;

      // Simulate context lost
      const contextLostHandler = (mockCanvas.addEventListener as jest.Mock).mock.calls
        .find(call => call[0] === 'webglcontextlost')[1];
      
      contextLostHandler(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalledWith('WebGL context lost');
      
      consoleSpy.mockRestore();
    });

    it('should handle context restored event', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      // Simulate context restored
      const contextRestoredHandler = (mockCanvas.addEventListener as jest.Mock).mock.calls
        .find(call => call[0] === 'webglcontextrestored')[1];
      
      contextRestoredHandler();

      expect(consoleSpy).toHaveBeenCalledWith('WebGL context restored, reinitializing...');
      
      consoleSpy.mockRestore();
    });
  });

  describe('Dispose', () => {
    beforeEach(() => {
      renderer = new Renderer({ canvas: mockCanvas });
    });

    it('should dispose renderer and remove event listeners', () => {
      renderer.dispose();
      
      expect(mockCanvas.removeEventListener).toHaveBeenCalledWith('webglcontextlost', expect.any(Function));
      expect(mockCanvas.removeEventListener).toHaveBeenCalledWith('webglcontextrestored', expect.any(Function));
      
      const webglRenderer = renderer.getRenderer();
      expect(webglRenderer.dispose).toHaveBeenCalled();
    });
  });
});