(function () {
  document.documentElement.classList.add('js');

  // sky background: clouds, floating robot agents, network lines (dark mode: glowing orbs)
  if (!document.querySelector('.bg-fx')) {
    var bot = '<symbol id="fx-bot" viewBox="0 0 64 74">' +
      '<path class="fx-jet" d="M26 61L32 73L38 61Z" fill="#ff9a1f" stroke="#14183a" stroke-width="2" stroke-linejoin="round"/>' +
      '<line x1="32" y1="13" x2="32" y2="5" stroke="#14183a" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="32" cy="5" r="4" fill="#ffd84d" stroke="#14183a" stroke-width="2.5"/>' +
      '<rect x="2.5" y="25" width="7" height="13" rx="3.5" fill="#14183a"/><rect x="54.5" y="25" width="7" height="13" rx="3.5" fill="#14183a"/>' +
      '<rect x="20" y="49" width="24" height="13" rx="6" fill="currentColor" stroke="#14183a" stroke-width="3"/>' +
      '<rect x="8" y="13" width="48" height="38" rx="16" fill="currentColor" stroke="#14183a" stroke-width="3"/>' +
      '<rect x="15" y="21" width="34" height="21" rx="10" fill="#14183a"/>' +
      '<circle class="fx-eye" cx="25" cy="30.5" r="3.6" fill="#6ff3ff"/><circle class="fx-eye" cx="39" cy="30.5" r="3.6" fill="#6ff3ff"/>' +
      '<path d="M27.5 36.5q4.5 3.2 9 0" stroke="#6ff3ff" stroke-width="2" fill="none" stroke-linecap="round"/></symbol>';
    var cloud = '<symbol id="fx-cloud" viewBox="0 0 200 84"><path d="M30 80a28 28 0 0 1 2-55a36 36 0 0 1 66-12a30 30 0 0 1 50 10a26 26 0 0 1 30 57z"/></symbol>';
    var bots = [
      ['k1', 'left:3%;top:20%', '#8fb0ff', 70, 7, 0, -6],
      ['k2', 'right:4%;top:36%', '#ffb3d6', 58, 8, -2, 7],
      ['k3', 'left:5%;top:66%', '#9fe6c6', 54, 9, -4, -5],
      ['k4', 'right:7%;top:78%', '#ffd84d', 48, 6.5, -1, 6],
      ['k5', 'right:18%;top:8%', '#c9b6ff', 40, 8.5, -3, -8],
      ['k6', 'left:1.5%;top:90%', '#ffc77a', 44, 7.5, -5, 5]
    ];
    var html = '<svg width="0" height="0" style="position:absolute"><defs>' + bot + cloud + '</defs></svg>';
    [['top:10%', 210, 130, -40], ['top:46%', 150, 160, -100], ['top:76%', 250, 190, -20]].forEach(function (c) {
      html += '<svg class="fx-cloud" style="' + c[0] + ';--w:' + c[1] + 'px;--d:' + c[2] + 's;--dl:' + c[3] + 's"><use href="#fx-cloud"/></svg>';
    });
    bots.forEach(function (b) {
      html += '<svg class="fx-bot ' + b[0] + '" style="' + b[1] + ';--c:' + b[2] + ';--s:' + b[3] + 'px;--d:' + b[4] + 's;--dl:' + b[5] + 's;--r:' + b[6] + 'deg" viewBox="0 0 64 74"><use href="#fx-bot"/></svg>';
    });
    [['left:-50px;top:14%', 150, 12], ['right:-40px;top:58%', 110, 14], ['right:14%;top:92%', 70, 10]].forEach(function (o) {
      html += '<span class="fx-orb" style="' + o[0] + ';--s:' + o[1] + 'px;--d:' + o[2] + 's"></span>';
    });
    var fx = document.createElement('div');
    fx.className = 'bg-fx';
    fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML = html;
    document.body.insertBefore(fx, document.body.firstChild);
  }

  // theme toggle (remembered on this device)
  var tbtn = document.querySelector('.theme-btn');
  function paint() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (tbtn) {
      tbtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      tbtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    }
  }
  paint();
  if (tbtn) tbtn.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('ab-theme', next); } catch (e) {}
    paint();
  });

  // mobile menu
  var btn = document.querySelector('.menu-btn'), links = document.querySelector('.links');
  if (btn && links) {
    btn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    links.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') { links.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 860) { links.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    });
  }

  // sample-content note
  var dx = document.getElementById('draftx'), dr = document.getElementById('draft');
  if (dx && dr) dx.addEventListener('click', function () { dr.classList.add('hide'); });

  // video testimonials: one plays at a time, big play button, arrows on desktop
  var vsec = document.querySelector('.vt-sec');
  if (vsec) {
    var cards = vsec.querySelectorAll('.vcard');
    if (cards.length) vsec.hidden = false;
    var vids = vsec.querySelectorAll('video');
    vids.forEach(function (v) {
      var card = v.closest('.vcard'), pb = card && card.querySelector('.vplay');
      if (pb) { v.controls = false; pb.addEventListener('click', function () { v.play(); }); }
      v.addEventListener('play', function () {
        v.controls = true;
        card.classList.add('playing');
        vids.forEach(function (o) { if (o !== v && !o.paused) o.pause(); });
      });
      v.addEventListener('ended', function () {
        card.classList.remove('playing');
        if (pb) v.controls = false;
        v.load();
      });
    });
    var row = vsec.querySelector('.vt-row'), prev = vsec.querySelector('.vt-nav.prev'), next = vsec.querySelector('.vt-nav.next');
    if (row && prev && next) {
      var step = function () { return (cards[0] ? cards[0].getBoundingClientRect().width : 280) + 22; };
      var sync = function () {
        prev.hidden = row.scrollLeft < 8;
        next.hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 8;
      };
      prev.addEventListener('click', function () { row.scrollBy({ left: -step(), behavior: 'smooth' }); });
      next.addEventListener('click', function () { row.scrollBy({ left: step(), behavior: 'smooth' }); });
      row.addEventListener('scroll', sync, { passive: true });
      window.addEventListener('resize', sync);
      sync();
    }
  }

  // reveal on scroll
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && items.length) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-in'); });
  }
})();
