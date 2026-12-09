import{d as b,e as M}from"./chunk-4PFWPWMO.js";import{a as D,c as F}from"./chunk-YRDZE43T.js";var f={x:645,y:388,rx:290,ry:142,tilt:-.06},T={above:260,below:110,meet:.74},L={x:632,y:385},s={lettersAt:120,openFrom:350,openTo:1300,diveFrom:1200,diveTo:2250,flashFrom:1980,go:2250,out:700},N=70,X="attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}",k=`precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 size, screen, focus;
uniform vec4 eye;
uniform vec3 lid;
uniform float tilt, open, zoom, blur, fov, flash;
vec3 lids(vec2 px){
  float u = (px.x - eye.x) / eye.z;
  float h = pow(max(0., 1. - u * u), .62);
  float cy = eye.y + tilt * (px.x - eye.x);
  float top = cy - eye.w * h, bot = cy + eye.w * h;
  float meet = mix(top, bot, lid.z);
  float upper = mix(meet, top, open), lower = mix(meet, bot, open);
  float a = top - lid.x * (.35 + .65 * h), b = bot + lid.y * (.35 + .65 * h);
  vec2 s = px;
  float shade = 0.;
  if (px.y > a && px.y < upper) {
    float k = (top - a) / (upper - a);
    s.y = a + (s.y - a) * k;
    shade = (1. - k) * smoothstep(a, upper, px.y);
  } else if (px.y >= lower && px.y < b) {
    float k = (b - bot) / (b - lower);
    s.y = b - (b - s.y) * k;
    shade = (1. - k) * .6 * smoothstep(b, lower, px.y);
  }
  vec3 c = texture2D(tex, clamp(s / size, 0., 1.)).rgb * (1. - .35 * shade);
  float edge = (1. - open) * smoothstep(0., .25, h), line = 3. + 9. * h;
  float d = upper - px.y;
  return c * (1. - .92 * edge * smoothstep(-1.5, 0., d) * (1. - smoothstep(line * .6, line + 1.5, d)));
}
void main(){
  // screen point, centred, with a barrel (wide-angle) bulge that grows with fov
  vec2 q = (vec2(uv.x, 1. - uv.y) - .5) * screen;
  float r2 = dot(q, q) / dot(screen * .5, screen * .5);
  q *= 1. + fov * r2;
  // cover-fit the video, then zoom toward the iris
  float cover = max(screen.x / size.x, screen.y / size.y);
  vec2 v = q / cover + size * .5;
  v = focus + (v - focus) / zoom;
  // radial motion blur toward the iris, plus a touch of chromatic fringing as it speeds up
  vec3 acc = vec3(0.);
  for (int i = 0; i < 14; i++) acc += lids(focus + (v - focus) * (1. - blur * float(i) / 13.));
  vec3 c = acc / 14.;
  float ca = .06 * blur;
  c.r = mix(c.r, lids(focus + (v - focus) * (1. + ca)).r, .5);
  c.b = mix(c.b, lids(focus + (v - focus) * (1. - ca)).b, .5);
  // the edges darken as the camera speeds up, then everything burns to white
  c *= 1. - .55 * blur * smoothstep(.2, 1.2, r2);
  gl_FragColor = vec4(mix(c, vec3(1.), flash), 1.);
}`,B=e=>Math.min(1,Math.max(0,e)),w=(e,o,r)=>B((e-o)/(r-o)),C=e=>e<.5?4*e*e*e:1-Math.pow(-2*e+2,3)/2,G=e=>e<=0?0:Math.pow(2,10*e-10),u;function O(){u||(u=new Image,u.src=M),D("eye-dive")}function g(){if(matchMedia("(prefers-reduced-motion: reduce)").matches)return!1;let e=document.createElement("canvas");return!!(e.getContext("webgl")||e.getContext("experimental-webgl"))}function $(e){O();let o=document.createElement("div");o.className="eye-dive",o.setAttribute("aria-hidden","true");let r=document.createElement("canvas"),m=document.createElement("div");m.className="eye-dive-name",m.innerHTML=[..."NICOL\xD3 LOMBARDI"].map((n,d)=>`<span style="--i:${d}"><span>${n===" "?"&nbsp;":n}</span></span>`).join(""),o.append(r,m),document.body.append(o);let t=r.getContext("webgl",{alpha:!1,antialias:!1,premultipliedAlpha:!1}),p=t&&q(t);if(!p)return o.remove(),e();let a=n=>t.getUniformLocation(p,n),c={size:a("size"),screen:a("screen"),open:a("open"),zoom:a("zoom"),blur:a("blur"),fov:a("fov"),flash:a("flash")};t.uniform4f(a("eye"),f.x,f.y,f.rx,f.ry),t.uniform3f(a("lid"),T.above,T.below,T.meet),t.uniform1f(a("tilt"),f.tilt),t.uniform2f(a("focus"),L.x,L.y),t.uniform2f(c.size,1280,720);let i=document.getElementById("entrance-video"),R=!1;i||(R=!0,i=document.createElement("video"),i.muted=!0,i.playsInline=!0,i.loop=!0,i.preload="auto",i.innerHTML=`<source src="${b}" type="video/webm"><source src="${b.replace(/\.webm$/,".mp4")}" type="video/mp4">`),i.play().catch(()=>{});let v=()=>{let n=Math.min(1,devicePixelRatio||1);r.width=Math.round(innerWidth*n),r.height=Math.round(innerHeight*n),t.viewport(0,0,r.width,r.height),t.uniform2f(c.screen,innerWidth,innerHeight)};v(),addEventListener("resize",v);let y=0,x=!1,E=0,z=performance.now(),I=()=>i.readyState>=2?i:u.complete&&u.naturalWidth?u:null,A=n=>{E=requestAnimationFrame(A);let d=I();if(!d){n-z>500&&_(!0);return}y||(y=n,o.classList.add("is-on"),F("eye-dive",.85),setTimeout(()=>o.classList.add("is-dropping"),s.lettersAt));let l=n-y;t.texImage2D(t.TEXTURE_2D,0,t.RGB,t.RGB,t.UNSIGNED_BYTE,d);let P=C(w(l,s.openFrom,s.openTo)),h=w(l,s.diveFrom,s.diveTo),U=G(h),S=Math.exp(Math.log(N)*U)*(1-.04*Math.sin(Math.PI*Math.min(1,h*3.2)));t.uniform1f(c.open,P),t.uniform1f(c.zoom,S),t.uniform1f(c.blur,Math.min(.88,1.7*Math.pow(h,1.6))),t.uniform1f(c.fov,1.6*Math.pow(h,1.3)),t.uniform1f(c.flash,Math.pow(w(l,s.flashFrom,s.go),1.5)),t.drawArrays(t.TRIANGLE_STRIP,0,4),l>=s.go&&!x&&_(!1)};E=requestAnimationFrame(A);function _(n){if(!x){if(x=!0,e(),cancelAnimationFrame(E),removeEventListener("resize",v),R&&i.pause(),n)return o.remove();o.classList.add("is-leaving"),setTimeout(()=>o.remove(),s.out+50)}}}function q(e){let o=(t,p)=>{let a=e.createShader(t);return e.shaderSource(a,p),e.compileShader(a),a},r=e.createProgram();if(e.attachShader(r,o(e.VERTEX_SHADER,X)),e.attachShader(r,o(e.FRAGMENT_SHADER,k)),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))return null;e.useProgram(r),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);let m=e.getAttribLocation(r,"p");return e.enableVertexAttribArray(m),e.vertexAttribPointer(m,2,e.FLOAT,!1,0,0),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),r}export{g as canEyeDive,$ as eyeDive,O as warmEyeDive};
