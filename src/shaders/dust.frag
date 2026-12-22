varying vec3 vColor;

void main() {
  // hard little discs, opaque and depth-sorted: powder, not glow
  if (length(gl_PointCoord - 0.5) > 0.5) discard;
  gl_FragColor = vec4(vColor, 1.0);
  #include <colorspace_fragment>
}
