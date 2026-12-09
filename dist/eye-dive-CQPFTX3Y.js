import{d as x,e as _}from"./chunk-4PFWPWMO.js";import{a as M,c as F}from"./chunk-YRDZE43T.js";var f={x:645,y:388,rx:290,ry:142,tilt:-.06},E={above:260,below:110,meet:.74},z={x:632,y:385},c={lettersAt:120,openFrom:350,openTo:1300,diveFrom:1200,diveTo:2250,flashFrom:1980,go:2250,out:700},S=70,X="attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}",k=`precision highp float;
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
}`,G=e=>Math.min(1,Math.max(0,e)),b=(e,r,o)=>G((e-r)/(o-r)),N=e=>e<.5?4*e*e*e:1-Math.pow(-2*e+2,3)/2,B=e=>e<=0?0:Math.pow(2,10*e-10),m;function C(){m||(m=new Image,m.src=_),M("eye-dive")}function H(){if(matchMedia("(prefers-reduced-motion: reduce)").matches)return!1;let e=document.createElement("canvas");return!!(e.getContext("webgl")||e.getContext("experimental-webgl"))}function g(e){C();let r=document.createElement("div");r.className="eye-dive",r.setAttribute("aria-hidden","true");let o=document.createElement("canvas");r.append(o),document.body.append(r);let t=o.getContext("webgl",{alpha:!1,antialias:!1,premultipliedAlpha:!1}),u=t&&q(t);if(!u)return r.remove(),e();let a=s=>t.getUniformLocation(u,s),i={size:a("size"),screen:a("screen"),open:a("open"),zoom:a("zoom"),blur:a("blur"),fov:a("fov"),flash:a("flash")};t.uniform4f(a("eye"),f.x,f.y,f.rx,f.ry),t.uniform3f(a("lid"),E.above,E.below,E.meet),t.uniform1f(a("tilt"),f.tilt),t.uniform2f(a("focus"),z.x,z.y),t.uniform2f(i.size,1280,720);let n=document.getElementById("entrance-video"),T=!1;n||(T=!0,n=document.createElement("video"),n.muted=!0,n.playsInline=!0,n.loop=!0,n.preload="auto",n.innerHTML=`<source src="${x}" type="video/webm"><source src="${x.replace(/\.webm$/,".mp4")}" type="video/mp4">`),n.play().catch(()=>{});let h=()=>{let s=Math.min(1,devicePixelRatio||1);o.width=Math.round(innerWidth*s),o.height=Math.round(innerHeight*s),t.viewport(0,0,o.width,o.height),t.uniform2f(i.screen,innerWidth,innerHeight)};h(),addEventListener("resize",h);let l=0,v=!1,y=0,D=performance.now(),P=()=>n.readyState>=2?n:m.complete&&m.naturalWidth?m:null,w=s=>{y=requestAnimationFrame(w);let A=P();if(!A){s-D>500&&R(!0);return}l||(l=s,r.classList.add("is-on"),F("eye-dive",.85));let p=s-l;t.texImage2D(t.TEXTURE_2D,0,t.RGB,t.RGB,t.UNSIGNED_BYTE,A);let I=N(b(p,c.openFrom,c.openTo)),d=b(p,c.diveFrom,c.diveTo),L=B(d),U=Math.exp(Math.log(S)*L)*(1-.04*Math.sin(Math.PI*Math.min(1,d*3.2)));t.uniform1f(i.open,I),t.uniform1f(i.zoom,U),t.uniform1f(i.blur,Math.min(.88,1.7*Math.pow(d,1.6))),t.uniform1f(i.fov,1.6*Math.pow(d,1.3)),t.uniform1f(i.flash,Math.pow(b(p,c.flashFrom,c.go),1.5)),t.drawArrays(t.TRIANGLE_STRIP,0,4),p>=c.go&&!v&&R(!1)};y=requestAnimationFrame(w);function R(s){if(!v){if(v=!0,e(),cancelAnimationFrame(y),removeEventListener("resize",h),T&&n.pause(),s)return r.remove();r.classList.add("is-leaving"),setTimeout(()=>r.remove(),c.out+50)}}}function q(e){let r=(u,a)=>{let i=e.createShader(u);return e.shaderSource(i,a),e.compileShader(i),i},o=e.createProgram();if(e.attachShader(o,r(e.VERTEX_SHADER,X)),e.attachShader(o,r(e.FRAGMENT_SHADER,k)),e.linkProgram(o),!e.getProgramParameter(o,e.LINK_STATUS))return null;e.useProgram(o),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);let t=e.getAttribLocation(o,"p");return e.enableVertexAttribArray(t),e.vertexAttribPointer(t,2,e.FLOAT,!1,0,0),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),o}export{H as canEyeDive,g as eyeDive,C as warmEyeDive};
