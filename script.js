/* ============================================================
   1. Геометрия: у каждой частицы есть поза бутона, поза цветка,
      цвет и немного случайности.
   ============================================================ */
(function () {
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var R = mulberry32(20261220);
  var PI = Math.PI;
  function rnd(a, b) { return a + (b - a) * R(); }
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var STEM_H = 3.2;

  function stemAt(u) {
    return [0.22 * Math.sin(PI * u) * (1 - 0.3 * u), -STEM_H + STEM_H * u, 0.12 * Math.sin(2 * PI * u)];
  }

  /* Лезвие — изогнутая лента: лепесток, лист, нить или пыльник.
     s = 0 поза бутона, s = 1 поза цветка. */
  function bladePoint(o, u, v, s) {
    var phi = o.phi[s], curl = o.curl[s], cup = o.cup[s], wave = o.wave[s], az = o.az;
    var ca = Math.cos(az), sa = Math.sin(az);
    var x = o.base[0], y = o.base[1], z = o.base[2];
    var steps = Math.max(2, Math.ceil(u * 16)), ds = u / steps, th;
    for (var i = 0; i < steps; i++) {
      var sm = (i + 0.5) * ds;
      th = phi + curl * Math.pow(sm, 1.7);
      x += o.L * ds * Math.sin(th) * ca; y += o.L * ds * Math.cos(th); z += o.L * ds * Math.sin(th) * sa;
    }
    th = phi + curl * Math.pow(u, 1.7);
    var st = Math.sin(th), ct = Math.cos(th);
    var w = o.W * o.wf(u), side = v * w;
    var n = -cup * w * v * v + wave * w * 0.22 * Math.sin(u * 10 + az * 2 + (v > 0 ? 0 : 1.7)) * v * v;
    return [x - sa * side + ct * ca * n, y - st * n, z + ca * side + ct * sa * n];
  }

  var D = { bud: [], open: [], col: [], rnd: [], grp: [] };

  function emit(bud, open, col, grp, u) {
    var j = 0.012;
    D.bud.push(bud[0] + rnd(-j, j), bud[1] + rnd(-j, j), bud[2] + rnd(-j, j));
    D.open.push(open[0] + rnd(-j, j), open[1] + rnd(-j, j), open[2] + rnd(-j, j));
    var k = 0.85 + 0.3 * R();
    D.col.push(col[0] * k, col[1] * k, col[2] * k);
    var delay = Math.min(0.9, Math.max(0, (bud[1] + 3.4) / 6.2) * 0.55 + R() * 0.35);
    D.rnd.push(delay, R(), R() * 6.2832, Math.min(0.7, u * 0.7));
    D.grp.push(grp);
  }

  function sampleV() {
    var r = R();
    if (r < 0.10) return R() < 0.5 ? -1 : 1;
    if (r < 0.18) return rnd(-0.04, 0.04);
    if (r < 0.30) { var k = [-0.66, -0.33, 0.33, 0.66][(R() * 4) | 0]; return k + rnd(-0.025, 0.025); }
    return rnd(-1, 1);
  }

  function addBlade(o, count, colorFn, grp, vFn) {
    var n = 0, guard = 0;
    while (n < count && guard++ < count * 40) {
      var u = o.u0 + (o.u1 - o.u0) * R();
      if (o.density && R() > o.density(u)) continue;
      var v = (vFn || sampleV)();
      var open = bladePoint(o, u, v, 1);
      var bud = o.bud ? o.bud(u, v) : bladePoint(o, u, v, 0);
      emit(bud, open, colorFn(u, v), grp, u);
      n++;
    }
  }

  function petalColor(u, v) {
    var av = Math.abs(v), c;
    if (u < 0.18) c = mix3([0.62, 0.72, 0.28], [0.95, 0.62, 0.22], u / 0.18);
    else if (u < 0.7) c = mix3([0.95, 0.62, 0.22], [0.92, 0.28, 0.20], (u - 0.18) / 0.52);
    else c = mix3([0.92, 0.28, 0.20], [0.98, 0.50, 0.42], (u - 0.7) / 0.3);
    c = mix3(c, [1.0, 0.78, 0.55], Math.pow(av, 6) * 0.7);
    if (av < 0.05) c = mix3(c, [1, 0.85, 0.5], 0.7);
    if (u > 0.12 && u < 0.62 && av < 0.65 && R() < 0.10) c = [0.42, 0.06, 0.10];
    return c;
  }
  function leafColor(u, v) {
    var av = Math.abs(v);
    if (av < 0.05 || Math.abs(av - 0.5) < 0.03) return [0.5, 0.82, 0.42];
    return mix3([0.14, 0.46, 0.19], [0.3, 0.7, 0.3], Math.pow(av, 3));
  }

  function build(q) {
    q = q || 1;
    D.bud = []; D.open = []; D.col = []; D.rnd = []; D.grp = [];
    var N = function (n) { return Math.round(n * q); };
    var k, i;

    /* Лепестки: три внешних и три внутренних. */
    for (k = 0; k < 6; k++) {
      var outer = (k % 2 === 0), az = k * PI / 3 + 0.15;
      (function (outer, az) {
        var Lb = outer ? 1.8 : 1.72, Rb = 0.3, span = outer ? 1.22 : 1.0, rad = outer ? 1.04 : 0.97;
        var o = {
          base: [0.05 * Math.cos(az), 0, 0.05 * Math.sin(az)], az: az, L: 1.85, W: 0.46, u0: 0, u1: 1,
          wf: function (u) { return Math.max(0.03, Math.pow(Math.sin(PI * Math.pow(u, 0.8)), 0.8)); },
          density: function (u) { return Math.min(1, Math.pow(o.wf(u), 0.7) + 0.15); },
          phi: [0, outer ? 0.62 : 0.48], curl: [0, outer ? 1.15 : 1.0], cup: [0, 0.28], wave: [0, 1],
          bud: function (u, v) {
            var al = az + v * PI / 6 * span + 0.3 * u;
            var rb = (0.05 + (Rb - 0.05) * Math.pow(Math.sin(PI * Math.pow(u, 0.62)), 0.75)) * rad;
            return [rb * Math.cos(al), Lb * u, rb * Math.sin(al)];
          }
        };
        addBlade(o, N(4800), petalColor, 0);
      })(outer, az);
    }

    /* Стебель. */
    var stemN = N(3600);
    for (i = 0; i < stemN; i++) {
      var us = R(), c = stemAt(us), psi = R() * 6.2832, r = 0.055 * (1 - 0.25 * us);
      var p = [c[0] + Math.cos(psi) * r, c[1], c[2] + Math.sin(psi) * r];
      emit(p, p, R() < 0.1 ? [0.4, 0.7, 0.35] : [0.14, 0.44, 0.17], 1, us);
    }

    /* Листья: семь штук, сначала прижаты к стеблю. */
    var ua = [0.12, 0.23, 0.34, 0.45, 0.56, 0.66, 0.76];
    for (i = 0; i < ua.length; i++) {
      var lo = {
        base: stemAt(ua[i]), az: i * 2.4 + 0.5, L: 1.5 * (1 - 0.55 * ua[i]), W: 0.14, u0: 0, u1: 1,
        wf: function (u) { return Math.max(0.03, Math.pow(Math.sin(PI * Math.pow(u, 0.7)), 0.9)); },
        phi: [0.1, 0.95 - 0.35 * ua[i]], curl: [0, 0.75], cup: [0.9, 0.3], wave: [0, 0.4]
      };
      lo.density = function (u) { return 0.4 + 0.6 * Math.sin(PI * u); };
      addBlade(lo, N(820), leafColor, 1);
    }

    /* Тычинки: шесть нитей с пыльниками на концах. */
    for (k = 0; k < 6; k++) {
      var fo = {
        base: [0, 0, 0], az: k * PI / 3 + rnd(-0.2, 0.2), L: 1.45, W: 0.008, u0: 0, u1: 1, wf: function () { return 1; },
        phi: [0.03, 0.14 + 0.1 * (k % 2)], curl: [0, 0.75], cup: [0, 0], wave: [0, 0]
      };
      addBlade(fo, N(200), function () { return [0.85, 0.9, 0.55]; }, 0, function () { return rnd(-1, 1); });
      var ao = {
        base: fo.base, az: fo.az, L: fo.L, W: 0.05, u0: 0.8, u1: 1,
        wf: function (u) { return 0.6 + 0.4 * Math.sin(PI * (u - 0.8) / 0.2); },
        phi: fo.phi, curl: fo.curl, cup: [0, 0], wave: [0, 0]
      };
      addBlade(ao, N(260), function () { return R() < 0.5 ? [0.9, 0.42, 0.08] : [0.55, 0.22, 0.05]; }, 0, function () { return rnd(-1, 1); });
    }

    /* Пестик с маленьким шариком на конце. */
    var po = {
      base: [0, 0, 0], az: 0.4, L: 1.6, W: 0.008, u0: 0, u1: 1, wf: function () { return 1; },
      phi: [0, 0.08], curl: [0, 0.5], cup: [0, 0], wave: [0, 0]
    };
    addBlade(po, N(380), function () { return [0.8, 0.9, 0.55]; }, 0, function () { return rnd(-1, 1); });
    var tb = bladePoint(po, 1, 0, 0), to = bladePoint(po, 1, 0, 1), sn = N(150);
    for (i = 0; i < sn; i++) {
      var d = [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)], dl = Math.hypot(d[0], d[1], d[2]) || 1, rr = 0.07 * Math.cbrt(R()) / dl;
      emit([tb[0] + d[0] * rr, tb[1] + d[1] * rr, tb[2] + d[2] * rr], [to[0] + d[0] * rr, to[1] + d[1] * rr, to[2] + d[2] * rr], [0.92, 0.96, 0.7], 0, 1);
    }

    /* Позиции «пыли», из которой всё собирается. */
    var n = D.grp.length, scatter = new Float32Array(n * 3);
    for (i = 0; i < n; i++) {
      var a = R() * 6.2832, b = Math.acos(rnd(-1, 1)), rad2 = 3 + 6 * R();
      scatter[i * 3] = rad2 * Math.sin(b) * Math.cos(a) * 1.2;
      scatter[i * 3 + 1] = rad2 * Math.cos(b) * 0.8 - 0.7;
      scatter[i * 3 + 2] = rad2 * Math.sin(b) * Math.sin(a) * 1.2;
    }
    return {
      count: n, bud: new Float32Array(D.bud), open: new Float32Array(D.open), col: new Float32Array(D.col),
      rnd: new Float32Array(D.rnd), grp: new Float32Array(D.grp), scatter: scatter
    };
  }
  window.LILY = { build: build };
})();


/* ============================================================
   2. Сцена: шейдеры, свет, камера, кнопка.
   ============================================================ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var btn = $('go'), msg = $('msg'), stage = $('stage');

  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  if (typeof THREE === 'undefined') { msg.hidden = false; btn.hidden = true; return; }
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { msg.hidden = false; btn.hidden = true; return; }
  renderer.setClearColor(0x050409, 1);

  var phone = Math.min(stage.clientWidth || window.innerWidth, window.innerWidth) < 700;
  var data = window.LILY.build(phone ? 1.5 : 1.8);

  /* ---------- цветок ---------- */
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data.bud, 3));
  geo.setAttribute('aOpen', new THREE.BufferAttribute(data.open, 3));
  geo.setAttribute('aScatter', new THREE.BufferAttribute(data.scatter, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(data.col, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(data.rnd, 4));
  geo.setAttribute('aGroup', new THREE.BufferAttribute(data.grp, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30);

  var U = {
    uTime: { value: 0 }, uForm: { value: 0 }, uBloom: { value: 0 }, uLeaf: { value: 0 },
    uSway: { value: 0 }, uAlpha: { value: 0 }, uSize: { value: 2 }, uFocus: { value: 9 }
  };

  var flowerVS = [
    'attribute vec3 aOpen;attribute vec3 aScatter;attribute vec3 aColor;attribute vec4 aRand;attribute float aGroup;',
    'uniform float uTime,uForm,uBloom,uLeaf,uSway,uSize,uAlpha,uFocus,uHalo;',
    'varying vec3 vCol;varying float vA;',
    'float ease(float t){return t*t*(3.0-2.0*t);}',
    'void main(){',
    '  float g=mix(uBloom,uLeaf,aGroup);',
    '  float b=ease(clamp(g*1.5-aRand.w*0.5,0.0,1.0));',
    '  vec3 p=mix(position,aOpen,b);',
    '  float f=clamp(uForm*1.6-aRand.x*0.6,0.0,1.0);',
    '  float fe=1.0-pow(1.0-f,3.0);',
    '  float ang=(1.0-fe)*(1.5+aRand.y);',
    '  float c=cos(ang),sn=sin(ang);',
    '  vec3 s=vec3(aScatter.x*c-aScatter.z*sn,aScatter.y,aScatter.x*sn+aScatter.z*c);',
    '  p=mix(s,p,fe);',
    '  float hh=clamp((p.y+3.2)/5.0,0.0,1.0);',
    '  p.x+=uSway*0.12*hh*hh*sin(uTime*0.8+p.y*0.6);',
    '  p.z+=uSway*0.08*hh*hh*sin(uTime*0.6+1.3+p.y*0.5);',
    '  p+=0.004*vec3(sin(uTime*2.0+aRand.z*40.0),cos(uTime*1.7+aRand.z*31.0),sin(uTime*2.3+aRand.z*23.0));',
    '  float heat=1.0-fe;',
    '  vCol=mix(aColor,vec3(1.0,0.8,0.55),heat*0.8);',
    '  float al=0.9*(0.75+0.25*sin(uTime*3.0*(0.5+aRand.y)+aRand.z*8.0))*uAlpha;',
    '  vec4 mv=modelViewMatrix*vec4(p,1.0);',
    '  float dist=-mv.z;',
    '  float bok=abs(dist-uFocus)/uFocus;',
    '  float sz=uSize*(0.8+aRand.y*0.8)*(1.0+heat*0.8)*(1.0+bok*5.0);',
    '  al*=1.0-min(bok*2.2,0.55);',
    '  float ps=sz/dist;',
    '  if(uHalo>0.5){',
    '    if(aRand.y<0.86){gl_Position=vec4(2.0,2.0,2.0,1.0);gl_PointSize=0.0;vA=0.0;return;}',
    '    ps=clamp(ps*7.0,2.0,110.0);al*=0.10;',
    '  } else {',
    '    ps=clamp(ps,1.2,32.0);',
    '  }',
    '  vA=al;',
    '  gl_PointSize=ps;',
    '  gl_Position=projectionMatrix*mv;',
    '}'
  ].join('\n');

  var flowerFS = [
    'uniform float uHalo;',
    'varying vec3 vCol;varying float vA;',
    'void main(){',
    '  float d=length(gl_PointCoord-0.5);',
    '  if(d>0.5) discard;',
    '  float a=(uHalo>0.5)?pow(1.0-2.0*d,2.0):smoothstep(0.5,0.0,d);',
    '  gl_FragColor=vec4(vCol,a*vA);',
    '}'
  ].join('\n');

  function flowerMat(halo) {
    var u = {}; for (var k in U) u[k] = U[k];
    u.uHalo = { value: halo };
    return new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.AdditiveBlending, vertexShader: flowerVS, fragmentShader: flowerFS
    });
  }

  /* ---------- искры вокруг цветка ---------- */
  var EN = phone ? 520 : 900, ep = new Float32Array(EN * 3), es = new Float32Array(EN * 3);
  for (var i = 0; i < EN; i++) {
    var ra = 3.4 * Math.sqrt(Math.random()), an = Math.random() * 6.2832;
    ep[i * 3] = Math.cos(an) * ra; ep[i * 3 + 1] = 0; ep[i * 3 + 2] = Math.sin(an) * ra;
    es[i * 3] = Math.random(); es[i * 3 + 1] = Math.random(); es[i * 3 + 2] = Math.random();
  }
  var egeo = new THREE.BufferGeometry();
  egeo.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  egeo.setAttribute('aSeed', new THREE.BufferAttribute(es, 3));
  egeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30);
  var UE = { uTime: U.uTime, uSize: U.uSize, uFocus: U.uFocus, uEmber: { value: 0.3 } };
  var emberMat = new THREE.ShaderMaterial({
    uniforms: UE, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: [
      'attribute vec3 aSeed;',
      'uniform float uTime,uSize,uFocus,uEmber;',
      'varying float vA;varying vec3 vCol;',
      'void main(){',
      '  vec3 p=position;',
      '  float cyc=fract(aSeed.x+uTime*0.025*(0.5+aSeed.y));',
      '  p.y=-2.4+cyc*6.0;',
      '  p.x+=sin(uTime*0.4+aSeed.z*30.0+p.y)*0.35;',
      '  p.z+=cos(uTime*0.35+aSeed.z*20.0+p.y*0.8)*0.35;',
      '  float fv=smoothstep(0.0,0.15,cyc)*(1.0-smoothstep(0.7,1.0,cyc));',
      '  vA=uEmber*fv*(0.45+0.55*sin(uTime*2.0+aSeed.z*50.0));',
      '  vCol=mix(vec3(1.0,0.55,0.25),vec3(1.0,0.85,0.65),aSeed.y);',
      '  vec4 mv=modelViewMatrix*vec4(p,1.0);',
      '  float dist=-mv.z;',
      '  float bok=abs(dist-uFocus)/uFocus;',
      '  float ps=uSize*(0.6+aSeed.y*1.4)*(1.0+bok*7.0)/dist;',
      '  gl_PointSize=clamp(ps,1.5,40.0);',
      '  gl_Position=projectionMatrix*mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying float vA;varying vec3 vCol;',
      'void main(){',
      '  float d=length(gl_PointCoord-0.5);',
      '  if(d>0.5) discard;',
      '  gl_FragColor=vec4(vCol,pow(1.0-2.0*d,1.6)*vA);',
      '}'
    ].join('\n')
  });

  /* ---------- фон со свечением ---------- */
  var bgMat = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: 0 }, uAspect: { value: 0.5 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
    fragmentShader: [
      'varying vec2 vUv;uniform float uGlow,uAspect;',
      'void main(){',
      '  vec3 col=mix(vec3(0.016,0.014,0.026),vec3(0.035,0.032,0.075),vUv.y);',
      '  vec2 c=(vUv-vec2(0.5,0.6))*vec2(uAspect,1.0);',
      '  float d=length(c);',
      '  col+=vec3(0.30,0.065,0.045)*uGlow*exp(-d*d*7.0);',
      '  col+=vec3(0.18,0.07,0.03)*uGlow*exp(-d*d*40.0)*0.4;',
      '  gl_FragColor=vec4(col,1.0);',
      '}'
    ].join('\n')
  });

  var scene = new THREE.Scene();
  var bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
  bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

  var group = new THREE.Group();
  var halo = new THREE.Points(geo, flowerMat(1)); halo.frustumCulled = false; halo.position.y = 0.7; halo.renderOrder = 1;
  var main = new THREE.Points(geo, flowerMat(0)); main.frustumCulled = false; main.position.y = 0.7; main.renderOrder = 2;
  group.add(halo); group.add(main);
  scene.add(group);
  var embers = new THREE.Points(egeo, emberMat); embers.frustumCulled = false; embers.position.y = 0.7; embers.renderOrder = 3;
  scene.add(embers);

  var FOV = 38, baseDist = 9;
  var camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  function resize() {
    var w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    var t = Math.tan(FOV * Math.PI / 360);
    var need = Math.max(5.7, 3.6 / camera.aspect);
    baseDist = (need / 2) / t * 1.04;
    U.uSize.value = 0.015 * renderer.domElement.height / (2 * t);
    bgMat.uniforms.uAspect.value = camera.aspect;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 250); });
  resize();

  /* ---------- состояние ---------- */
  var target = 0;          // 0 — рассыпано, 1 — собираем
  var form = 0, leaf = 0, bloomRaw = 0, alpha = 0;
  var rotY = 0.4, rotX = 0.1, auto = 0, dragging = false, lastX = 0, lastY = 0, lastDrag = -9;

  function sstep(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  function step(dt) {
    var k = reduce ? 2.5 : 1;
    if (target === 1) {
      form = Math.min(1, form + dt * k / 5.2);
      alpha = Math.min(1, alpha + dt * 2.5);
      if (form > 0.55) leaf = Math.min(1, leaf + dt * k / 6);
      if (form > 0.9) bloomRaw = Math.min(1, bloomRaw + dt * k / 9);
    } else {
      form = Math.max(0, form - dt * k / 3.0);
      alpha = Math.min(alpha, sstep(0, 0.5, form));
      if (form === 0) { leaf = 0; bloomRaw = 0; alpha = 0; }
    }
    U.uForm.value = form;
    U.uLeaf.value = sstep(0, 1, leaf);
    U.uBloom.value = sstep(0, 1, bloomRaw);
    U.uSway.value = reduce ? 0 : sstep(0.85, 1, form);
    U.uAlpha.value = alpha;
    bgMat.uniforms.uGlow.value = alpha * (0.25 + 0.75 * sstep(0.3, 1, form)) * (0.5 + 0.5 * U.uBloom.value);
    UE.uEmber.value = 0.3 + 0.7 * alpha * U.uBloom.value;
  }

  /* ---------- кнопка ---------- */
  function setLabel() {
    btn.textContent = target === 1 ? 'Рассыпать' : 'Собрать';
    btn.classList.toggle('idle', target === 0);
  }
  btn.addEventListener('click', function () { target = target === 1 ? 0 : 1; setLabel(); });
  setLabel();

  /* ---------- вращение пальцем ---------- */
  var cv = $('c');
  cv.addEventListener('pointerdown', function (e) {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  });
  cv.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.008;
    rotX = Math.max(-0.5, Math.min(0.5, rotX + (e.clientY - lastY) * 0.004));
    lastX = e.clientX; lastY = e.clientY;
  });
  function endDrag() { if (dragging) { dragging = false; lastDrag = performance.now() / 1000; } }
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  /* ---------- цикл ---------- */
  var prev = performance.now() / 1000;
  var look = new THREE.Vector3(0, -0.35, 0);
  function frame() {
    var now = performance.now() / 1000, dt = Math.min(0.05, now - prev); prev = now;
    U.uTime.value = now % 1000;
    step(dt);

    if (!reduce && !dragging && now - lastDrag > 1.5) auto += dt * 0.18 * (0.3 + 0.7 * form);
    group.rotation.y = rotY + auto;
    group.rotation.x = rotX;
    embers.rotation.y = (rotY + auto) * 0.4;

    var d = baseDist * (1.12 - 0.12 * sstep(0, 1, form));
    var dx = reduce ? 0 : Math.sin(now * 0.13) * 0.22;
    var dy = reduce ? 0 : Math.sin(now * 0.09) * 0.12;
    camera.position.set(dx, 1.2 + dy, d);
    camera.lookAt(look);
    U.uFocus.value = d;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
