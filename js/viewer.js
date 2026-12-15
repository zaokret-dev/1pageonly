/* One Page Only photo viewer.
   - Trade photos (buttons with data-trade): open a full-screen gallery of all trade photos
     that can be swiped with a finger (or arrows / keyboard on a computer).
   - Elements with data-zoom-src, and photos marked data-zoom: double-tap (or double-click)
     opens that one picture full screen.
   - Inside the viewer: double-tap / double-click or the + button zooms in smoothly;
     the - button or another double-tap / double-click zooms out.
     A zoomed photo is moved with a finger on a phone, or dragged with the hand cursor on a computer.
     Close with X, tap beside the photo, Escape or the Back button. */
(function () {
  'use strict';

  var TRADES = [
    ['electrician', 'Electricians'], ['plumber', 'Plumbers'], ['painter', 'Painters'],
    ['carpenter', 'Carpenters'], ['hvac', 'HVAC'], ['roofer', 'Roofers'],
    ['remodeler', 'Remodelers'], ['handyman', 'Handymen']
  ].map(function (t) { return { key: t[0], src: '/images/trades/' + t[0] + '.webp', label: t[1], alt: t[1] + ' at work' }; });

  var MOUSE = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var EASE = 'cubic-bezier(.22,.8,.24,1)', DUR = 340, ZOOM = 2.5;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var TXT = MOUSE ? {
    many: 'Double-click the photo or press + to zoom in, double-click again or press − to zoom out · ← → for more photos',
    one: 'Double-click the picture or press + to zoom in, double-click again or press − to zoom out',
    zoomed: 'Hold and drag with the hand to move the photo · double-click or press − to zoom out'
  } : {
    many: 'Swipe for more photos · double‑tap or tap + to zoom in, double‑tap again or tap − to zoom out',
    one: 'Double‑tap the picture or tap + to zoom in, double‑tap again or tap − to zoom out',
    zoomed: 'Move the photo with your finger · double‑tap or tap − to zoom out'
  };
  var SHORT = MOUSE ? {
    many: '← → for more · double-click to zoom',
    one: 'Double-click to zoom',
    zoomed: 'Drag to move · double-click to zoom out'
  } : {
    many: 'Swipe for more · double‑tap to zoom',
    one: 'Double‑tap to zoom',
    zoomed: 'Drag to move · double‑tap to zoom out'
  };

  var CSS = [
    '.pv{position:fixed;inset:0;z-index:2147483000;background:#0a1322;display:none;flex-direction:column;color:#fff;font-family:Manrope,Arial,sans-serif;-webkit-tap-highlight-color:transparent;opacity:0;transition:opacity .22s ease;user-select:none;-webkit-user-select:none}',
    '.pv.open{display:flex}',
    '.pv.show{opacity:1}',
    '.pv-track{flex:1;min-height:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;overscroll-behavior:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-x}',
    '.pv-track::-webkit-scrollbar{display:none}',
    '.pv.zoomed .pv-track{overflow:hidden;touch-action:none}',
    '.pv-slide{flex:0 0 100%;width:100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;padding:64px 12px 8px;box-sizing:border-box;overflow:hidden}',
    '.pv-slide img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;-webkit-user-drag:none;touch-action:manipulation;cursor:zoom-in;background:#0b1424;transform-origin:0 0;backface-visibility:hidden}',
    '.pv-zw{display:flex;align-items:center;justify-content:center;width:100%;height:100%}',
    '.pv-slide.z{display:block;overflow:auto;padding:0;touch-action:pan-x pan-y;-webkit-overflow-scrolling:touch;scrollbar-width:none}',
    '.pv-slide.z::-webkit-scrollbar{display:none}',
    '.pv-slide.z .pv-zw{display:flex;align-items:center;justify-content:center;min-width:100%;min-height:100%;width:max-content;height:max-content}',
    '.pv-slide.z img{max-width:none;max-height:none;cursor:grab}',
    '.pv-slide.z.drag img{cursor:grabbing}',
    '.pv-bar{flex:none;display:flex;flex-direction:column;align-items:center;gap:.4rem;padding:.65rem 1rem calc(.8rem + env(safe-area-inset-bottom))}',
    '.pv-row{display:flex;align-items:center;justify-content:center;gap:.8rem;min-height:2.6rem}',
    '.pv-cap{font-family:"Bebas Neue",Impact,sans-serif;font-size:1.6rem;letter-spacing:2px;color:#F08A3C;line-height:1;text-align:center}',
    '.pv-count{font-size:.85rem;font-weight:700;color:#cfd8e6}',
    '.pv-zoom{display:flex;gap:.4rem;margin-left:.6rem}',
    '.pv-zbtn{width:42px;height:42px;border:1px solid rgba(255,255,255,.4);background:rgba(15,35,64,.85);color:#fff;font:700 26px/1 Manrope,Arial,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}',
    '.pv-zbtn:hover:not(:disabled){border-color:#F08A3C;color:#F08A3C}',
    '.pv-zbtn:disabled{opacity:.35;cursor:default}',
    '.pv-help{font-size:.82rem;font-weight:600;color:#dbe4f0;text-align:center;line-height:1.45;max-width:40rem}',
    '.pv-close{position:absolute;top:12px;right:12px;z-index:3;width:48px;height:48px;border:1px solid rgba(255,255,255,.35);background:rgba(15,35,64,.75);color:#fff;font-size:30px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}',
    '.pv-nav{position:absolute;top:50%;z-index:3;width:52px;height:52px;margin-top:-26px;border:1px solid rgba(255,255,255,.35);background:rgba(15,35,64,.75);color:#fff;font-size:28px;cursor:pointer;display:none;align-items:center;justify-content:center}',
    '.pv-prev{left:14px}.pv-next{right:14px}',
    '@media (hover:hover) and (pointer:fine){.pv.multi .pv-nav{display:flex}.pv.zoomed .pv-nav{display:none}}',
    '.pv-close:hover,.pv-nav:hover{border-color:#F08A3C;color:#F08A3C}',
    '.pv-close:focus-visible,.pv-nav:focus-visible,.pv-zbtn:focus-visible{outline:3px solid #F08A3C;outline-offset:2px}',
    '.pv-hs{display:none}',
    '@media (orientation:landscape) and (max-height:540px){' +
      '.pv{flex-direction:row}' +
      '.pv-slide{padding:8px 4px 8px 8px}' +
      '.pv-bar{width:150px;justify-content:center;gap:.5rem;padding:60px 10px calc(10px + env(safe-area-inset-bottom)) 6px;padding-right:calc(10px + env(safe-area-inset-right))}' +
      '.pv-row{flex-direction:column;gap:.35rem;min-height:0}' +
      '.pv-cap{font-size:1.35rem}' +
      '.pv-zoom{margin-left:0}' +
      '.pv-zbtn{width:40px;height:40px}' +
      '.pv-help{font-size:.74rem;line-height:1.35}' +
      '.pv-hl{display:none}.pv-hs{display:inline}' +
      '.pv-close{top:8px;right:calc(8px + env(safe-area-inset-right));width:44px;height:44px;font-size:28px}' +
    '}',
    '[data-zoom-src],img[data-zoom]{touch-action:manipulation}',
    'img[data-zoom]{cursor:zoom-in}',
    '@media (prefers-reduced-motion:reduce){.pv{transition:none}}'
  ].join('\n');

  var ov, track, cap, count, help, prevB, nextB, zin, zout, items = [], idx = 0, lastFocus = null, raf = 0, busy = false;

  function injectCss() {
    if (document.getElementById('pv-css')) return;
    var st = document.createElement('style'); st.id = 'pv-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  function build() {
    if (ov) return;
    injectCss();
    ov = document.createElement('div');
    ov.className = 'pv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Photo viewer');
    ov.innerHTML = '<button type="button" class="pv-close" aria-label="Close">&times;</button>' +
      '<button type="button" class="pv-nav pv-prev" aria-label="Previous photo">&#8249;</button>' +
      '<button type="button" class="pv-nav pv-next" aria-label="Next photo">&#8250;</button>' +
      '<div class="pv-track"></div>' +
      '<div class="pv-bar"><div class="pv-row"><span class="pv-cap"></span><span class="pv-count"></span>' +
      '<span class="pv-zoom"><button type="button" class="pv-zbtn pv-zout" aria-label="Zoom out">&minus;</button>' +
      '<button type="button" class="pv-zbtn pv-zin" aria-label="Zoom in">+</button></span></div>' +
      '<div class="pv-help"></div></div>';
    document.body.appendChild(ov);
    track = ov.querySelector('.pv-track'); cap = ov.querySelector('.pv-cap'); count = ov.querySelector('.pv-count');
    help = ov.querySelector('.pv-help'); prevB = ov.querySelector('.pv-prev'); nextB = ov.querySelector('.pv-next');
    zin = ov.querySelector('.pv-zin'); zout = ov.querySelector('.pv-zout');

    ov.querySelector('.pv-close').addEventListener('click', close);
    prevB.addEventListener('click', function () { go(idx - 1, true); });
    nextB.addEventListener('click', function () { go(idx + 1, true); });
    zin.addEventListener('click', function () { var s = curSlide(); if (s && !s.classList.contains('z')) toggleZoom(s); });
    zout.addEventListener('click', function () { var s = curSlide(); if (s && s.classList.contains('z')) toggleZoom(s); });
    ov.addEventListener('dragstart', function (e) { e.preventDefault(); });
    ov.addEventListener('dblclick', function (e) { e.preventDefault(); });

    track.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== idx) { idx = i; label(); } });
    }, { passive: true });

    // Computer: drag a zoomed photo with the hand cursor.
    var drag = null;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      var slide = e.target.closest('.pv-slide.z');
      if (!slide) return;
      e.preventDefault();
      drag = { s: slide, x: e.clientX, y: e.clientY, l: slide.scrollLeft, t: slide.scrollTop, id: e.pointerId };
      try { track.setPointerCapture(e.pointerId); } catch (err) {}
      slide.classList.add('drag');
    });
    track.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.s.scrollLeft = drag.l - (e.clientX - drag.x);
      drag.s.scrollTop = drag.t - (e.clientY - drag.y);
    });
    function endDrag(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      drag.s.classList.remove('drag');
      try { track.releasePointerCapture(drag.id); } catch (err) {}
      drag = null;
    }
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('lostpointercapture', endDrag);

    // Taps / clicks: double = zoom in or out; a single tap beside the photo closes the viewer.
    var lastT = 0, lastX = 0, lastY = 0, single = 0, downX = 0, downY = 0;
    track.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; });
    track.addEventListener('pointerup', function (e) {
      var moved = Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8;
      endDrag(e);
      if (moved) { lastT = 0; return; } // it was a swipe or a drag
      var tgt = document.elementFromPoint(e.clientX, e.clientY) || e.target;
      if (!track.contains(tgt)) tgt = e.target;
      var now = Date.now(), img = tgt.closest('img');
      if (now - lastT < 330 && Math.abs(e.clientX - lastX) < 40 && Math.abs(e.clientY - lastY) < 40) {
        clearTimeout(single); lastT = 0;
        var slide = (img || tgt).closest('.pv-slide');
        if (slide) toggleZoom(slide, e.clientX, e.clientY);
        return;
      }
      lastT = now; lastX = e.clientX; lastY = e.clientY;
      if (!img && !ov.classList.contains('zoomed')) { clearTimeout(single); single = setTimeout(close, 340); }
    });

    document.addEventListener('keydown', function (e) {
      if (!ov.classList.contains('open')) return;
      var s = curSlide();
      if (e.key === 'Escape') { if (s && s.classList.contains('z')) toggleZoom(s); else close(); }
      else if (e.key === 'ArrowLeft') go(idx - 1, true);
      else if (e.key === 'ArrowRight') go(idx + 1, true);
      else if ((e.key === '+' || e.key === '=') && s && !s.classList.contains('z')) toggleZoom(s);
      else if ((e.key === '-' || e.key === '_') && s && s.classList.contains('z')) toggleZoom(s);
    });
    window.addEventListener('popstate', function () { if (ov.classList.contains('open')) hide(); });
    window.addEventListener('resize', function () { if (ov.classList.contains('open') && !ov.classList.contains('zoomed')) go(idx, false); });
  }

  function curSlide() { return track ? track.children[idx] : null; }

  function label() {
    var it = items[idx] || {};
    cap.textContent = it.label || '';
    count.textContent = items.length > 1 ? (idx + 1) + ' / ' + items.length : '';
    prevB.style.visibility = idx > 0 ? 'visible' : 'hidden';
    nextB.style.visibility = idx < items.length - 1 ? 'visible' : 'hidden';
    state();
  }
  function state() {
    var z = ov.classList.contains('zoomed');
    var k = z ? 'zoomed' : (items.length > 1 ? 'many' : 'one');
    help.innerHTML = '<span class="pv-hl">' + TXT[k] + '</span><span class="pv-hs">' + SHORT[k] + '</span>';
    zin.disabled = z; zout.disabled = !z;
  }

  function go(i, smooth) {
    unzoomAll();
    i = Math.max(0, Math.min(items.length - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    idx = i; label();
  }

  function open(list, start, from) {
    build();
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
    requestAnimationFrame(function () { go(idx, false); ov.classList.add('show'); });
    try { history.pushState({ pvOpen: 1 }, ''); } catch (e) {}
    ov.querySelector('.pv-close').focus({ preventScroll: true });
  }

  function hide() {
    unzoomAll();
    ov.classList.remove('open', 'show');
    document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  function close() { if (history.state && history.state.pvOpen) history.back(); else hide(); }

  // ----- Zoom with a smooth animation (FLIP: measure, switch layout, animate the difference) -----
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
    busy = true;
    if (slide.classList.contains('z')) {
      unzoom(slide);
      animateFrom(img, first, function () { busy = false; });
      return;
    }
    if (x === undefined) { x = first.left + first.width / 2; y = first.top + first.height / 2; }
    var px = clamp(x - first.left, 0, first.width) / first.width, py = clamp(y - first.top, 0, first.height) / first.height;
    var z = clamp((img.naturalWidth || first.width * ZOOM) / first.width, ZOOM, 4);
    var sr = slide.getBoundingClientRect();
    slide.classList.add('z'); ov.classList.add('zoomed');
    var W = Math.round(first.width * z), H = Math.round(first.height * z);
    img.style.width = W + 'px'; img.style.height = H + 'px';
    // keep the chosen point where it was on screen, as far as the edges allow
    slide.scrollLeft = clamp(px * W - (x - sr.left), 0, Math.max(0, W - slide.clientWidth));
    slide.scrollTop = clamp(py * H - (y - sr.top), 0, Math.max(0, H - slide.clientHeight));
    state();
    animateFrom(img, first, function () { busy = false; });
  }
  function unzoom(slide) {
    var img = slide.querySelector('img');
    slide.classList.remove('z', 'drag'); slide.scrollLeft = 0; slide.scrollTop = 0;
    if (img) { img.style.width = ''; img.style.height = ''; }
    if (!track.querySelector('.pv-slide.z')) ov.classList.remove('zoomed');
    if (help) state();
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
