var p={x:645,y:388,rx:290,ry:142,tilt:-.06},w={above:260,below:110,meet:.74},i={fadeIn:1400,flutter:3600,open:4700,opened:7200,settle:1600},z=.16,B=4e3,W="attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}",C=`precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 size;
uniform vec4 eye;
uniform vec3 lid;
uniform float tilt;
uniform float open, time, wind;
void main(){
  vec2 px = vec2(uv.x, 1. - uv.y) * size;
  // wind: strands sway sideways, more the further from the eye
  float far = smoothstep(.9, 1.9, length((px - eye.xy) / eye.zw));
  float sway = 9. * sin(px.y * .011 + time * 1.15 + 1.6 * sin(px.x * .0045 + time * .45))
             + 4. * sin(px.y * .029 - time * 1.9 + px.x * .006);
  vec2 s = px + wind * far * vec2(sway, 2.5 * sin(px.x * .009 + time * 1.3));
  // lids: the eye opening at this x (h = 0 at the corners, so nothing moves there)
  float u = (px.x - eye.x) / eye.z;
  float h = pow(max(0., 1. - u * u), .62);
  float cy = eye.y + tilt * (px.x - eye.x);
  float top = cy - eye.w * h, bot = cy + eye.w * h;
  float meet = mix(top, bot, lid.z);
  float upper = mix(meet, top, open), lower = mix(meet, bot, open);
  float a = top - lid.x * (.35 + .65 * h), b = bot + lid.y * (.35 + .65 * h);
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
  vec3 c = texture2D(tex, s / size).rgb * (1. - .35 * shade);
  // the lash line along the edge of the closing lid, thickest in the middle
  float edge = (1. - open) * smoothstep(0., .25, h), line = 3. + 9. * h;
  float d = upper - px.y;
  c *= 1. - .92 * edge * smoothstep(-1.5, 0., d) * (1. - smoothstep(line * .6, line + 1.5, d));
  gl_FragColor = vec4(c, 1.);
}`,k=e=>e<.5?4*e*e*e:1-Math.pow(-2*e+2,3)/2,D=e=>Math.min(1,Math.max(0,e)),K=e=>{if(e<i.flutter)return 0;if(e<i.open){let s=(e-i.flutter)/(i.open-i.flutter);return z*Math.sin(Math.PI*Math.min(1,s*1.25))**2}return k(D((e-i.open)/(i.opened-i.open)))};function O(e){let s=document.documentElement,n=document.querySelector(".home");if(!e||!n)return P();s.classList.add("intro-playing");let r=document.createElement("canvas");r.className="intro-canvas",r.setAttribute("aria-hidden","true");let t=r.getContext("webgl",{alpha:!1,antialias:!1}),u=t&&q(t);if(!u)return X();let a=o=>t.getUniformLocation(u,o),S=a("size"),I=a("open"),U=a("time"),F=a("wind");t.uniform4f(a("eye"),p.x,p.y,p.rx,p.ry),t.uniform3f(a("lid"),w.above,w.below,w.meet),t.uniform1f(a("tilt"),p.tilt);let f=document.createElement("div");f.className="intro-vignette",f.setAttribute("aria-hidden","true"),n.querySelector(".home-entry").before(r,f);let y=0,m=0,E=0,c=0,d=!1,R,M=new Promise(o=>R=o),A=setTimeout(()=>x(),B);e.play().catch(()=>{});let b=o=>{if(y=requestAnimationFrame(b),e.readyState<2)return;m||(m=o,clearTimeout(A),n.classList.add("is-awake"));let v=o-m+E,h=e.videoWidth,l=e.videoHeight;(r.width!==h||r.height!==l)&&(r.width=h,r.height=l,t.viewport(0,0,h,l),t.uniform2f(S,h,l));let N=K(v);v>=i.opened&&!c&&(c=o);let G=c?1-k(D((o-c)/i.settle)):1;t.texImage2D(t.TEXTURE_2D,0,t.RGB,t.RGB,t.UNSIGNED_BYTE,e),t.uniform1f(I,N),t.uniform1f(U,v/1e3),t.uniform1f(F,G),t.drawArrays(t.TRIANGLE_STRIP,0,4),c&&!d&&x(),c&&o-c>i.settle&&_()};y=requestAnimationFrame(b);function x(){d||(d=!0,clearTimeout(A),removeEventListener("pointerdown",T),removeEventListener("keydown",L),s.classList.remove("intro","intro-playing"),n.classList.add("is-awake"),f.classList.add("is-open"),m||_())}function _(){cancelAnimationFrame(y),r.classList.add("is-gone"),setTimeout(()=>{r.remove(),f.remove(),n.classList.remove("is-awake"),R()},700)}function T(){if(!m||d)return x();let o=performance.now()-m+E;o<i.opened-600&&(E+=i.opened-600-o)}let L=o=>!o.metaKey&&!o.ctrlKey&&!o.altKey&&T();return addEventListener("pointerdown",T),addEventListener("keydown",L),M;function X(){return e.play().catch(()=>{}),n.classList.add("is-awake"),s.classList.remove("intro","intro-playing"),P()}function P(){return s.classList.remove("intro","intro-playing"),Promise.resolve()}}function q(e){let s=(t,u)=>{let a=e.createShader(t);return e.shaderSource(a,u),e.compileShader(a),a},n=e.createProgram();if(e.attachShader(n,s(e.VERTEX_SHADER,W)),e.attachShader(n,s(e.FRAGMENT_SHADER,C)),e.linkProgram(n),!e.getProgramParameter(n,e.LINK_STATUS))return null;e.useProgram(n),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);let r=e.getAttribLocation(n,"p");return e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),n}export{O as playIntro};
