(function () {
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- mobile menu ----
  var mb = $('.menu-btn'), nav = $('.nav');
  if (mb && nav) {
    mb.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      mb.setAttribute('aria-expanded', open ? 'true' : 'false');
      mb.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 980) { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); }
    });
  }

  // ---- reveal on scroll ----
  var rv = $$('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else { rv.forEach(function (el) { el.classList.add('in'); }); }

  // ---- program pre-selected from ?tier= on the join page ----
  var tierSel = $('select[name="tier"]');
  if (tierSel) {
    var m = location.search.match(/[?&]tier=([^&]+)/);
    if (m) {
      var v = decodeURIComponent(m[1]);
      $$('option', tierSel).forEach(function (o) { if (o.value === v) tierSel.value = v; });
    }
  }

  // ---- sticky mobile CTA: shows after the hero, hides near forms ----
  var sticky = $('.sticky-cta');
  if (sticky) {
    document.body.classList.add('has-sticky');
    var hero = $('.hero, .page-hero');
    var forms = $$('form');
    var tick = function () {
      var past = !hero || hero.getBoundingClientRect().bottom < 0;
      var nearForm = forms.some(function (f) { var r = f.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; });
      sticky.classList.toggle('show', past && !nearForm);
    };
    window.addEventListener('scroll', tick, { passive: true });
    window.addEventListener('resize', tick);
    tick();
  }

  // ---- process cost calculator ----
  var calc = $('#calc');
  if (calc) {
    var inr = function (n) {
      n = Math.round(n);
      if (n >= 10000000) return '₹' + (n / 10000000).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
      if (n >= 100000) return '₹' + (n / 100000).toFixed(1).replace(/\.0$/, '') + ' L';
      return '₹' + n.toLocaleString('en-IN');
    };
    var fmt = {
      hours: function (v) { return v + ' hrs'; },
      people: function (v) { return v + (v == 1 ? ' person' : ' people'); },
      salary: function (v) { return inr(v); }
    };
    var CUT = 45 / 55; // 55 min -> 10 min in the real collections process
    var run = function () {
      var vals = {};
      $$('input[type=range]', calc).forEach(function (r) {
        var v = +r.value; vals[r.name] = v;
        r.style.setProperty('--p', ((v - r.min) / (r.max - r.min) * 100) + '%');
        var o = $('output[for="' + r.id + '"]', calc); if (o) o.textContent = fmt[r.name](v);
      });
      var hourly = vals.salary / 160;
      var yearlyHours = vals.hours * vals.people * 48;
      var cost = yearlyHours * hourly;
      $('#c-cost', calc).textContent = inr(cost);
      $('#c-save', calc).textContent = inr(cost * CUT);
      $('#c-hours', calc).textContent = Math.round(yearlyHours * CUT).toLocaleString('en-IN') + ' hrs';
      $('#c-days', calc).textContent = Math.round(yearlyHours * CUT / 8).toLocaleString('en-IN') + ' days';
    };
    $$('input[type=range]', calc).forEach(function (r) { r.addEventListener('input', run); });
    run();
  }

  // ---- agent tabs + animated console ----
  var tablist = $('.tablist');
  if (tablist) {
    var tabs = $$('[role=tab]', tablist);
    var timers = [];
    var play = function (panel) {
      timers.forEach(clearTimeout); timers = [];
      var lines = $$('.console li', panel);
      lines.forEach(function (l) { l.classList.remove('on'); });
      lines.forEach(function (l, i) {
        if (reduce) { l.classList.add('on'); return; }
        timers.push(setTimeout(function () { l.classList.add('on'); }, 350 + i * 650));
      });
    };
    var select = function (t, focus) {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute('aria-selected', on ? 'true' : 'false');
        x.tabIndex = on ? 0 : -1;
        var p = document.getElementById(x.getAttribute('aria-controls'));
        if (p) { p.hidden = !on; if (on) play(p); }
      });
      if (focus) t.focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, n = null;
        if (k === 'ArrowDown' || k === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        if (k === 'ArrowUp' || k === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (k === 'Home') n = tabs[0];
        if (k === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
    // run the console of the open tab when the section scrolls into view
    var current = function () { return tabs.filter(function (x) { return x.getAttribute('aria-selected') === 'true'; })[0]; };
    if ('IntersectionObserver' in window) {
      var io2 = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { play(document.getElementById(current().getAttribute('aria-controls'))); io2.disconnect(); }
      }, { threshold: 0.3 });
      io2.observe(tablist.parentNode);
    } else { play(document.getElementById(current().getAttribute('aria-controls'))); }
  }

  // ---- video testimonials: one plays at a time ----
  var vids = $$('.vt-row video');
  vids.forEach(function (v) {
    var card = v.closest('.vcard'), pb = $('.vplay', card);
    if (pb) { v.controls = false; pb.addEventListener('click', function () { v.play(); }); }
    v.addEventListener('play', function () {
      v.controls = true; card.classList.add('playing');
      vids.forEach(function (o) { if (o !== v && !o.paused) o.pause(); });
    });
    v.addEventListener('ended', function () { card.classList.remove('playing'); if (pb) v.controls = false; v.load(); });
  });

  // ---- footer year ----
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();

/* Module row arrows */
(function () {
  var row = document.getElementById('mods');
  if (!row) return;
  document.querySelectorAll('[data-scroll]').forEach(function (b) {
    b.addEventListener('click', function () {
      var card = row.querySelector('.mc');
      var step = card ? card.getBoundingClientRect().width + 18 : 300;
      row.scrollBy({ left: step * Number(b.getAttribute('data-scroll')), behavior: 'smooth' });
    });
  });
})();

/* Header: solid once scrolled */
(function () {
  var h = document.querySelector('.header');
  if (!h) return;
  function f() { h.classList.toggle('scrolled', window.scrollY > 40); }
  f(); window.addEventListener('scroll', f, { passive: true });
})();
