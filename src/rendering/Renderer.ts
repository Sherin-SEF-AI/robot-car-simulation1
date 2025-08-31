import * as THREE from 'three';

export interface RendererConfig {
  canvas?: HTMLCanvasElement;
  antialias?: boolean;
  alpha?: boolean;
  powerPreference?: 'default' | 'high-performance' | 'low-power';
  preserveDrawingBuffer?: boolean;
  logarithmicDepthBuffer?: boolean;
}

export interface RenderStats {
  fps: number;
  frameTime: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
}

export class Renderer {
  private renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private isInitialized: boolean = false;
  private contextLostHandler: () => void;
  private contextRestoredHandler: () => void;
  private stats: RenderStats;
  private lastFrameTime: number = 0;
  private frameCount: number = 0;
  private fpsUpdateTime: number = 0;

  constructor(config: RendererConfig = {}) {
    this.canvas = config.canvas || this.createCanvas();
    this.stats = this.initializeStats();
    
    // Create WebGL renderer with error handling
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: config.antialias ?? true,
        alpha: config.alpha ?? false,
        powerPreference: config.powerPreference ?? 'high-performance',
        preserveDrawingBuffer: config.preserveDrawingBuffer ?? false,
        logarithmicDepthBuffer: config.logarithmicDepthBuffer ?? false
      });
    } catch (error) {
      throw new Error(`Failed to create WebGL renderer: ${error}`);
    }

    // Set up context loss/restore handlers
    this.contextLostHandler = this.handleContextLost.bind(this);
    this.contextRestoredHandler = this.handleContextRestored.bind(this);
    
    this.canvas.addEventListener('webglcontextlost', this.contextLostHandler);
    this.canvas.addEventListener('webglcontextrestored', this.contextRestoredHandler);
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // Configure renderer settings
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.0;

      // Enable extensions if available
      const gl = this.renderer.getContext();
      if (gl.getExtension('EXT_texture_filter_anisotropic')) {
        console.log('Anisotropic filtering enabled');
      }

      this.isInitialized = true;
      console.log('Renderer initialized successfully');
    } catch (error) {
      throw new Error(`Failed to initialize renderer: ${error}`);
    }
  }

  public render(scene: THREE.Scene, camera: THREE.Camera): void {
    if (!this.isInitialized) {
      throw new Error('Renderer not initialized');
    }

    const startTime = performance.now();
    
    try {
      this.renderer.render(scene, camera);
      this.updateStats(startTime);
    } catch (error) {
      console.error('Render error:', error);
      // Attempt to recover from render errors
      this.handleRenderError(error);
    }
  }

  public resize(width: number, height: number): void {
    if (!this.isInitialized) {
      return;
    }

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }

  public getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public getStats(): RenderStats {
    return { ...this.stats };
  }

  public dispose(): void {
    if (this.canvas) {
      this.canvas.removeEventListener('webglcontextlost', this.contextLostHandler);
      this.canvas.removeEventListener('webglcontextrestored', this.contextRestoredHandler);
    }

    if (this.renderer) {
      this.renderer.dispose();
    }

    this.isInitialized = false;
  }

  private createCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    return canvas;
  }

  private initializeStats(): RenderStats {
    return {
      fps: 0,
      frameTime: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
      programs: 0
    };
  }

  private updateStats(startTime: number): void {
    const endTime = performance.now();
    this.stats.frameTime = endTime - startTime;
    this.frameCount++;

    // Update FPS every second
    if (endTime - this.fpsUpdateTime >= 1000) {
      this.stats.fps = Math.round((this.frameCount * 1000) / (endTime - this.fpsUpdateTime));
      this.frameCount = 0;
      this.fpsUpdateTime = endTime;
    }

    // Update renderer info
    const info = this.renderer.info;
    this.stats.drawCalls = info.render.calls;
    this.stats.triangles = info.render.triangles;
    this.stats.geometries = info.memory.geometries;
    this.stats.textures = info.memory.textures;
    this.stats.programs = info.programs?.length || 0;
  }

  private handleContextLost(event: Event): void {
    event.preventDefault();
    console.warn('WebGL context lost');
    this.isInitialized = false;
  }

  private handleContextRestored(): void {
    console.log('WebGL context restored, reinitializing...');
    this.initialize().catch(error => {
      console.error('Failed to restore WebGL context:', error);
    });
  }

  private handleRenderError(error: any): void {
    console.error('Render error occurred:', error);
    
    // Check if context is lost
    const gl = this.renderer.getContext();
    if (gl.isContextLost()) {
      console.log('Context lost detected, waiting for restore...');
      return;
    }

    // Try to clear any problematic state
    try {
      this.renderer.clear();
    } catch (clearError) {
      console.error('Failed to clear renderer:', clearError);
    }
  }
}