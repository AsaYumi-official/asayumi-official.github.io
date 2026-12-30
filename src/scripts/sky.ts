// 空と太陽を1枚のcanvasに描く。WebGLが使えない環境では、簡単なグラデーションで描く。
export type RGB = number[];
export type Sun = { x: number; y: number; r: number; c: RGB[]; g: number };

export const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const css = (c: RGB, alpha = 1) => `rgba(${c.map((v) => Math.round(v * 255))},${alpha})`;

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = `precision highp float;
uniform vec2 size,sun;uniform float time,radius,glow,mist,px,horizon,dawn;uniform vec3 top,middle,bottom,sunTop,sunBottom,halo;
float hash(vec2 x){x=fract(x*vec2(123.34,456.21));x+=dot(x,x+45.32);return fract(x.x*x.y);}
float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 x){return .5*noise(x)+.27*noise(x*2.1+7.)+.15*noise(x*4.3+3.)+.08*noise(x*8.7);}
void main(){
  vec2 u=gl_FragCoord.xy/size;float aspect=size.x/size.y,y=1.-u.y;
  // 空のグラデーション。境目を雲の形でゆるくゆらす
  float k=cloud(vec2(u.x*aspect*1.1+time*.012,u.y*5.5)),z=y+(k-.5)*.11*mist;
  vec3 color=mix(top,middle,smoothstep(0.,.56,z));color=mix(color,bottom,smoothstep(.46,.86,z));
  // 太陽とまわりの光。夜明けのあいだは水平線より上だけに出す
  vec2 e=gl_FragCoord.xy-sun;float d=length(e);
  float above=max(1.-dawn,smoothstep(horizon-24.*px,horizon,gl_FragCoord.y));
  color=mix(color,halo,above*glow*exp(-max(d-radius,0.)/(size.y*.21))*.62);
  float v=clamp(e.y/radius*.5+.5+(noise(gl_FragCoord.xy/px*vec2(.005,.09))-.5)*.05,0.,1.);
  color=mix(color,mix(sunBottom,sunTop,v),above*smoothstep(radius+1.2,radius-1.2,d));
  // 低い雲
  float low=smoothstep(.5,.74,cloud(vec2(u.x*aspect*.9-time*.02,u.y*11.+3.)))*smoothstep(.35,.95,y)*mist;
  color=mix(color,mix(bottom,vec3(1.),.25),low*.34);
  // 紙のような粒
  vec2 grain=gl_FragCoord.xy/px;
  color+=(hash(gl_FragCoord.xy)-.5)*.022+(noise(grain*vec2(.02,.55))-.5)*.014+(noise(grain*.42)-.5)*.018;
  gl_FragColor=vec4(color,1.);
}`;
const UNIFORMS = ["size", "sun", "time", "radius", "glow", "mist", "px", "horizon", "dawn", "top", "middle", "bottom", "sunTop", "sunBottom", "halo"] as const;
type Uniform = (typeof UNIFORMS)[number];

export function createSky(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  const flat = gl ? null : canvas.getContext("2d");
  let at = {} as Record<Uniform, WebGLUniformLocation | null>;
  let ready = false;
  let scale = 1;

  const setup = () => {
    if (!gl) return;
    const program = gl.createProgram();
    if (!program) return;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as typeof at;
    gl.viewport(0, 0, canvas.width, canvas.height);
    ready = true;
  };
  setup();
  // スマホで長く裏に回ると描画の準備が消えることがあるので、戻ったときに作り直す
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); ready = false; });
  canvas.addEventListener("webglcontextrestored", setup);

  return {
    resize(width: number, height: number, ratio: number) {
      scale = ratio;
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      if (gl && ready) gl.viewport(0, 0, canvas.width, canvas.height);
    },
    paint(sun: Sun, sky: RGB[], mist: number, time: number, horizon: number, dawn: number) {
      if (gl) {
        if (!ready) return;
        gl.uniform2f(at.size, canvas.width, canvas.height);
        gl.uniform2f(at.sun, sun.x * scale, canvas.height - sun.y * scale);
        gl.uniform1f(at.radius, Math.max(sun.r * scale, 1));
        gl.uniform1f(at.horizon, canvas.height - horizon * scale);
        gl.uniform1f(at.dawn, dawn);
        gl.uniform1f(at.time, time);
        gl.uniform1f(at.px, scale);
        gl.uniform1f(at.glow, sun.g);
        gl.uniform1f(at.mist, mist);
        gl.uniform3fv(at.top, sky[0]);
        gl.uniform3fv(at.middle, sky[1]);
        gl.uniform3fv(at.bottom, sky[2]);
        gl.uniform3fv(at.sunTop, sun.c[0]);
        gl.uniform3fv(at.sunBottom, sun.c[1]);
        gl.uniform3fv(at.halo, sun.c[0]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return;
      }
      if (!flat) return;
      const back = flat.createLinearGradient(0, 0, 0, canvas.height);
      back.addColorStop(0, css(sky[0]));
      back.addColorStop(0.52, css(sky[1]));
      back.addColorStop(0.86, css(sky[2]));
      flat.fillStyle = back;
      flat.fillRect(0, 0, canvas.width, canvas.height);
      const disc = flat.createLinearGradient(0, (sun.y - sun.r) * scale, 0, (sun.y + sun.r) * scale);
      disc.addColorStop(0, css(sun.c[0]));
      disc.addColorStop(1, css(sun.c[1]));
      flat.fillStyle = disc;
      flat.beginPath();
      flat.arc(sun.x * scale, sun.y * scale, Math.max(sun.r * scale, 0), 0, 7);
      flat.fill();
    },
  };
}
