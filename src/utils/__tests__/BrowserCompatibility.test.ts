/**
 * Test suite for the BrowserCompatibility system
 */

import { BrowserCompatibility, browserCompatibility } from '../BrowserCompatibility';

// Mock navigator and other browser APIs
const mockNavigator = {
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
  platform: 'Win32'
};

const mockCanvas = {
  getContext: jest.fn(() => ({
    getParameter: jest.fn((param) => {
      switch (param) {
        case 'MAX_TEXTURE_SIZE': return 4096;
        case 'MAX_VERTEX_UNIFORM_VECTORS': return 256;
        case 'MAX_FRAGMENT_UNIFORM_VECTORS': return 256;
        case 'MAX_VARYING_VECTORS': return 30;
        case 'MAX_VERTEX_ATTRIBS': return 16;
        case 'MAX_RENDERBUFFER_SIZE': return 4096;
        case 'MAX_COMBINED_TEXTURE_IMAGE_UNITS': return 32;
        default: return 0;
      }
    }),
    getSupportedExtensions: jest.fn(() => ['WEBGL_debug_renderer_info', 'OES_texture_float']),
    getExtension: jest.fn(() => ({ UNMASKED_RENDERER_WEBGL: 'NVIDIA GeForce GTX 1060' }))
  }))
};

// Mock DOM methods
Object.defineProperty(document, 'createElement', {
  value: jest.fn(() => mockCanvas)
});

Object.defineProperty(navigator, 'userAgent', {
  value: mockNavigator.userAgent,
  configurable: true
});

Object.defineProperty(navigator, 'platform', {
  value: mockNavigator.platform,
  configurable: true
});

describe('BrowserCompatibility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Browser Detection', () => {
    test('should detect Chrome browser correctly', () => {
      const browserInfo = browserCompatibility.getBrowserInfo();
      
      expect(browserInfo.name).toBe('Chrome');
      expect(browserInfo.engine).toBe('Blink');
      expect(browserInfo.mobile).toBe(false);
      expect(parseInt(browserInfo.version)).toBeGreaterThan(0);
    });

    test('should detect Firefox browser correctly', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0',
        configurable: true
      });

      const compatibility = BrowserCompatibility.getInstance();
      const browserInfo = compatibility.getBrowserInfo();
      
      expect(browserInfo.name).toBe('Firefox');
      expect(browserInfo.engine).toBe('Gecko');
      expect(browserInfo.version).toBe('89');
    });

    test('should detect Safari browser correctly', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15',
        configurable: true
      });

      const compatibility = BrowserCompatibility.getInstance();
      const browserInfo = compatibility.getBrowserInfo();
      
      expect(browserInfo.name).toBe('Safari');
      expect(browserInfo.engine).toBe('WebKit');
      expect(browserInfo.version).toBe('14');
    });

    test('should detect mobile browsers', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Mobile/15E148 Safari/604.1',
        configurable: true
      });

      const compatibility = BrowserCompatibility.getInstance();
      const browserInfo = compatibility.getBrowserInfo();
      
      expect(browserInfo.mobile).toBe(true);
    });
  });

  describe('Feature Detection', () => {
    test('should detect WebGL support', () => {
      const featureSupport = browserCompatibility.getFeatureSupport();
      
      expect(featureSupport.webgl).toBe(true);
    });

    test('should detect Web Workers support', () => {
      const featureSupport = browserCompatibility.getFeatureSupport();
      
      expect(featureSupport.webworkers).toBe(true);
    });

    test('should detect IndexedDB support', () => {
      const featureSupport = browserCompatibility.getFeatureSupport();
      
      expect(featureSupport.indexeddb).toBe(true);
    });

    test('should handle missing WebGL gracefully', () => {
      mockCanvas.getContext.mockReturnValue(null);
      
      const compatibility = BrowserCompatibility.getInstance();
      const featureSupport = compatibility.getFeatureSupport();
      
      expect(featureSupport.webgl).toBe(false);
    });
  });

  describe('Performance Capabilities', () => {
    test('should detect WebGL performance capabilities', () => {
      const capabilities = browserCompatibility.getPerformanceCapabilities();
      
      expect(capabilities).toBeDefined();
      expect(capabilities!.maxTextureSize).toBe(4096);
      expect(capabilities!.maxVertexUniforms).toBe(256);
      expect(capabilities!.extensions).toContain('WEBGL_debug_renderer_info');
      expect(capabilities!.hardwareAccelerated).toBe(true);
    });

    test('should handle WebGL context creation failure', () => {
      mockCanvas.getContext.mockReturnValue(null);
      
      const compatibility = BrowserCompatibility.getInstance();
      const capabilities = compatibility.getPerformanceCapabilities();
      
      expect(capabilities!.maxTextureSize).toBe(0);
      expect(capabilities!.hardwareAccelerated).toBe(false);
    });
  });

  describe('Browser Support Check', () => {
    test('should report supported browsers as supported', () => {
      const support = browserCompatibility.isSupported();
      
      expect(support.supported).toBe(true);
      expect(support.issues).toHaveLength(0);
    });

    test('should report unsupported browsers with issues', () => {
      // Mock an old browser
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/50.0.2661.102 Safari/537.36',
        configurable: true
      });

      const compatibility = BrowserCompatibility.getInstance();
      const support = compatibility.isSupported();
      
      expect(support.supported).toBe(false);
      expect(support.issues.length).toBeGreaterThan(0);
      expect(support.issues[0]).toContain('Browser version is too old');
    });

    test('should report missing WebGL as unsupported', () => {
      mockCanvas.getContext.mockReturnValue(null);
      
      const compatibility = BrowserCompatibility.getInstance();
      const support = compatibility.isSupported();
      
      expect(support.supported).toBe(false);
      expect(support.issues).toContain('WebGL is not supported - 3D graphics will not work');
    });
  });

  describe('Recommended Settings', () => {
    test('should provide high quality settings for capable browsers', () => {
      const settings = browserCompatibility.getRecommendedSettings();
      
      expect(settings.graphics.quality).toBe('high');
      expect(settings.graphics.shadows).toBe(true);
      expect(settings.graphics.postProcessing).toBe(true);
      expect(settings.physics.maxVehicles).toBe(10);
    });

    test('should provide low quality settings for mobile browsers', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Mobile/15E148 Safari/604.1',
        configurable: true
      });

      const compatibility = BrowserCompatibility.getInstance();
      const settings = compatibility.getRecommendedSettings();
      
      expect(settings.graphics.quality).toBe('low');
      expect(settings.graphics.shadows).toBe(false);
      expect(settings.graphics.postProcessing).toBe(false);
      expect(settings.physics.maxVehicles).toBe(2);
    });

    test('should adjust settings based on WebGL capabilities', () => {
      // Mock low-end graphics
      mockCanvas.getContext.mockReturnValue({
        getParameter: jest.fn((param) => {
          switch (param) {
            case 'MAX_TEXTURE_SIZE': return 1024; // Low texture size
            default: return 0;
          }
        }),
        getSupportedExtensions: jest.fn(() => []),
        getExtension: jest.fn(() => ({ UNMASKED_RENDERER_WEBGL: 'Software Renderer' }))
      });

      const compatibility = BrowserCompatibility.getInstance();
      const settings = compatibility.getRecommendedSettings();
      
      expect(settings.graphics.quality).toBe('low');
      expect(settings.physics.maxVehicles).toBe(3);
    });
  });

  describe('Compatibility Fixes', () => {
    test('should apply compatibility fixes without errors', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      browserCompatibility.applyCompatibilityFixes();
      
      // Should not throw any errors
      expect(consoleSpy).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });

    test('should apply Safari-specific fixes', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15',
        configurable: true
      });

      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      const compatibility = BrowserCompatibility.getInstance();
      
      compatibility.applyCompatibilityFixes();
      
      expect(consoleSpy).toHaveBeenCalledWith('Applying Safari-specific compatibility fixes');
      expect((window as any).SAFARI_WEBGL_FIXES).toBe(true);
      
      consoleSpy.mockRestore();
    });

    test('should apply mobile-specific fixes', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Mobile/15E148 Safari/604.1',
        configurable: true
      });

      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      const compatibility = BrowserCompatibility.getInstance();
      
      compatibility.applyCompatibilityFixes();
      
      expect(consoleSpy).toHaveBeenCalledWith('Applying mobile-specific compatibility fixes');
      
      consoleSpy.mockRestore();
    });
  });

  describe('Singleton Pattern', () => {
    test('should return the same instance', () => {
      const instance1 = BrowserCompatibility.getInstance();
      const instance2 = BrowserCompatibility.getInstance();
      
      expect(instance1).toBe(instance2);
    });
  });
});