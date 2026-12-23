/**
 * A small linear-light finishing pass. Scene textures, fog and light stay in
 * world space; only short-range contact occlusion and highlight diffusion are
 * evaluated here. Keeping ACES/sRGB at the end avoids a second tone map.
 */
export function createCinema(THREE, renderer, initialCamera, {mobile = false} = {}) {
  let quality = 'auto', disposed = false;
  const hasDepth = Boolean(renderer.capabilities.isWebGL2);
  if (!hasDepth) {
    return {
      render(scene, camera) { if (!disposed) renderer.render(scene, camera); },
      resize() {},
      setQuality(value) { quality = value; },
      dispose() { disposed = true; }
    };
  }

  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
    generateMipmaps: false,
    colorSpace: THREE.LinearSRGBColorSpace
  });
  target.texture.name = 'Snowlight linear scene';
  target.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  target.depthTexture.format = THREE.DepthFormat;
  target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.NearestFilter;
  // WebGL2 resolves both the colour and depth attachments before sampling.
  // High quality uses two samples; auto reserves that cost for geometric detail.
  target.samples = 0;

  const uniforms = {
    sceneColor: {value: target.texture},
    sceneDepth: {value: target.depthTexture},
    inverseProjection: {value: new THREE.Matrix4()},
    resolution: {value: new THREE.Vector2(1, 1)},
    projectionScale: {value: 1},
    aspect: {value: 1},
    sampleCount: {value: mobile ? 4 : 8},
    occlusionStrength: {value: mobile ? 1.1 : 1.25},
    bloomStrength: {value: mobile ? .055 : .085},
    bloomThreshold: {value: hdr ? 1.15 : .82},
    toneMappingExposure: {value: renderer.toneMappingExposure}
  };
  const material = new THREE.ShaderMaterial({
    name: 'Snowlight contact light and filmic output',
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
    uniforms,
    vertexShader: `
      varying vec2 screenUV;
      void main() {
        screenUV = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform sampler2D sceneColor;
      uniform sampler2D sceneDepth;
      uniform mat4 inverseProjection;
      uniform vec2 resolution;
      uniform float projectionScale;
      uniform float aspect;
      uniform float sampleCount;
      uniform float occlusionStrength;
      uniform float bloomStrength;
      uniform float bloomThreshold;
      varying vec2 screenUV;
      ${THREE.ShaderChunk.tonemapping_pars_fragment}

      vec3 viewPosition(vec2 uv, float depth) {
        vec4 p = inverseProjection * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        return p.xyz / p.w;
      }

      float contactLight(vec2 uv, float depth) {
        // The sky and very distant fog must remain clean, with no screen halo.
        if (depth >= .999999) return 1.0;
        vec3 p = viewPosition(uv, depth);
        if (-p.z > 42.0) return 1.0;
        vec3 normal = normalize(cross(dFdx(p), dFdy(p)));
        if (dot(normal, -p) < 0.0) normal = -normal;
        const float radius = .52;
        float radiusUV = radius * projectionScale / max(-p.z, .2) * .5;
        // Limit near-camera coverage rather than borrowing distant foreground.
        radiusUV = min(radiusUV, .105);
        vec2 correctedRadius = vec2(radiusUV / aspect, radiusUV);
        float occlusion = 0.0;
        float weight = 0.0;
        // A fixed, symmetric disk is stable when the camera or a resident moves.
        for (int i = 0; i < 8; i++) {
          if (float(i) >= sampleCount) break;
          float angle = (float(i) + .125) * 6.28318530718 / sampleCount;
          float ring = mix(.42, 1.0, mod(float(i), 2.0));
          vec2 qUV = uv + vec2(cos(angle), sin(angle)) * correctedRadius * ring;
          if (qUV.x <= 0.0 || qUV.x >= 1.0 || qUV.y <= 0.0 || qUV.y >= 1.0) continue;
          float qDepth = texture2D(sceneDepth, qUV).x;
          if (qDepth >= .999999) continue;
          vec3 delta = viewPosition(qUV, qDepth) - p;
          float distanceToSample = length(delta);
          // The 3D distance test rejects unrelated silhouettes/backgrounds.
          float range = 1.0 - smoothstep(radius * .25, radius, distanceToSample);
          float hemisphere = max(dot(normal, delta / max(distanceToSample, .001)) - .075, 0.0);
          occlusion += hemisphere * range * smoothstep(.012, .04, distanceToSample);
          weight += 1.0;
        }
        float fade = 1.0 - smoothstep(24.0, 42.0, -p.z);
        return clamp(1.0 - occlusion / max(weight, 1.0) * occlusionStrength * fade, .58, 1.0);
      }

      vec3 highlight(vec2 uv) {
        vec3 color = texture2D(sceneColor, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
        float brightness = dot(color, vec3(.2126, .7152, .0722));
        float knee = smoothstep(bloomThreshold * .75, bloomThreshold * 1.3, brightness);
        return color * max(brightness - bloomThreshold * .65, 0.0) / max(brightness, .0001) * knee;
      }

      vec3 diffuseHighlights(vec2 uv) {
        vec2 texel = 1.0 / resolution;
        vec3 result = highlight(uv) * .2;
        // Diffuse only bright light. The unfiltered scene remains the base image.
        result += highlight(uv + vec2(3.0, 0.0) * texel) * .12;
        result += highlight(uv + vec2(-3.0, 0.0) * texel) * .12;
        result += highlight(uv + vec2(0.0, 3.0) * texel) * .12;
        result += highlight(uv + vec2(0.0, -3.0) * texel) * .12;
        result += highlight(uv + vec2(5.0, 5.0) * texel) * .08;
        result += highlight(uv + vec2(-5.0, 5.0) * texel) * .08;
        result += highlight(uv + vec2(5.0, -5.0) * texel) * .08;
        result += highlight(uv + vec2(-5.0, -5.0) * texel) * .08;
        return result;
      }

      vec3 toSRGB(vec3 value) {
        vec3 low = value * 12.92;
        vec3 high = 1.055 * pow(max(value, vec3(0.0)), vec3(1.0 / 2.4)) - .055;
        return mix(high, low, step(value, vec3(.0031308)));
      }

      void main() {
        vec3 color = texture2D(sceneColor, screenUV).rgb;
        float depth = texture2D(sceneDepth, screenUV).x;
        color *= contactLight(screenUV, depth);
        color += diffuseHighlights(screenUV) * bloomStrength;
        color = ACESFilmicToneMapping(max(color, vec3(0.0)));
        gl_FragColor = vec4(toSRGB(color), 1.0);
      }
    `
  });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(geometry, material);
  quad.frustumCulled = false;
  const finishScene = new THREE.Scene();
  finishScene.add(quad);
  const finishCamera = new THREE.Camera();

  function resize(width, height, pixelRatio = renderer.getPixelRatio()) {
    if (disposed) return;
    const w = Math.max(1, Math.round(width * pixelRatio));
    const h = Math.max(1, Math.round(height * pixelRatio));
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    uniforms.resolution.value.set(w, h);
    uniforms.aspect.value = width / Math.max(height, 1);
  }

  const size = renderer.getSize(new THREE.Vector2());
  resize(size.x, size.y);
  uniforms.inverseProjection.value.copy(initialCamera.projectionMatrixInverse);

  function render(scene, camera) {
    if (disposed) return;
    if (quality !== 'high') {
      renderer.render(scene, camera);
      return;
    }
    const previousTarget = renderer.getRenderTarget();
    const previousAutoClear = renderer.autoClear;
    const previousInfoReset = renderer.info.autoReset;
    try {
      renderer.autoClear = true;
      // Diagnostics retain the complete scene count, rather than just the quad.
      renderer.info.autoReset = false;
      renderer.info.reset();
      uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
      uniforms.projectionScale.value = camera.projectionMatrix.elements[5];
      uniforms.aspect.value = camera.aspect || uniforms.aspect.value;
      uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(previousTarget);
      renderer.render(finishScene, finishCamera);
    } finally {
      renderer.setRenderTarget(previousTarget);
      renderer.autoClear = previousAutoClear;
      renderer.info.autoReset = previousInfoReset;
    }
  }

  return {
    render,
    resize,
    setQuality(value) {
      quality = ['low', 'high', 'auto'].includes(value) ? value : 'auto';
      const samples=quality==='high'&&!mobile?Math.min(2,renderer.capabilities.maxSamples||0):0;
      if(target.samples!==samples){target.dispose();target.samples=samples;}
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      target.dispose();
      material.dispose();
      geometry.dispose();
    }
  };
}
