export const vertexShader = `#version 300 es
precision highp float;
out vec2 uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const fragmentShader = `#version 300 es
precision highp float;
uniform sampler2D solidField;
uniform sampler2D chemistry;
uniform vec2 grid;
uniform float time;
in vec2 uv;
out vec4 color;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
vec3 spectrum(float phase) {
  return 0.52 + 0.48 * cos(6.28318 * (phase + vec3(0.0, 0.33, 0.67)));
}
float heightAt(vec2 p) {
  vec4 s = texture(solidField, p);
  return s.r * s.g;
}
vec3 liquid(vec2 p, vec4 chem) {
  vec2 q = p - 0.5;
  float vignette = max(0.0, 1.0 - length(q * vec2(1.05, 0.83)) * 1.2);
  float veil = 0.45 + 0.55 * sin(p.x * 8.0 + p.y * 5.0 + sin(p.y * 11.0) * 0.5);
  vec3 base = vec3(0.007, 0.012, 0.023);
  base += vignette * veil * vec3(0.022, 0.047, 0.074);
  base += chem.r * chem.r * vignette * vec3(0.012, 0.028, 0.04);
  base += max(0.0, chem.g - 0.35) * vec3(0.14, 0.026, 0.003);
  base += chem.b * vec3(0.10, 0.025, 0.09);
  vec2 dust = p * vec2(290.0, 174.0);
  vec2 tile = floor(dust);
  float random = hash(tile);
  vec2 within = fract(dust) - vec2(hash(tile + 3.0), hash(tile - 2.0));
  float particle = exp(-dot(within, within) * 95.0);
  base += particle * step(0.79, random) * (0.25 + 0.75 * chem.r)
    * (0.8 + 0.2 * sin(time * 0.4 + random * 90.0)) * vec3(0.18, 0.32, 0.4);
  return base;
}

void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y);
  vec2 d = 1.0 / grid;
  vec4 s = texture(solidField, p);
  vec4 chem = texture(chemistry, p);
  float mask = smoothstep(0.40, 0.61, s.r);
  vec3 base = liquid(p, chem);
  float cast = texture(solidField, p - d * vec2(1.4, 2.0)).r;
  float halo = (
    texture(solidField, p + d * vec2(2.5, 0.0)).r +
    texture(solidField, p - d * vec2(2.5, 0.0)).r +
    texture(solidField, p + d * vec2(0.0, 2.5)).r +
    texture(solidField, p - d * vec2(0.0, 2.5)).r) * 0.25;
  base *= 1.0 - cast * 0.65 * (1.0 - mask);
  base += halo * (1.0 - mask) * vec3(0.009, 0.045, 0.075);

  float gx = heightAt(p + vec2(d.x, 0.0)) - heightAt(p - vec2(d.x, 0.0));
  float gy = heightAt(p + vec2(0.0, d.y)) - heightAt(p - vec2(0.0, d.y));
  float angle = s.b * 6.28318;
  vec2 facet = vec2(cos(angle), sin(angle));
  vec3 normal = normalize(vec3(-gx * 2.9 + facet.x * 0.48, -gy * 2.9 + facet.y * 0.48, 0.9));
  vec3 light = normalize(vec3(-0.65, -0.5, 0.82));
  float diffuse = max(dot(normal, light), 0.0);
  float specular = pow(max(dot(normal, normalize(light + vec3(0.0, 0.0, 1.0))), 0.0), 24.0);
  float rim = pow(1.0 - normal.z, 1.7);
  float edge = clamp(length(vec2(gx, gy)) * 2.1, 0.0, 1.0);
  float deposition = s.a;
  float band = 0.5 + 0.5 * cos(deposition * 62.0);
  float reflection = pow(max(0.0, dot(facet, normalize(vec2(-0.75, -0.5)))), 3.0);
  float facetChange = abs(sin(3.14159 * (s.b - texture(solidField, p + vec2(d.x, 0.0)).b)))
    + abs(sin(3.14159 * (s.b - texture(solidField, p + vec2(0.0, d.y)).b)));
  float seam = clamp(facetChange * 0.75, 0.0, 1.0);
  float phase = s.g * 0.72 + chem.a * 0.58 + diffuse * 0.34 + band * 0.08;
  vec3 iridescence = spectrum(phase);
  vec3 refracted = liquid(p + normal.xy * d * 1.9, texture(chemistry, p + normal.xy * d * 1.9));
  vec3 pale = mix(iridescence, vec3(0.62, 0.84, 0.98), 0.53);
  vec3 mineral = vec3(0.018, 0.036, 0.07) + iridescence * (0.08 + diffuse * 0.35);
  mineral *= 0.76 + band * 0.24;
  mineral += refracted * 0.8;
  mineral += pale * reflection * (0.10 + 0.34 * s.g);
  mineral += edge * (0.36 + diffuse * 0.66) * pale;
  mineral += rim * 0.32 * pale;
  mineral += seam * vec3(0.23, 0.38, 0.47) * (0.4 + diffuse * 0.6);
  mineral += specular * vec3(0.79, 0.91, 1.0);
  mineral += pale * pow(max(0.0, 1.0 - deposition), 5.0) * edge * 0.6;
  // Film-thickness microstriae and internal light scattering, fading across facets.
  float striae = pow(0.5 + 0.5 * cos(s.g * 130.0 + deposition * 5.0), 9.0);
  mineral += striae * (0.012 + reflection * 0.06) * pale;
  mineral = pow(max(mineral, vec3(0.0)), vec3(0.85));
  color = vec4(mix(base, mineral, mask), 1.0);
}`;
