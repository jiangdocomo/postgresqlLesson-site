(() => {
  'use strict';

  // Set to the public GA4 Measurement ID when the course web stream is ready.
  const measurementId = '';
  const productionOrigin = 'https://jiangdocomo.github.io';
  const coursePath = '/postgresqlLesson-site/';
  const preferenceKey = 'postgresqlLesson-site:analytics-choice';
  if (!/^G-[A-Z0-9]+$/.test(measurementId) ||
      location.origin !== productionOrigin ||
      !location.pathname.startsWith(coursePath)) return;

  const disableKey = `ga-disable-${measurementId}`;
  const page = location.pathname.slice(coursePath.length) || 'index.html';
  const safePageLocation = productionOrigin + coursePath + (page === 'index.html' ? '' : page);
  const visitedSections = new Set();
  const scrollThresholds = [25, 50, 75, 90, 100];
  const reachedThresholds = new Set();
  const codeBlocks = [...document.querySelectorAll('main pre')];
  let enabled = false;
  let started = false;
  let scrollFrame = 0;
  let observeHeadings = () => {};

  window[disableKey] = true;

  function referrer() {
    if (!document.referrer) return '';
    const url = new URL(document.referrer);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    return url.origin === productionOrigin && url.pathname.startsWith(coursePath)
      ? url.origin + url.pathname
      : url.origin;
  }

  function event(name, params) {
    if (enabled) window.gtag('event', name, { course_page: page, ...params });
  }

  function sectionId(element) {
    return element.closest('article[id], section[id]')?.id || 'overview';
  }

  function trackCodeCopy(block, copyMethod, copyResult) {
    const index = codeBlocks.indexOf(block);
    if (index < 0) return;
    event('course_code_copy', {
      section_id: sectionId(block),
      code_block: index + 1,
      copy_method: copyMethod,
      copy_result: copyResult
    });
  }

  function checkScroll() {
    scrollFrame = 0;
    if (!enabled || document.visibilityState !== 'visible') return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollable <= 0) return;

    const depth = Math.min(100, ((window.scrollY + 1) / scrollable) * 100);
    for (const threshold of scrollThresholds) {
      if (depth >= threshold && !reachedThresholds.has(threshold)) {
        reachedThresholds.add(threshold);
        event('course_scroll_depth', { percent_scrolled: threshold });
      }
    }
  }

  function trackLink(activation) {
    if (activation.type === 'auxclick' && activation.button !== 1) return;
    const link = activation.target.closest?.('a[href]');
    if (!link) return;
    const target = new URL(link.href, location.href);
    if (!['http:', 'https:'].includes(target.protocol)) return;

    const internal = target.origin === productionOrigin && target.pathname.startsWith(coursePath);
    const targetPage = internal ? target.pathname.slice(coursePath.length) || 'index.html' : '';
    const anchor = /^#[a-z0-9-]+$/i.test(target.hash) ? target.hash.slice(1) : '';
    const linkKind = link.hasAttribute('download') ? 'download'
      : !internal ? 'outbound'
      : targetPage === page && anchor ? 'anchor' : 'internal';
    event('course_link_click', {
      link_kind: linkKind,
      section_id: sectionId(link),
      ...(internal
        ? { target_page: targetPage, ...(anchor ? { target_section: anchor } : {}) }
        : { link_domain: target.hostname })
    });
  }

  function start() {
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      send_page_view: false,
      page_location: safePageLocation,
      page_referrer: referrer(),
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_prefix: 'pg_camp',
      cookie_path: coursePath
    });
    event('page_view', { page_title: document.title });

    const tag = document.createElement('script');
    tag.async = true;
    tag.referrerPolicy = 'strict-origin';
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.append(tag);

    document.addEventListener('click', trackLink);
    document.addEventListener('auxclick', trackLink);
    document.addEventListener('course:code-copy', ({ detail }) => {
      trackCodeCopy(detail.block, 'button', detail.succeeded ? 'success' : 'failure');
    });
    document.addEventListener('copy', () => {
      const selection = window.getSelection();
      const block = selection?.anchorNode?.parentElement?.closest('pre');
      if (block && !selection.isCollapsed && block.contains(selection.focusNode)) {
        trackCodeCopy(block, 'selection', 'observed');
      }
    });
    window.addEventListener('scroll', () => {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(checkScroll);
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      const headings = document.querySelectorAll(
        'main section[id] > h2, main section[id] > .case-title > h2, main article[id] > h3'
      );
      observeHeadings = () => {
        observer.disconnect();
        if (enabled && document.visibilityState === 'visible') {
          headings.forEach((heading) => observer.observe(heading));
        }
      };
      const observer = new IntersectionObserver((entries) => {
        if (!enabled || document.visibilityState !== 'visible') return;
        for (const entry of entries) {
          const id = sectionId(entry.target);
          if (entry.isIntersecting && !visitedSections.has(id)) {
            visitedSections.add(id);
            event('course_section_view', { section_id: id });
          }
        }
      }, { rootMargin: '-95px 0px -20% 0px' });
      document.addEventListener('visibilitychange', observeHeadings);
    }
  }

  function storedChoice() {
    try { return localStorage.getItem(preferenceKey); } catch { return null; }
  }

  const panel = document.createElement('aside');
  panel.className = 'analytics-panel';
  panel.setAttribute('aria-label', '访问统计设置');
  const note = document.createElement('p');
  note.textContent = '允许 Google Analytics 统计页面访问、阅读深度和课程交互，帮助我们改进讲义。此选择可随时通过页脚更改。';
  const settings = document.createElement('button');
  settings.className = 'analytics-settings';
  settings.type = 'button';
  settings.textContent = '访问统计设置';
  settings.setAttribute('aria-expanded', 'false');
  settings.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    settings.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) allowButton.focus();
  });
  const allowButton = document.createElement('button');
  allowButton.type = 'button';
  allowButton.textContent = '允许统计';
  const declineButton = document.createElement('button');
  declineButton.type = 'button';
  declineButton.textContent = '关闭统计';
  panel.append(note, allowButton, declineButton);
  document.body.append(panel);
  document.querySelector('.footer-inner').append(settings);

  function applyChoice(choice) {
    enabled = choice === 'allow';
    window[disableKey] = !enabled;
    if (enabled) start();
    observeHeadings();
    panel.hidden = choice === 'allow' || choice === 'decline';
    settings.setAttribute('aria-expanded', String(!panel.hidden));
  }

  function saveChoice(choice) {
    try { localStorage.setItem(preferenceKey, choice); } catch { /* This page keeps the choice in memory. */ }
    applyChoice(choice);
    settings.focus({ preventScroll: true });
  }

  allowButton.addEventListener('click', () => saveChoice('allow'));
  declineButton.addEventListener('click', () => saveChoice('decline'));
  window.addEventListener('storage', (change) => {
    if (change.key === preferenceKey) applyChoice(change.newValue);
  });
  applyChoice(storedChoice());
})();
