import * as THREE from 'three';

export interface PostProcessingConfig {
  enableFXAA?: boolean;
  enableSSAO?: boolean;
  enableBloom?: boolean;
  bloomThreshold?: number;
  bloomStrength?: number;
  bloomRadius?: number;
  toneMappingExposure?: number;
}

export class PostProcessing {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private renderTarget: THREE.WebGLRenderTarget;
  private finalRenderTarget: THREE.WebGLRenderTarget;
  private config: Required<PostProcessingConfig>;
  private isEnabled: boolean = false;

  // Shader materials for post-processing effects
  private fxaaMaterial: THREE.ShaderMaterial;
  private bloomMaterial: THREE.ShaderMaterial;
  private compositeMaterial: THREE.ShaderMaterial;
  
  // Quad for full-screen effects
  private quad: THREE.Mesh;
  private quadCamera: THREE.OrthographicCamera;
  private quadScene: THREE.Scene;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    config: PostProcessingConfig = {}
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    
    this.config = {
      enableFXAA: config.enableFXAA ?? true,
      enableSSAO: config.enableSSAO ?? false,
      enableBloom: config.enableBloom ?? true,
      bloomThreshold: config.bloomThreshold ?? 0.8,
      bloomStrength: config.bloomStrength ?? 0.3,
      bloomRadius: config.bloomRadius ?? 0.4,
      toneMappingExposure: config.toneMappingExposure ?? 1.0
    };

    this.initializeRenderTargets();
    this.initializeShaders();
    this.initializeQuad();
  }

  private initializeRenderTargets(): void {
    const size = this.renderer.getSize(new THREE.Vector2());
    const pixelRatio = this.renderer.getPixelRatio();
    
    const width = size.width * pixelRatio;
    const height = size.height * pixelRatio;

    // Main render target
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      colorSpace: THREE.SRGBColorSpace
    });

    // Final composite target
    this.finalRenderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      colorSpace: THREE.SRGBColorSpace
    });
  }

  private initializeShaders(): void {
    // FXAA Shader
    this.fxaaMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        resolution: { value: new THREE.Vector2() }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        varying vec2 vUv;
        
        void main() {
          vec2 texelSize = 1.0 / resolution;
          
          // Sample neighboring pixels
          vec3 center = texture2D(tDiffuse, vUv).rgb;
          vec3 north = texture2D(tDiffuse, vUv + vec2(0.0, texelSize.y)).rgb;
          vec3 south = texture2D(tDiffuse, vUv - vec2(0.0, texelSize.y)).rgb;
          vec3 east = texture2D(tDiffuse, vUv + vec2(texelSize.x, 0.0)).rgb;
          vec3 west = texture2D(tDiffuse, vUv - vec2(texelSize.x, 0.0)).rgb;
          
          // Simple edge detection
          vec3 blur = (north + south + east + west) * 0.25;
          float edge = length(center - blur);
          
          // Apply anti-aliasing
          vec3 result = mix(center, blur, smoothstep(0.1, 0.3, edge));
          
          gl_FragColor = vec4(result, 1.0);
        }
      `
    });

    // Simple Bloom Shader
    this.bloomMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        threshold: { value: this.config.bloomThreshold },
        strength: { value: this.config.bloomStrength }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float threshold;
        uniform float strength;
        varying vec2 vUv;
        
        void main() {
          vec4 color = texture2D(tDiffuse, vUv);
          
          // Extract bright areas
          float brightness = dot(color.rgb, vec3(0.299, 0.587, 0.114));
          vec3 bloom = color.rgb * smoothstep(threshold - 0.1, threshold + 0.1, brightness);
          
          // Simple blur approximation
          vec2 texelSize = 1.0 / vec2(textureSize(tDiffuse, 0));
          bloom += texture2D(tDiffuse, vUv + vec2(texelSize.x, 0.0)).rgb * 0.2;
          bloom += texture2D(tDiffuse, vUv - vec2(texelSize.x, 0.0)).rgb * 0.2;
          bloom += texture2D(tDiffuse, vUv + vec2(0.0, texelSize.y)).rgb * 0.2;
          bloom += texture2D(tDiffuse, vUv - vec2(0.0, texelSize.y)).rgb * 0.2;
          bloom *= 0.25;
          
          gl_FragColor = vec4(color.rgb + bloom * strength, color.a);
        }
      `
    });

    // Composite Material (combines effects)
    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        exposure: { value: this.config.toneMappingExposure }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float exposure;
        varying vec2 vUv;
        
        // ACES tone mapping
        vec3 ACESFilm(vec3 x) {
          float a = 2.51;
          float b = 0.03;
          float c = 2.43;
          float d = 0.59;
          float e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }
        
        void main() {
          vec4 color = texture2D(tDiffuse, vUv);
          
          // Apply exposure
          color.rgb *= exposure;
          
          // Tone mapping
          color.rgb = ACESFilm(color.rgb);
          
          // Gamma correction
          color.rgb = pow(color.rgb, vec3(1.0 / 2.2));
          
          gl_FragColor = color;
        }
      `
    });
  }

  private initializeQuad(): void {
    // Create full-screen quad
    const geometry = new THREE.PlaneGeometry(2, 2);
    this.quad = new THREE.Mesh(geometry, this.fxaaMaterial);
    
    // Create orthographic camera for quad
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    
    // Create scene for quad
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
  }

  public enable(): void {
    this.isEnabled = true;
  }

  public disable(): void {
    this.isEnabled = false;
  }

  public render(): void {
    if (!this.isEnabled) {
      // Render directly to screen
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Render scene to render target
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(this.scene, this.camera);

    // Apply post-processing effects
    let currentTarget = this.renderTarget;

    // Apply bloom if enabled
    if (this.config.enableBloom) {
      this.quad.material = this.bloomMaterial;
      this.bloomMaterial.uniforms.tDiffuse.value = currentTarget.texture;
      this.bloomMaterial.uniforms.threshold.value = this.config.bloomThreshold;
      this.bloomMaterial.uniforms.strength.value = this.config.bloomStrength;
      
      this.renderer.setRenderTarget(this.finalRenderTarget);
      this.renderer.render(this.quadScene, this.quadCamera);
      currentTarget = this.finalRenderTarget;
    }

    // Apply FXAA if enabled
    if (this.config.enableFXAA) {
      this.quad.material = this.fxaaMaterial;
      this.fxaaMaterial.uniforms.tDiffuse.value = currentTarget.texture;
      const size = this.renderer.getSize(new THREE.Vector2());
      this.fxaaMaterial.uniforms.resolution.value.set(
        size.width * this.renderer.getPixelRatio(),
        size.height * this.renderer.getPixelRatio()
      );
      
      // Render to screen or intermediate target
      const nextTarget = currentTarget === this.renderTarget ? this.finalRenderTarget : null;
      this.renderer.setRenderTarget(nextTarget);
      this.renderer.render(this.quadScene, this.quadCamera);
      currentTarget = nextTarget || currentTarget;
    }

    // Final composite pass
    if (currentTarget !== null) {
      this.quad.material = this.compositeMaterial;
      this.compositeMaterial.uniforms.tDiffuse.value = currentTarget.texture;
      this.compositeMaterial.uniforms.exposure.value = this.config.toneMappingExposure;
      
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.quadScene, this.quadCamera);
    }
  }

  public resize(width: number, height: number): void {
    const pixelRatio = this.renderer.getPixelRatio();
    const renderWidth = width * pixelRatio;
    const renderHeight = height * pixelRatio;

    this.renderTarget.setSize(renderWidth, renderHeight);
    this.finalRenderTarget.setSize(renderWidth, renderHeight);
  }

  public setBloomThreshold(threshold: number): void {
    this.config.bloomThreshold = threshold;
  }

  public setBloomStrength(strength: number): void {
    this.config.bloomStrength = strength;
  }

  public setExposure(exposure: number): void {
    this.config.toneMappingExposure = exposure;
  }

  public dispose(): void {
    this.renderTarget?.dispose();
    this.finalRenderTarget?.dispose();
    this.fxaaMaterial?.dispose();
    this.bloomMaterial?.dispose();
    this.compositeMaterial?.dispose();
    this.quad?.geometry?.dispose();
  }
}