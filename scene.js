/* ReNoKode 3D scene.
   One fixed WebGL canvas sits behind every page. Each page shows its own model:
     home            robot turns messy files into finished gold ones on a conveyor
     programs/bill   robot climbs the four price steps
     agents          robot with the four agents around it (follows the selected tab)
     stories         a 60-minute clock that drops from 55 to 10
     about           the three-node logo
     join/success    waving robot
   The site works without it: no WebGL = dark theme only, and the still picture of the model (images/3d) stays. */
(function () {
  'use strict';
  var root = document.documentElement, body = document.body;
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var coarse = mq('(hover: none)');

  /* ---------- 3D tilt on cards (no WebGL needed) ---------- */
  if (!reduce && !coarse) {
    [].forEach.call(document.querySelectorAll('.ex7, .pc, .tm, .vcard, .bl-plan, .bars5, .nx5 li'), function (el) {
      el.classList.add('tilt3');
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        var a = Math.min(1, Math.hypot(x, y) * 2) * 9;
        if (a > 0.2) el.style.rotate = (-y).toFixed(3) + ' ' + x.toFixed(3) + ' 0 ' + a.toFixed(2) + 'deg';
      });
      el.addEventListener('pointerleave', function () { el.style.rotate = ''; });
    });
  }

  /* ---------- load three.js after the page itself is ready ---------- */
  var me = document.currentScript, base = me ? me.src.replace(/scene\.js.*$/, '') : '';
  var load = function () {
    if (!window.WebGL2RenderingContext) return;
    var s = document.createElement('script');
    s.src = base + 'vendor/three.min.js?v=188b'; s.async = true;
    s.onload = function () { start(window.THREE).catch(fail); };
    document.head.appendChild(s);
  };
  var fail = function (err) {
    root.classList.remove('s3d-on');
    var c = document.getElementById('scene3d'); if (c) c.remove();
    if (window.console) console.warn('3D scene off:', err);
  };

  /* Setting up 3D is heavy. It is cut into steps, and each step waits for a pause in scrolling,
     so it can never freeze the page under the visitor's finger. */
  var lastMove = 0;
  var moved = function () { lastMove = performance.now(); };
  ['scroll', 'wheel', 'touchmove'].forEach(function (n) { window.addEventListener(n, moved, { passive: true }); });
  var breathe = function () {
    return new Promise(function (ok) {
      (function wait() {
        if (performance.now() - lastMove < 160) return setTimeout(wait, 60);
        /* two quick frames in a row: the browser is not still busy with something else */
        requestAnimationFrame(function (a) { requestAnimationFrame(function (b) { b - a < 45 ? setTimeout(ok, 0) : setTimeout(wait, 60); }); });
      })();
    });
  };

  var envReady = new Promise(function (ok, no) {
    /* a script, not an image file, so it also works when index.html is opened by double-click */
    var e = document.createElement('script'); e.async = true; e.src = base + 'vendor/env.js?v=1'; e.onerror = no;
    e.onload = function () { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = window.RNK_ENV; };
    document.head.appendChild(e);
  });
  envReady.catch(function () {});
  load();

  async function start(T) {
    await breathe();
    var page = (body.className.match(/pg-(\w+)/) || [])[1] || 'home';
    var small = function () { return window.innerWidth <= 980; };
    var canvas = document.createElement('canvas');
    canvas.id = 'scene3d'; canvas.setAttribute('aria-hidden', 'true');
    body.insertBefore(canvas, body.firstChild);

    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.debug.checkShaderErrors = false; /* the check forces a slow synchronous compile */
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !coarse;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    /* start at a size laptops can hold, so the resolution rarely has to change later */
    var quality = 1, sized = '';
    var ratio = function () {
      var most = Math.sqrt((coarse ? 0.9e6 : 1.5e6) / Math.max(1, root.clientWidth * window.innerHeight));
      return Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75, Math.max(0.8, most)) * quality;
    };

    var scene = new T.Scene(), CAM = 16;
    var camera = new T.PerspectiveCamera(32, 1, 0.1, 80);
    camera.position.z = CAM;
    /* reflections: baked ahead of time into vendor/env.js (RGB on top, exponent below; 4 blur levels of a
       64px cube). Building them in the browser froze the first visit for more than half a second. */
    var img = await envReady;
    var ec = document.createElement('canvas'); ec.width = img.width; ec.height = img.height;
    var ex = ec.getContext('2d', { willReadFrequently: true }); ex.drawImage(img, 0, 0);
    var ed = ex.getImageData(0, 0, ec.width, ec.height).data, below = ec.width * ec.height * 2;
    var env = new T.WebGLCubeRenderTarget(64, { type: T.HalfFloatType, generateMipmaps: false, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false });
    [64, 32, 16, 8].forEach(function (z) { env.texture.mipmaps.push({ width: z, height: z }); });
    env.texture.isPMREMTexture = true;
    renderer.initRenderTarget(env);
    var gl = renderer.getContext(), rowY = 0;
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, renderer.properties.get(env.texture).__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    [64, 32, 16, 8].forEach(function (z, lod) {
      for (var f = 0; f < 6; f++) {
        var px = new Uint16Array(z * z * 4);
        for (var i = 0; i < z * z; i++) {
          var o = ((rowY + (i / z | 0)) * ec.width + f * z + i % z) * 4, m = Math.pow(2, ed[o + below] - 128) / 255;
          for (var k = 0; k < 3; k++) px[i * 4 + k] = T.DataUtils.toHalfFloat(ed[o + k] * m);
          px[i * 4 + 3] = 15360;
        }
        gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, lod, 0, 0, z, z, gl.RGBA, gl.HALF_FLOAT, px);
      }
      rowY += z;
    });
    renderer.resetState();
    scene.environment = env.texture;
    scene.environmentIntensity = 0.42;
    await breathe();

    /* ---------- materials ---------- */
    var std = function (c, m, r, o) { return new T.MeshStandardMaterial(Object.assign({ color: c, metalness: m, roughness: r }, o || {})); };
    var M = {
      gold: std(0xd9ab55, 1, 0.26), goldSoft: std(0xb98b3e, 0.9, 0.45),
      dark: std(0x35302a, 0.55, 0.42), darker: std(0x1b1916, 0.5, 0.5),
      earth: std(0x5b4327, 0.1, 0.95), stone: std(0x4a453d, 0.1, 0.95),
      paper: std(0xe9e2d3, 0, 0.85), ink: std(0x8d8473, 0, 0.9),
      glow: new T.MeshBasicMaterial({ color: 0xffdf9a, toneMapped: false }),
      visor: new T.MeshPhysicalMaterial({ color: 0x080706, metalness: 0.2, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 })
    };
    var add = function (g, geo, mat, x, y, z) {
      var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = m.receiveShadow = true; g.add(m); return m;
    };
    var rbox = function (w, h, d, r) { return new T.RoundedBoxGeometry(w, h, d, 4, r); };
    var label = function (text, w, h, fg, bg) {
      var c = document.createElement('canvas'), k = 256; c.width = Math.round(k * w / h); c.height = k;
      var x = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      var draw = function (t) {
        x.clearRect(0, 0, c.width, k);
        if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, k); }
        x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
        var s = k * 0.62; x.font = '800 ' + s + 'px "League Spartan", Lexend, sans-serif';
        var tw = x.measureText(t).width; if (tw > c.width * 0.86) x.font = '800 ' + (s * c.width * 0.86 / tw) + 'px "League Spartan", Lexend, sans-serif';
        x.fillText(t, c.width / 2, k * 0.54); tex.needsUpdate = true;
      };
      draw(text);
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
      m.userData.draw = draw; return m;
    };
    var rod = function (g, a, b, r, mat) {
      var d = new T.Vector3().subVectors(b, a), m = add(g, new T.CylinderGeometry(r, r, d.length(), 16), mat);
      m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m;
    };

    /* ---------- robot ---------- */
    function makeRobot() {
      var g = new T.Group(), hover = new T.Group(), head = new T.Group(); g.add(hover); hover.add(head);
      add(hover, rbox(1.5, 1.45, 1.05, 0.36), M.dark, 0, 1.25, 0);
      add(hover, rbox(1.54, 0.09, 1.09, 0.04), M.gold, 0, 0.92, 0);
      add(hover, new T.CylinderGeometry(0.52, 0.3, 0.34, 40), M.darker, 0, 0.42, 0);
      var ring = add(hover, new T.TorusGeometry(0.5, 0.05, 14, 56), M.gold, 0, 0.32, 0); ring.rotation.x = Math.PI / 2;
      var jet = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.05, 32), M.glow); jet.position.y = 0.23; hover.add(jet);
      /* chest badge: the three-node logo */
      var bd = add(hover, new T.CylinderGeometry(0.33, 0.33, 0.07, 40), M.darker, 0, 1.42, 0.53); bd.rotation.x = Math.PI / 2;
      add(hover, new T.TorusGeometry(0.33, 0.03, 12, 48), M.gold, 0, 1.42, 0.56);
      var n = [[0, 1.55], [-0.13, 1.32], [0.13, 1.32]].map(function (p) { return new T.Vector3(p[0], p[1], 0.59); });
      n.forEach(function (p, i) { add(hover, new T.SphereGeometry(0.055, 16, 12), M.glow, p.x, p.y, p.z); rod(hover, p, n[(i + 1) % 3], 0.014, M.gold); });
      add(hover, new T.CylinderGeometry(0.2, 0.24, 0.24, 24), M.darker, 0, 2.05, 0);
      /* head */
      head.position.y = 2.82;
      add(head, rbox(1.95, 1.36, 1.25, 0.42), M.dark);
      add(head, rbox(1.62, 0.84, 0.3, 0.14), M.gold, 0, 0.02, 0.53);
      add(head, rbox(1.54, 0.76, 0.34, 0.16), M.visor, 0, 0.02, 0.55);
      var eyes = [-0.36, 0.36].map(function (x) {
        var e = new T.Mesh(new T.CapsuleGeometry(0.12, 0.1, 8, 20), M.glow); e.position.set(x, 0.04, 0.69); e.scale.z = 0.4; head.add(e); return e;
      });
      [-1, 1].forEach(function (s) {
        var ear = add(head, new T.CylinderGeometry(0.25, 0.25, 0.18, 32), M.gold, s * 1.03, 0, 0); ear.rotation.z = Math.PI / 2;
        var e2 = add(head, new T.CylinderGeometry(0.16, 0.16, 0.22, 32), M.darker, s * 1.05, 0, 0); e2.rotation.z = Math.PI / 2;
      });
      add(head, new T.CylinderGeometry(0.03, 0.03, 0.42, 12), M.gold, 0, 0.86, 0);
      var bulb = new T.Mesh(new T.SphereGeometry(0.11, 24, 16), M.glow); bulb.position.y = 1.12; head.add(bulb);
      /* arms */
      var arms = [-1, 1].map(function (s) {
        var a = new T.Group(); a.position.set(s * 0.84, 1.72, 0); hover.add(a);
        add(a, new T.SphereGeometry(0.2, 24, 18), M.gold);
        add(a, new T.CapsuleGeometry(0.125, 0.42, 8, 20), M.dark, 0, -0.36, 0);
        var f = new T.Group(); f.position.y = -0.7; a.add(f);
        add(f, new T.SphereGeometry(0.14, 20, 14), M.goldSoft);
        add(f, new T.CapsuleGeometry(0.11, 0.32, 8, 20), M.dark, 0, -0.28, 0);
        add(f, new T.SphereGeometry(0.17, 22, 16), M.gold, 0, -0.58, 0);
        return { up: a, fore: f, s: s };
      });
      var blink = 2;
      g.userData.tick = function (t, look, wave) {
        hover.position.y = 0.1 + Math.sin(t * 1.7) * 0.07;
        head.rotation.y += (look.x * 0.45 - head.rotation.y) * 0.07;
        head.rotation.x += (look.y * 0.25 - head.rotation.x) * 0.07;
        if (t > blink + 0.16) blink = t + 2 + Math.random() * 3;
        var b = t > blink ? 0.12 : 1;
        eyes.forEach(function (e) { e.scale.y += (b - e.scale.y) * 0.5; });
        bulb.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
        arms.forEach(function (a) {
          if (wave && a.s === 1) { a.up.rotation.z = 2.25; a.fore.rotation.z = 0.35 + Math.sin(t * 5) * 0.4; return; }
          a.up.rotation.z = a.s * (0.2 + Math.sin(t * 1.7) * 0.04);
          a.up.rotation.x = -0.55 + Math.sin(t * 2.2 + a.s) * 0.1;
          a.fore.rotation.x = -0.75 + Math.sin(t * 2.2 + a.s) * 0.14;
        });
      };
      return g;
    }

    /* layered slab, cut open like a cross-section */
    function makeSlab(w, d) {
      var g = new T.Group();
      add(g, rbox(w, 0.22, d, 0.08), M.dark, 0, -0.11, 0);
      add(g, new T.BoxGeometry(w - 0.02, 0.07, d - 0.02), M.gold, 0, -0.25, 0);
      add(g, new T.BoxGeometry(w - 0.06, 0.34, d - 0.06), M.stone, 0, -0.45, 0);
      add(g, new T.BoxGeometry(w - 0.03, 0.05, d - 0.03), M.goldSoft, 0, -0.64, 0);
      add(g, new T.BoxGeometry(w - 0.1, 0.42, d - 0.1), M.earth, 0, -0.87, 0);
      var dots = new T.InstancedMesh(new T.CylinderGeometry(0.035, 0.035, 0.012, 10), M.goldSoft, 120), o = new T.Object3D(), i = 0;
      for (var a = 0; a < 12; a++) for (var b = 0; b < 10; b++) {
        o.position.set((a / 11 - 0.5) * (w - 0.7), 0.004, (b / 9 - 0.5) * (d - 0.6)); o.updateMatrix(); dots.setMatrixAt(i++, o.matrix);
      }
      g.add(dots); return g;
    }

    /* ---------- page models. Each returns { group, width, tick } ---------- */
    var look = { x: 0, y: 0 };
    var B = {};
    B.home = function () {
      var g = new T.Group(), s = makeSlab(7.4, 4.6); s.position.y = -1.7; g.add(s);
      var bot = makeRobot(); bot.position.set(0, -1.7, -0.75); bot.scale.setScalar(1.12); g.add(bot);
      var belt = new T.Group(); belt.position.set(0, -1.7, 1.35); g.add(belt);
      add(belt, rbox(7.1, 0.26, 1.15, 0.12), M.darker, 0, 0.2, 0);
      [-0.6, 0.6].forEach(function (z) { add(belt, rbox(7.14, 0.1, 0.07, 0.03), M.gold, 0, 0.33, z); });
      var slats = []; for (var i = 0; i < 16; i++) slats.push(add(belt, new T.BoxGeometry(0.05, 0.02, 1.08), M.dark, 0, 0.335, 0));
      /* scan gate */
      [-0.72, 0.72].forEach(function (z) { add(belt, rbox(0.2, 1.25, 0.14, 0.05), M.gold, 0, 0.75, z); });
      add(belt, rbox(0.26, 0.16, 1.62, 0.06), M.gold, 0, 1.4, 0);
      var beam = new T.Mesh(new T.PlaneGeometry(1.3, 0.98), new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.35, side: 2, depthWrite: false, toneMapped: false }));
      beam.rotation.y = Math.PI / 2; beam.position.y = 0.84; belt.add(beam);
      /* files: loose papers become one finished gold tile */
      var items = [], N = 6;
      for (var k = 0; k < N; k++) {
        var it = new T.Group(), mess = new T.Group(), done = new T.Group(); it.add(mess, done); belt.add(it);
        for (var p = 0; p < 4; p++) {
          var sh = add(mess, new T.BoxGeometry(0.62, 0.02, 0.78), M.paper, (Math.random() - 0.5) * 0.16, 0.03 + p * 0.065, (Math.random() - 0.5) * 0.12);
          sh.rotation.set((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.2);
        }
        for (var l = 0; l < 3; l++) add(mess.children[3], new T.BoxGeometry(0.4, 0.006, 0.05), M.ink, 0, 0.013, -0.2 + l * 0.18);
        add(done, rbox(0.66, 0.16, 0.8, 0.06), M.gold, 0, 0.09, 0);
        var c1 = add(done, new T.BoxGeometry(0.2, 0.03, 0.07), M.darker, -0.14, 0.18, 0.07); c1.rotation.y = -0.85;
        var c2 = add(done, new T.BoxGeometry(0.44, 0.03, 0.07), M.darker, 0.07, 0.18, -0.02); c2.rotation.y = 0.81;
        items.push({ g: it, mess: mess, done: done, off: k / N });
      }
      var flag = function (txt, x, fg, bg) {
        var f = new T.Group(); f.position.set(x, -1.7, 2.08); g.add(f);
        add(f, rbox(1.1, 0.5, 0.06, 0.03), bg === '#1b1916' ? M.darker : M.gold, 0, 0.27, 0);
        var q = label(txt, 1.02, 0.42, fg); q.position.set(0, 0.27, 0.04); f.add(q); f.rotation.x = -0.12;
      };
      flag('55 min', -2.6, '#f3e6c8', '#1b1916'); flag('10 min', 2.6, '#ffd98a', '#1b1916');
      return { group: g, width: 7.9, tilt: 0.3, turn: -0.42, tick: function (t) {
        bot.userData.tick(t, look, false);
        var sp = t * 0.075;
        slats.forEach(function (m, i) { m.position.x = (((i / 16 + sp) % 1) - 0.5) * 6.9; });
        var near = 0;
        items.forEach(function (o) {
          var u = (o.off + sp) % 1, x = (u - 0.5) * 6.7, k = Math.min(1, Math.max(0, (x + 0.12) / 0.24));
          o.g.position.set(x, 0.34, 0); o.g.scale.setScalar(Math.min(1, u * 14, (1 - u) * 14) || 0.001);
          o.mess.visible = k < 0.5; o.done.visible = k >= 0.5; near = Math.max(near, 1 - Math.min(1, Math.abs(x) / 0.6));
        });
        beam.material.opacity = 0.14 + near * 0.5;
      } };
    };

    B.steps = function () {
      var g = new T.Group(), prices = ['\u20B90', '\u20B999', '\u20B9999', '\u20B99,999'], tops = [], tiles = [];
      var s = makeSlab(7.4, 3.6); s.position.y = -1.9; g.add(s);
      prices.forEach(function (p, i) {
        var h = 0.55 + i * 0.62, x = -2.6 + i * 1.73;
        add(g, rbox(1.62, h, 2.3, 0.1), M.dark, x, -1.9 + h / 2, 0);
        tiles.push(add(g, rbox(1.66, 0.12, 2.34, 0.05), M.gold.clone(), x, -1.9 + h, 0));
        var q = label(p, 1.4, 0.4, '#f0d79a'); q.position.set(x, -1.9 + h - 0.31, 1.165); g.add(q);
        tops.push(new T.Vector3(x, -1.84 + h, 0));
      });
      var bot = makeRobot(); bot.scale.setScalar(0.72); g.add(bot);
      var at = 0, from = 0, t0 = -9, next = 2.4, hover = -1;
      [].forEach.call(document.querySelectorAll('.pc'), function (c, i) {
        c.addEventListener('pointerenter', function () { hover = i; }); c.addEventListener('pointerleave', function () { hover = -1; });
      });
      var plans = [].slice.call(document.querySelectorAll('.bl-plan'));
      return { group: g, width: 7.9, tilt: 0.24, turn: -0.4, tick: function (t) {
        var want = at;
        if (plans.length) want = 1 + Math.max(0, plans.findIndex(function (p) { return p.classList.contains('on'); }));
        else if (hover >= 0) want = hover;
        else if (t > next) want = (at + 1) % 4;
        if (want !== at && t - t0 > 0.85) { from = at; at = want; t0 = t; next = t + 2.6; }
        var k = Math.min(1, (t - t0) / 0.8), e = k * k * (3 - 2 * k);
        bot.position.lerpVectors(tops[from], tops[at], e); bot.position.y += Math.sin(Math.PI * k) * (0.7 + Math.abs(at - from) * 0.25);
        bot.rotation.y = Math.sin(Math.PI * k) * (at > from ? 0.7 : -0.7);
        bot.userData.tick(t, look, at === 3 && k === 1);
        tiles.forEach(function (m, i) { m.material.emissive.setHex(0xffb640); m.material.emissiveIntensity += ((i === at ? 0.55 : 0) - m.material.emissiveIntensity) * 0.1; });
      } };
    };

    B.agents = function () {
      var g = new T.Group(), s = makeSlab(4.4, 4.4); s.position.y = -1.9; g.add(s);
      var bot = makeRobot(); bot.position.y = -1.9; bot.scale.setScalar(1.05); g.add(bot);
      var orbit = new T.Group(); orbit.position.y = -0.35; g.add(orbit);
      var R = 3.05, tr = add(orbit, new T.TorusGeometry(R, 0.018, 8, 120), M.gold); tr.rotation.x = Math.PI / 2; tr.castShadow = false;
      var doc = new T.Group(); add(doc, rbox(0.78, 1.02, 0.1, 0.04), M.paper);
      for (var i = 0; i < 4; i++) add(doc, new T.BoxGeometry(i ? 0.52 : 0.34, 0.06, 0.02), i ? M.ink : M.gold, i ? 0 : -0.09, 0.3 - i * 0.2, 0.06);
      var data = new T.Group(); [-0.34, 0, 0.34].forEach(function (y) {
        add(data, new T.CylinderGeometry(0.46, 0.46, 0.27, 40), M.dark, 0, y, 0);
        var r = add(data, new T.TorusGeometry(0.46, 0.03, 10, 48), M.gold, 0, y + 0.13, 0); r.rotation.x = Math.PI / 2;
      });
      var rec = new T.Group(); [0.52, 0.34, 0.16].forEach(function (r, i) {
        var c = add(rec, new T.CylinderGeometry(r, r, 0.1 + i * 0.07, 48), i % 2 ? M.darker : M.gold); c.rotation.x = Math.PI / 2;
      });
      var mic = new T.Group(); add(mic, new T.CapsuleGeometry(0.24, 0.36, 10, 28), M.gold, 0, 0.18, 0);
      var u = add(mic, new T.TorusGeometry(0.38, 0.04, 10, 36, Math.PI), M.dark, 0, 0.08, 0); u.rotation.z = Math.PI;
      add(mic, new T.CylinderGeometry(0.04, 0.04, 0.3, 12), M.dark, 0, -0.42, 0); add(mic, new T.CylinderGeometry(0.24, 0.24, 0.06, 28), M.gold, 0, -0.58, 0);
      var set = [doc, data, rec, mic], ang = 0, scl = [1, 1, 1, 1];
      set.forEach(function (o) { orbit.add(o); });
      var tabs = [].slice.call(document.querySelectorAll('.tab')), cur = 0;
      return { group: g, width: 7.4, tilt: 0.2, turn: -0.15, face: true, tick: function (t, yaw) {
        cur = Math.max(0, tabs.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; }));
        /* bring the selected agent to the front, whatever way the stage is turned */
        var goal = -cur * Math.PI / 2 + Math.sin(t * 0.5) * 0.28 + 0.45 - yaw, d = goal - ang;
        d = Math.atan2(Math.sin(d), Math.cos(d)); ang += d * 0.05;
        set.forEach(function (o, i) {
          var a = ang + i * Math.PI / 2; scl[i] += ((i === cur ? 1.35 : 0.85) - scl[i]) * 0.08;
          o.position.set(Math.sin(a) * R, Math.sin(t * 1.4 + i * 1.6) * 0.16, Math.cos(a) * R);
          o.scale.setScalar(scl[i]); o.rotation.y = -yaw + Math.sin(t * 0.9 + i) * 0.4;
        });
        bot.userData.tick(t, look, cur === 3);
      } };
    };

    B.stories = function () {
      var g = new T.Group();
      var rim = add(g, new T.TorusGeometry(2.75, 0.13, 20, 140), M.gold);
      var disc = add(g, new T.CylinderGeometry(2.72, 2.72, 0.34, 100), M.dark, 0, 0, -0.16); disc.rotation.x = Math.PI / 2;
      var geo = rbox(0.16, 0.72, 0.34, 0.05);
      var on = new T.InstancedMesh(geo, M.gold, 60), off = new T.InstancedMesh(geo, M.darker, 60), o = new T.Object3D();
      on.castShadow = off.castShadow = true; g.add(on, off);
      var hub = add(g, new T.CylinderGeometry(1.35, 1.35, 0.3, 80), M.darker, 0, 0, 0.14); hub.rotation.x = Math.PI / 2;
      add(g, new T.TorusGeometry(1.35, 0.045, 12, 90), M.gold, 0, 0, 0.29);
      var num = label('55', 1.7, 1.05, '#f3dca4'); num.position.set(0, 0.14, 0.31); g.add(num);
      var sub = label('minutes', 1.15, 0.3, '#cfc4ad'); sub.position.set(0, -0.56, 0.31); g.add(sub);
      var hand = new T.Group(); g.add(hand); add(hand, rbox(0.07, 1.25, 0.08, 0.03), M.glow, 0, 2.02, 0.42).castShadow = false;
      var lv = []; for (var i = 0; i < 60; i++) lv.push(0);
      var last = -1;
      return { group: g, width: 6.6, tilt: 0.1, turn: -0.5, sway: true, tick: function (t) {
        /* hold at 55, fall to 10, hold, rise back */
        var c = t % 9, k = c < 2 ? 0 : c < 4.2 ? (c - 2) / 2.2 : c < 7.8 ? 1 : 1 - (c - 7.8) / 1.2; k = k * k * (3 - 2 * k);
        var mins = 55 - 45 * k, n = Math.round(mins);
        if (n !== last) { num.userData.draw(String(n)); last = n; }
        hand.rotation.z = -mins / 60 * Math.PI * 2;
        for (var i = 0; i < 60; i++) {
          var a = (i + 0.5) / 60 * Math.PI * 2, lit = i < mins; lv[i] += ((lit ? 1 : 0) - lv[i]) * 0.2;
          o.position.set(Math.sin(a) * 2.02, Math.cos(a) * 2.02, 0.08 + lv[i] * 0.2); o.rotation.z = -a;
          o.scale.setScalar(lit ? 1 : 0.0001); o.updateMatrix(); on.setMatrixAt(i, o.matrix);
          o.scale.setScalar(lit ? 0.0001 : 1); o.updateMatrix(); off.setMatrixAt(i, o.matrix);
        }
        on.instanceMatrix.needsUpdate = off.instanceMatrix.needsUpdate = true;
        rim.scale.setScalar(1 + Math.sin(t * 2) * 0.004);
      } };
    };

    B.about = function () {
      var g = new T.Group();
      add(g, rbox(4.7, 4.7, 0.7, 0.35), M.dark, 0, 0, -0.75);
      add(g, rbox(4.82, 4.82, 0.12, 0.06), M.gold, 0, 0, -0.75);
      var P = [[0, 1.3], [-1.3, -1.05], [1.3, -1.05]].map(function (p) { return new T.Vector3(p[0], p[1], 0.25); });
      var balls = P.map(function (p) { return add(g, new T.SphereGeometry(0.62, 48, 32), M.gold, p.x, p.y, p.z); });
      var halos = P.map(function (p) { var h = add(g, new T.TorusGeometry(0.86, 0.025, 10, 70), M.goldSoft, p.x, p.y, p.z); return h; });
      var pulses = P.map(function (p, i) { rod(g, p, P[(i + 1) % 3], 0.11, M.goldSoft); var s = new T.Mesh(new T.SphereGeometry(0.17, 20, 14), M.glow); g.add(s); return s; });
      return { group: g, width: 6.4, tilt: 0.12, turn: -0.55, sway: true, tick: function (t) {
        pulses.forEach(function (s, i) { s.position.lerpVectors(P[i], P[(i + 1) % 3], (t * 0.4 + i * 0.33) % 1); });
        balls.forEach(function (b, i) { b.position.z = 0.25 + Math.sin(t * 1.3 + i * 2.1) * 0.12; halos[i].position.z = b.position.z; });
        halos.forEach(function (h, i) { h.rotation.set(t * 0.7 + i, t * 0.5 + i * 2, 0); });
      } };
    };

    B.wave = function () {
      var g = new T.Group(), s = makeSlab(4.6, 3.6); s.position.y = -1.9; g.add(s);
      var bot = makeRobot(); bot.position.y = -1.9; bot.scale.setScalar(1.2); g.add(bot);
      return { group: g, width: 5.6, tilt: 0.18, turn: 0.3, tick: function (t) { bot.userData.tick(t, look, true); } };
    };

    var pick = { home: 'home', programs: 'steps', bill: 'steps', agents: 'agents', stories: 'stories', about: 'about', join: 'wave', success: 'wave' };
    var model = null, stage = new T.Group(); scene.add(stage);

    /* ---------- lights: warm gold and cool blue sweep around the model ---------- */
    scene.add(new T.HemisphereLight(0xfff0d0, 0x1a1510, 0.5));
    var key = new T.DirectionalLight(0xfff1d8, 2.3); key.position.set(4, 9, 8); key.castShadow = !coarse;
    key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 4;
    var sc = key.shadow.camera; sc.left = sc.bottom = -7; sc.right = sc.top = 7; sc.near = 1; sc.far = 28;
    scene.add(key, key.target);
    var warm = new T.PointLight(0xffa62e, 90, 26, 1.8), cool = new T.PointLight(0x4d86ff, 90, 26, 1.8); scene.add(warm, cool);
    var glowTex = (function () {
      var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = r; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
    })();
    var halo = function (c, s, o) {
      var m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending }));
      m.scale.setScalar(s); scene.add(m); return m;
    };
    var hWarm = halo(0xd98a1e, 9, 0.34), hCool = halo(0x2450c8, 9, 0.34);

    /* gold dust, drifts up and rushes with the scroll */
    var ND = coarse ? 140 : 320, dp = [], i;
    for (i = 0; i < ND; i++) dp.push((Math.random() - 0.5) * 24, (Math.random() - 0.5) * 14, -7 + Math.random() * 13);
    var dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3));
    var dust = new T.Points(dg, new T.PointsMaterial({ map: glowTex, color: 0xf2cd84, size: 0.11, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending }));
    dust.frustumCulled = false; scene.add(dust);

    /* ---------- placement ---------- */
    var formPage = page === 'join' || page === 'bill';
    var W, H, wpp, anchor, heroH = 1, scrollMax = 1;
    var hero = document.querySelector('.hero6, .panel5, .hero5'), slot = document.querySelector('.bot7-img');
    function layout() {
      W = root.clientWidth; H = window.innerHeight;
      var dpr = ratio(), id = W + 'x' + H + '@' + dpr;
      if (id !== sized) { sized = id; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); }
      camera.aspect = W / H; camera.updateProjectionMatrix();
      wpp = 2 * CAM * Math.tan(camera.fov * Math.PI / 360) / H;
      var y0 = window.scrollY, r = (hero || body).getBoundingClientRect(), top = r.top + y0;
      heroH = Math.max(1, r.height); scrollMax = Math.max(1, root.scrollHeight - H);
      if (slot && slot.getBoundingClientRect().width) {
        var b = slot.getBoundingClientRect(); /* the picture is drawn 1.275x its slot; 0.8 brings that back to the 1.02x used here */
        anchor = { x: b.left + b.width / 2, y: b.top + y0 + b.height * 0.5, w: b.width * 0.8, h: b.height * 0.8 };
      } else if (page === 'success') {
        anchor = small() ? { x: W / 2, y: top + heroH - 165, w: W * 0.92, h: 310 } : { x: W * 0.82, y: top + heroH * 0.52, w: W * 0.3, h: heroH * 0.8 };
      } else if (formPage) {
        /* stands under the steps / plans, next to the form */
        var u = document.querySelector('.nx5, .bl-plans').getBoundingClientRect(), ub = u.bottom + y0 + 14, room = top + heroH - ub;
        anchor = small() ? { x: W / 2, y: H * 0.6, w: W * 0.9, h: H * 0.6 } : { x: u.left + u.width / 2, y: ub + room / 2, w: u.width, h: room };
      } else if (small()) anchor = { x: W / 2, y: top + heroH - 165, w: W * 0.92, h: 310 };
      else anchor = { x: W * 0.735, y: top + heroH * 0.5, w: W * 0.45, h: heroH * 0.92 };
    }

    var ptr = { x: 0, y: 0 }, sm = { x: 0, y: 0, s: window.scrollY, v: 0 };
    window.addEventListener('pointermove', function (e) { ptr.x = e.clientX / W * 2 - 1; ptr.y = e.clientY / H * 2 - 1; }, { passive: true });
    var mix = function (a, b, k) { return a + (b - a) * k; };

    function frame(t, dt) {
      var prev = sm.s; sm.s += (window.scrollY - sm.s) * (reduce ? 1 : 1 - Math.exp(-dt * 14)); sm.v = sm.s - prev;
      sm.x += (ptr.x - sm.x) * 0.06; sm.y += (ptr.y - sm.y) * 0.06;
      /* phones: the model scrolls with its slot first, then fades into the background */
      var from = small() ? Math.max(0, anchor.y - H * 0.4) : 0;
      var h = Math.min(1, Math.max(0, (sm.s - from) / (small() ? H * 0.5 : heroH * 0.85))); h = h * h * (3 - 2 * h);
      if (formPage) h = 0;
      var p = Math.min(1, sm.s / scrollMax);
      var side = small() ? 0 : Math.cos((sm.s - heroH * 0.6) / H * 1.9) * 0.27;
      var x = mix(anchor.x, W * (0.5 + side), h), y = mix(anchor.y - sm.s * (small() ? (formPage ? 0 : 1) : formPage ? 1 : 0.25), H * 0.54, h);
      var fit = Math.min(anchor.w * wpp / model.width, anchor.h * wpp / 5.9);
      var amb = Math.min(W * (small() ? 1.05 : 0.6) * wpp / model.width, 1.25);
      stage.position.set((x - W / 2) * wpp, (H / 2 - y) * wpp, 0);
      stage.scale.setScalar(mix(fit, amb, h));
      var yaw = model.turn + sm.x * 0.16 + (reduce ? 0 : Math.sin(t * 0.35) * 0.1);
      /* flat models swing side to side so their face stays visible; the rest make a full turn */
      yaw += model.sway ? Math.sin(p * Math.PI * 2) * 0.75 + p * 0.9 : p * Math.PI * 2;
      stage.rotation.set(model.tilt + sm.y * 0.08 + h * 0.16, yaw, 0);
      look.x = Math.max(-1, Math.min(1, ptr.x * 1.1 - (x / W * 2 - 1))) - (Math.cos(yaw) > 0.3 ? Math.sin(yaw) : 0) * 0.6; look.y = ptr.y - (y / H * 2 - 1) * 0.5;
      model.tick(t, yaw);
      canvas.style.opacity = formPage ? (small() ? 0.3 : 1) : mix(1, small() ? 0.34 : 0.5, h).toFixed(3);

      var a = t * 0.7, sx = stage.position.x, sy = stage.position.y;
      warm.position.set(sx + Math.cos(a) * 5, sy + 1.6 + Math.sin(a * 0.8) * 2, Math.sin(a) * 3 + 3.6);
      cool.position.set(sx - Math.cos(a) * 5, sy + 0.8 - Math.sin(a * 0.8) * 2, -Math.sin(a) * 3 + 3.4);
      hWarm.position.set(warm.position.x * 1.1, sy - 1.4 + Math.sin(a * 0.6) * 1.8, -5); hCool.position.set(cool.position.x * 1.1, sy - 1 - Math.sin(a * 0.6) * 1.8, -5);
      key.target.position.copy(stage.position); key.position.set(sx + 4, sy + 9, 8);

      var arr = dg.attributes.position.array, up = dt * 0.28 + sm.v * wpp * 0.5;
      for (var i = 0; i < ND; i++) {
        var q = i * 3 + 1; arr[q] += up * (0.5 + (i % 5) * 0.22);
        if (arr[q] > 7) arr[q] -= 14; else if (arr[q] < -7) arr[q] += 14;
      }
      dg.attributes.position.needsUpdate = true;
      /* shadows move slowly: every second frame is enough */
      if (dt === 0 || (tick = !tick)) renderer.shadowMap.needsUpdate = key.castShadow;
      renderer.render(scene, camera);
    }

    /* ---------- run ---------- */
    var raf = 0, tick = false, lastT = 0, clock = 1.2, slow = 0, count = 0;
    function loop(now) {
      raf = requestAnimationFrame(loop);
      var real = lastT ? (now - lastT) / 1000 : 0.016, dt = Math.min(0.05, real); lastT = now; clock += dt;
      frame(clock, dt);
      /* slow device: lower the resolution step by step, then drop shadows */
      if (real < 0.5) { slow += real; count++; }
      /* only between scrolls, because resizing the canvas costs a visible hitch */
      if (count >= 50 && Math.abs(sm.v) < 0.05) {
        if (slow / count > 0.024) {
          if (quality > 0.6) { quality *= 0.8; layout(); }
          else if (key.castShadow) key.castShadow = false;
        }
        slow = count = 0;
      }
    }
    var play = function () { if (!raf && !reduce && !document.hidden) { lastT = 0; raf = requestAnimationFrame(loop); } };
    var stop = function () { cancelAnimationFrame(raf); raf = 0; };

    var begin = async function () {
      await breathe();
      model = B[pick[page] || 'home'](); stage.add(model.group);
      layout();
      await breathe();
      if (renderer.compileAsync) await renderer.compileAsync(scene, camera); /* shaders build off the main thread */
      await breathe();
      frame(1.2, 0); root.classList.add('s3d-on');
      document.addEventListener('visibilitychange', function () { document.hidden ? stop() : play(); });
      canvas.addEventListener('webglcontextlost', function () { stop(); fail('context lost'); });
      var still = function () { if (reduce) frame(1.2, 0); };
      var relayout = function () { layout(); still(); };
      window.addEventListener('resize', relayout);
      if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(body);
      play();
    };
    /* labels are drawn with the site font, so wait for it */
    if (document.fonts && document.fonts.load) await document.fonts.load('800 40px "League Spartan"').catch(function () {});
    try { await begin(); } catch (err) { stop(); throw err; }
  }
})();
