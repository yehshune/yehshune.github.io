// yehshune.github.io 共用腳本：頁籤、首頁功能檢視、截圖標示、教學目錄與燈箱
(() => {
  const prefersReduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isZhHans = () => /^zh-(Hans|CN)/i.test(document.documentElement.lang || '');

  /* 1. 分段頁籤共用控制（方向鍵支援） */
  function initTabStrip(strip, onChange) {
    const buttons = [...strip.querySelectorAll('[data-tab]')];
    if (!buttons.length) return null;

    const select = (btn) => {
      buttons.forEach((b) => {
        const isTarget = b === btn;
        if (b.hasAttribute('aria-selected')) b.setAttribute('aria-selected', String(isTarget));
        if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(isTarget));
      });
      if (onChange) onChange(btn);
    };

    buttons.forEach((btn, idx) => {
      btn.addEventListener('click', () => select(btn));
      btn.addEventListener('keydown', (e) => {
        const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
        if (!forward && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const nextIdx = forward
          ? (idx + 1) % buttons.length
          : (idx - 1 + buttons.length) % buttons.length;
        buttons[nextIdx].focus();
        select(buttons[nextIdx]);
      });
    });

    const initial =
      buttons.find((b) => b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true') || buttons[0];
    if (initial && onChange) onChange(initial);

    return { select };
  }

  function swapImage(img, src, alt, immediate) {
    if (!src || img.getAttribute('src') === src) {
      if (alt) img.alt = alt;
      return;
    }
    if (immediate || prefersReduced()) {
      img.src = src;
      img.alt = alt;
      return;
    }
    img.classList.add('is-switching');
    const loader = new Image();
    loader.onload = () => {
      img.src = src;
      img.alt = alt;
      requestAnimationFrame(() => img.classList.remove('is-switching'));
    };
    loader.onerror = () => {
      img.src = src;
      img.alt = alt;
      img.classList.remove('is-switching');
    };
    loader.src = src;
  }

  /* 2. 首頁功能檢視：選一條詞綴行，換截圖與說明 */
  function initBench() {
    const root = document.querySelector('[data-bench]');
    if (!root) return;
    const img = root.querySelector('.bench-shot img');
    const shot = root.querySelector('.bench-shot');
    const desc = root.querySelector('[data-bench-desc]');
    const link = root.querySelector('[data-bench-link]');
    const strip = root.querySelector('[role="tablist"]');

    let initialized = false;
    initTabStrip(strip, (btn) => {
      const { src, alt, desc: text, href } = btn.dataset;
      desc.textContent = text;
      link.href = href;
      shot.dataset.lightboxSrc = src;
      shot.dataset.lightboxAlt = alt;
      shot.dataset.lightboxCaption = btn.querySelector('strong').textContent;
      swapImage(img, src, alt, !initialized);
      initialized = true;
    });
  }

  /* 3. 教學頁目錄：標出目前章節；窄視窗時收成一列 */
  function initGuideToc() {
    const toc = document.querySelector('.toc');
    if (!toc) return;
    const links = [...toc.querySelectorAll('a[href^="#"]')];
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));

    const narrow = window.matchMedia('(max-width: 1060px)');
    const syncOpen = () => { toc.open = !narrow.matches; };
    syncOpen();
    narrow.addEventListener('change', syncOpen);
    links.forEach((a) => a.addEventListener('click', () => { if (narrow.matches) toc.open = false; }));

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        links.forEach((a) => a.classList.toggle('active', a === byId.get(entry.target.id)));
      }
    }, { rootMargin: '-96px 0px -68% 0px' });
    byId.forEach((_, id) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
  }

  /* 4. 教學頁安裝分頁切換 */
  function initInstallTabs() {
    const box = document.querySelector('[data-install-tabs]');
    if (!box) return;
    const strip = box.querySelector('.tab-strip');
    const panels = [...box.querySelectorAll('[data-install-panel]')];
    if (!strip || !panels.length) return;

    initTabStrip(strip, (btn) => {
      const target = btn.dataset.tab;
      panels.forEach((p) => {
        p.hidden = p.dataset.installPanel !== target;
      });
    });
  }

  /* 5. 截圖標示：選一條詞綴行，圖上框出對應位置；再按一次取消 */
  function initShotTours() {
    document.querySelectorAll('[data-tour]').forEach((root) => {
      const box = root.querySelector('.tour-box');
      const items = [...root.querySelectorAll('.mod[data-rect]')];

      const select = (target) => {
        items.forEach((item) => item.setAttribute('aria-pressed', String(item === target)));
        box.hidden = !target;
        if (!target) return;
        const [x, y, w, h] = target.dataset.rect.split(',');
        Object.assign(box.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });
      };

      items.forEach((item) => {
        item.addEventListener('click', () => {
          select(item.getAttribute('aria-pressed') === 'true' ? null : item);
        });
      });
    });
  }

  /* 6. 共用燈箱（截圖與 QR Code 點擊放大） */
  function initLightbox() {
    const lbText = () => (isZhHans()
      ? { native: '原尺寸 1:1', fit: '适应窗口', close: '关闭 (Esc)' }
      : { native: '原寸 1:1', fit: '符合視窗', close: '關閉 (Esc)' });

    let dialog = document.getElementById('site-lightbox');
    if (!dialog) {
      const t = lbText();
      dialog = document.createElement('div');
      dialog.id = 'site-lightbox';
      dialog.className = 'lightbox';
      dialog.hidden = true;
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'site-lightbox-cap');
      dialog.innerHTML = `
        <div class="lightbox-box">
          <div class="lightbox-media" id="site-lightbox-media"></div>
          <div class="lightbox-bar">
            <p class="lightbox-cap" id="site-lightbox-cap"></p>
            <div class="lightbox-actions">
              <button type="button" class="lightbox-zoom" id="site-lightbox-zoom" aria-pressed="false">${t.native}</button>
              <button type="button" class="lightbox-close" id="site-lightbox-close">${t.close}</button>
            </div>
          </div>
        </div>`;
      document.body.appendChild(dialog);
    }

    const box = dialog.querySelector('.lightbox-box');
    const media = dialog.querySelector('#site-lightbox-media');
    const cap = dialog.querySelector('#site-lightbox-cap');
    const zoomBtn = dialog.querySelector('#site-lightbox-zoom');
    const closeBtn = dialog.querySelector('#site-lightbox-close');
    let lastTrigger = null;

    const setZoom = (zoomed) => {
      const t = lbText();
      media.classList.toggle('is-zoomed', zoomed);
      if (zoomBtn) {
        zoomBtn.setAttribute('aria-pressed', String(zoomed));
        zoomBtn.textContent = zoomed ? t.fit : t.native;
      }
      if (closeBtn) closeBtn.textContent = t.close;
    };

    const close = () => {
      dialog.hidden = true;
      setZoom(false);
      media.replaceChildren();
      document.body.style.overflow = '';
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
      lastTrigger = null;
    };

    const open = (trigger) => {
      const src = trigger.dataset.lightboxSrc;
      if (!src) return;
      lastTrigger = trigger;
      const isQr = trigger.dataset.lightboxMode === 'qr';
      box.classList.toggle('is-qr', isQr);
      setZoom(false);
      const img = document.createElement('img');
      img.src = src;
      img.alt = trigger.dataset.lightboxAlt || '';
      if (!isQr) {
        img.addEventListener('click', () => setZoom(!media.classList.contains('is-zoomed')));
      }
      media.replaceChildren(img);
      cap.textContent = trigger.dataset.lightboxCaption || '';
      dialog.hidden = false;
      document.body.style.overflow = 'hidden';
      closeBtn.focus();
    };

    if (zoomBtn) {
      zoomBtn.addEventListener('click', () => setZoom(!media.classList.contains('is-zoomed')));
    }

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-lightbox-src]');
      if (trigger) {
        e.preventDefault();
        open(trigger);
        return;
      }
      if (e.target === dialog || e.target === closeBtn) close();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !dialog.hidden) close();
    });
  }

  window.__yehshuneUI = { initTabStrip };

  document.addEventListener('DOMContentLoaded', () => {
    initBench();
    initGuideToc();
    initInstallTabs();
    initShotTours();
    initLightbox();
  });
})();
