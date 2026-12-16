/* Contour field: animated topographic iso-lines. Original WebGL implementation;
   colours come from the CEMLab scheme (--color-*-RGB triplets), so light/dark
   follow the site palette. */
(function () {
  var canvas = document.getElementById("contour-field");
  if (!canvas) return;
  var opt = document.querySelector('meta[name="cemlab-contour"]');
  if (opt && opt.content === "off") {
    document.getElementById("contour-field-layer").remove();
    return;
  }
  var gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true });
  if (!gl) return; // no WebGL: the static artwork underneath remains

  var vert = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  // Topographic contours: iso-lines of a slowly drifting height field; the cursor raises a hill.
  var q = { n: 5.0, w: 1.6, fill: 0.0, speed: 2.5, hill: 1.1, amp: 1.0, gain: 2.6, floor: 0.45, parallax: 0.3, rest: 0.25 };
  var f = function (x) { return x.toFixed(2); };
  var frag = [
    // highp: fract() on iso-line values aliases visibly at mediump
    "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif",
    "uniform vec2 res;uniform float t;uniform float alpha;",
    "uniform vec3 c0;uniform vec3 c1;uniform vec3 m;uniform float so;uniform vec3 qc;",
    "float h(vec2 p){",
    "  float tt=t*" + f(q.speed) + ";",
    "  float v=sin(p.x*2.3+tt*.10)*.5+sin(p.y*3.1-tt*.08+p.x*1.1)*.4+sin((p.x+p.y)*4.2+tt*.06)*.2;",
    "  vec2 d=p-m.xy;return v*" + f(q.amp) + "+m.z*" + f(q.hill) + "*exp(-dot(d,d)/.04);}",
    "void main(){",
    "  vec2 uv=gl_FragCoord.xy/res;uv.x*=res.x/res.y;",
    // the field lives in page space and drifts up at a fraction of the scroll speed; the fade stays in screen space
    "  vec2 w=uv+vec2(0.,so);",
    "  float e=1./res.y;",
    "  float v=h(w)*" + f(q.n) + ";",
    // gradient of v per screen pixel: every iso-line stays ~constant width where the field is steep or flat
    "  float g=length(vec2(h(w+vec2(e,0.))-h(w),h(w+vec2(0.,e))-h(w)))*" + f(q.n) + ";",
    "  float d=min(fract(v),1.-fract(v))/max(g,1e-4);",
    "  float line=1.-smoothstep(.4," + f(q.w) + ",d);",
    "  float k=.5+.5*sin(v*.35);",
    "  vec3 col=mix(c0,c1,k);",
    // alternate bands get a faint tint so the relief reads as filled terrain
    "  float band=step(.5,fract(v*.5))*" + f(q.fill) + ";",
    // full strength near the top of the screen, a quieter floor below it so body text stays clear
    "  float fade=smoothstep(.0,.12,uv.y)*mix(" + f(q.floor) + ",1.,smoothstep(.2,.8,uv.y))*(.5+.5*smoothstep(1.,.86,uv.y));",
    // quiet reading column: lines fade (to qc.z of their strength) behind the text measure, full strength beside it
    "  fade*=1.-(1.-qc.z)*smoothstep(qc.x-.06,qc.x,uv.x)*(1.-smoothstep(qc.y,qc.y+.06,uv.x));",
    "  float o=(line+band*.35)*fade*alpha*" + f(q.gain) + ";",
    "  gl_FragColor=vec4(col*o,o);}"
  ].join("\n");

  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var u = {};
  ["res", "t", "alpha", "c0", "c1", "m", "so", "qc"].forEach(function (n) {
    u[n] = gl.getUniformLocation(prog, n);
  });

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var root = document.documentElement;
  var base = 0.38;
  var dpr = Math.min(window.devicePixelRatio || 1, 1);
  function triplet(name) {
    var v = getComputedStyle(root).getPropertyValue(name).split(",");
    return v.map(function (n) { return parseFloat(n) / 255; });
  }
  function palette() {
    var dark = root.classList.contains("dark");
    // lighter tints in dark mode keep the lines visible on the dark base
    var s = dark ? "300" : "500", t = dark ? "400" : "500";
    gl.uniform3fv(u.c0, triplet("--color-primary-" + t));
    gl.uniform3fv(u.c1, triplet("--color-secondary-" + s));
    base = dark ? 0.3 : 0.38;
  }
  // The text measure: horizontal extent of the text blocks in <main>. Measured once per layout change,
  // not per frame. Narrow screens have no empty margin to push the lines into, so they keep more line.
  var quietOff = new URLSearchParams(location.search).get("quiet") === "off"; // preview switch (test branch)
  var colx = [0, 0];
  function measureColumn() {
    var x0 = 1e9, x1 = 0;
    document.querySelectorAll("main :is(p, li, h1, h2, h3, h4, .cemlab-hero a)").forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      var cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") return;
      // text width, not box width: prose blocks are as wide as their column, buttons as wide as their label
      x0 = Math.min(x0, r.left); x1 = Math.max(x1, r.right);
    });
    colx = x1 > x0 ? [x0 - 24, x1 + 24] : [0, 0];
  }
  function column() {
    var narrow = window.innerWidth < 640;
    var floor = quietOff ? 1 : narrow ? 0.45 : 0.18;
    var h = canvas.clientHeight;
    gl.uniform3f(u.qc, colx[0] / h, colx[1] / h, floor);
  }
  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    measureColumn();
    column();
  }
  // Cursor, in shader uv (x scaled by aspect); eased so the contours follow smoothly.
  var ptr = { x: 0.5, y: 0.5, on: 0 }, cur = { x: 0.5, y: 0.5, on: 0 };
  window.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.height);
    ptr.y = 1 - (e.clientY - r.top) / r.height;
    ptr.on = ptr.y > -0.1 ? 1 : 0;
    start();
  }, { passive: true });
  document.addEventListener("pointerleave", function () { ptr.on = 0; start(); });
  var live = false, prev = 0;
  function draw(ms) {
    // time-based easing (about 0.12 s to close most of the gap), so the response does not depend on frame rate
    var k = reduced.matches ? 0 : 1 - Math.exp(-(ms - prev) / 120);
    prev = ms;
    cur.x += (ptr.x - cur.x) * k; cur.y += (ptr.y - cur.y) * k; cur.on += (ptr.on - cur.on) * k;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u.t, ms / 1000);
    // parallax is scroll-linked motion: off for reduced motion
    var y = reduced.matches ? 0 : window.scrollY;
    var so = y * q.parallax / canvas.clientHeight;
    gl.uniform1f(u.so, so);
    // the cursor hill is placed in page space too, so it stays under the pointer
    gl.uniform3f(u.m, cur.x, cur.y + so, cur.on);
    var rest = Math.min(y / 600, 1);
    gl.uniform1f(u.alpha, base * (1 - rest * (1 - q.rest)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // first real frame is on screen: hand over from Blowfish's static backdrop
    if (!live) { live = true; root.classList.add("contour-live"); }
  }

  var raf = 0;
  function frame(ms) {
    raf = 0;
    // every display frame: measured on an integrated GPU one draw costs ~0.1 ms at 1440x900, and any
    // frame cap makes the pointer hill and the scroll-linked drift judder against the page
    draw(ms);
    if (!reduced.matches && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf) raf = requestAnimationFrame(frame); }

  palette();
  resize();
  window.addEventListener("load", function () { measureColumn(); column(); });
  if (document.fonts) document.fonts.ready.then(function () { measureColumn(); column(); });
  window.addEventListener("resize", function () { resize(); start(); });
  window.addEventListener("scroll", start, { passive: true });
  document.addEventListener("visibilitychange", start);
  reduced.addEventListener("change", start);
  new MutationObserver(function () { palette(); start(); })
    .observe(root, { attributes: true, attributeFilter: ["class"] });
  start();
})();
