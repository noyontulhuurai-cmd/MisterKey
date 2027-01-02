(()=>{const h=matchMedia("(prefers-reduced-motion:reduce)").matches,U=1e3/30,y=e=>{let o=!1,n=0,a=0;const r=s=>{n=requestAnimationFrame(r),!(s-a<U-2)&&(a=s,e(s/1e3))},i=()=>{cancelAnimationFrame(n),o&&!document.hidden&&!h&&(n=requestAnimationFrame(r))};return document.addEventListener("visibilitychange",i),s=>{o=s,i()}},p=document.createElement("canvas"),f=p.getContext("2d");p.id="fxDots",p.setAttribute("aria-hidden","true"),document.body.prepend(p);const T=[["63,224,255",.44],["235,242,250",.3],["74,255,138",.14],["242,182,52",.12]],N=T.map(([e])=>{const o=document.createElement("canvas");o.width=o.height=64;const n=o.getContext("2d"),a=n.createRadialGradient(32,32,0,32,32,32);return a.addColorStop(0,"rgba(255,255,255,1)"),a.addColorStop(.09,`rgba(${e},.95)`),a.addColorStop(.24,`rgba(${e},.28)`),a.addColorStop(1,`rgba(${e},0)`),n.fillStyle=a,n.fillRect(0,0,64,64),o});let x=0,v=0,E=[];const l=(e,o)=>e+Math.random()*(o-e),_=(e,o,n)=>{let a=Math.random(),r=0;for(;r<T.length-1&&(a-=T[r][1])>0;)r++;const i=l(3,9);return Object.assign(e,{x:l(0,x),y:l(0,v),s:l(9,27),c:r,a:l(.45,1),vx:l(-5,5),vy:l(-7,2),life:i,t0:o-(n?l(0,i):0),tw:l(1.5,5),ph:l(0,6.28)})},I=()=>{const e=Math.min(devicePixelRatio||1,2);x=innerWidth,v=innerHeight,p.width=x*e,p.height=v*e,f.setTransform(e,0,0,e,0,0);const o=Math.max(45,Math.min(220,Math.round(x*v/7500))),n=performance.now()/1e3;for(E.length=Math.min(E.length,o);E.length<o;)E.push(_({},n,!0));h&&L(n)},L=e=>{f.clearRect(0,0,x,v),f.globalCompositeOperation="lighter";for(const o of E){const n=(e-o.t0)/o.life;if(n>=1){_(o,e);continue}const a=Math.sin(Math.PI*n);f.globalAlpha=o.a*a*a*(.78+.22*Math.sin(e*o.tw+o.ph));const r=e-o.t0,i=o.s*(.8+.4*a);f.drawImage(N[o.c],o.x+o.vx*r-i/2,o.y+o.vy*r-i/2,i,i)}f.globalAlpha=1};I();let P;addEventListener("resize",()=>{clearTimeout(P),P=setTimeout(I,150)}),y(L)(!0);const u=document.getElementById("landing"),b=u&&u.querySelector(".earth");if(!b)return;const c=document.createElement("canvas"),t=c.getContext("webgl",{premultipliedAlpha:!0,antialias:!1,powerPreference:"low-power"});if(!t){b.classList.add("nogl");return}const k=`precision highp float;
uniform vec2 c; uniform float rad,t,tex,px,lon0,ph; uniform sampler2D m;
const float PI=3.14159265;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  vec2 p=(gl_FragCoord.xy-c)/rad; float r=length(p), ang=atan(p.x,p.y);              // ang: оройгоос хоёр тийш
  // асах мөч: оройгоос хоёр тийш гүйж, эхэндээ анивчина
  float on=smoothstep(.15,1.9,t), fl=t<2.6?(h(vec2(floor(t*13.),3.))>.34?1.:.28):1.;
  float lit=smoothstep(0.,.35,on*2.2-abs(ang))*fl, br=.8+.2*sin(t*1.15);
  float sw=sin(t*.42)*1.15, hot=exp(-pow((ang-sw)*3.2,2.));                            // хүрээ дагуу гүйх тод туяа
  vec3 cy=vec3(.25,.88,1.), gr=vec3(.24,1.,.5), neon=mix(cy,gr,.18+.5*hot);
  vec3 col=vec3(0.); float a=0.;
  if(r<1.){
    float z=sqrt(1.-r*r); vec3 n=vec3(p,z);
    n=vec3(n.x,n.y*cos(ph)+n.z*sin(ph),n.z*cos(ph)-n.y*sin(ph));
    float lat=asin(clamp(n.y,-1.,1.)), lon=atan(n.x,n.z)+lon0;
    vec2 uv=vec2(fract(lon/(2.*PI)+.5),.5-lat/PI);
    float L=texture2D(m,vec2(uv.x,uv.y*.5)).r, G=texture2D(m,vec2(uv.x,.5+uv.y*.5)).r;
    vec2 cell=floor(uv*vec2(420.,210.)); float k=h(cell);
    float city=L*smoothstep(k*.8,k*.8+.25,(t-1.2)*.3)*(.8+.2*sin(t*(1.+k*3.)+k*40.)); // хотууд нэг нэгээрээ асна
    float fr=pow(1.-z,2.6), lamb=.45+.55*smoothstep(-.1,1.,p.y);
    col=vec3(.012,.026,.052)+G*vec3(.07,.20,.33)*tex*lamb*(.35+.65*on);
    col+=city*tex*vec3(1.,.74,.38)*1.25;
    col+=neon*fr*(.10+.58*lit*br)*(.75+.9*hot);
    a=smoothstep(1.,1.-px*1.5,r); col*=a;
  }
  float d=abs(r-1.), o=max(r-1.,0.);
  float ring=exp(-d*d/(px*px*2.2))*(.55+.75*hot), halo=(exp(-o*15.)*.27+exp(-o*5.)*.17)*(1.-smoothstep(.22,.6,o))*(r>=1.?1.:0.);
  col+=neon*(ring*lit*br+halo*lit*br*(.75+.85*hot));
  col=min(col,1.); a=max(a,max(col.r,max(col.g,col.b)));                              // Mac дээр өнгө нь тунгалагаас их бол зурагддаггүй
  gl_FragColor=vec4(col,a);
}`,S=(e,o)=>{const n=t.createShader(e);return t.shaderSource(n,o),t.compileShader(n),n},m=t.createProgram();if(t.attachShader(m,S(t.VERTEX_SHADER,"attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}")),t.attachShader(m,S(t.FRAGMENT_SHADER,k)),t.linkProgram(m),!t.getProgramParameter(m,t.LINK_STATUS)){b.classList.add("nogl");return}t.useProgram(m),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW);const C=t.getAttribLocation(m,"p");t.enableVertexAttribArray(C),t.vertexAttribPointer(C,2,t.FLOAT,!1,0,0);const d=Object.fromEntries(["c","rad","t","tex","px","lon0","ph"].map(e=>[e,t.getUniformLocation(m,e)]));let A=0,R=0,g=null;b.append(c);const D=()=>{const e=u.clientWidth,o=u.clientHeight,n=e<700?e*1.4:Math.min(Math.max(e*.78,700),1500),a=n/2,r=o*(e<700?.69:.665),i=Math.min(a*.62,r),s=Math.min(devicePixelRatio||1,e<700?2:1.5),F=o-r+i;c.style.cssText=`position:absolute;left:0;bottom:0;width:${e}px;height:${F}px`,c.width=Math.round(e*s),c.height=Math.round(F*s),t.viewport(0,0,c.width,c.height),g={x:c.width/2,y:(o-r-a)*s,r:a*s,ph:e<700?.1:-.17},(h||A)&&M(performance.now()/1e3)},M=e=>{R||(R=e);const o=h?60:e-R,n=Math.min(1,o/5),a=1-Math.pow(1-n,3);t.uniform2f(d.c,g.x,g.y),t.uniform1f(d.rad,g.r),t.uniform1f(d.px,1/g.r),t.uniform1f(d.t,o),t.uniform1f(d.ph,g.ph),t.uniform1f(d.tex,A?h?1:Math.min(1,(e-A)/1.2):0),t.uniform1f(d.lon0,(104-70*(1-a)+(h?0:42*Math.sin(Math.max(0,o-4)*.07)))*Math.PI/180),t.drawArrays(t.TRIANGLES,0,3)},w=new Image;w.onload=()=>{t.bindTexture(t.TEXTURE_2D,t.createTexture()),t.texImage2D(t.TEXTURE_2D,0,t.LUMINANCE,t.LUMINANCE,t.UNSIGNED_BYTE,w);for(const[e,o]of[[t.TEXTURE_MIN_FILTER,t.LINEAR],[t.TEXTURE_MAG_FILTER,t.LINEAR],[t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE],[t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE]])t.texParameteri(t.TEXTURE_2D,e,o);A=performance.now()/1e3,h&&M(A)},w.src="earth.webp",c.addEventListener("webglcontextlost",()=>{c.remove(),b.classList.add("nogl")}),D();const z=y(M);new ResizeObserver(D).observe(u),new IntersectionObserver(([e])=>z(e.isIntersecting&&c.isConnected)).observe(u)})();
