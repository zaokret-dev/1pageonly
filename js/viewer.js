/* One Page Only photo viewer.
   - Trade photos (buttons with data-trade): open a full-screen gallery of all trade photos
     that can be swiped with a finger (or arrows / keyboard on a computer).
   - Elements with data-zoom-src, and photos marked data-zoom: double-tap (or double-click)
     opens that one picture full screen.
   - Inside the viewer, double-tap (or double-click) a photo to zoom in, drag to look around,
     double-tap again to zoom out. Close with X, tap beside the photo, Escape or the Back button. */
(function () {
  'use strict';

  var TRADES = [
    ['electrician', 'Electricians'], ['plumber', 'Plumbers'], ['painter', 'Painters'],
    ['carpenter', 'Carpenters'], ['hvac', 'HVAC'], ['roofer', 'Roofers'],
    ['remodeler', 'Remodelers'], ['handyman', 'Handymen']
  ].map(function (t) { return { key: t[0], src: '/images/trades/' + t[0] + '.webp', label: t[1], alt: t[1] + ' at work' }; });

  var CSS = [
    '.pv{position:fixed;inset:0;z-index:2147483000;background:#0a1322;display:none;flex-direction:column;color:#fff;font-family:Manrope,Arial,sans-serif;-webkit-tap-highlight-color:transparent}',
    '.pv.open{display:flex}',
    '.pv-track{flex:1;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;overscroll-behavior:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-x}',
    '.pv-track::-webkit-scrollbar{display:none}',
    '.pv.zoomed .pv-track{overflow:hidden;touch-action:none}',
    '.pv-slide{flex:0 0 100%;width:100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;padding:64px 12px 12px;box-sizing:border-box;overflow:hidden}',
    '.pv-slide img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;user-select:none;-webkit-user-select:none;-webkit-user-drag:none;touch-action:manipulation;cursor:zoom-in;background:#0b1424}',
    '.pv-slide.z{display:block;overflow:auto;padding:0;touch-action:pan-x pan-y;-webkit-overflow-scrolling:touch}',
    '.pv-slide.z .pv-zw{display:flex;align-items:center;justify-content:center;min-width:100%;min-height:100%;width:max-content;height:max-content}',
    '.pv-slide.z img{max-width:none;max-height:none;cursor:zoom-out}',
    '.pv-bar{flex:none;display:flex;align-items:center;justify-content:center;gap:.8rem;padding:.8rem 1rem calc(.9rem + env(safe-area-inset-bottom));min-height:3.2rem}',
    '.pv-cap{font-family:"Bebas Neue",Impact,sans-serif;font-size:1.6rem;letter-spacing:2px;color:#F08A3C;line-height:1}',
    '.pv-count{font-size:.85rem;font-weight:700;color:#cfd8e6}',
    '.pv-hint{position:absolute;left:50%;bottom:calc(4.2rem + env(safe-area-inset-bottom));transform:translateX(-50%);background:rgba(15,35,64,.85);color:#fff;font-size:.78rem;font-weight:700;padding:.45rem .8rem;white-space:nowrap;pointer-events:none;transition:opacity .4s}',
    '.pv-close{position:absolute;top:12px;right:12px;z-index:3;width:48px;height:48px;border:1px solid rgba(255,255,255,.35);background:rgba(15,35,64,.7);color:#fff;font-size:30px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}',
    '.pv-nav{position:absolute;top:50%;z-index:3;width:52px;height:52px;margin-top:-26px;border:1px solid rgba(255,255,255,.35);background:rgba(15,35,64,.7);color:#fff;font-size:28px;cursor:pointer;display:none;align-items:center;justify-content:center}',
    '.pv-prev{left:14px}.pv-next{right:14px}',
    '@media (hover:hover) and (pointer:fine){.pv.multi .pv-nav{display:flex}}',
    '.pv-close:hover,.pv-nav:hover{border-color:#F08A3C;color:#F08A3C}',
    '.pv-close:focus-visible,.pv-nav:focus-visible{outline:3px solid #F08A3C;outline-offset:2px}',
    '[data-zoom-src],img[data-zoom]{touch-action:manipulation}'
  ].join('\n');

  var ov, track, cap, count, hint, prevB, nextB, items = [], idx = 0, lastFocus = null, raf = 0, hintTimer = 0;

  function build() {
    if (ov) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    ov = document.createElement('div');
    ov.className = 'pv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Photo viewer');
    ov.innerHTML = '<button type="button" class="pv-close" aria-label="Close">&times;</button>' +
      '<button type="button" class="pv-nav pv-prev" aria-label="Previous photo">&#8249;</button>' +
      '<button type="button" class="pv-nav pv-next" aria-label="Next photo">&#8250;</button>' +
      '<div class="pv-track"></div><div class="pv-hint"></div>' +
      '<div class="pv-bar"><span class="pv-cap"></span><span class="pv-count"></span></div>';
    document.body.appendChild(ov);
    track = ov.querySelector('.pv-track'); cap = ov.querySelector('.pv-cap'); count = ov.querySelector('.pv-count');
    hint = ov.querySelector('.pv-hint'); prevB = ov.querySelector('.pv-prev'); nextB = ov.querySelector('.pv-next');

    ov.querySelector('.pv-close').addEventListener('click', close);
    prevB.addEventListener('click', function () { go(idx - 1, true); });
    nextB.addEventListener('click', function () { go(idx + 1, true); });
    track.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== idx) { idx = i; label(); } });
    }, { passive: true });

    // Taps inside the viewer: double-tap a photo zooms; a single tap beside the photo closes.
    var lastT = 0, lastX = 0, lastY = 0, single = 0, downX = 0, downY = 0;
    track.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; });
    track.addEventListener('pointerup', function (e) {
      if (Math.abs(e.clientX - downX) > 12 || Math.abs(e.clientY - downY) > 12) return; // it was a swipe or a drag
      var now = Date.now(), img = e.target.closest('img');
      if (now - lastT < 320 && Math.abs(e.clientX - lastX) < 40 && Math.abs(e.clientY - lastY) < 40) {
        clearTimeout(single); lastT = 0;
        var slide = (img || e.target).closest('.pv-slide');
        if (slide) toggleZoom(slide, e.clientX, e.clientY);
        return;
      }
      lastT = now; lastX = e.clientX; lastY = e.clientY;
      if (!img && !ov.classList.contains('zoomed')) {
        clearTimeout(single);
        single = setTimeout(close, 330);
      }
    });
    ov.addEventListener('dblclick', function (e) { e.preventDefault(); });

    document.addEventListener('keydown', function (e) {
      if (!ov.classList.contains('open')) return;
      if (e.key === 'Escape') { if (ov.classList.contains('zoomed')) unzoomAll(); else close(); }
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
  }

  function go(i, smooth) {
    if (ov.classList.contains('zoomed')) unzoomAll();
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
    requestAnimationFrame(function () { go(idx, false); });
    try { history.pushState({ pvOpen: 1 }, ''); } catch (e) {}
    ov.querySelector('.pv-close').focus({ preventScroll: true });
    hint.textContent = list.length > 1 ? 'Swipe to see more · double-tap to zoom' : 'Double-tap to zoom';
    hint.style.opacity = '1'; clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hint.style.opacity = '0'; }, 2600);
  }

  function hide() {
    unzoomAll();
    ov.classList.remove('open');
    document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  function close() { if (history.state && history.state.pvOpen) history.back(); else hide(); }

  var ZOOM = 2.5;
  function toggleZoom(slide, x, y) {
    if (slide.classList.contains('z')) { unzoom(slide); return; }
    var img = slide.querySelector('img'); if (!img) return;
    var r = img.getBoundingClientRect();
    var px = Math.min(Math.max(x - r.left, 0), r.width) / r.width, py = Math.min(Math.max(y - r.top, 0), r.height) / r.height;
    var z = Math.max(ZOOM, Math.min(4, (img.naturalWidth || r.width * ZOOM) / r.width));
    z = Math.min(z, 4);
    slide.classList.add('z'); ov.classList.add('zoomed');
    img.style.width = Math.round(r.width * z) + 'px'; img.style.height = Math.round(r.height * z) + 'px';
    var W = slide.clientWidth, H = slide.clientHeight;
    slide.scrollLeft = Math.max(0, px * r.width * z - W / 2);
    slide.scrollTop = Math.max(0, py * r.height * z - H / 2);
    hint.style.opacity = '0';
  }
  function unzoom(slide) {
    var img = slide.querySelector('img');
    slide.classList.remove('z'); slide.scrollLeft = 0; slide.scrollTop = 0;
    if (img) { img.style.width = ''; img.style.height = ''; }
    if (!track.querySelector('.pv-slide.z')) ov.classList.remove('zoomed');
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
