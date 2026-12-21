/* Original offline 3D guild hall. No external textures, libraries or game assets.
   Uses real perspective projection and WebGL depth testing; HTML labels are
   projected to the wooden board surfaces for accessible interaction. */
(() => {
  'use strict';
  const STEP=4.1, PWIDTH=3.05, PHEIGHT=1.62, CENTER_Y=2.03, FRONT=.40;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
  const scale=(c,n)=>c.map(x=>x*n);
  const vert=`
    attribute vec3 aPosition; attribute vec3 aColor; attribute vec3 aNormal;
    uniform mat4 uVP; varying vec3 vColor; varying vec3 vPos; varying vec3 vNormal;
    void main(){gl_Position=uVP*vec4(aPosition,1.0);vColor=aColor;vPos=aPosition;vNormal=aNormal;}
  `;
  const frag=`
    precision mediump float;
    varying vec3 vColor; varying vec3 vPos; varying vec3 vNormal;
    uniform vec3 uCamera;
    void main(){
      vec3 n=normalize(vNormal);
      float shade=.75+.23*max(0.0,dot(n,normalize(vec3(-.45,.8,1.0))));
      float grain=sin(vPos.x*14.0+sin(vPos.y*23.0)*.9+vPos.z*13.0)*.018;
      float fog=smoothstep(10.0,32.0,distance(vPos,uCamera));
      float lampX=mod(vPos.x,4.1)-2.05;
      float glow=exp(-.70*(lampX*lampX+pow(vPos.y-2.73,2.0)+pow(vPos.z-.5,2.0)));
      vec3 col=vColor*(shade+grain)+vec3(.17,.09,.025)*glow;
      gl_FragColor=vec4(mix(col,vec3(.065,.086,.073),fog*.78),1.0);
    }
  `;
  function shader(gl,type,src){
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('Shader 3D indisponível');}
    return s;
  }
  function program(gl){
    const vs=shader(gl,gl.VERTEX_SHADER,vert),fs=shader(gl,gl.FRAGMENT_SHADER,frag),p=gl.createProgram();
    gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('WebGL indisponível');}
    return p;
  }
  function perspective(fov,aspect,near,far){
    const f=1/Math.tan(fov/2),nf=1/(near-far);
    return [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0];
  }
  function multiply(a,b){
    const m=new Float32Array(16);
    for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)m[col*4+row]+=a[k*4+row]*b[col*4+k];
    return m;
  }
  function view(x,y,z,pitch){
    const c=Math.cos(pitch),s=Math.sin(pitch);
    // Camera faces toward the back wall (-Z), with a gentle downward pitch.
    return [1,0,0,0, 0,c,-s,0, 0,s,c,0, -x,-c*y-s*z,s*y-c*z,1];
  }
  function project(m,x,y,z,w,h){
    const tx=m[0]*x+m[4]*y+m[8]*z+m[12],ty=m[1]*x+m[5]*y+m[9]*z+m[13],tw=m[3]*x+m[7]*y+m[11]*z+m[15];
    return {x:(tx/tw*.5+.5)*w,y:(.5-ty/tw*.5)*h,visible:tw>0};
  }
  function geometry(count){
    const a=[],width=(count-1)*STEP+8,left=-4,right=left+width;
    function face(v,normal,color){
      for(const i of [0,1,2,0,2,3])a.push(...v[i],...color,...normal);
    }
    function box(x,y,z,w,h,d,color){
      let c=Array.isArray(color)?color:hex(color),X=x+w/2,O=x-w/2,Y=y+h/2,B=y-h/2,Z=z+d/2,F=z-d/2;
      face([[O,B,Z],[X,B,Z],[X,Y,Z],[O,Y,Z]],[0,0,1],c);
      face([[X,B,F],[O,B,F],[O,Y,F],[X,Y,F]],[0,0,-1],scale(c,.85));
      face([[X,B,Z],[X,B,F],[X,Y,F],[X,Y,Z]],[1,0,0],scale(c,.87));
      face([[O,B,F],[O,B,Z],[O,Y,Z],[O,Y,F]],[-1,0,0],scale(c,.93));
      face([[O,Y,Z],[X,Y,Z],[X,Y,F],[O,Y,F]],[0,1,0],scale(c,1.06));
      face([[O,B,F],[X,B,F],[X,B,Z],[O,B,Z]],[0,-1,0],scale(c,.76));
    }
    // Stone walls, timber corridor and individually shaded floor planks.
    box((left+right)/2,2.45,-.52,width,4.9,.62,'#35433c');
    for(let j=0;j<5;j++)for(let k=-2;k<Math.ceil(width/1.65)+1;k++){
      const x=left+k*1.65+(j%2?.81:0);
      if(x<left||x>right)continue;
      const colors=['#455349','#3e4b42','#414f45','#39473e'];
      box(x,.49+j*.96,-.17,1.60,.91,.10,colors[Math.abs(k*3+j*7)%colors.length]);
    }
    box((left+right)/2,-.14,4,width,.28,10,'#483c2c');
    for(let j=0;j<9;j++)for(let i=-1;i<Math.ceil(width/1.4);i++){
      const x=left+i*1.4+(j%2?.70:0);
      if(x<left-.2||x>right+.2)continue;
      box(x,.005,.5+j*1.02,1.36,.025,.98,['#756047','#6b563d','#63513a','#7c684b'][Math.abs(i*7+j*3)%4]);
    }
    box((left+right)/2,4.53,3.4,width,.24,8.2,'#34362b');
    box((left+right)/2,4.18,.11,width,.26,.49,'#5c4028');
    box((left+right)/2,.18,.04,width,.36,.24,'#46331f');
    for(let i=-1;i<count;i++){
      const x=i*STEP+STEP/2;
      box(x,2.32,.04,.27,4.62,.42,'#735033');
      box(x,.23,.12,.52,.46,.55,'#4b3925');
      box(x,4.16,.15,.56,.38,.72,'#956741');
      box(x,3.94,2.4,.22,.24,5,'#684a32');
      // Warm wall lanterns with iron frames.
      box(x,2.73,.36,.26,.58,.22,'#3b2f22');
      box(x,2.73,.51,.17,.36,.1,'#f8c575');
      box(x,2.95,.51,.32,.12,.30,'#463222');
      box(x,2.51,.51,.30,.10,.28,'#463222');
    }
    for(let i=0;i<count;i++){
      const x=i*STEP, cap='#936138',dark='#4e2e1b';
      // Timber supporting posts; the sign has a physical inset, gold edging,
      // individual planks, and iron fasteners, all built out of 3D geometry.
      box(x-1.05,.93,.07,.17,1.86,.23,dark);
      box(x+1.05,.93,.07,.17,1.86,.23,dark);
      box(x,CENTER_Y,.09,PWIDTH+.15,PHEIGHT+.18,.22,dark);
      box(x,CENTER_Y,.235,PWIDTH,PHEIGHT,.21,'#6e4027');
      for(let row=0;row<3;row++)box(x,CENTER_Y-.51+row*.51,.35,PWIDTH-.28,.49,.07,['#795034','#805438','#71462e'][row]);
      box(x,CENTER_Y+PHEIGHT/2-.075,.37,PWIDTH,.15,.12,cap);
      box(x,CENTER_Y-PHEIGHT/2+.075,.37,PWIDTH,.15,.12,cap);
      box(x-PWIDTH/2+.075,CENTER_Y,.37,.15,PHEIGHT,.12,cap);
      box(x+PWIDTH/2-.075,CENTER_Y,.37,.15,PHEIGHT,.12,cap);
      for(const dx of [-1.32,1.32])for(const dy of [-.62,.62])box(x+dx,CENTER_Y+dy,.47,.075,.075,.05,'#d4a66b');
      box(x,3.15,.125,.63,.16,.23,'#8e6945');
    }
    return new Float32Array(a);
  }

  function init(section,{initialIndex=0,onMove=()=>{}}={}){
    const canvas=section.querySelector('canvas'),area=section.querySelector('.hall-viewport');
    const labels=[...section.querySelectorAll('.hall-plaque')];
    const left=section.querySelector('[data-hall-move="-1"]'),right=section.querySelector('[data-hall-move="1"]');
    const focus=section.querySelector('[data-hall-focus]');
    const count=labels.length;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gl,p,buf,loc,disposed=false,frame=0,observer=null,drag=null,preventClick=false,selected=clamp(initialIndex,0,count-1);
    let pos=selected*STEP,target=pos,last=0,tipIndex=-1;
    function setFocus(){
      const current=clamp(Math.round(target/STEP),0,count-1);
      selected=current;onMove(current);
      left.disabled=current===0;right.disabled=current===count-1;
      if(focus&&tipIndex!==current){tipIndex=current;focus.textContent=labels[current].dataset.label+' · '+(current+1)+' de '+count;}
    }
    function moveTo(index){
      target=clamp(index,0,count-1)*STEP;setFocus();drawSoon();
    }
    function step(n){moveTo(selected+n)}
    function drawSoon(){if(!disposed&&!frame)frame=requestAnimationFrame(draw)}
    function draw(t){
      frame=0;if(disposed)return;
      const dt=last?Math.min(45,t-last):16;last=t;
      const dist=target-pos;
      pos=reduced||drag?target:pos+dist*(1-Math.exp(-dt/95));
      if(Math.abs(dist)<.004)pos=target;
      const w=area.clientWidth,h=area.clientHeight;if(!w||!h)return;
      const dpr=Math.min(devicePixelRatio||1,1.65),cw=Math.round(w*dpr),ch=Math.round(h*dpr);
      if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
      const cameraY=1.92,cameraZ=w/h<.85?5.65:5.25,pitch=-.115;
      const vp=multiply(perspective(49*Math.PI/180,w/h,.1,50),view(pos,cameraY,cameraZ,pitch));
      gl.viewport(0,0,cw,ch);gl.clearColor(.065,.086,.073,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.useProgram(p);gl.uniformMatrix4fv(loc.vp,false,vp);gl.uniform3f(loc.camera,pos,cameraY,cameraZ);
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      for(const [attr,offset] of [[loc.pos,0],[loc.color,12],[loc.normal,24]]){gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,3,gl.FLOAT,false,36,offset);}
      gl.drawArrays(gl.TRIANGLES,0,loc.vertices);
      for(let i=0;i<count;i++){
        const x=i*STEP, center=project(vp,x,CENTER_Y,FRONT,w,h),a=project(vp,x-PWIDTH/2+.22,CENTER_Y,FRONT,w,h),b=project(vp,x+PWIDTH/2-.22,CENTER_Y,FRONT,w,h),top=project(vp,x,CENTER_Y+PHEIGHT/2-.16,FRONT,w,h),bottom=project(vp,x,CENTER_Y-PHEIGHT/2+.16,FRONT,w,h);
        const bw=Math.abs(b.x-a.x),bh=Math.abs(bottom.y-top.y);
        const visible=center.visible&&b.x>0&&a.x<w&&bottom.y>0&&top.y<h;
        const button=labels[i];button.hidden=!visible;
        if(visible){
          button.style.left=center.x+'px';button.style.top=center.y+'px';button.style.width=bw+'px';button.style.height=bh+'px';
          button.style.setProperty('--plaque-title',clamp(bw*.15,18,34)+'px');
          button.style.setProperty('--plaque-small',clamp(bw*.077,10,15)+'px');
          button.tabIndex=(a.x>=-10&&b.x<=w+10)?0:-1;
        }
      }
      if(Math.abs(pos-target)>.004)drawSoon();else last=0;
    }
    function down(e){
      if(e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,start:target};preventClick=false;
    }
    function dragMove(e){
      if(!drag||e.pointerId!==drag.id)return;
      const dx=e.clientX-drag.x;
      if(Math.abs(dx)<7&&!preventClick)return;
      if(!preventClick){preventClick=true;area.setPointerCapture?.(e.pointerId);area.classList.add('dragging');}
      target=clamp(drag.start-dx*STEP/Math.max(area.clientWidth*.58,130),0,(count-1)*STEP);
      setFocus();drawSoon();
    }
    function end(e){
      if(e.type==='lostpointercapture'&&e.target!==area)return; // touch implicit capture transfers from child to viewport
      if(!drag||e.pointerId!==drag.id)return;
      drag=null;area.classList.remove('dragging');moveTo(Math.round(target/STEP));
    }
    function clickCapture(e){if(preventClick&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();preventClick=false;}}
    function key(e){
      if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a'){e.preventDefault();step(-1)}
      else if(e.key==='ArrowRight'||e.key.toLowerCase()==='d'){e.preventDefault();step(1)}
      else if(e.key==='Home'){e.preventDefault();moveTo(0)}
      else if(e.key==='End'){e.preventDefault();moveTo(count-1)}
    }
    function wheel(e){
      if(Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Math.abs(e.deltaX)>12){e.preventDefault();target=clamp(target+e.deltaX*STEP/area.clientWidth,0,(count-1)*STEP);setFocus();drawSoon();}
    }
    function fail(){
      section.classList.add('hall-unavailable');section.querySelector('.hall-fallback').hidden=false;
      area.hidden=true;section.querySelector('.hall-controls').hidden=true;
    }
    function lost(e){e.preventDefault();dispose();fail()}
    function dispose(){
      if(disposed)return;disposed=true;
      if(frame)cancelAnimationFrame(frame);observer?.disconnect();
      window.removeEventListener('resize',drawSoon);area.removeEventListener('pointerdown',down);area.removeEventListener('pointermove',dragMove);area.removeEventListener('pointerup',end);area.removeEventListener('pointercancel',end);area.removeEventListener('lostpointercapture',end);
      area.removeEventListener('click',clickCapture,true);area.removeEventListener('keydown',key);area.removeEventListener('wheel',wheel);canvas.removeEventListener('webglcontextlost',lost);
      if(gl){if(buf)gl.deleteBuffer(buf);if(p)gl.deleteProgram(p);gl.getExtension('WEBGL_lose_context')?.loseContext();}
    }
    if(!canvas||!count)return ()=>{};
    try{
      gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,powerPreference:'low-power'});
      if(!gl)throw Error('WebGL indisponível');
      p=program(gl);const vertices=geometry(count);buf=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      loc={pos:gl.getAttribLocation(p,'aPosition'),color:gl.getAttribLocation(p,'aColor'),normal:gl.getAttribLocation(p,'aNormal'),vp:gl.getUniformLocation(p,'uVP'),camera:gl.getUniformLocation(p,'uCamera'),vertices:vertices.length/9};
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      left.addEventListener('click',()=>step(-1));right.addEventListener('click',()=>step(1));
      area.addEventListener('pointerdown',down);area.addEventListener('pointermove',dragMove);area.addEventListener('pointerup',end);area.addEventListener('pointercancel',end);area.addEventListener('lostpointercapture',end);area.addEventListener('click',clickCapture,true);area.addEventListener('keydown',key);area.addEventListener('wheel',wheel,{passive:false});
      canvas.addEventListener('webglcontextlost',lost);
      if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(drawSoon);observer.observe(area)}else window.addEventListener('resize',drawSoon);
      setFocus();drawSoon();
    }catch(e){dispose();fail();}
    return dispose;
  }
  window.EdenHall={init};
})();
