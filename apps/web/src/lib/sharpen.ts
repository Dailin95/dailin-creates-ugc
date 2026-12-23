import type { Tone } from './tone';

/** Nitidez y color por toma con WebGL (rápido en el teléfono). Realza bordes y textura; no inventa el detalle que el clip no tiene. */
type GL = { c: HTMLCanvasElement; gl: WebGLRenderingContext; px: WebGLUniformLocation | null; amt: WebGLUniformLocation | null; on: WebGLUniformLocation | null; lv: WebGLUniformLocation | null; wb: WebGLUniformLocation | null };
let ctx: GL | null | undefined;

const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
// Resta una copia suavizada a dos distancias, con tope por los vecinos para que no salgan halos.
const FS = `precision highp float;varying vec2 v;uniform sampler2D s;uniform vec2 px;uniform float amt;uniform float on;uniform vec4 lv;uniform vec2 wb;
vec3 tone(vec3 c){if(on<.5)return c;
c=clamp((c-lv.x)/(lv.y-lv.x),0.,1.);c*=vec3(wb.x,1.,wb.y);
float y=max(dot(c,vec3(.299,.587,.114)),.0001);float t=pow(min(y,1.),lv.z);t=mix(t,t*t*(3.-2.*t),.14);
c*=t/y;float g=dot(c,vec3(.299,.587,.114));
float s=max(c.r,max(c.g,c.b));s=s>0.?(s-min(c.r,min(c.g,c.b)))/s:0.;
return clamp(mix(vec3(g),c,mix(lv.w,1.,s*s)),0.,1.);}
vec3 a(float x,float y){return texture2D(s,v+vec2(x,y)*px).rgb;}
void main(){vec3 c=a(0.,0.);
if(amt<.01){gl_FragColor=vec4(tone(c),1.);return;}
vec3 n=a(0.,-1.),e=a(1.,0.),w=a(-1.,0.),t=a(0.,1.);
vec3 d=a(-1.,-1.)+a(1.,-1.)+a(-1.,1.)+a(1.,1.);
vec3 near=(c*4.+(n+e+w+t)*2.+d)/16.;
vec3 far=(a(0.,-3.)+a(3.,0.)+a(-3.,0.)+a(0.,3.))*.25;
vec3 lo=min(c,min(min(n,e),min(w,t))),hi=max(c,max(max(n,e),max(w,t)));
vec3 diff=c-near;
vec3 edge=sign(diff)*max(abs(diff)-.004,0.);
vec3 r=c+edge*amt*3.2+(c-far)*amt*.28;
vec3 slack=vec3(.05*amt+.01);
gl_FragColor=vec4(tone(clamp(r,lo-slack,hi+slack)),1.);}`;

function boot(): GL | null {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false });
  if (!gl) return null;
  c.addEventListener('webglcontextlost', () => { ctx = undefined; });
  const prog = gl.createProgram()!;
  for (const [type, code] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, code);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return { c, gl, px: gl.getUniformLocation(prog, 'px'), amt: gl.getUniformLocation(prog, 'amt'), on: gl.getUniformLocation(prog, 'on'), lv: gl.getUniformLocation(prog, 'lv'), wb: gl.getUniformLocation(prog, 'wb') };
}

const small = typeof document === 'undefined' ? null : document.createElement('canvas');

/**
 * Devuelve el cuadro con más nitidez, o el mismo si no hace falta o el equipo no puede.
 * `clipW` es el ancho real del clip: si se está estirando, los bordes se buscan más lejos.
 */
export function sharpen(src: CanvasImageSource, amount: number, clipW: number, maxW: number, tone?: Tone): CanvasImageSource {
  if ((amount <= 0.01 && !tone) || !small) return src;
  if (ctx === undefined) ctx = boot();
  if (!ctx) return src;
  const v = src as HTMLVideoElement;
  const c0 = src as HTMLCanvasElement;
  const w0 = v.videoWidth || c0.width;
  const h0 = v.videoHeight || c0.height;
  if (!w0 || !h0) return src;
  const k = Math.min(1, maxW / Math.min(w0, h0));
  const w = Math.round(w0 * k);
  const h = Math.round(h0 * k);
  try {
    let input = src;
    if (k < 1) {
      if (small.width !== w || small.height !== h) {
        small.width = w;
        small.height = h;
      }
      const g = small.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, w, h);
      input = small;
    }
    const { c, gl, px, amt, on, lv, wb } = ctx;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, input as TexImageSource);
    const r = Math.min(3, Math.max(1, Math.min(w, h) / Math.max(1, clipW)));
    gl.uniform2f(px, r / w, r / h);
    gl.uniform1f(amt, amount);
    gl.uniform1f(on, tone ? 1 : 0);
    if (tone) {
      gl.uniform4f(lv, tone[0], tone[1], tone[2], tone[3]);
      gl.uniform2f(wb, tone[4], tone[5]);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return c;
  } catch {
    return src;
  }
}
