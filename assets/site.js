/* Small page helpers: the evening progress (--night) for the moon, pointer parallax, reveal on scroll, the clip. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var max = Math.max(1, root.scrollHeight - window.innerHeight);
      root.style.setProperty('--night', Math.min(1, Math.max(0, (window.scrollY || 0) / max)).toFixed(3));
      root.style.setProperty('--sy', Math.round(Math.min(window.scrollY || 0, 2000)));
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (!reduce) {
    var px = 0, py = 0, tx = 0, ty = 0, raf = 0;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    var step = function () {
      px += (tx - px) * 0.06; py += (ty - py) * 0.06;
      root.style.setProperty('--px', px.toFixed(3)); root.style.setProperty('--py', py.toFixed(3));
      raf = Math.abs(tx - px) + Math.abs(ty - py) > 0.002 ? requestAnimationFrame(step) : 0;
    };
  }

  var els = document.querySelectorAll('.rv, .step');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -12% 0px' });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add('in'); });
  }

  // the sheep clip plays only while it is on screen (and never with reduced motion: the poster stays)
  var vids = document.querySelectorAll('video[data-auto]');
  if (!reduce && 'IntersectionObserver' in window) {
    var vo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting) { if (v.preload === 'none') { v.preload = 'auto'; } var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.35 });
    vids.forEach(function (v) { vo.observe(v); });
  }
})();
