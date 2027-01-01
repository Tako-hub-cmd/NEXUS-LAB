import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { MapDef } from '@/sim/map/types';

/** Overcast sky: two cloud layers, horizon haze that matches the fog, and a veiled sun. */
export function createSky(sky: MapDef['sky']): Mesh {
  const mat = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new Color(sky.top) }, uHorizon: { value: new Color(sky.horizon) }, uFog: { value: new Color(sky.fog) },
      uSun: { value: new Color(sky.sun) }, uDir: { value: new Vector3(...sky.sunDir).normalize() }, uTime: { value: 0 }, uGlow: { value: Math.min(1, sky.sunPower / 2) },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uFog, uSun, uDir; uniform float uTime, uGlow; varying vec3 vDir;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += a*n(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir); float y = max(d.y, 0.0);
        vec3 c = mix(uHorizon, uTop, pow(y, 0.55));
        vec2 uv = d.xz / (d.y + 0.16);
        float a = fbm(uv * 1.1 + uTime * 0.006), b = fbm(uv * 2.6 - uTime * 0.01 + a * 1.6);
        float cloud = smoothstep(0.34, 0.78, a * 0.62 + b * 0.5);
        c = mix(c, mix(uTop * 0.62, uHorizon * 1.18, b), cloud * 0.8 * smoothstep(0.0, 0.16, y));
        float s = max(dot(d, uDir), 0.0);
        c += uSun * (pow(s, 90.0) * 0.5 + pow(s, 7.0) * 0.2) * uGlow * (1.0 - cloud * 0.55);
        c = mix(uFog, c, smoothstep(-0.02, 0.2, d.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new Mesh(new SphereGeometry(30, 32, 20), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
