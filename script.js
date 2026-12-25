(function () {
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- header shadow once scrolled ----
  var hdr = $('.hdr');
  if (hdr) {
    var hs = function () { hdr.classList.toggle('scrolled', window.scrollY > 10); };
    hs(); window.addEventListener('scroll', hs, { passive: true });
  }

  // ---- mobile menu ----
  var mb = $('.menu-btn'), nav = $('.nav');
  if (mb && nav) {
    var close = function () { nav.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); mb.setAttribute('aria-label', 'Open menu'); };
    mb.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      mb.setAttribute('aria-expanded', open ? 'true' : 'false');
      mb.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    window.addEventListener('resize', function () { if (window.innerWidth > 980) close(); });
  }

  // ---- count-up numbers ----
  var countUp = function (el) {
    var end = +el.getAttribute('data-count');
    if (reduce) { el.textContent = end; return; }
    var t0 = null, dur = 1400;
    var step = function (t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  };

  // ---- reveal on scroll ----
  var rv = $$('.reveal');
  var show = function (el) { el.classList.add('in'); $$('[data-count]', el).forEach(countUp); };
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { show(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else { rv.forEach(show); }

  // ---- blob photo slideshow ----
  $$('.blob').forEach(function (b) {
    var imgs = $$('.bimg', b);
    if (imgs.length < 2 || reduce) return;
    var i = 0;
    setInterval(function () {
      imgs[i].classList.remove('on');
      i = (i + 1) % imgs.length;
      imgs[i].classList.add('on');
    }, 3200);
  });

  // ---- program pre-selected from ?tier= on the join page ----
  var tierSel = $('select[name="tier"]');
  if (tierSel) {
    var m = location.search.match(/[?&]tier=([^&]+)/);
    if (m) {
      var v = decodeURIComponent(m[1]);
      $$('option', tierSel).forEach(function (o) { if (o.value === v) tierSel.value = v; });
    }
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
        timers.push(setTimeout(function () { l.classList.add('on'); }, 300 + i * 600));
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
    var current = function () { return tabs.filter(function (x) { return x.getAttribute('aria-selected') === 'true'; })[0]; };
    if ('IntersectionObserver' in window) {
      var io2 = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { play(document.getElementById(current().getAttribute('aria-controls'))); io2.disconnect(); }
      }, { threshold: 0.25 });
      io2.observe(tablist.parentNode);
    } else { play(document.getElementById(current().getAttribute('aria-controls'))); }
  }

  // ---- video stories: one plays at a time ----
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

/* V6: step cycler + mini calculator */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cy = document.getElementById('cycler');
  if (cy) {
    var tabs = [].slice.call(cy.querySelectorAll('.cy-tab')), panes = [].slice.call(cy.querySelectorAll('.cy-pane'));
    var i = 0, timer = null;
    var go = function (n) {
      i = n;
      tabs.forEach(function (t, k) { t.classList.toggle('on', k === n); });
      panes.forEach(function (p, k) { p.classList.toggle('on', k === n); });
    };
    var loop = function () { clearInterval(timer); if (!reduce) timer = setInterval(function () { go((i + 1) % tabs.length); }, 4500); };
    tabs.forEach(function (t, k) { t.addEventListener('click', function () { go(k); loop(); }); });
    loop();
  }
  var mh = document.getElementById('mc-h');
  if (mh) {
    var out = document.querySelector('output[for="mc-h"]'), v = document.getElementById('mc-v');
    var inr = function (n) { return n >= 10000000 ? '₹' + (n / 10000000).toFixed(2).replace(/\.?0+$/, '') + ' Cr' : '₹' + (n / 100000).toFixed(1).replace(/\.0$/, '') + ' L'; };
    var run = function () {
      var h = +mh.value;
      mh.style.setProperty('--p', ((h - mh.min) / (mh.max - mh.min) * 100) + '%');
      out.textContent = h + ' hrs';
      v.textContent = inr(h * 48 * (50000 / 160));
      var card = mh.closest('.mini'); if (card) card.style.setProperty('--spd', (3.4 - (h - 5) / 195 * 2.5).toFixed(2) + 's');
    };
    mh.addEventListener('input', run); run();
  }
})();

/* Pause animations (CSS + SVG) in sections that are off screen, for smooth scrolling */
(function () {
  if (!('IntersectionObserver' in window)) return;
  var els = [].slice.call(document.querySelectorAll('.hero6, .bot7, .pnl, .bento6, .b6, .cta5-in, .tm, .tabs, .steps5'));
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (en) {
      var off = !en.isIntersecting;
      en.target.classList.toggle('anim-off', off);
      [].forEach.call(en.target.querySelectorAll('svg'), function (s) {
        if (s.pauseAnimations) { off ? s.pauseAnimations() : s.unpauseAnimations(); }
      });
    });
  }, { rootMargin: '100px 0px' });
  els.forEach(function (el) { io.observe(el); });
})();

/* Billing: plan picker + Razorpay payment links.
   Paste each Razorpay Payment Page / Payment Link URL below (Razorpay dashboard > Payment Pages). */
var RAZORPAY_LINKS = {
  '99':   '',
  '999':  '',
  '9999': ''
};
(function () {
  var plans = document.querySelectorAll('.bl-plan');
  if (!plans.length) return;
  var q = new URLSearchParams(location.search).get('plan');
  var pay = document.getElementById('bl-pay'), soon = document.getElementById('bl-soon');
  var set = function (el) {
    plans.forEach(function (p) { p.classList.toggle('on', p === el); });
    el.querySelector('input').checked = true;
    var price = '\u20B9' + el.dataset.price;
    document.getElementById('bl-name').textContent = el.dataset.name;
    document.getElementById('bl-per').textContent = el.dataset.per;
    document.getElementById('bl-price').textContent = price;
    document.getElementById('bl-pay-amt').textContent = price;
    var url = RAZORPAY_LINKS[el.dataset.plan];
    if (url) { pay.href = url; pay.removeAttribute('aria-disabled'); pay.classList.remove('off'); soon.hidden = true; }
    else { pay.href = '#'; pay.setAttribute('aria-disabled', 'true'); pay.classList.add('off'); soon.hidden = false; }
    if (history.replaceState) history.replaceState(null, '', '?plan=' + el.dataset.plan);
  };
  plans.forEach(function (p) { p.addEventListener('click', function () { set(p); }); });
  pay.addEventListener('click', function (e) { if (pay.classList.contains('off')) e.preventDefault(); });
  set(document.querySelector('.bl-plan[data-plan="' + q + '"]') || document.querySelector('.bl-plan[data-plan="9999"]'));
})();

/* ---- smooth wheel scrolling (mouse wheel glides instead of jumping in steps) ---- */
(function(){
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touchOnly=window.matchMedia&&window.matchMedia('(hover: none)').matches;
  if(reduce||touchOnly) return;
  var root=document.documentElement, target=window.scrollY, cur=window.scrollY, running=false, last=0, lastWheel=0, pad=false;
  function maxY(){ return Math.max(0,root.scrollHeight-window.innerHeight); }
  function canScroll(el,dy){
    while(el&&el!==document.body&&el!==root){
      var s=getComputedStyle(el), oy=s.overflowY;
      if((oy==='auto'||oy==='scroll')&&el.scrollHeight>el.clientHeight+1){
        if(dy>0&&el.scrollTop+el.clientHeight<el.scrollHeight-1) return true;
        if(dy<0&&el.scrollTop>0) return true;
      }
      el=el.parentElement;
    }
    return false;
  }
  function step(now){
    if(!running) return;
    /* time based, so it feels the same at 60, 120 or 144 Hz */
    var dt=last?Math.min(0.05,(now-last)/1000):0.016; last=now;
    cur+= (target-cur)*(1-Math.exp(-dt*10));
    if(Math.abs(target-cur)<0.5){ cur=target; running=false; }
    window.scrollTo({top:cur,behavior:'instant'});
    if(running) requestAnimationFrame(step);
  }
  window.addEventListener('wheel',function(e){
    if(e.ctrlKey||e.defaultPrevented||Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
    /* touchpads already glide on their own: leave those gestures to the browser */
    if(e.timeStamp-lastWheel>180) pad=e.deltaMode===0&&(Math.abs(e.deltaY)<50||e.deltaX!==0);
    lastWheel=e.timeStamp;
    if(pad){ running=false; root.style.scrollBehavior='auto'; return; }
    if(canScroll(e.target,e.deltaY)) return;
    var dy=e.deltaY*(e.deltaMode===1?40:e.deltaMode===2?window.innerHeight:1);
    e.preventDefault();
    if(!running){ cur=window.scrollY; target=cur; }
    target=Math.max(0,Math.min(maxY(),target+dy));
    if(!running){ running=true; last=0; root.style.scrollBehavior='auto'; requestAnimationFrame(step); }
  },{passive:false});
  // keyboard, scrollbar drag, anchor links: follow the real position when we are not animating
  window.addEventListener('scroll',function(){ if(!running){ cur=target=window.scrollY; root.style.scrollBehavior=''; } },{passive:true});
})();
