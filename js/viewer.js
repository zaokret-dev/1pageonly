/* One Page Only photo viewer.
   - Trade photos (buttons with data-trade): open a full-screen gallery of all trade photos
     that can be swiped with a finger (or arrows / keyboard on a computer).
   - Elements with data-zoom-src, and photos marked data-zoom: double-tap (or double-click)
     opens that one picture full screen.
   - Inside the viewer, double-tap (or double-click) a photo to zoom in smoothly; move around
     (finger on a phone, just move the mouse on a computer); double-tap / double-click again to zoom out.
     Close with X, tap beside the photo, Escape or the Back button. */
(function () {
  'use strict';

  var TRADES = [
    ['electrician', 'Electricians'], ['plumber', 'Plumbers'], ['painter', 'Painters'],
    ['carpenter', 'Carpenters'], ['hvac', 'HVAC'], ['roofer', 'Roofers'],
    ['remodeler', 'Remodelers'], ['handyman', 'Handymen']
  ].map(function (t) { return { key: t[0], src: '/images/trades/' + t[0] + '.webp', label: t[1], alt: t[1] + ' at work' }; });

  var MOUSE = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var EASE = 'cubic-bezier(.22,.8,.24,1)', DUR = 340;

  var TXT = MOUSE ? {
    many: 'Double-click a photo to zoom in, double-click again to zoom out · ← → for more photos',
    one: 'Double-click the picture to zoom in, double-click again to zoom out',
    zoomed: 'Move the mouse to look around · double-click to zoom back out',
    tipPage: 'Double-click to enlarge',
    tipLink: 'Click to open the site \u00b7 double-click to enlarge',
    tipIn: 'Double-click to zoom in',
    tipOut: 'Move the mouse to look around · double-click to zoom out'
  } : {
    many: 'Swipe for more photos · double\u2011tap to zoom in, double\u2011tap again to zoom out',
    one: 'Double-tap the picture to zoom in, double\u2011tap again to zoom out',
    zoomed: 'Move around with your finger · double\u2011tap to zoom back out'
  };

  var CSS = [
    '.pv{position:fixed;inset:0;z-index:2147483000;background:#0a1322;display:none;flex-direction:column;color:#fff;font-family:Manrope,Arial,sans-serif;-webkit-tap-highlight-color:transparent;opacity:0;transition:opacity .22s ease}',
    '.pv.open{display:flex}',
    '.pv.show{opacity:1}',
    '.pv-track{flex:1;min-height:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;overscroll-behavior:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-x}',
    '.pv-track::-webkit-scrollbar{display:none}',
    '.pv.zoomed .pv-track{overflow:hidden;touch-action:none}',
    '.pv-slide{flex:0 0 100%;width:100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;padding:64px 12px 8px;box-sizing:border-box;overflow:hidden}',
    '.pv-slide img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;user-select:none;-webkit-user-select:none;-webkit-user-drag:none;touch-action:manipulation;cursor:zoom-in;background:#0b1424;transform-origin:0 0;backface-visibility:hidden}',
    '.pv-slide.z{display:block;overflow:auto;padding:0;touch-action:pan-x pan-y;-webkit-overflow-scrolling:touch;scrollbar-width:none}',
    '.pv-slide.z::-webkit-scrollbar{display:none}',
    '.pv-slide.z .pv-zw{display:flex;align-items:center;justify-content:center;min-width:100%;min-height:100%;width:max-content;height:max-content}',
    '.pv-slide.z img{max-width:none;max-height:none;cursor:zoom-out}',
    '.pv-bar{flex:none;display:flex;flex-direction:column;align-items:center;gap:.35rem;padding:.7rem 1rem calc(.8rem + env(safe-area-inset-bottom))}',
    '.pv-row{display:flex;align-items:center;justify-content:center;gap:.8rem;min-height:1.6rem}',
    '.pv-cap{font-family:"Bebas Neue",Impact,sans-serif;font-size:1.6rem;letter-spacing:2px;color:#F08A3C;line-height:1;text-align:center}',
    '.pv-count{font-size:.85rem;font-weight:700;color:#cfd8e6}',
    '.pv-help{font-size:.82rem;font-weight:600;color:#dbe4f0;text-align:center;line-height:1.45;max-width:36rem}',
    '.pv-close{position:absolute;top:12px;right:12px;z-index:3;width:48px;height:48px;border:1px solid rgba(255,255,255,.35);background:rgba(15,35,64,.75);color:#fff;font-size:30px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}',
    '.pv-nav{position:absolute;top:50%;z-index:3;width:52px;height:52px;margin-top:-26px;border:1px solid rgba(255,255,255,.35);background:rgba(15,35,64,.75);color:#fff;font-size:28px;cursor:pointer;display:none;align-items:center;justify-content:center}',
    '.pv-prev{left:14px}.pv-next{right:14px}',
    '@media (hover:hover) and (pointer:fine){.pv.multi .pv-nav{display:flex}.pv.zoomed .pv-nav{display:none}}',
    '.pv-close:hover,.pv-nav:hover{border-color:#F08A3C;color:#F08A3C}',
    '.pv-close:focus-visible,.pv-nav:focus-visible{outline:3px solid #F08A3C;outline-offset:2px}',
    '.pv-tip{position:fixed;z-index:2147483001;pointer-events:none;background:#0F2340;color:#fff;font:700 13px/1.3 Manrope,Arial,sans-serif;padding:7px 10px;border:1px solid rgba(255,255,255,.25);box-shadow:0 6px 18px rgba(0,0,0,.25);white-space:nowrap;opacity:0;transition:opacity .15s}',
    '.pv-tip.on{opacity:1}',
    '[data-zoom-src],img[data-zoom]{touch-action:manipulation}',
    'img[data-zoom]{cursor:zoom-in}',
    '@media (prefers-reduced-motion:reduce){.pv{transition:none}}'
  ].join('\n');

  var ov, track, cap, count, help, prevB, nextB, tip, items = [], idx = 0, lastFocus = null, raf = 0, busy = false;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function injectCss() {
    if (document.getElementById('pv-css')) return;
    var st = document.createElement('style'); st.id = 'pv-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  // Small label that follows the mouse (computers only)
  function tipShow(text, e) {
    if (!MOUSE) return;
    if (!tip) { tip = document.createElement('div'); tip.className = 'pv-tip'; document.body.appendChild(tip); }
    tip.textContent = text; tipMove(e); tip.classList.add('on');
  }
  function tipMove(e) {
    if (!tip || !e) return;
    var x = e.clientX + 16, y = e.clientY + 18, w = tip.offsetWidth, h = tip.offsetHeight;
    if (x + w > window.innerWidth - 8) x = e.clientX - w - 12;
    if (y + h > window.innerHeight - 8) y = e.clientY - h - 12;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function tipHide() { if (tip) tip.classList.remove('on'); }

  function build() {
    if (ov) return;
    injectCss();
    ov = document.createElement('div');
    ov.className = 'pv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Photo viewer');
    ov.innerHTML = '<button type="button" class="pv-close" aria-label="Close">&times;</button>' +
      '<button type="button" class="pv-nav pv-prev" aria-label="Previous photo">&#8249;</button>' +
      '<button type="button" class="pv-nav pv-next" aria-label="Next photo">&#8250;</button>' +
      '<div class="pv-track"></div>' +
      '<div class="pv-bar"><div class="pv-row"><span class="pv-cap"></span><span class="pv-count"></span></div><div class="pv-help"></div></div>';
    document.body.appendChild(ov);
    track = ov.querySelector('.pv-track'); cap = ov.querySelector('.pv-cap'); count = ov.querySelector('.pv-count');
    help = ov.querySelector('.pv-help'); prevB = ov.querySelector('.pv-prev'); nextB = ov.querySelector('.pv-next');

    ov.querySelector('.pv-close').addEventListener('click', close);
    prevB.addEventListener('click', function () { go(idx - 1, true); });
    nextB.addEventListener('click', function () { go(idx + 1, true); });
    track.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== idx) { idx = i; label(); } });
    }, { passive: true });

    // Taps / clicks inside the viewer: double = zoom; single tap beside the photo = close.
    var lastT = 0, lastX = 0, lastY = 0, single = 0, downX = 0, downY = 0;
    track.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; });
    track.addEventListener('pointerup', function (e) {
      if (Math.abs(e.clientX - downX) > 12 || Math.abs(e.clientY - downY) > 12) return; // a swipe or a drag
      var now = Date.now(), img = e.target.closest('img');
      if (now - lastT < 320 && Math.abs(e.clientX - lastX) < 40 && Math.abs(e.clientY - lastY) < 40) {
        clearTimeout(single); lastT = 0;
        var slide = (img || e.target).closest('.pv-slide');
        if (slide) toggleZoom(slide, e.clientX, e.clientY);
        return;
      }
      lastT = now; lastX = e.clientX; lastY = e.clientY;
      if (!img && !ov.classList.contains('zoomed')) { clearTimeout(single); single = setTimeout(close, 330); }
    });
    ov.addEventListener('dblclick', function (e) { e.preventDefault(); });
    if (MOUSE) {
      track.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var z = track.querySelector('.pv-slide.z');
        if (z && !busy) panTo(z, e.clientX, e.clientY);
        if (busy) return;
        if (e.target.tagName === 'IMG') tipShow(z ? TXT.tipOut : TXT.tipIn, e); else tipHide();
      });
      track.addEventListener('pointerleave', tipHide);
    }

    document.addEventListener('keydown', function (e) {
      if (!ov.classList.contains('open')) return;
      if (e.key === 'Escape') { var z = track.querySelector('.pv-slide.z'); if (z) toggleZoom(z); else close(); }
      else if (e.key === 'ArrowLeft') go(idx - 1, true);
      else if (e.key === 'ArrowRight') go(idx + 1, true);
    });
    window.addEventListener('popstate', function () { if (ov.classList.contains('open')) hide(); });
    window.addEventListener('resize', function () { if (ov.classList.contains('open') && !ov.classList.contains('zoomed')) go(idx, false); });
  }

  function label() {
    var it = items[idx] || {};
    cap.textContent = it.label || '';
    count.textContent = items.length > 1 ? (idx + 1) + ' / ' + items.length : '';
    prevB.style.visibility = idx > 0 ? 'visible' : 'hidden';
    nextB.style.visibility = idx < items.length - 1 ? 'visible' : 'hidden';
    setHelp();
  }
  function setHelp() {
    help.textContent = ov.classList.contains('zoomed') ? TXT.zoomed : (items.length > 1 ? TXT.many : TXT.one);
  }

  function go(i, smooth) {
    unzoomAll();
    i = Math.max(0, Math.min(items.length - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    idx = i; label();
  }

  function open(list, start, from) {
    build(); tipHide();
    items = list; idx = start || 0; lastFocus = from || document.activeElement;
    track.innerHTML = '';
    list.forEach(function (it, i) {
      var s = document.createElement('div'); s.className = 'pv-slide';
      var w = document.createElement('div'); w.className = 'pv-zw';
      var im = document.createElement('img');
      im.alt = it.alt || it.label || ''; im.decoding = 'async'; im.draggable = false;
      if (Math.abs(i - idx) > 1) im.loading = 'lazy';
      im.src = it.src;
      w.appendChild(im); s.appendChild(w); track.appendChild(s);
    });
    ov.classList.toggle('multi', list.length > 1);
    ov.classList.add('open');
    document.documentElement.style.overflow = 'hidden';
    go(idx, false);
    requestAnimationFrame(function () { go(idx, false); ov.classList.add('show'); setTimeout(tipRefresh, 250); });
    try { history.pushState({ pvOpen: 1 }, ''); } catch (e) {}
    ov.querySelector('.pv-close').focus({ preventScroll: true });
  }

  function hide() {
    unzoomAll(); tipHide();
    ov.classList.remove('open', 'show');
    document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  function close() { if (history.state && history.state.pvOpen) history.back(); else hide(); }

  // ----- Computer: the zoomed photo follows the mouse (no clicking needed) -----
  var mx = -1, my = -1, pan = null;
  window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { mx = e.clientX; my = e.clientY; } }, { passive: true });
  function panTarget(slide, x, y) {
    var r = slide.getBoundingClientRect(), m = Math.min(80, r.width * 0.12), n = Math.min(80, r.height * 0.12);
    var fx = clamp((x - r.left - m) / Math.max(1, r.width - 2 * m), 0, 1), fy = clamp((y - r.top - n) / Math.max(1, r.height - 2 * n), 0, 1);
    return [fx * Math.max(0, slide.scrollWidth - slide.clientWidth), fy * Math.max(0, slide.scrollHeight - slide.clientHeight)];
  }
  function panTo(slide, x, y) {
    var t = panTarget(slide, x, y);
    if (!pan || pan.s !== slide) pan = { s: slide, x: slide.scrollLeft, y: slide.scrollTop, tx: t[0], ty: t[1], on: false };
    pan.tx = t[0]; pan.ty = t[1];
    if (pan.on) return;
    pan.on = true;
    (function step() {
      if (!pan || !pan.s.classList.contains('z')) { if (pan) pan.on = false; return; }
      pan.x += (pan.tx - pan.x) * 0.22; pan.y += (pan.ty - pan.y) * 0.22;
      if (Math.abs(pan.tx - pan.x) < 0.5 && Math.abs(pan.ty - pan.y) < 0.5) { pan.x = pan.tx; pan.y = pan.ty; pan.on = false; }
      pan.s.scrollLeft = pan.x; pan.s.scrollTop = pan.y;
      if (pan.on) requestAnimationFrame(step);
    })();
  }
  function tipRefresh() {
    if (!MOUSE || mx < 0 || !ov || !ov.classList.contains('open')) return;
    var el = document.elementFromPoint(mx, my);
    if (el && el.tagName === 'IMG' && track.contains(el)) tipShow(ov.classList.contains('zoomed') ? TXT.tipOut : TXT.tipIn, { clientX: mx, clientY: my });
    else tipHide();
  }

  // ----- Zoom with a smooth animation (FLIP: measure, switch layout, animate the difference) -----
  var ZOOM = 2.5;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function animateFrom(img, first, done) {
    var last = img.getBoundingClientRect();
    if (reduce || !first.width || !last.width) { if (done) done(); return; }
    var sx = first.width / last.width, sy = first.height / last.height;
    img.style.transition = 'none';
    img.style.willChange = 'transform';
    img.style.transform = 'translate(' + (first.left - last.left) + 'px,' + (first.top - last.top) + 'px) scale(' + sx + ',' + sy + ')';
    img.getBoundingClientRect(); // apply the starting position
    requestAnimationFrame(function () {
      img.style.transition = 'transform ' + DUR + 'ms ' + EASE;
      img.style.transform = 'none';
      var fin = function () { img.removeEventListener('transitionend', fin); clearTimeout(t); img.style.transition = ''; img.style.willChange = ''; img.style.transform = ''; if (done) done(); };
      var t = setTimeout(fin, DUR + 80);
      img.addEventListener('transitionend', fin);
    });
  }

  function toggleZoom(slide, x, y) {
    if (busy) return;
    var img = slide.querySelector('img'); if (!img) return;
    var first = img.getBoundingClientRect();
    busy = true; tipHide();
    if (slide.classList.contains('z')) {
      unzoom(slide);
      animateFrom(img, first, function () { busy = false; tipRefresh(); });
      return;
    }
    if (x === undefined) { x = first.left + first.width / 2; y = first.top + first.height / 2; }
    var px = clamp(x - first.left, 0, first.width) / first.width, py = clamp(y - first.top, 0, first.height) / first.height;
    var z = clamp((img.naturalWidth || first.width * ZOOM) / first.width, ZOOM, 4);
    var sr = slide.getBoundingClientRect();
    slide.classList.add('z'); ov.classList.add('zoomed');
    var W = Math.round(first.width * z), H = Math.round(first.height * z);
    img.style.width = W + 'px'; img.style.height = H + 'px';
    if (MOUSE) {
      // on a computer the photo follows the mouse, so start exactly where the mouse is pointing
      var t0 = panTarget(slide, x, y); slide.scrollLeft = t0[0]; slide.scrollTop = t0[1];
      pan = { s: slide, x: slide.scrollLeft, y: slide.scrollTop, tx: t0[0], ty: t0[1], on: false };
    } else {
      // keep the tapped point under the finger, as far as the edges allow
      slide.scrollLeft = clamp(px * W - (x - sr.left), 0, Math.max(0, W - slide.clientWidth));
      slide.scrollTop = clamp(py * H - (y - sr.top), 0, Math.max(0, H - slide.clientHeight));
    }
    setHelp();
    animateFrom(img, first, function () { busy = false; tipRefresh(); });
  }
  function unzoom(slide) {
    var img = slide.querySelector('img');
    slide.classList.remove('z'); slide.scrollLeft = 0; slide.scrollTop = 0;
    if (img) { img.style.width = ''; img.style.height = ''; }
    if (!track.querySelector('.pv-slide.z')) ov.classList.remove('zoomed');
    if (help) setHelp();
  }
  function unzoomAll() { if (track) Array.prototype.forEach.call(track.querySelectorAll('.pv-slide.z'), unzoom); }

  // Double-tap / double-click on an element on the page. For links, a single tap still opens the link.
  function onDoubleTap(el, fn) {
    var last = 0, timer = 0;
    el.addEventListener('click', function (e) {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      var link = el.closest('a[href]');
      if (!link && e.target.closest('a[href], button, input, select, textarea, label')) return;
      var now = Date.now();
      if (link) e.preventDefault();
      if (now - last < 350) {
        clearTimeout(timer); last = 0; e.preventDefault(); fn();
        return;
      }
      last = now;
      if (link) {
        timer = setTimeout(function () {
          last = 0;
          if (link.target === '_blank') { var w = window.open(link.href, '_blank'); if (w) { try { w.opener = null; } catch (err) {} } else { location.href = link.href; } }
          else location.href = link.href;
        }, 360);
      }
    });
    if (MOUSE) {
      var isLink = !!el.closest('a[href]');
      el.addEventListener('pointermove', function (e) {
        if (!isLink && e.target.closest('a[href], button, input, select, textarea, label')) { tipHide(); return; }
        tipShow(isLink ? TXT.tipLink : TXT.tipPage, e);
      });
      el.addEventListener('pointerleave', tipHide);
    }
  }

  function init() {
    injectCss();
    // Trade photos: swipe gallery
    Array.prototype.forEach.call(document.querySelectorAll('[data-trade]'), function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var k = btn.getAttribute('data-trade'), i = 0;
        TRADES.forEach(function (t, j) { if (t.key === k) i = j; });
        open(TRADES, i, btn);
      });
      btn.addEventListener('pointerenter', function () { new Image().src = '/images/trades/' + btn.getAttribute('data-trade') + '.webp'; }, { once: true });
    });
    // Single pictures: double-tap to enlarge
    Array.prototype.forEach.call(document.querySelectorAll('[data-zoom-src], img[data-zoom]'), function (el) {
      onDoubleTap(el, function () {
        var src = el.getAttribute('data-zoom-src') || el.currentSrc || el.src;
        open([{ src: src, label: el.getAttribute('data-zoom-label') || '', alt: el.getAttribute('alt') || el.getAttribute('data-zoom-label') || '' }], 0, el);
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.PhotoViewer = { open: open };
})();
