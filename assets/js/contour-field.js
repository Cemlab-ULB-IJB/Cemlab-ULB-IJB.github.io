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
  var q = { n: 5.0, w: 1.6, fill: 0.0, speed: 1.0, hill: 0.9, amp: 1.0, gain: 2.6 };
  var f = function (x) { return x.toFixed(2); };
  var frag = [
    // highp: fract() on iso-line values aliases visibly at mediump
    "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif",
    "uniform vec2 res;uniform float t;uniform float alpha;",
    "uniform vec3 c0;uniform vec3 c1;uniform vec3 m;",
    "float h(vec2 p){",
    "  float tt=t*" + f(q.speed) + ";",
    "  float v=sin(p.x*2.3+tt*.10)*.5+sin(p.y*3.1-tt*.08+p.x*1.1)*.4+sin((p.x+p.y)*4.2+tt*.06)*.2;",
    "  vec2 d=p-m.xy;return v*" + f(q.amp) + "+m.z*" + f(q.hill) + "*exp(-dot(d,d)/.04);}",
    "void main(){",
    "  vec2 uv=gl_FragCoord.xy/res;uv.x*=res.x/res.y;",
    "  float e=1./res.y;",
    "  float v=h(uv)*" + f(q.n) + ";",
    // gradient of v per screen pixel: every iso-line stays ~constant width where the field is steep or flat
    "  float g=length(vec2(h(uv+vec2(e,0.))-h(uv),h(uv+vec2(0.,e))-h(uv)))*" + f(q.n) + ";",
    "  float d=min(fract(v),1.-fract(v))/max(g,1e-4);",
    "  float line=1.-smoothstep(.4," + f(q.w) + ",d);",
    "  float k=.5+.5*sin(v*.35);",
    "  vec3 col=mix(c0,c1,k);",
    // alternate bands get a faint tint so the relief reads as filled terrain
    "  float band=step(.5,fract(v*.5))*" + f(q.fill) + ";",
    "  float fade=smoothstep(.0,.35,uv.y)*(.5+.5*smoothstep(1.,.86,uv.y));",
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
  ["res", "t", "alpha", "c0", "c1", "m"].forEach(function (n) {
    u[n] = gl.getUniformLocation(prog, n);
  });

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var root = document.documentElement;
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
    gl.uniform1f(u.alpha, dark ? 0.3 : 0.38);
  }
  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.res, canvas.width, canvas.height);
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
  var live = false;
  function draw(ms) {
    var k = reduced.matches ? 0 : 0.08;
    cur.x += (ptr.x - cur.x) * k; cur.y += (ptr.y - cur.y) * k; cur.on += (ptr.on - cur.on) * k;
    gl.uniform3f(u.m, cur.x, cur.y, cur.on);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u.t, ms / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // first real frame is on screen: hand over from Blowfish's static backdrop
    if (!live) { live = true; root.classList.add("contour-live"); }
  }

  var raf = 0;
  function frame(ms) {
    raf = 0;
    draw(ms);
    // stop drawing once scrolled out of view or the tab is hidden
    if (!reduced.matches && !document.hidden && window.scrollY < 1500) raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf) raf = requestAnimationFrame(frame); }

  palette();
  resize();
  window.addEventListener("resize", function () { resize(); start(); });
  window.addEventListener("scroll", start, { passive: true });
  document.addEventListener("visibilitychange", start);
  reduced.addEventListener("change", start);
  new MutationObserver(function () { palette(); start(); })
    .observe(root, { attributes: true, attributeFilter: ["class"] });
  start();
})();
