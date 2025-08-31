/**
 * Browser compatibility detection and handling utilities
 * Provides feature detection and fallbacks for cross-browser support
 */

export interface BrowserInfo {
  name: string;
  version: string;
  engine: string;
  platform: string;
  mobile: boolean;
}

export interface FeatureSupport {
  webgl: boolean;
  webgl2: boolean;
  webassembly: boolean;
  webworkers: boolean;
  indexeddb: boolean;
  localstorage: boolean;
  gamepad: boolean;
  fullscreen: boolean;
  pointerlock: boolean;
  deviceorientation: boolean;
  webrtc: boolean;
  serviceworker: boolean;
  offlineaudio: boolean;
  webxr: boolean;
}

export interface PerformanceCapabilities {
  maxTextureSize: number;
  maxVertexUniforms: number;
  maxFragmentUniforms: number;
  maxVaryingVectors: number;
  maxVertexAttribs: number;
  maxRenderBufferSize: number;
  maxCombinedTextureImageUnits: number;
  extensions: string[];
  hardwareAccelerated: boolean;
  memoryInfo?: {
    totalJSHeapSize: number;
    usedJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
}

export class BrowserCompatibility {
  private static instance: BrowserCompatibility;
  private browserInfo: BrowserInfo;
  private featureSupport: FeatureSupport;
  private performanceCapabilities: PerformanceCapabilities | null = null;

  private constructor() {
    this.browserInfo = this.detectBrowser();
    this.featureSupport = this.detectFeatures();
  }

  static getInstance(): BrowserCompatibility {
    if (!BrowserCompatibility.instance) {
      BrowserCompatibility.instance = new BrowserCompatibility();
    }
    return BrowserCompatibility.instance;
  }

  /**
   * Get browser information
   */
  getBrowserInfo(): BrowserInfo {
    return this.browserInfo;
  }

  /**
   * Get feature support information
   */
  getFeatureSupport(): FeatureSupport {
    return this.featureSupport;
  }

  /**
   * Get performance capabilities (requires WebGL context)
   */
  getPerformanceCapabilities(): PerformanceCapabilities | null {
    if (!this.performanceCapabilities && this.featureSupport.webgl) {
      this.performanceCapabilities = this.detectPerformanceCapabilities();
    }
    return this.performanceCapabilities;
  }

  /**
   * Check if the browser is supported for the simulation
   */
  isSupported(): { supported: boolean; issues: string[] } {
    const issues: string[] = [];

    if (!this.featureSupport.webgl) {
      issues.push('WebGL is not supported - 3D graphics will not work');
    }

    if (!this.featureSupport.webworkers) {
      issues.push('Web Workers are not supported - AI calculations may be slower');
    }

    if (!this.featureSupport.indexeddb && !this.featureSupport.localstorage) {
      issues.push('No storage support - settings and data cannot be saved');
    }

    // Check for minimum browser versions
    const minVersions = {
      chrome: 60,
      firefox: 55,
      safari: 12,
      edge: 79
    };

    const browserName = this.browserInfo.name.toLowerCase();
    const browserVersion = parseInt(this.browserInfo.version);

    if (minVersions[browserName] && browserVersion < minVersions[browserName]) {
      issues.push(`Browser version is too old - minimum ${browserName} ${minVersions[browserName]} required`);
    }

    return {
      supported: issues.length === 0,
      issues
    };
  }

  /**
   * Get recommended settings based on browser capabilities
   */
  getRecommendedSettings(): {
    graphics: {
      quality: 'low' | 'medium' | 'high';
      shadows: boolean;
      postProcessing: boolean;
      antiAliasing: boolean;
    };
    physics: {
      quality: 'low' | 'medium' | 'high';
      maxVehicles: number;
    };
    ai: {
      useWebWorkers: boolean;
      pathfindingComplexity: 'low' | 'medium' | 'high';
    };
  } {
    const capabilities = this.getPerformanceCapabilities();
    const isMobile = this.browserInfo.mobile;
    
    let graphicsQuality: 'low' | 'medium' | 'high' = 'medium';
    let physicsQuality: 'low' | 'medium' | 'high' = 'medium';
    let maxVehicles = 5;

    if (isMobile) {
      graphicsQuality = 'low';
      physicsQuality = 'low';
      maxVehicles = 2;
    } else if (capabilities) {
      // High-end desktop
      if (capabilities.maxTextureSize >= 4096 && capabilities.hardwareAccelerated) {
        graphicsQuality = 'high';
        physicsQuality = 'high';
        maxVehicles = 10;
      }
      // Low-end desktop
      else if (capabilities.maxTextureSize < 2048 || !capabilities.hardwareAccelerated) {
        graphicsQuality = 'low';
        physicsQuality = 'low';
        maxVehicles = 3;
      }
    }

    return {
      graphics: {
        quality: graphicsQuality,
        shadows: graphicsQuality !== 'low',
        postProcessing: graphicsQuality === 'high',
        antiAliasing: graphicsQuality !== 'low'
      },
      physics: {
        quality: physicsQuality,
        maxVehicles
      },
      ai: {
        useWebWorkers: this.featureSupport.webworkers,
        pathfindingComplexity: physicsQuality
      }
    };
  }

  /**
   * Apply browser-specific fixes and polyfills
   */
  applyCompatibilityFixes(): void {
    // Safari-specific fixes
    if (this.browserInfo.name.toLowerCase() === 'safari') {
      this.applySafariFixes();
    }

    // Firefox-specific fixes
    if (this.browserInfo.name.toLowerCase() === 'firefox') {
      this.applyFirefoxFixes();
    }

    // Edge-specific fixes
    if (this.browserInfo.name.toLowerCase() === 'edge') {
      this.applyEdgeFixes();
    }

    // Mobile-specific fixes
    if (this.browserInfo.mobile) {
      this.applyMobileFixes();
    }

    // Apply general polyfills
    this.applyPolyfills();
  }

  private detectBrowser(): BrowserInfo {
    const userAgent = navigator.userAgent;
    const platform = navigator.platform;
    
    let name = 'Unknown';
    let version = '0';
    let engine = 'Unknown';
    let mobile = false;

    // Detect mobile
    mobile = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);

    // Detect browser
    if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) {
      name = 'Chrome';
      version = userAgent.match(/Chrome\/(\d+)/)?.[1] || '0';
      engine = 'Blink';
    } else if (userAgent.includes('Firefox')) {
      name = 'Firefox';
      version = userAgent.match(/Firefox\/(\d+)/)?.[1] || '0';
      engine = 'Gecko';
    } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
      name = 'Safari';
      version = userAgent.match(/Version\/(\d+)/)?.[1] || '0';
      engine = 'WebKit';
    } else if (userAgent.includes('Edg')) {
      name = 'Edge';
      version = userAgent.match(/Edg\/(\d+)/)?.[1] || '0';
      engine = 'Blink';
    }

    return { name, version, engine, platform, mobile };
  }

  private detectFeatures(): FeatureSupport {
    return {
      webgl: this.hasWebGL(),
      webgl2: this.hasWebGL2(),
      webassembly: typeof WebAssembly === 'object',
      webworkers: typeof Worker !== 'undefined',
      indexeddb: 'indexedDB' in window,
      localstorage: this.hasLocalStorage(),
      gamepad: 'getGamepads' in navigator,
      fullscreen: 'requestFullscreen' in document.documentElement,
      pointerlock: 'requestPointerLock' in document.documentElement,
      deviceorientation: 'DeviceOrientationEvent' in window,
      webrtc: 'RTCPeerConnection' in window,
      serviceworker: 'serviceWorker' in navigator,
      offlineaudio: 'OfflineAudioContext' in window,
      webxr: 'xr' in navigator
    };
  }

  private detectPerformanceCapabilities(): PerformanceCapabilities {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    
    if (!gl) {
      return {
        maxTextureSize: 0,
        maxVertexUniforms: 0,
        maxFragmentUniforms: 0,
        maxVaryingVectors: 0,
        maxVertexAttribs: 0,
        maxRenderBufferSize: 0,
        maxCombinedTextureImageUnits: 0,
        extensions: [],
        hardwareAccelerated: false
      };
    }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : '';
    const hardwareAccelerated = !renderer.toLowerCase().includes('software');

    const extensions = gl.getSupportedExtensions() || [];

    const capabilities: PerformanceCapabilities = {
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      maxVertexUniforms: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS),
      maxFragmentUniforms: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),
      maxVaryingVectors: gl.getParameter(gl.MAX_VARYING_VECTORS),
      maxVertexAttribs: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
      maxRenderBufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      maxCombinedTextureImageUnits: gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
      extensions,
      hardwareAccelerated
    };

    // Add memory info if available
    if ('memory' in performance) {
      capabilities.memoryInfo = {
        totalJSHeapSize: (performance as any).memory.totalJSHeapSize,
        usedJSHeapSize: (performance as any).memory.usedJSHeapSize,
        jsHeapSizeLimit: (performance as any).memory.jsHeapSizeLimit
      };
    }

    return capabilities;
  }

  private hasWebGL(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return !!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
    } catch (e) {
      return false;
    }
  }

  private hasWebGL2(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return !!canvas.getContext('webgl2');
    } catch (e) {
      return false;
    }
  }

  private hasLocalStorage(): boolean {
    try {
      const test = 'test';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch (e) {
      return false;
    }
  }

  private applySafariFixes(): void {
    // Safari has issues with certain WebGL extensions
    console.log('Applying Safari-specific compatibility fixes');
    
    // Disable certain features that are problematic in Safari
    if (typeof window !== 'undefined') {
      (window as any).SAFARI_WEBGL_FIXES = true;
    }
  }

  private applyFirefoxFixes(): void {
    // Firefox-specific WebGL context handling
    console.log('Applying Firefox-specific compatibility fixes');
    
    if (typeof window !== 'undefined') {
      (window as any).FIREFOX_WEBGL_FIXES = true;
    }
  }

  private applyEdgeFixes(): void {
    // Edge-specific fixes
    console.log('Applying Edge-specific compatibility fixes');
    
    if (typeof window !== 'undefined') {
      (window as any).EDGE_WEBGL_FIXES = true;
    }
  }

  private applyMobileFixes(): void {
    // Mobile-specific optimizations
    console.log('Applying mobile-specific compatibility fixes');
    
    // Prevent zoom on double tap
    document.addEventListener('touchstart', (e) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    });

    // Prevent context menu on long press
    document.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    // Handle orientation changes
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 100);
    });
  }

  private applyPolyfills(): void {
    // RequestAnimationFrame polyfill
    if (!window.requestAnimationFrame) {
      window.requestAnimationFrame = (callback) => {
        return window.setTimeout(callback, 1000 / 60);
      };
    }

    // Performance.now polyfill
    if (!window.performance || !window.performance.now) {
      const startTime = Date.now();
      if (!window.performance) {
        (window as any).performance = {};
      }
      window.performance.now = () => Date.now() - startTime;
    }

    // Object.assign polyfill
    if (!Object.assign) {
      Object.assign = (target: any, ...sources: any[]) => {
        sources.forEach(source => {
          if (source) {
            Object.keys(source).forEach(key => {
              target[key] = source[key];
            });
          }
        });
        return target;
      };
    }
  }
}

// Export singleton instance
export const browserCompatibility = BrowserCompatibility.getInstance();