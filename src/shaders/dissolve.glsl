// Shared by the letter meshes and the dust, so a grain of dust is born
// exactly where (and when) the burn front eats the surface it sat on.
// p is in word space: the letters' group, unscaled. The word spans x ∈ [-WORD_HALF, WORD_HALF].
#define WORD_HALF 2.137
float dissolveValue(vec3 p) {
  float sweep = (p.x + WORD_HALF) / (2.0 * WORD_HALF);
  float grain = snoise(p * 2.6) * 0.5 + 0.5;
  float fine  = snoise(p * 9.0) * 0.5 + 0.5;
  return sweep * 0.72 + grain * 0.22 + fine * 0.06;
}
