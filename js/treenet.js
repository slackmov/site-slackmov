/* SlackMov: treenet 3D que se tece sozinha.
   Cada corda é um tubo; os vértices guardam o "momento" (aT) em que entram na trama.
   O vertex shader decide se aquele trecho já assentou, está no ar ou ainda não existe. */
(function () {
  var host = document.getElementById('cena');
  if (!host || !window.THREE) return;
  var T = window.THREE;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = Math.min(innerWidth, innerHeight) < 620;

  var renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { return; }               // sem WebGL: fica a imagem de fundo
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75));
  host.appendChild(renderer.domElement);

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(36, 1, 0.1, 80);
  var FLOOR = -2.7;

  var U = {
    uTime: { value: 0 }, uP: { value: calm ? 1.2 : 0 }, uNight: { value: 0 },
    uPress: { value: new T.Vector4(0, 0, 0, 0) },
    uRip: { value: new T.Vector4(0, 0, -10, 0) }
  };

  /* ---------- luz e neblina compartilhadas ---------- */
  var LIGHT = [
    'uniform float uNight; uniform float uTime;',
    'const vec3 FOGD = vec3(0.115,0.420,0.400);',
    'const vec3 FOGN = vec3(0.075,0.045,0.200);',
    'vec3 lit(vec3 c, vec3 n){',
    '  float s = max(dot(n, normalize(vec3(0.45,0.85,-0.28))), 0.0);',
    '  float h = 0.5 + 0.5*n.y;',
    '  vec3 day = c*(mix(vec3(0.16,0.27,0.22), vec3(0.50,0.62,0.52), h) + vec3(1.0,0.90,0.66)*s*0.95);',
    '  vec3 ngt = c*mix(vec3(0.05,0.03,0.12), vec3(0.20,0.13,0.44), h);',
    '  return mix(day, ngt, uNight); }',
    'vec3 fog(vec3 c, float d){',
    '  float f = smoothstep(9.0, 30.0, d);',
    '  return mix(c, mix(FOGD,FOGN,uNight), f); }'
  ].join('\n');

  /* ---------- forma da rede ---------- */
  var A = [                                        // pontos de ancoragem nas árvores
    [-4.7, 0.95, -2.3], [-0.5, 1.35, -4.5], [4.5, 1.0, -2.9], [5.1, 0.35, 2.3], [-4.6, 0.25, 2.9]
  ];
  var cx = 0, cz = 0;
  A.forEach(function (a) { cx += a[0] / 5; cz += a[2] / 5; });
  var B = [], EDGE = 40;                           // contorno com as bordas puxadas para dentro
  A.forEach(function (a, i) {
    var b = A[(i + 1) % 5], pull = i === 3 ? 0.13 : 0.2;
    var mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
    mx += (cx - mx) * pull * 2; mz += (cz - mz) * pull * 2;
    for (var k = 0; k < EDGE; k++) {
      var t = k / EDGE, u = 1 - t;
      B.push([u * u * a[0] + 2 * u * t * mx + t * t * b[0],
        a[1] * u + b[1] * t - Math.sin(Math.PI * t) * 0.22,
        u * u * a[2] + 2 * u * t * mz + t * t * b[2]]);
    }
  });
  function height(x, z) {
    var w = 0, h = 0, dm = 1e9;
    for (var i = 0; i < B.length; i += 2) {
      var dx = B[i][0] - x, dz = B[i][2] - z, d2 = dx * dx + dz * dz, q = 1 / (d2 * d2 + 1e-4);
      w += q; h += q * B[i][1]; if (d2 < dm) dm = d2;
    }
    var e = 1 - Math.exp(-Math.sqrt(dm) / 1.25);
    return [h / w - e * 0.62, e];
  }

  /* ---------- cores: uma bromélia vista de cima ---------- */
  var C = {
    miolo: [1.0, 0.84, 0.20], petala: [1.0, 0.42, 0.10], borda: [1.0, 0.96, 0.90],
    fora: [0.12, 0.84, 0.82], folha: [1.0, 0.34, 0.62], corda: [1.0, 0.90, 0.70]
  };
  function tint(x, z) {
    var dx = (x - cx) / 1.12, dz = (z - cz - 0.15), r = Math.sqrt(dx * dx + dz * dz), a = Math.atan2(dz, dx) + 0.35;
    var pet = 1.15 + 1.65 * Math.pow(Math.abs(Math.cos(a * 2.5)), 0.9);
    if (r < 0.75) return C.miolo;
    if (r < pet) return C.petala;
    if (r < pet + 0.26) return C.borda;
    if (r < pet + 1.35) return C.fora;
    return C.folha;
  }

  /* ---------- construtor de tubos ---------- */
  var buf = { p: [], n: [], c: [], d: [], e: [], i: [] };
  function tube(pts, rad, sides, id, loose) {
    // pts: [x,y,z, r,g,b, t, borda]
    var base = buf.p.length / 3, len = 0;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      var tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], l = Math.hypot(tx, ty, tz) || 1;
      tx /= l; ty /= l; tz /= l;
      var sx = -tz, sz = tx, sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
      var ux = -sz * ty, uy = sz * tx - sx * tz, uz = sx * ty;
      if (uy < 0) { ux = -ux; uy = -uy; uz = -uz; }
      if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
      for (var k = 0; k <= sides; k++) {
        var th = k / sides * Math.PI * 2, co = Math.cos(th), si = Math.sin(th);
        buf.p.push(p[0], p[1], p[2]);
        buf.n.push(sx * co + ux * si, uy * si, sz * co + uz * si);
        buf.c.push(p[3], p[4], p[5]);
        buf.d.push(p[6], p[7], len, th);
        buf.e.push(rad, id, loose);
      }
    }
    for (i = 0; i < pts.length - 1; i++) for (k = 0; k < sides; k++) {
      var q = base + i * (sides + 1) + k, w = q + sides + 1;
      buf.i.push(q, w, q + 1, w, w + 1, q + 1);
    }
  }

  /* corda de perímetro, dupla e torcida */
  [0, Math.PI].forEach(function (ph, s) {
    A.forEach(function (_, i) {
      var pts = [];
      for (var k = 0; k <= EDGE; k++) {
        var b = B[(i * EDGE + k) % B.length], th = k * 0.9 + ph;
        pts.push([b[0] + Math.cos(th) * 0.032, b[1] + Math.sin(th) * 0.032, b[2],
          C.corda[0], C.corda[1], C.corda[2], 0.015 + (i * 0.03) + k / EDGE * 0.07, 0]);
      }
      tube(pts, 0.042, 6, i + s * 9, 0.35);
    });
  });

  /* trama: cordas vizinhas se torcem uma na outra, separam e buscam a vizinha seguinte */
  var DX = small ? 0.27 : 0.205, DZ = small ? 0.46 : 0.365, HOLD = 0.34, STEP = small ? 11 : 13, R = small ? 0.021 : 0.0185;
  var xmin = -5.1, n = Math.floor(10.3 / DX), Z0 = -4.6, Z1 = 3.0;
  function span(x) {
    var hits = [];
    for (var i = 0; i < B.length; i++) {
      var a = B[i], b = B[(i + 1) % B.length];
      if ((a[0] - x) * (b[0] - x) < 0) hits.push(a[2] + (b[2] - a[2]) * (x - a[0]) / (b[0] - a[0]));
    }
    hits.sort(function (p, q) { return p - q; });
    var best = null;
    for (i = 0; i + 1 < hits.length; i += 2) if (!best || hits[i + 1] - hits[i] > best[1] - best[0]) best = [hits[i], hits[i + 1]];
    return best;
  }
  function ease(t) { return t * t * (3 - 2 * t); }
  for (var i = 0; i < n; i++) {
    var bx = xmin + i * DX, s = span(bx);
    if (!s || s[1] - s[0] < 0.25) continue;
    var count = Math.ceil((s[1] - s[0]) / DZ * STEP), pts = [];
    for (var k = 0; k <= count; k++) {
      var z = s[0] + (s[1] - s[0]) * k / count;
      var row = (z - Z0) / DZ, r = Math.floor(row), f = row - r;
      var side = ((i + r) % 2 === 0) ? 1 : -1;      // vizinha da direita ou da esquerda
      var off, up;
      if (f < HOLD) {                                // trecho torcido
        var th = f / HOLD * Math.PI * 2;
        off = side * (DX / 2 - Math.cos(th) * R * 1.05);
        up = -side * Math.sin(th) * R * 1.35;
      } else {                                       // cruza até a outra vizinha
        var g = ease((f - HOLD) / (1 - HOLD));
        off = side * (DX / 2 - R * 1.05) * (1 - 2 * g); up = 0;
      }
      var end = Math.min(1, Math.min(z - s[0], s[1] - z) / 0.22);
      var x = bx + off * end, H = height(x, z), q = tint(x, z);
      var tt = 0.17 + 0.80 * ((z - Z0) / (Z1 - Z0)) + 0.035 * Math.sin(bx * 1.3) + 0.012 * Math.sin(i * 7.7);
      pts.push([x, H[0] + up, z, q[0], q[1], q[2], tt, H[1]]);
    }
    tube(pts, R, 5, i, 1);
  }

  /* ---------- árvores ---------- */
  function trunk(x, z, r, lean, hi) {
    var g = new T.CylinderGeometry(r * 0.72, r * 1.12, hi, 18, 26, true), P = g.attributes.position;
    for (var i = 0; i < P.count; i++) {
      var X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), a = Math.atan2(Z, X), v = Y / hi + 0.5;
      var k = 1 + 0.05 * Math.sin(a * 5 + Y * 0.7) + 0.035 * Math.sin(a * 9 - Y * 1.9) + 0.5 * Math.pow(1 - v, 9);
      P.setXYZ(i, X * k + lean * (Y - 2.0) * 0.05 + Math.sin(Y * 0.5 + x) * 0.05, Y, Z * k);
    }
    g.computeVertexNormals(); g.translate(x, FLOOR + hi / 2 - 0.1, z);
    return g;
  }
  var woodMat = new T.ShaderMaterial({
    uniforms: { uNight: U.uNight, uTime: U.uTime },
    vertexShader: 'varying vec3 vN; varying vec3 vW; varying float vD; void main(){ vN=normalize(normal); vW=position; vec4 m=modelViewMatrix*vec4(position,1.); vD=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: LIGHT + [
      'varying vec3 vN; varying vec3 vW; varying float vD;',
      'float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }',
      'float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }',
      'void main(){ vec3 n=normalize(vN); float a=atan(n.z,n.x);',
      ' float b=ns(vec2(a*7.,vW.y*1.6))*.6+ns(vec2(a*19.,vW.y*5.))*.4;',
      ' vec3 c=mix(vec3(.21,.145,.10),vec3(.50,.39,.28),b);',
      ' float mo=smoothstep(.45,.75,ns(vec2(a*2.3+vW.x,vW.y*.8+3.)));',
      ' c=mix(c,vec3(.27,.42,.17),mo*.65);',
      ' float li=smoothstep(.74,.80,ns(vec2(a*6.+vW.x*3.,vW.y*4.)));',
      ' c=mix(c,vec3(.72,.78,.66),li*.45);',
      ' gl_FragColor=vec4(fog(lit(c,n),vD),1.); }'].join('\n')
  });
  var tr = [];
  A.forEach(function (a, i) {
    var dx = a[0] - cx, dz = a[2] - cz, l = Math.hypot(dx, dz), r = [0.42, 0.36, 0.40, 0.46, 0.44][i];
    var o = { x: a[0] + dx / l * (r + 0.42), z: a[2] + dz / l * (r + 0.42), r: r, y: a[1], a: a };
    tr.push(o); scene.add(new T.Mesh(trunk(o.x, o.z, r, dx / l * 0.5, 15), woodMat));
  });
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (i = 0; i < 34; i++) {
    var far = 7.5 + rnd() * 20, X = (rnd() - 0.5) * (20 + far * 1.7);
    scene.add(new T.Mesh(trunk(X, -far, 0.16 + rnd() * 0.34, rnd() - 0.5, 20), woodMat));
  }

  /* voltas de corda no tronco, sobre tacos de madeira que protegem a casca */
  var tacos = [];
  tr.forEach(function (o, i) {
    var R0 = o.r * 1.04 + 0.13, pts = [], turns = 3, N = 90;
    var start = Math.atan2(cz - o.z, cx - o.x);
    for (var k = 0; k <= N; k++) {
      var th = start + k / N * turns * Math.PI * 2;
      pts.push([o.x + Math.cos(th) * R0, o.y + 0.02 + (k / N - 0.5) * 0.24, o.z + Math.sin(th) * R0,
        C.corda[0], C.corda[1], C.corda[2], 0.002 + i * 0.03 + k / N * 0.03, 0]);
    }
    tube(pts, 0.042, 6, 40 + i, 0.15);
    [-0.25, 0.25].forEach(function (da, j) {        // tirantes do tronco até o canto da rede
      var x0 = o.x + Math.cos(start + da * 3) * R0, z0 = o.z + Math.sin(start + da * 3) * R0, q = [];
      for (var k = 0; k <= 8; k++) {
        var t = k / 8;
        q.push([x0 + (o.a[0] - x0) * t, o.y + (o.a[1] - o.y) * t, z0 + (o.a[2] - z0) * t, C.corda[0], C.corda[1], C.corda[2], 0.01 + i * 0.03 + t * 0.02, 0]);
      }
      tube(q, 0.042, 6, 50 + i + j * 5, 0.1);
    });
    for (k = 0; k < 11; k++) {
      var t2 = k / 11 * Math.PI * 2, g = new T.BoxGeometry(0.075, 0.52, 0.13);
      g.rotateY(-t2); g.translate(o.x + Math.cos(t2) * (o.r * 1.04 + 0.05), o.y, o.z + Math.sin(t2) * (o.r * 1.04 + 0.05));
      scene.add(new T.Mesh(g, tacoMat()));
    }
  });
  function tacoMat() {
    if (tacos[0]) return tacos[0];
    return (tacos[0] = new T.ShaderMaterial({
      uniforms: { uNight: U.uNight, uTime: U.uTime },
      vertexShader: 'varying vec3 vN; varying float vD; varying vec3 vW; void main(){ vN=normal; vW=position; vec4 m=modelViewMatrix*vec4(position,1.); vD=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: LIGHT + 'varying vec3 vN; varying float vD; varying vec3 vW; void main(){ vec3 c=vec3(.66,.44,.25)*(.88+.12*sin(vW.x*90.+vW.z*70.)); gl_FragColor=vec4(fog(lit(c,normalize(vN)),vD),1.); }'
    }));
  }

  /* ---------- chão ---------- */
  var floor = new T.Mesh(new T.PlaneGeometry(90, 70).rotateX(-Math.PI / 2).translate(0, FLOOR, -8), new T.ShaderMaterial({
    uniforms: { uNight: U.uNight, uTime: U.uTime },
    vertexShader: 'varying vec3 vW; varying float vD; void main(){ vW=position; vec4 m=modelViewMatrix*vec4(position,1.); vD=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: LIGHT + [
      'varying vec3 vW; varying float vD;',
      'float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }',
      'float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }',
      'void main(){ vec2 p=vW.xz; float a=ns(p*.55),b=ns(p*2.6),d=ns(p*9.);',
      ' vec3 c=mix(vec3(.10,.17,.075),vec3(.24,.36,.13),a*.7+b*.3); c=mix(c,vec3(.33,.22,.11),smoothstep(.55,.85,b)*.5); c*=.75+.45*d;',
      ' float sun=smoothstep(.52,.74,ns(p*.42+vec2(4.,uTime*.015)));',
      ' vec3 o=lit(c,vec3(0.,1.,0.)); o*=mix(.42+.75*sun,.8,uNight);',
      ' gl_FragColor=vec4(fog(o,vD),1.); }'].join('\n')
  }));
  scene.add(floor);

  /* ---------- fundo: clareira ---------- */
  var sky = new T.Mesh(new T.PlaneGeometry(120, 60).translate(0, 8, -34), new T.ShaderMaterial({
    depthWrite: false, uniforms: { uNight: U.uNight, uTime: U.uTime },
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: LIGHT + 'varying vec2 vP; void main(){ vec2 q=(vP-vec2(9.,9.))*vec2(.055,.075); float g=exp(-dot(q,q)); vec3 d=mix(FOGD,vec3(.62,.90,.80),g*.8*smoothstep(-1.,9.,vP.y)); vec3 n=mix(FOGN,vec3(.27,.14,.55),g*.7*smoothstep(-1.,9.,vP.y)); gl_FragColor=vec4(mix(d,n,uNight),1.); }'
  }));
  sky.renderOrder = -5; scene.add(sky);

  /* ---------- folhagem e bromélias (mesma folha, instanciada) ---------- */
  (function () {
    var L = 9, g = new T.BufferGeometry(), p = [], ix = [];
    for (var i = 0; i <= L; i++) {
      var t = i / L, w = 0.085 * Math.sin(Math.PI * Math.pow(t, 0.62)) + 0.004;
      [-1, 0, 1].forEach(function (s) { p.push(s * w, t, s === 0 ? -0.03 : 0); });
      if (i < L) for (var k = 0; k < 2; k++) { var a = i * 3 + k; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    var M = [], K = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    function rosette(x, y, z, cnt, len, open, col, col2, face) {
      for (var i = 0; i < cnt; i++) {
        var a = i * 2.399 + rnd() * 0.3, f = i / cnt, tilt = open * (0.35 + 0.65 * (1 - f));
        e.set(tilt, a, 0, 'YXZ'); q.setFromEuler(e);
        var s = len * (0.75 + 0.35 * rnd());
        m.compose(new T.Vector3(x + (face ? face[0] : 0), y, z + (face ? face[1] : 0)), q, new T.Vector3(s * 1.15, s, s));
        M.push(m.clone()); var c = f > 0.55 && col2 ? col2 : col, v = 0.8 + 0.4 * rnd();
        K.push([c[0] * v, c[1] * v, c[2] * v, 0.4 + open * 0.6]);
      }
    }
    var cnt = small ? 70 : 130;
    for (var i = 0; i < cnt; i++) {
      var x = (rnd() - 0.5) * 30, z = 4.5 - rnd() * 19;
      if (Math.abs(x) < 4.6 && z > -4.4) continue;
      rosette(x, FLOOR, z, 9, 0.8 + rnd() * 1.0, 1.0, [0.16, 0.40, 0.16]);
    }
    tr.forEach(function (o, i) {                    // bromélias penduradas nos troncos
      var dx = cx - o.x, dz = 8 - o.z, l = Math.hypot(dx, dz);
      [[1.35, 0.62], [3.0, 0.5]].forEach(function (h, j) {
        if ((i + j) % 2) return;
        rosette(o.x, o.y + h[0], o.z, 17, h[1], 1.15, [0.30, 0.56, 0.22], [1.0, 0.42, 0.14], [dx / l * o.r, dz / l * o.r]);
      });
    });
    var im = new T.InstancedMesh(g, new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: { uNight: U.uNight, uTime: U.uTime },
      vertexShader: [
        'attribute vec4 aK; uniform float uTime; varying vec3 vC; varying float vD; varying float vT;',
        'void main(){ vec3 p=position; float t=p.y; vT=t; p.z+=t*t*.55*aK.w; p.y-=t*t*t*.38*aK.w;',
        ' p.x+=sin(uTime*.9+instanceMatrix[3][0]*2.)*.03*t*t; vC=aK.rgb;',
        ' vec4 m=modelViewMatrix*instanceMatrix*vec4(p,1.); vD=-m.z; gl_Position=projectionMatrix*m; }'].join('\n'),
      fragmentShader: LIGHT + 'varying vec3 vC; varying float vD; varying float vT; void main(){ vec3 c=vC*(.45+.95*vT); gl_FragColor=vec4(fog(lit(c,normalize(vec3(.2,.9,.3))),vD),1.); }'
    }), M.length);
    var arr = new Float32Array(M.length * 4);
    M.forEach(function (mm, i) { im.setMatrixAt(i, mm); arr.set(K[i], i * 4); });
    g.setAttribute('aK', new T.InstancedBufferAttribute(arr, 4)); im.frustumCulled = false; scene.add(im);
  })();

  /* ---------- malha das cordas ---------- */
  var geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(buf.p, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(buf.n, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(buf.c, 3));
  geo.setAttribute('aD', new T.Float32BufferAttribute(buf.d, 4));
  geo.setAttribute('aE', new T.Float32BufferAttribute(buf.e, 3));
  geo.setIndex(buf.i);
  var vert = [
    'attribute vec3 color; attribute vec4 aD; attribute vec3 aE;',
    'uniform float uTime,uP,uFat,uAdd,uShadow; uniform vec4 uPress,uRip;',
    'varying vec3 vN,vC; varying float vS,vA,vU,vD,vG,vL;',
    'void main(){ vec3 p=position; vL=aE.z; vG=abs(normalize(normalMatrix*normal).z); float edge=aD.y;',
    ' float u=aD.x-uP; float l=smoothstep(-0.055,0.085,u)*aE.z;',      // 0 = assentada, 1 = no ar
    ' float air=max(u+0.02,0.)*aE.z;',
    ' p.z-=air*8.2; p.y+=l*l*0.55+air*13.0;',
    ' p.x+=sin(uTime*2.6+aE.y*2.4+u*42.)*0.26*l; p.z+=cos(uTime*2.1+aE.y*1.7+u*35.)*0.22*l;',
    ' vec2 d=p.xz-uPress.xz; float dd=dot(d,d);',
    ' p.y-=uPress.w*edge*(0.62*exp(-dd*0.75)+0.22*exp(-dd*0.12));',
    ' float rt=uTime-uRip.z, rd=length(p.xz-uRip.xy);',
    ' p.y+=edge*uRip.w*0.16*sin(rd*4.2-rt*9.)*exp(-rt*1.5)*exp(-rd*.28)*step(0.,rt);',
    ' p.y+=edge*(0.028*sin(uTime*1.1+p.x*.7)+0.02*sin(uTime*1.6+p.z*.9));',
    ' p+=normal*(aE.x*uFat+uAdd);',
    ' if(uShadow>.5){ p.x-=(p.y+2.7)*.32; p.z+=(p.y+2.7)*.2; p.y=-2.68; }',
    ' vN=normal; vC=color; vS=aD.z; vA=aD.w; vU=u; vec4 m=modelViewMatrix*vec4(p,1.); vD=-m.z; gl_Position=projectionMatrix*m; }'
  ].join('\n');
  function ropeMat(fat, add, shadow, frag, extra) {
    var o = { vertexShader: vert, fragmentShader: LIGHT + 'varying vec3 vN,vC; varying float vS,vA,vU,vD,vG,vL; void main(){ if(vU>0.085) discard; ' + frag + '}',
      uniforms: { uNight: U.uNight, uTime: U.uTime, uP: U.uP, uPress: U.uPress, uRip: U.uRip, uFat: { value: fat }, uAdd: { value: add }, uShadow: { value: shadow } } };
    for (var k in extra) o[k] = extra[k];
    return new T.ShaderMaterial(o);
  }
  var ropes = new T.Mesh(geo, ropeMat(1, 0, 0, [
    'vec3 n=normalize(vN); float lay=.5+.5*sin(vS*95.+vA*2.);',
    'vec3 c=vC*(.72+.38*lay); vec3 o=lit(c,n)*1.0+vC*(.6+.5*lay)*.42*(1.-uNight);',
    'o+=vC*pow(1.-abs(n.y),3.)*.08;',
    'vec3 uv=(vC*vC*.95+vC*.25)*(.7+.35*lay); o=mix(o,mix(o*1.4,uv,step(.5,vL)),uNight);',
    'gl_FragColor=vec4(fog(o,vD*.5),1.);'].join('')));
  ropes.frustumCulled = false;
  var shade = new T.Mesh(geo, ropeMat(1.5, 0, 1, 'gl_FragColor=vec4(0.02,0.05,0.03,.40*(1.-uNight*.7));', { transparent: true, depthWrite: false }));
  shade.frustumCulled = false; shade.renderOrder = 1;
  var glow = new T.Mesh(geo, ropeMat(1, 0.075, 0, 'gl_FragColor=vec4(vC*vC,.34*uNight*pow(vG,2.2)*step(.5,vL));', { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  glow.frustumCulled = false; glow.renderOrder = 2; glow.visible = false;
  scene.add(shade, ropes, glow);

  /* vaga-lumes / poeira de luz */
  var N = small ? 50 : 110, dp = [];
  for (i = 0; i < N; i++) dp.push((rnd() - 0.5) * 15, FLOOR + 0.4 + rnd() * 6, 4 - rnd() * 13);
  var dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3));
  var dust = new T.Points(dg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: U.uTime, uNight: U.uNight, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: 'uniform float uTime,uPx; varying float vB; void main(){ vec3 p=position; p.x+=sin(uTime*.3+p.y*3.)*.4; p.y+=sin(uTime*.22+p.x*2.)*.35; vB=.5+.5*sin(uTime*1.4+position.x*9.); vec4 m=modelViewMatrix*vec4(p,1.); gl_PointSize=uPx*34./-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: 'uniform float uNight; varying float vB; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(mix(vec3(1.,.95,.7),vec3(.75,.6,1.),uNight),a*a*vB*.5); }'
  }));
  scene.add(dust);

  /* ---------- câmera e tamanho ---------- */
  var W = 0, H = 0, tall = false;
  function size() {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); tall = W / H < 1.05;
    camera.aspect = W / H;
    camera.fov = tall ? 50 : 36;
    // empurra a rede para a direita (desktop) ou para baixo (celular), longe do texto
    if (tall) camera.setViewOffset(W, H, 0, -H * 0.2, W, H);
    else camera.setViewOffset(W, H, -W * (W / H > 1.45 ? 0.225 : 0.17), -H * 0.02, W, H);
    camera.updateProjectionMatrix(); draw();
  }
  var look = new T.Vector3(), mx = 0, my = 0, sx = 0, sy = 0;
  function place() {
    var k = Math.min(1, U.uP.value), z = ease(k);
    var d = tall ? 16.5 : 13.7;
    var az = -0.12 + 0.36 * z + sx * 0.10, el = 0.36 + 0.08 * z + sy * 0.05;
    camera.position.set(Math.sin(az) * d * Math.cos(el), Math.sin(el) * d, Math.cos(az) * d * Math.cos(el));
    look.set(0, -0.35, -0.5); camera.lookAt(look);
  }
  function draw() { place(); renderer.render(scene, camera); }

  /* ---------- interação ---------- */
  var ray = new T.Raycaster(), v2 = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  var target = 0, tx = 0, tz = 0;
  function aim(e) {
    var r = host.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    mx = v2.x; my = v2.y; ray.setFromCamera(v2, camera);
    if (ray.ray.intersectPlane(plane, hit) && Math.abs(hit.x) < 5 && hit.z > -4.4 && hit.z < 3) { tx = hit.x; tz = hit.z; target = 1; return true; }
    target = 0; return false;
  }
  var area = host.parentNode;
  area.addEventListener('pointermove', aim, { passive: true });
  area.addEventListener('pointerleave', function () { target = 0; });
  area.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a,button')) return;
    if (aim(e)) U.uRip.value.set(tx, tz, U.uTime.value, 1);
    if (e.pointerType !== 'mouse') setTimeout(function () { target = 0; }, 500);
  }, { passive: true });

  var cap = document.getElementById('etapa'), last = '';
  function say(t) { if (cap && t !== last) { cap.textContent = last = t; } }
  var night = 0, bN = document.getElementById('luz'), bR = document.getElementById('tecer');
  if (bN) bN.addEventListener('click', function () {
    night = night ? 0 : 1; bN.setAttribute('aria-pressed', !!night);
    if (calm) { U.uNight.value = night; glow.visible = !!night; draw(); }
  });
  if (bR) bR.addEventListener('click', function () { if (calm) return; U.uP.value = 0; });
  if (calm && bR) bR.hidden = true;

  var DUR = 11, on = true, prev = 0, raf = 0;
  function frame(now) {
    raf = 0; if (!on) return;
    var dt = Math.min(0.05, (now - prev) / 1000 || 0.016); prev = now;
    U.uTime.value += dt;
    var p = U.uP.value; if (p < 1.12) U.uP.value = p = p + dt / DUR * (p < 0.17 ? 0.9 : 1.12);
    say(p < 0.17 ? 'Prendendo a corda de perímetro nas árvores' : p < 1.0 ? 'Entrelaçando a trama, corda por corda'
      : (matchMedia('(hover: hover)').matches ? 'Pronta. Passe o cursor para pisar na rede' : 'Pronta. Toque para pisar na rede'));
    var P = U.uPress.value, k = 1 - Math.exp(-dt * 6), live = p > 1 ? target : 0;
    P.w += (live - P.w) * k; P.x += (tx - P.x) * k * 1.4; P.z += (tz - P.z) * k * 1.4;
    sx += (mx - sx) * dt * 2; sy += (my - sy) * dt * 2;
    U.uNight.value += (night - U.uNight.value) * (1 - Math.exp(-dt * 4)); glow.visible = U.uNight.value > 0.02;
    draw(); raf = requestAnimationFrame(frame);
  }
  function go() { if (on && !raf && !calm) { prev = performance.now(); raf = requestAnimationFrame(frame); } }
  new ResizeObserver(size).observe(host); size();
  host.classList.add('viva');
  if (calm) { say('Uma treenet pronta, presa a cinco árvores'); draw(); }
  else {
    new IntersectionObserver(function (e) { on = e[0].isIntersecting && !document.hidden; go(); }).observe(host);
    document.addEventListener('visibilitychange', function () { on = !document.hidden; go(); });
    go();
  }
  // usado só em testes e para gerar a imagem de reserva
  window.__treenet = { set: function (p, nt, t) { on = false; U.uP.value = p; U.uNight.value = nt || 0; glow.visible = !!nt; U.uTime.value = t || 3; draw(); }, tris: buf.i.length / 3 };
})();
