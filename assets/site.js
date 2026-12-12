// yehshune.github.io 共用腳本：分段頁籤、實機工作台、截圖標註導覽、同框多圖切換、文件目錄與燈箱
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
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const nextIdx = e.key === 'ArrowRight'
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

  /* 2. 首頁實機功能檢視台 */
  function initWorkbench() {
    const root = document.querySelector('[data-workbench]');
    if (!root) return;
    const strip = root.querySelector('.tab-strip');
    const img = root.querySelector('[data-wb-img]');
    const shotBtn = root.querySelector('[data-wb-shot-btn]');
    const kicker = root.querySelector('[data-wb-kicker]');
    const title = root.querySelector('[data-wb-title]');
    const desc = root.querySelector('[data-wb-desc]');
    const meta = root.querySelector('[data-wb-meta]');
    const status = root.querySelector('[data-wb-status]');
    const link = root.querySelector('[data-wb-link]');
    if (!strip || !img) return;

    const applyTab = (btn, immediate) => {
      const src = btn.dataset.src;
      const alt = btn.dataset.alt || '';
      const badge = btn.dataset.status || '';
      const kText = btn.dataset.kicker || '';
      const tText = btn.dataset.title || '';
      const dText = btn.dataset.desc || '';
      const mList = (btn.dataset.meta || '').split('|').filter(Boolean);
      const href = btn.dataset.href || 'poexd/';

      if (status && badge) status.textContent = badge;
      if (kicker) kicker.textContent = kText;
      if (title) title.textContent = tText;
      if (desc) desc.textContent = dText;
      if (link) link.href = href;
      if (shotBtn && src) {
        shotBtn.dataset.lightboxSrc = src;
        shotBtn.dataset.lightboxAlt = alt;
        shotBtn.dataset.lightboxCaption = `${kText} — ${tText}`;
      }
      if (meta) {
        meta.replaceChildren(...mList.map((item) => {
          const li = document.createElement('li');
          li.textContent = item;
          return li;
        }));
      }
      swapImage(img, src, alt, immediate);
    };

    let initialized = false;
    initTabStrip(strip, (btn) => {
      applyTab(btn, !initialized);
      initialized = true;
    });
  }

  /* 3. 教學頁側邊目錄高亮與閱讀進度條 */
  function initGuideToc() {
    const tocLinks = [...document.querySelectorAll('.toc a[href^="#"]')];
    const progressBar = document.getElementById('toc-progress-bar');
    const docEl = document.querySelector('.doc');
    if (!tocLinks.length) return;

    const byId = new Map(tocLinks.map((a) => [a.getAttribute('href').slice(1), a]));

    if ('IntersectionObserver' in window) {
      const tocObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          tocLinks.forEach((a) => a.classList.remove('active'));
          byId.get(entry.target.id)?.classList.add('active');
        }
      }, { rootMargin: '-80px 0px -68% 0px' });

      byId.forEach((_, id) => {
        const section = document.getElementById(id);
        if (section) tocObserver.observe(section);
      });
    }

    if (progressBar && docEl) {
      const updateProgress = () => {
        const rect = docEl.getBoundingClientRect();
        const total = Math.max(1, docEl.offsetHeight - window.innerHeight * 0.6);
        const passed = Math.min(total, Math.max(0, -rect.top + 120));
        progressBar.style.transform = `scaleX(${(passed / total).toFixed(4)})`;
      };
      updateProgress();
      window.addEventListener('scroll', updateProgress, { passive: true });
      window.addEventListener('resize', updateProgress, { passive: true });
    }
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

  /* 5. 實機截圖熱點框選導覽 ([data-tour]) */
  function initShotTours() {
    document.querySelectorAll('[data-tour]').forEach((root) => {
      const overlay = root.querySelector('.tour-overlay');
      const box = root.querySelector('.tour-box');
      const items = [...root.querySelectorAll('.tour-item')];
      const resetBtn = root.querySelector('[data-tour-reset]');
      if (!overlay || !box || !items.length) return;

      let activeIdx = -1;

      const pins = items.map((item, idx) => {
        const num = item.dataset.num || `0${idx + 1}`;
        const [x, y, w, h] = (item.dataset.rect || '0,0,0,0').split(',').map(Number);
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'tour-pin';
        pin.textContent = num;
        pin.setAttribute('aria-pressed', 'false');
        pin.setAttribute('aria-label', `${num} ${item.dataset.label || ''}`);
        pin.style.left = `${x + w * 0.5}%`;
        pin.style.top = `${Math.max(4, y)}%`;
        pin.addEventListener('click', () => select(activeIdx === idx ? -1 : idx));
        overlay.append(pin);
        return { pin, rect: { x, y, w, h } };
      });

      const select = (idx) => {
        activeIdx = idx;
        items.forEach((item, i) => item.setAttribute('aria-pressed', String(i === idx)));
        pins.forEach(({ pin }, i) => pin.setAttribute('aria-pressed', String(i === idx)));
        if (resetBtn) resetBtn.hidden = idx < 0;

        if (idx < 0) {
          box.hidden = true;
          return;
        }
        const { x, y, w, h } = pins[idx].rect;
        box.style.left = `${x}%`;
        box.style.top = `${y}%`;
        box.style.width = `${w}%`;
        box.style.height = `${h}%`;
        box.hidden = false;
      };

      items.forEach((item, idx) => {
        item.addEventListener('click', () => select(activeIdx === idx ? -1 : idx));
      });
      resetBtn?.addEventListener('click', () => select(-1));
    });
  }

  /* 6. 同框多圖切換器 ([data-view-switcher]) */
  function initViewSwitchers() {
    document.querySelectorAll('[data-view-switcher]').forEach((root) => {
      const strip = root.querySelector('.tab-strip');
      const img = root.querySelector('[data-vs-img]');
      const shotBtn = root.querySelector('[data-vs-shot-btn]');
      const cap = root.querySelector('[data-vs-cap]');
      if (!strip || !img) return;

      let initialized = false;
      initTabStrip(strip, (btn) => {
        const src = btn.dataset.src;
        const alt = btn.dataset.alt || '';
        const caption = btn.dataset.caption || '';
        if (cap) cap.textContent = caption;
        if (shotBtn && src) {
          shotBtn.dataset.lightboxSrc = src;
          shotBtn.dataset.lightboxAlt = alt;
          shotBtn.dataset.lightboxCaption = caption;
        }
        swapImage(img, src, alt, !initialized);
        initialized = true;
      });
    });
  }

  /* 7. 共用燈箱（截圖與 QR Code 點擊放大） */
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
    initWorkbench();
    initGuideToc();
    initInstallTabs();
    initShotTours();
    initViewSwitchers();
    initLightbox();
  });
})();
