// Luma-Keyed + Radially Feathered Art Plate Shader (GLSL ES)
// Allows pure-black generated emblems to float seamlessly in 3D space
// with zero rectangular borders and smooth fog attenuation.
uniform sampler2D uMap;
uniform float uOpacity;
uniform float uBlackCut;
uniform float uFeather;
uniform float uGlowBoost;
varying vec2 vUv;

void main() {
  vec4 tex = texture2D(uMap, vUv);
  float peak = max(tex.r, max(tex.g, tex.b));
  float lumaAlpha = smoothstep(uBlackCut, uBlackCut + 0.15, peak);

  vec2 centered = (vUv - 0.5) * 2.0;
  float dist = length(centered * vec2(0.94, 1.06));
  float edgeMask = 1.0 - smoothstep(uFeather, 1.0, dist);

  float alpha = lumaAlpha * edgeMask * uOpacity;
  if (alpha < 0.008) discard;

  vec3 color = tex.rgb * (1.0 + uGlowBoost * smoothstep(0.52, 0.95, peak));
  gl_FragColor = vec4(color, alpha);
}
