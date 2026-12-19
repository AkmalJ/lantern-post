'use strict';
/* LANTERN POST — tiny WebGL core: one lit vertex-colour shader with
   sun + hemisphere ambient + aerial fog + emissive, a mesh builder
   with honest primitives, and matrix helpers. GPU depth buffer does
   all occlusion, so nothing can poke through anything else. */
LP.GL = {
  gl: null, prog: null, loc: {},
  init: function (canvas) {
    var gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: false }) ||
      canvas.getContext('experimental-webgl');
    if (!gl) return false;
    var vs = [
      'attribute vec3 aPos; attribute vec3 aNorm; attribute vec4 aCol; attribute float aEm;',
      'uniform mat4 uMVP; varying vec3 vN; varying vec4 vC; varying float vEm; varying vec3 vW;',
      'void main(){ vN=aNorm; vC=aCol; vEm=aEm; vW=aPos; gl_Position=uMVP*vec4(aPos,1.0); }'
    ].join('\n');
    var fs = [
      'precision mediump float;',
      'varying vec3 vN; varying vec4 vC; varying float vEm; varying vec3 vW;',
      'uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmb; uniform vec3 uFogCol;',
      'uniform vec3 uCam; uniform float uFogNear; uniform float uFogFar;',
      'void main(){',
      ' vec3 n=normalize(vN);',
      ' float dif=max(dot(n,normalize(uSunDir)),0.0);',
      ' float hemi=0.5+0.5*n.y;',
      ' vec3 lit=vC.rgb*(uAmb*(0.72+0.38*hemi)+uSunCol*dif);',
      ' vec3 col=mix(lit, vC.rgb*1.25, vEm);',
      ' float dist=distance(uCam,vW);',
      ' float f=smoothstep(uFogNear,uFogFar,dist);',
      ' col=mix(col,uFogCol,f*(1.0-vEm*0.55));',
      ' gl_FragColor=vec4(col,vC.a); }'
    ].join('\n');
    function shader(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var p = this.prog = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p); gl.useProgram(p);
    var self = this;
    ['aPos', 'aNorm', 'aCol', 'aEm'].forEach(function (n) { self.loc[n] = gl.getAttribLocation(p, n); });
    ['uMVP', 'uSunDir', 'uSunCol', 'uAmb', 'uFogCol', 'uCam', 'uFogNear', 'uFogFar'].forEach(function (n) {
      self.loc[n] = gl.getUniformLocation(p, n);
    });
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  },
  setScene: function (pal, cam) {
    var gl = this.gl, L = this.loc;
    gl.uniform3fv(L.uSunDir, pal.sunDir);
    gl.uniform3fv(L.uSunCol, pal.sunCol);
    gl.uniform3fv(L.uAmb, pal.amb);
    gl.uniform3fv(L.uFogCol, pal.fog);
    gl.uniform3fv(L.uCam, cam);
    gl.uniform1f(L.uFogNear, pal.fogNear);
    gl.uniform1f(L.uFogFar, pal.fogFar);
    gl.clearColor(pal.fog[0], pal.fog[1], pal.fog[2], 1);
  },
  upload: function (mesh, dynamic) {
    var gl = this.gl;
    function buf(arr) {
      var b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      return b;
    }
    return {
      pos: buf(mesh.pos), norm: buf(mesh.norm), col: buf(mesh.col), em: buf(mesh.em),
      count: mesh.pos.length / 3, dynamic: !!dynamic
    };
  },
  update: function (handle, mesh) {
    var gl = this.gl;
    function put(b, arr) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    }
    put(handle.pos, mesh.pos); put(handle.norm, mesh.norm); put(handle.col, mesh.col); put(handle.em, mesh.em);
    handle.count = mesh.pos.length / 3;
  },
  draw: function (handle, mvp, translucent) {
    if (!handle || handle.count === 0) return;
    var gl = this.gl, L = this.loc;
    gl.uniformMatrix4fv(L.uMVP, false, mvp);
    if (translucent) gl.depthMask(false); else gl.depthMask(true);
    function bind(b, loc, size) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    }
    bind(handle.pos, L.aPos, 3); bind(handle.norm, L.aNorm, 3);
    bind(handle.col, L.aCol, 4); bind(handle.em, L.aEm, 1);
    gl.drawArrays(gl.TRIANGLES, 0, handle.count);
    gl.depthMask(true);
  }
};

/* ---- matrices (column-major, like WebGL expects) ---- */
LP.matPerspective = function (fovy, aspect, near, far) {
  var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
};
LP.matLookAt = function (eye, center, up) {
  var zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  var zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
  var xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  var xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
  var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1];
};
LP.matMul = function (a, b) {
  var o = new Array(16);
  for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
};

/* ---- transforms: origin + 3x3 basis, applied while building ---- */
LP.xform = function (o, yaw, pitch, roll, scale) {
  yaw = yaw || 0; pitch = pitch || 0; roll = roll || 0; scale = scale || 1;
  var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch),
      cr = Math.cos(roll), sr = Math.sin(roll);
  /* basis = Ry(yaw) * Rx(pitch) * Rz(roll), columns are local axes */
  var m = [
    cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr,
    -cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr,
    sy * cp, -sp, cy * cp
  ];
  for (var i = 0; i < 9; i++) m[i] *= scale;
  return { o: o || [0, 0, 0], m: m };
};
LP.XF_IDENTITY = LP.xform([0, 0, 0], 0, 0, 0, 1);

/* ---- mesh builder ---- */
LP.Mesh = function () {
  this.solid = { pos: [], norm: [], col: [], em: [] };
  this.alpha = { pos: [], norm: [], col: [], em: [] };
};
LP.Mesh.prototype._pt = function (xf, p) {
  var m = xf.m, o = xf.o;
  return [
    o[0] + m[0] * p[0] + m[3] * p[1] + m[6] * p[2],
    o[1] + m[1] * p[0] + m[4] * p[1] + m[7] * p[2],
    o[2] + m[2] * p[0] + m[5] * p[1] + m[8] * p[2]
  ];
};
LP.Mesh.prototype.tri = function (xf, a, b, c, col, em, alpha) {
  var A = this._pt(xf, a), B = this._pt(xf, b), C = this._pt(xf, c);
  var ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
  var vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
  var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  var nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  var t = (alpha !== undefined && alpha < 1) ? this.alpha : this.solid;
  var al = alpha === undefined ? 1 : alpha, e = em || 0;
  [A, B, C].forEach(function (P) {
    t.pos.push(P[0], P[1], P[2]); t.norm.push(nx, ny, nz);
    t.col.push(col[0] / 255, col[1] / 255, col[2] / 255, al); t.em.push(e);
  });
};
/* triangle with explicit per-vertex normals (smooth terrain shading) */
LP.Mesh.prototype.triN = function (pts, norms, col) {
  var t = this.solid;
  for (var i = 0; i < 3; i++) {
    t.pos.push(pts[i][0], pts[i][1], pts[i][2]);
    t.norm.push(norms[i][0], norms[i][1], norms[i][2]);
    t.col.push(col[0] / 255, col[1] / 255, col[2] / 255, 1);
    t.em.push(0);
  }
};
LP.Mesh.prototype.quad = function (xf, a, b, c, d, col, em, alpha) {
  this.tri(xf, a, b, c, col, em, alpha);
  this.tri(xf, a, c, d, col, em, alpha);
};
/* axis-aligned box in local space; optional per-face colour scale */
LP.Mesh.prototype.box = function (xf, cx, cy, cz, sx, sy, sz, col, em, alpha) {
  var x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
  var top = LP.scaleCol(col, 1.08), side = col, dark = LP.scaleCol(col, 0.82);
  this.quad(xf, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, em, alpha);      // top
  this.quad(xf, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], dark, em, alpha);      // bottom
  this.quad(xf, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], side, em, alpha);      // south
  this.quad(xf, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], dark, em, alpha);      // north
  this.quad(xf, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], side, em, alpha);      // east
  this.quad(xf, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], dark, em, alpha);      // west
};
/* tapered tube between two local points */
LP.Mesh.prototype.tube = function (xf, p1, p2, r1, r2, seg, col, em, alpha, capEnd) {
  var dx = p2[0] - p1[0], dy = p2[1] - p1[1], dz = p2[2] - p1[2];
  var len = Math.hypot(dx, dy, dz) || 1; dx /= len; dy /= len; dz /= len;
  var ax = Math.abs(dy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  var ux = ax[1] * dz - ax[2] * dy, uy = ax[2] * dx - ax[0] * dz, uz = ax[0] * dy - ax[1] * dx;
  var ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
  var vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
  for (var i = 0; i < seg; i++) {
    var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    var q = function (p, r, c, s) {
      return [p[0] + (ux * c + vx * s) * r, p[1] + (uy * c + vy * s) * r, p[2] + (uz * c + vz * s) * r];
    };
    this.quad(xf, q(p1, r1, c0, s0), q(p1, r1, c1, s1), q(p2, r2, c1, s1), q(p2, r2, c0, s0), col, em, alpha);
    if (capEnd) this.tri(xf, p2, q(p2, r2, c0, s0), q(p2, r2, c1, s1), LP.scaleCol(col, 0.9), em, alpha);
  }
};
LP.Mesh.prototype.sphere = function (xf, cx, cy, cz, r, col, em, alpha, squashY, seg) {
  seg = seg || 8; squashY = squashY || 1;
  var rings = Math.max(3, (seg / 2) | 0);
  for (var j = 0; j < rings; j++) {
    var p0 = j / rings * Math.PI, p1 = (j + 1) / rings * Math.PI;
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var pt = function (p, a) {
        return [cx + Math.sin(p) * Math.cos(a) * r, cy + Math.cos(p) * r * squashY, cz + Math.sin(p) * Math.sin(a) * r];
      };
      this.quad(xf, pt(p0, a0), pt(p0, a1), pt(p1, a1), pt(p1, a0), col, em, alpha);
    }
  }
};
/* flat disc in local XZ plane */
LP.Mesh.prototype.disc = function (xf, cx, cy, cz, r, col, em, alpha, seg) {
  seg = seg || 20;
  for (var i = 0; i < seg; i++) {
    var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    this.tri(xf, [cx, cy, cz],
      [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r],
      [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r], col, em, alpha);
  }
};
/* flat ring band in local XZ plane */
LP.Mesh.prototype.ringFlat = function (xf, cx, cy, cz, r0, r1, col, em, alpha, seg) {
  seg = seg || 28;
  for (var i = 0; i < seg; i++) {
    var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    this.quad(xf,
      [cx + Math.cos(a0) * r0, cy, cz + Math.sin(a0) * r0],
      [cx + Math.cos(a1) * r0, cy, cz + Math.sin(a1) * r0],
      [cx + Math.cos(a1) * r1, cy, cz + Math.sin(a1) * r1],
      [cx + Math.cos(a0) * r1, cy, cz + Math.sin(a0) * r1], col, em, alpha);
  }
};
