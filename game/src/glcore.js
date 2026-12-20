// LANTERN POST v12 — glcore.js : TRUE WebGL 3D renderer core (big leap).
// Akmal v11: lumayan, 3D kurang dapet, gunung/sungai/pohon/landasan ga rapih,
// butuh lompatan besar. Diagnosis: software-canvas painter = flat shards,
// centroid sorting, no real depth/light. Fix: GPU depth buffer, per-fragment
// sun+hemisphere lighting, aerial fog, procedural detail noise, sky shader.
// Modules: glterrain.js (terrain/mountains/river/runway/roads), glprops.js
// (houses/trees/lanterns), gldyn.js (plane/gates/pouches). HUD/screens stay
// on the 2D canvas above. Fallback: drawScene returns false -> old renderer.
LP.GL = (() => {
  const W = 1280, Hh = 720, F = 690;
  const PAL = {
    dawn: { skyTop: [0.05, 0.16, 0.38], skyMid: [0.22, 0.42, 0.66], skyHor: [0.98, 0.55, 0.28],
      fog: [0.50, 0.62, 0.52], sunDir: [0.78, 0.30, 0.20], sunCol: [1.20, 1.08, 0.84], amb: 0.58 },
    day: { skyTop: [0.08, 0.34, 0.66], skyMid: [0.30, 0.58, 0.82], skyHor: [0.82, 0.90, 0.88],
      fog: [0.62, 0.74, 0.76], sunDir: [-0.34, 0.86, 0.28], sunCol: [1.20, 1.10, 0.92], amb: 0.60 },
    dusk: { skyTop: [0.04, 0.06, 0.24], skyMid: [0.24, 0.16, 0.42], skyHor: [0.98, 0.44, 0.20],
      fog: [0.36, 0.40, 0.48], sunDir: [-0.80, 0.20, 0.16], sunCol: [1.24, 0.90, 0.62], amb: 0.50 },
    // v28 grand dusk showcase gallery (Akmal: bikin lebih bagus tempat
    // showcasenya): deep-teal walls + dark stone floor, warm key light
    // from camera-front-top so the cream hero plane pops like a museum
    // piece under spotlights; dusk fog. Flight palettes untouched.
    showroom: { skyTop: [0.05, 0.12, 0.18], skyMid: [0.10, 0.22, 0.28], skyHor: [0.55, 0.34, 0.22],
      fog: [0.13, 0.22, 0.26], sunDir: [0.55, 0.72, 0.62], sunCol: [1.36, 1.18, 0.94], amb: 0.86 },
  };
  for (const k in PAL) { const d = PAL[k].sunDir, l = Math.hypot(...d); PAL[k].sunDir = d.map(v => v / l); }

  // ---------- mat4 (column-major) ----------
  const I = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
  function mul(a, b) { const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    return o; }
  const tr = (x,y,z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
  const sc = (x,y,z) => [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1];
  const rotX = a => { const c=Math.cos(a),s=Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; };
  const rotY = a => { const c=Math.cos(a),s=Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; };
  const rotZ = a => { const c=Math.cos(a),s=Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; };
  const MAT = { I, mul, tr, sc, rotX, rotY, rotZ,
    compose: (...ms) => ms.reduce((a,b)=>mul(a,b), I()) };

  // ---------- geometry builder ----------
  function geo() {
    const g = { pos: [], col: [], nor: [], alp: [], emi: [] };
    const norm = (a,b,c) => { const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],
      vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
      let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      const l=Math.hypot(nx,ny,nz)||1; return [nx/l,ny/l,nz/l]; };
    g.tri = (a,b,c,col,alpha=1,emis=0,n) => { const nn = n || norm(a,b,c);
      for (const p of [a,b,c]) { g.pos.push(p[0],p[1],p[2]);
        g.col.push(col[0]/255,col[1]/255,col[2]/255);
        g.nor.push(nn[0],nn[1],nn[2]); g.alp.push(alpha); g.emi.push(emis); } };
    g.quad = (a,b,c,d,col,alpha=1,emis=0) => { g.tri(a,b,c,col,alpha,emis); g.tri(a,c,d,col,alpha,emis); };
    // smooth-shaded quad with per-corner colours (terrain/water)
    g.quadC = (a,b,c,d,ca,cb,cc,cd,alpha=1,emis=0) => {
      const n = norm(a,b,c);
      const v=(p,col)=>{g.pos.push(p[0],p[1],p[2]);g.col.push(col[0]/255,col[1]/255,col[2]/255);
        g.nor.push(n[0],n[1],n[2]);g.alp.push(alpha);g.emi.push(emis);};
      v(a,ca);v(b,cb);v(c,cc); v(a,ca);v(c,cc);v(d,cd); };
    // v44: per-corner colour AND per-corner normal (smooth heightfield —
    // flat quad normals made mountain facets read as straight triangles)
    g.quadCN = (a,b,c,d,ca,cb,cc,cd,na,nb,nc,nd,alpha=1,emis=0) => {
      const v=(p,col,n)=>{g.pos.push(p[0],p[1],p[2]);g.col.push(col[0]/255,col[1]/255,col[2]/255);
        g.nor.push(n[0],n[1],n[2]);g.alp.push(alpha);g.emi.push(emis);};
      v(a,ca,na);v(b,cb,nb);v(c,cc,nc); v(a,ca,na);v(c,cc,nc);v(d,cd,nd); };
    g.box = (cx,cy,cz,w,h,d,col,ry=0,alpha=1,emis=0) => {
      const c=Math.cos(ry),s=Math.sin(ry),hw=w/2,hd=d/2;
      const L=(x,y,z)=>[cx+x*c+z*s, cy+y, cz-x*s+z*c];
      const sh=f=>[Math.min(255,col[0]*f),Math.min(255,col[1]*f),Math.min(255,col[2]*f)];
      g.quad(L(-hw,0,hd),L(hw,0,hd),L(hw,h,hd),L(-hw,h,hd),sh(1.0),alpha,emis);
      g.quad(L(hw,0,-hd),L(-hw,0,-hd),L(-hw,h,-hd),L(hw,h,-hd),sh(0.72),alpha,emis);
      g.quad(L(hw,0,hd),L(hw,0,-hd),L(hw,h,-hd),L(hw,h,hd),sh(1.1),alpha,emis);
      g.quad(L(-hw,0,-hd),L(-hw,0,hd),L(-hw,h,hd),L(-hw,h,-hd),sh(0.82),alpha,emis);
      g.quad(L(-hw,h,hd),L(hw,h,hd),L(hw,h,-hd),L(-hw,h,-hd),sh(1.16),alpha,emis); };
    // gable prism roof, ridge along z (ry rotates), base at cy
    g.prism = (cx,cy,cz,w,h,d,col,ry=0,alpha=1,emis=0) => {
      const c=Math.cos(ry),s=Math.sin(ry),hw=w/2,hd=d/2;
      const L=(x,y,z)=>[cx+x*c+z*s, cy+y, cz-x*s+z*c];
      const sh=f=>[Math.min(255,col[0]*f),Math.min(255,col[1]*f),Math.min(255,col[2]*f)];
      g.quad(L(hw,0,hd),L(hw,0,-hd),L(0,h,-hd),L(0,h,hd),sh(1.12),alpha,emis);
      g.quad(L(-hw,0,-hd),L(-hw,0,hd),L(0,h,hd),L(0,h,-hd),sh(0.78),alpha,emis);
      g.tri(L(-hw,0,hd),L(hw,0,hd),L(0,h,hd),sh(0.95),alpha,emis);
      g.tri(L(hw,0,-hd),L(-hw,0,-hd),L(0,h,-hd),sh(0.7),alpha,emis); };
    g.cone = (cx,cy,cz,r,h,col,seg=8,alpha=1,emis=0) => {
      for (let i=0;i<seg;i++){ const a0=i/seg*6.283,a1=(i+1)/seg*6.283;
        const f=0.82+0.3*Math.max(0,Math.cos((a0+a1)/2));
        g.tri([cx+Math.cos(a0)*r,cy,cz+Math.sin(a0)*r],
              [cx+Math.cos(a1)*r,cy,cz+Math.sin(a1)*r],[cx,cy+h,cz],
              [Math.min(255,col[0]*f),Math.min(255,col[1]*f),Math.min(255,col[2]*f)],alpha,emis); } };
    g.sphere = (cx,cy,cz,r,col,seg=8,rings=5,sy=0.82,alpha=1,emis=0) => {
      for (let j=0;j<rings;j++){ const p0=j/rings*Math.PI,p1=(j+1)/rings*Math.PI;
        for (let i=0;i<seg;i++){ const a0=i/seg*6.283,a1=(i+1)/seg*6.283;
          const P=(p,a)=>[cx+Math.sin(p)*Math.cos(a)*r, cy+Math.cos(p)*r*sy, cz+Math.sin(p)*Math.sin(a)*r];
          const f=0.78+0.34*Math.max(0,Math.cos((a0+a1)/2))*Math.sin((p0+p1)/2);
          const cc=[Math.min(255,col[0]*f),Math.min(255,col[1]*f),Math.min(255,col[2]*f)];
          g.quad(P(p0,a0),P(p0,a1),P(p1,a1),P(p1,a0),cc,alpha,emis); } } };
    g.cyl = (cx,cy,cz,r,h,col,seg=8,alpha=1,emis=0) => {
      for (let i=0;i<seg;i++){ const a0=i/seg*6.283,a1=(i+1)/seg*6.283;
        g.quad([cx+Math.cos(a0)*r,cy,cz+Math.sin(a0)*r],[cx+Math.cos(a1)*r,cy,cz+Math.sin(a1)*r],
               [cx+Math.cos(a1)*r,cy+h,cz+Math.sin(a1)*r],[cx+Math.cos(a0)*r,cy+h,cz+Math.sin(a0)*r],col,alpha,emis); } };
    return g;
  }

  let gl=null, prog=null, skyProg=null, uni={}, skyUni={}, failed=false;
  const VS = `attribute vec3 aPos; attribute vec3 aCol; attribute vec3 aNor;
    attribute float aAlp; attribute float aEmi;
    uniform mat4 uMVP; uniform mat4 uModel;
    varying vec3 vCol; varying vec3 vNor; varying vec3 vWorld; varying float vAlp; varying float vEmi;
    void main(){ vec4 w = uModel * vec4(aPos,1.0); vWorld = w.xyz;
      vNor = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNor;
      vCol=aCol; vAlp=aAlp; vEmi=aEmi; gl_Position = uMVP * vec4(aPos,1.0); }`;
  const FS = `precision mediump float;
    varying vec3 vCol; varying vec3 vNor; varying vec3 vWorld; varying float vAlp; varying float vEmi;
    uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uFog; uniform vec3 uCam;
    uniform float uAmb; uniform float uTime; uniform float uAlphaMul;
    float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    void main(){
      vec3 N = normalize(vNor); if (!gl_FrontFacing) N = -N;
      float dif = max(dot(N, uSunDir), 0.0);
      float hemi = 0.5 + 0.5*N.y;
      // procedural detail: two-octave grain breaks flat facets (texture feel)
float det = noise(vWorld.xz*0.35 + vWorld.yy*0.2);
      vec3 base = vCol * (0.86 + det*0.28);
      vec3 col = base * (uAmb*(0.55+0.45*hemi) + dif*uSunCol);
      vec3 V = normalize(uCam - vWorld);
      if (vEmi > 1.5) { // water: fresnel sky + sun glints + moving ripple
        float fres = pow(1.0 - max(dot(N,V),0.0), 2.0);
        float rip = noise(vWorld.xz*0.35 + vec2(uTime*0.7, uTime*1.1));
        // v37 river not blue carpet: large depth patches, elongated current
        // streaks flowing downstream, foam flecks, warm sun path glints
        float depth = noise(vWorld.xz*0.018);
        float flow = noise(vec2(vWorld.x*0.22, vWorld.z*0.016 - uTime*0.55));
        float flow2 = noise(vec2(vWorld.x*0.55 + 7.0, vWorld.z*0.045 - uTime*0.9));
        vec3 deep = base*vec3(0.55,0.8,0.85), shallow = base*vec3(1.15,1.5,1.3);
        vec3 water = mix(deep, shallow, depth*0.75 + flow*0.35);
        water += vec3(0.16,0.26,0.22) * smoothstep(0.55,0.9,flow2);
        water += vec3(0.20,0.22,0.18) * smoothstep(0.86,0.98,flow*flow2*1.6);
        vec3 R = reflect(-uSunDir, N);
        float spec = pow(max(dot(R,V),0.0), 48.0) * (0.4+rip+flow2*0.6);
        col = mix(water*(0.8+dif*0.55), uFog*1.08, 0.07+fres*0.3) + spec*uSunCol*1.7
            + vec3(0.02,0.05,0.05)*rip;
      } else if (vEmi > 0.01) {
        col += vCol * vEmi * (0.85 + 0.15*sin(uTime*3.0 + vWorld.x*0.4 + vWorld.z*0.3));
      }
      float dist = length(uCam - vWorld);
      float fogF = 1.0 - exp(-dist*0.00042);
      col = mix(col, uFog, clamp(fogF,0.0,0.92));
      gl_FragColor = vec4(col, vAlp*uAlphaMul);
    }`;
  const SKYVS = `attribute vec2 aP; varying vec2 vP;
    void main(){ vP=aP; gl_Position=vec4(aP,0.999,1.0); }`;
  const SKYFS = `precision mediump float; varying vec2 vP;
    uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uSunDir;
    uniform vec3 uR; uniform vec3 uU; uniform vec3 uF; uniform float uTime;
    float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ return noise(p)*0.65+noise(p*2.13)*0.35; }
    void main(){
      vec3 dir = normalize(uF*1.92 + uR*vP.x*1.78 + uU*vP.y);
      float h = clamp(dir.y, -0.12, 1.0);
      vec3 col = h < 0.16 ? mix(uHor, uMid, smoothstep(-0.02,0.16,h))
                          : mix(uMid, uTop, smoothstep(0.16,0.75,h));
      float sd = max(dot(dir, uSunDir), 0.0);
      col += uHor * (pow(sd, 220.0)*1.6 + pow(sd, 18.0)*0.42 + pow(sd,3.0)*0.14);
      if (dir.y > 0.015) { // stratified procedural clouds
        vec2 cp = dir.xz / (dir.y + 0.18);
        float cl = fbm(cp*1.15 + vec2(uTime*0.006, 0.0));
        float band = smoothstep(0.02,0.10,dir.y) * (1.0-smoothstep(0.45,0.85,dir.y));
        float cov = smoothstep(0.52,0.78,cl) * band;
        vec3 cloudCol = mix(uHor*0.92, vec3(1.02,0.98,0.94), 0.45+0.4*sd);
        col = mix(col, cloudCol, cov*0.75);
        float cl2 = fbm(cp*3.1 - vec2(uTime*0.01,0.0));
        col = mix(col, cloudCol*1.04, smoothstep(0.6,0.85,cl2)*band*0.35);
      }
      gl_FragColor = vec4(col, 1.0);
    }`;

  function compile(type, src) { const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s; }
  function makeProg(vs, fs) { const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p; }

  const H = { geo, mat: MAT,
    mesh(g, dynamic=false) {
      const n = g.pos.length/3, data = new Float32Array(n*11);
      for (let i=0;i<n;i++){ data.set([g.pos[i*3],g.pos[i*3+1],g.pos[i*3+2],
        g.col[i*3],g.col[i*3+1],g.col[i*3+2], g.nor[i*3],g.nor[i*3+1],g.nor[i*3+2],
        g.alp[i], g.emi[i]], i*11); }
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
      return { buf, n, dynamic, data, cap: data.length };
    },
    update(mesh, g) { // dynamic geometry reuse
      const n = g.pos.length/3;
      if (!mesh.data || mesh.data.length < n*11) mesh.data = new Float32Array(Math.max(n*11, 65536));
      for (let i=0;i<n;i++){ mesh.data.set([g.pos[i*3],g.pos[i*3+1],g.pos[i*3+2],
        g.col[i*3],g.col[i*3+1],g.col[i*3+2], g.nor[i*3],g.nor[i*3+1],g.nor[i*3+2],
        g.alp[i], g.emi[i]], i*11); }
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      // v56: bufferData() reallocates GPU storage every call — doing it
      // for every dynamic mesh every frame is a classic hitch source.
      // Reallocate only when growing; otherwise stream with bufferSubData.
      if (!mesh.cap || mesh.cap < n*11) {
        mesh.cap = Math.max(n*11, (mesh.cap || 0) * 2, 65536);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.cap * 4, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.data.subarray(0, n*11));
      mesh.n = n; return mesh;
    },
    chunked(g, size=850) { // split static geometry into z-chunks for culling
      const buckets = new Map();
      for (let i=0;i<g.pos.length;i+=9){
        const cz=(g.pos[i+2]+g.pos[i+5]+g.pos[i+8])/3;
        const k=Math.floor(cz/size);
        if(!buckets.has(k)) buckets.set(k, geo());
        const b=buckets.get(k);
        for(let v=0;v<3;v++){ const j=i/3+v;
          b.pos.push(g.pos[j*3],g.pos[j*3+1],g.pos[j*3+2]);
          // g.col is already 0..1 (geo.tri divides by 255) and H.mesh copies
          // it verbatim — multiplying by 255 here clamped every static chunk
          // (terrain/props/runway) to white in v12. Keep 0..1.
          b.col.push(g.col[j*3],g.col[j*3+1],g.col[j*3+2]);
          b.nor.push(g.nor[j*3],g.nor[j*3+1],g.nor[j*3+2]);
          b.alp.push(g.alp[j]); b.emi.push(g.emi[j]); }
      }
      return [...buckets.entries()].map(([k,b])=>({mesh:H.mesh(b), z0:k*size, z1:(k+1)*size, n:b.pos.length/3}));
    },
    drawChunks(chunks, env) {
      for (const c of chunks){
        const cz=(c.z0+c.z1)/2;
        const dz=cz-env.cam[2], dx=0-env.cam[0];
        const ahead=dx*env.F[0]+dz*env.F[2];
        if (ahead < -700 || ahead > 3000) continue;
        H.draw(c.mesh, env);
      }
    },
    draw(mesh, env, model, alphaMul=1) {
      if (!mesh || !mesh.n) return;
      gl.useProgram(prog);
      const m = model || I();
      gl.uniformMatrix4fv(uni.uModel, false, m);
      gl.uniformMatrix4fv(uni.uMVP, false, mul(env.vp, m));
      gl.uniform1f(uni.uAlphaMul, alphaMul);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      const st = 44;
      gl.enableVertexAttribArray(uni.aPos); gl.vertexAttribPointer(uni.aPos,3,gl.FLOAT,false,st,0);
      gl.enableVertexAttribArray(uni.aCol); gl.vertexAttribPointer(uni.aCol,3,gl.FLOAT,false,st,12);
      gl.enableVertexAttribArray(uni.aNor); gl.vertexAttribPointer(uni.aNor,3,gl.FLOAT,false,st,24);
      gl.enableVertexAttribArray(uni.aAlp); gl.vertexAttribPointer(uni.aAlp,1,gl.FLOAT,false,st,36);
      gl.enableVertexAttribArray(uni.aEmi); gl.vertexAttribPointer(uni.aEmi,1,gl.FLOAT,false,st,40);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
    },
  };

  function basis(yaw, pitch, roll) {
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),
          cr=Math.cos(roll),sr=Math.sin(roll);
    // forward +z rotated pitch then yaw (matches game heading convention)
    const Fv=[sy*cp, sp, cy*cp];
    let Rv=[cy,0,-sy], Uv=[-sy*sp,cp,-cy*sp];
    const R2=[Rv[0]*cr+Uv[0]*sr, Rv[1]*cr+Uv[1]*sr, Rv[2]*cr+Uv[2]*sr];
    const U2=[Uv[0]*cr-Rv[0]*sr, Uv[1]*cr-Rv[1]*sr, Uv[2]*cr-Rv[2]*sr];
    return {R:R2,U:U2,F:Fv};
  }
  const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

  let modules=null, skyBuf=null;
  function init(canvas) {
    if (failed) return false;
    if (gl) return true;
    try {
      // preserveDrawingBuffer:false — we redraw every rAF, and keeping
      // the buffer forces an extra copy in compositing (frame pacing).
      gl = canvas.getContext("webgl", { antialias:true, alpha:false, depth:true,
        preserveDrawingBuffer:false, powerPreference:"high-performance" });
      if (!gl) { failed=true; return false; }
      prog = makeProg(VS, FS); skyProg = makeProg(SKYVS, SKYFS);
      for (const n of ["uMVP","uModel","uSunDir","uSunCol","uFog","uCam","uAmb","uTime","uAlphaMul"])
        uni[n]=gl.getUniformLocation(prog,n);
      for (const n of ["aPos","aCol","aNor","aAlp","aEmi"]) uni[n]=gl.getAttribLocation(prog,n);
      for (const n of ["uTop","uMid","uHor","uSunDir","uR","uU","uF","uTime"])
        skyUni[n]=gl.getUniformLocation(skyProg,n);
      skyUni.aP=gl.getAttribLocation(skyProg,"aP");
      skyBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,skyBuf);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 3,-1, -1,3]),gl.STATIC_DRAW);
      modules = {
        terrain: LP.GLTerrain ? LP.GLTerrain.build(H) : null,
        props: LP.GLProps ? LP.GLProps.build(H) : null,
        dyn: LP.GLDyn ? LP.GLDyn.build(H) : null,
      };
      return true;
    } catch(e) { console.error("GL init", e); failed=true; return false; }
  }

  function drawScene(canvas, S) {
    if (!init(canvas)) return false;
    const garage = S.screen === "garage";
    const pal = garage ? PAL.showroom : (PAL[S.sortie.phase] || PAL.dawn), p = S.plane, t = S.t;
    const cockpit = S.camMode === "cockpit";
    const pb = basis(p.heading, p.pitch, p.roll);
    let cam, camB;
    // v56 camera damping, refresh-rate independent (old _camRoll used a
    // fixed 0.07/frame: twice as fast at 120 Hz as at 60). Frozen shot
    // presets and teleports snap so review frames stay deterministic.
    const fdt = Math.min(0.05, S._frameDt || 1/60);
    const damp = (x, target, rate) => x + (target - x) * (1 - Math.exp(-rate * fdt));
    const dampV = (cur, target, rate) => cur.map((v, i) => damp(v, target[i], rate));
    if (cockpit) {
      cam=[p.x+pb.F[0]*6+pb.U[0]*5, p.y+pb.F[1]*6+pb.U[1]*5, p.z+pb.F[2]*6+pb.U[2]*5];
      const want = { h: p.heading + (S.camYawOff || 0), pi: p.pitch * 0.55 - 0.02, ro: p.roll * 0.34 };
      if (S.frozen || !S._cock) S._cock = { ...want };
      else {
        let dh = (want.h - S._cock.h) % (Math.PI * 2);
        if (dh > Math.PI) dh -= Math.PI * 2; else if (dh < -Math.PI) dh += Math.PI * 2;
        S._cock.h += dh * (1 - Math.exp(-16 * fdt));
        S._cock.pi = damp(S._cock.pi, want.pi, 16);
        S._cock.ro = damp(S._cock.ro, want.ro, 16);
      }
      camB=basis(S._cock.h, S._cock.pi, S._cock.ro);
    } else {
      S._cock = null;
      const back=S.camDist||64, side=S.camSide||0, up=S.camUp===undefined?14:S.camUp;
      let wantCam=[p.x-pb.F[0]*back+pb.R[0]*side, p.y-pb.F[1]*back+up+pb.R[1]*side,
           p.z-pb.F[2]*back+pb.R[2]*side];
      const look=S.camLook===undefined?205:S.camLook;
      let wantTgt=[p.x+pb.F[0]*look+pb.R[0]*(S.camLookSide||0),
                 p.y+pb.F[1]*look+(S.camLookY===undefined?-24:S.camLookY),
                 p.z+pb.F[2]*look+pb.R[2]*(S.camLookSide||0)];
      const snap = S.frozen || garage || !S._camPos || !S._camTgt ||
        Math.hypot(wantCam[0]-S._camPos[0], wantCam[1]-S._camPos[1], wantCam[2]-S._camPos[2]) > 260;
      if (snap) { S._camPos = wantCam; S._camTgt = wantTgt; }
      else { S._camPos = dampV(S._camPos, wantCam, 9); S._camTgt = dampV(S._camTgt, wantTgt, 11); }
      cam = [...S._camPos];
      const tgt = S._camTgt;
      let Fv=norm([tgt[0]-cam[0],tgt[1]-cam[1],tgt[2]-cam[2]]);
      let Rv=norm(cross([0,1,0],Fv)); let Uv=cross(Fv,Rv);
      const yaw=S.camYawOff||0;
      if (yaw){const cy=Math.cos(yaw),sy=Math.sin(yaw);
        const F2=[Fv[0]*cy+Rv[0]*sy,Fv[1]*cy+Rv[1]*sy,Fv[2]*cy+Rv[2]*sy];
        Rv=[Rv[0]*cy-Fv[0]*sy,Rv[1]*cy-Fv[1]*sy,Rv[2]*cy-Fv[2]*sy]; Fv=F2; Uv=cross(Fv,Rv);}
      S._camRoll = S.frozen ? p.roll * 0.13 : damp(S._camRoll || 0, p.roll * 0.13, 4.5);
      const ra=S._camRoll+(S.camPitchOff||0),cr=Math.cos(ra),sr=Math.sin(ra);
      camB={R:[Rv[0]*cr+Uv[0]*sr,Rv[1]*cr+Uv[1]*sr,Rv[2]*cr+Uv[2]*sr],
            U:[Uv[0]*cr-Rv[0]*sr,Uv[1]*cr-Rv[1]*sr,Uv[2]*cr-Rv[2]*sr],F:Fv};
    }
    cam[1]=Math.max(cam[1], LP.World.groundH(cam[0],cam[2])+16);
    // view-projection: clip = P * V, V rows = R,U,-F (GL forward -z)
    const fx=F/(W/2), fy=F/(Hh/2), near=4, far=9000;
    const P=[fx,0,0,0, 0,fy,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0];
    const R=camB.R,U=camB.U,Fv=camB.F;
    const V=[R[0],U[0],-Fv[0],0, R[1],U[1],-Fv[1],0, R[2],U[2],-Fv[2],0,
      -(R[0]*cam[0]+R[1]*cam[1]+R[2]*cam[2]),
      -(U[0]*cam[0]+U[1]*cam[1]+U[2]*cam[2]),
      (Fv[0]*cam[0]+Fv[1]*cam[1]+Fv[2]*cam[2]),1];
    const env={S,t,pal,cam,R,U,F:Fv,vp:mul(P,V),H,cockpit,phase:S.sortie.phase};
    // v47: HUD reticle/distance-sign/drop-lead project through S._proj,
    // which only the old canvas renderer set — dead since the v12 WebGL
    // switch. Same camera basis + focal as the GL view-projection above.
    S._cam=cam;
    S._proj=pt=>{
      const rx=pt[0]-cam[0], ry=pt[1]-cam[1], rz=pt[2]-cam[2];
      const d=rx*Fv[0]+ry*Fv[1]+rz*Fv[2];
      if (d<6) return null;
      return [W/2+F*(rx*R[0]+ry*R[1]+rz*R[2])/d,
              Hh/2-F*(rx*U[0]+ry*U[1]+rz*U[2])/d, d];
    };
    gl.viewport(0,0,W,Hh);
    gl.clearColor(pal.fog[0],pal.fog[1],pal.fog[2],1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    // sky
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
    gl.useProgram(skyProg);
    gl.uniform3fv(skyUni.uTop,pal.skyTop); gl.uniform3fv(skyUni.uMid,pal.skyMid);
    gl.uniform3fv(skyUni.uHor,pal.skyHor); gl.uniform3fv(skyUni.uSunDir,pal.sunDir);
    gl.uniform3fv(skyUni.uR,R); gl.uniform3fv(skyUni.uU,U); gl.uniform3fv(skyUni.uF,Fv);
    gl.uniform1f(skyUni.uTime,t);
    gl.bindBuffer(gl.ARRAY_BUFFER,skyBuf);
    gl.enableVertexAttribArray(skyUni.aP);
    gl.vertexAttribPointer(skyUni.aP,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.disableVertexAttribArray(skyUni.aP);
    // world
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(prog);
    gl.uniform3fv(uni.uSunDir,pal.sunDir); gl.uniform3fv(uni.uSunCol,pal.sunCol);
    gl.uniform3fv(uni.uFog,pal.fog); gl.uniform3fv(uni.uCam,cam);
    gl.uniform1f(uni.uAmb,pal.amb); gl.uniform1f(uni.uTime,t);
    // garage = indoor showroom set (gldyn), no outdoor terrain/village clutter
    if (!garage && modules.terrain) modules.terrain.draw(env);
    if (!garage && modules.props) modules.props.draw(env);
    if (modules.dyn) modules.dyn.draw(env);
    return true;
  }
  return { drawScene, PAL, basis };
})();
