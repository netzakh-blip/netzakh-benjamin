// GPU Curl-Turbulence Dust & Ember Vertex Shader (GLSL ES)
uniform float uTime;
uniform float uVelocity;
uniform float uPixelRatio;
attribute float aScale;
attribute float aPhase;
attribute vec3 aColor;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vColor = aColor;
  vec3 pos = position;

  // Curl-like multi-axis drift + scroll-velocity stirring
  float t = uTime * 0.35 + aPhase;
  pos.x += sin(t * 1.1 + pos.z * 0.14) * 0.42;
  pos.y += cos(t * 0.85 + pos.x * 0.2) * 0.35 + mod(uTime * 0.12 + aPhase, 8.0) * 0.06;
  pos.z += uVelocity * 0.025 * (0.5 + aScale);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float flicker = 0.45 + 0.55 * sin(uTime * 1.6 + aPhase * 3.1);
  float depthFade = smoothstep(-76.0, -32.0, mvPos.z) * smoothstep(-0.8, -4.5, mvPos.z);
  vAlpha = flicker * depthFade * 0.72;

  gl_PointSize = clamp((aScale * 26.0 * uPixelRatio) / max(-mvPos.z, 1.0), 1.0, 14.0);
}
