// Every grain knows where it sits in each shape. The positions are stacked in
// one float texture (a block of rows per shape) and looked up by vertex id, so
// adding a shape costs memory, not attributes.
precision highp sampler2D;

uniform sampler2D uShapes;
uniform int   uRows;         // texture rows per shape
uniform int   uFrom;
uniform int   uTo;
uniform float uBlend;        // 0 → uFrom, 1 → uTo
uniform mat4  uFromMatrix;
uniform mat4  uToMatrix;
uniform vec4  uFromTint;     // rgb + how much it overrides the grain's own colour
uniform vec4  uToTint;
uniform vec3  uFromAccent;   // replaces the tint on an object's second-tone parts
uniform vec3  uToAccent;
uniform float uSolid;        // how far the solid mesh has taken over from the powder
uniform float uTime;
uniform float uDissolve;     // crumble front, shared with the letters
uniform float uWordScale;
uniform float uSize;
uniform vec3  uMouse;
uniform float uMouseStrength;
uniform float uBurst;        // 0…1, someone clicked the object
uniform vec3  uBurstCentre;

attribute vec3 aColor;
attribute vec4 aRand;        // x stagger, y spare, z size and shade, w 1 = stays loose in the air

varying vec3 vColor;

#include <noise>
#include <dissolve>

const float PI = 3.141592653589793;

// xyz, and w: 0 main tone, 1 accent
vec4 fetchShape(int shape) {
  int w = textureSize(uShapes, 0).x;
  return texelFetch(uShapes, ivec2(gl_VertexID % w, shape * uRows + gl_VertexID / w), 0);
}

vec3 place(int shape, mat4 m) {
  vec3 p = fetchShape(shape).xyz;
  if (shape == 0) {
    // the spiral turns faster near its middle
    float a = uTime * 0.2 / (0.5 + length(p.xz) * 0.4);
    float c = cos(a), s = sin(a);
    p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z);
  }
  return (m * vec4(p, 1.0)).xyz;
}

void main() {
  vec3 letter = position;
  bool loose = aRand.w > 0.5;

  vec3 q = letter * 1.1;
  float t = uTime * 0.18;
  vec3 flow = vec3(
    snoise(q + vec3(0.0, t, 0.0)),
    snoise(q + vec3(17.1, t, 3.3)),
    snoise(q + vec3(43.7, t, 9.1))
  );

  // where the scroll wants this grain
  float k = clamp(uBlend * 1.6 - aRand.x * 0.6, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  float travel = sin(k * PI);
  vec3 target;
  if (loose) {
    target = fetchShape(0).xyz + flow * 0.4;
    travel = 0.0;
  } else {
    target = mix(place(uFrom, uFromMatrix), place(uTo, uToMatrix), k);
    target += flow * travel * 1.25 + flow * 0.012;
    vec3 out_ = target - uBurstCentre;
    target += (out_ * (0.35 + aRand.y * 0.9) + flow * 0.9) * uBurst;
  }

  // where the letters left it
  float v    = dissolveValue(letter);
  float born = step(v, uDissolve);
  float age  = clamp((uDissolve - v) / 1.3, 0.0, 1.0);
  float ea   = age < 0.5 ? 4.0 * age * age * age : 1.0 - pow(-2.0 * age + 2.0, 3.0) * 0.5;
  vec3 p = mix(letter * uWordScale, target, ea);
  float gust = sin(age * PI);
  p += (flow * 1.5 + vec3(1.3, 0.9, 0.5)) * gust * uWordScale * 0.6;

  // the cursor parts the powder
  vec2 d = p.xy - uMouse.xy;
  float dl = length(d) + 1e-4;
  p.xy += (d / dl) * (1.0 - smoothstep(0.0, 1.1, dl)) * 0.5 * uMouseStrength * (1.0 - uSolid);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  vec3 fromTint = mix(uFromTint.rgb, uFromAccent, fetchShape(uFrom).w);
  vec3 toTint = mix(uToTint.rgb, uToAccent, fetchShape(uTo).w);
  vec3 col = mix(mix(aColor, fromTint, uFromTint.a), mix(aColor, toTint, uToTint.a), k);
  if (loose) col = aColor;
  vColor = col * (0.72 + aRand.z * 0.5);

  float size = uSize * (0.45 + aRand.z * aRand.z * 1.1);
  if (!loose) size *= 1.0 - uSolid;
  gl_PointSize = born * size / -mv.z;
  if (gl_PointSize < 0.35) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
