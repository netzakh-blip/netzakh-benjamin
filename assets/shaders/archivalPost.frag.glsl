// Archival Chiaroscuro Post-Processing ShaderPass (GLSL ES)
// Combines subtle chromatic dispersion, animated rag-paper grain,
// warm chiaroscuro vignette, and soft lampblack shadow floor preservation.
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uGrainAmount;
uniform float uVignetteStrength;
uniform float uAberration;
uniform float uWarmth;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 centered = vUv - 0.5;
  float dist = length(centered);

  // Micro radial chromatic dispersion scaled by edge distance
  vec2 offset = centered * uAberration * dist * dist;
  float r = texture2D(tDiffuse, vUv + offset).r;
  float g = texture2D(tDiffuse, vUv).g;
  float b = texture2D(tDiffuse, vUv - offset).b;
  vec3 col = vec3(r, g, b);

  // Subtle archival parchment warmth in midtones without washing out lampblack
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 warmTint = vec3(1.0 + uWarmth * 0.08, 1.0 + uWarmth * 0.02, 1.0 - uWarmth * 0.06);
  col = mix(col, col * warmTint, smoothstep(0.03, 0.55, luma));

  // Fine animated rag-paper film grain
  float grain = (hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 17.13)) - 0.5) * uGrainAmount;
  col += grain * (0.35 + 0.65 * luma);

  // Chiaroscuro vignette framing
  float vig = smoothstep(1.18, 0.34, dist * (1.0 + uVignetteStrength));
  col *= mix(1.0 - uVignetteStrength * 0.62, 1.0, vig);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
