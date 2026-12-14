/*!
 * 머니노트 랩 · 자취생 계산기 허브 공통 CTA 추적기 — mn-tracker.js (2026-12-15)
 * ---------------------------------------------------------------------------
 * 6개 웹 툴(moneynote-lab 5종 + jachwi-calc-hub)에 공통으로 들어가는 스크립트입니다.
 *
 *  1) 최초 유입 UTM 세션 보존 — 유튜브/인스타 → 무료 툴 → 포스타입·크몽으로
 *     이동해도 처음 들어온 채널(origin_source/medium/campaign)을 끝까지 들고 갑니다.
 *  2) 이벤트 위임 — 계산 후 뒤늦게 그려지는 CTA도 별도 바인딩 없이 잡습니다.
 *  3) 자취생 계산기 허브 분기 헬퍼 — window.setHubCta('housing' | 'budget')
 *  4) 크로스 도메인 이동 시 최초 유입 UTM을 링크 URL에 붙여 넘김
 *
 * GA4 측정 ID(GA4_ID)가 비어 있으면 gtag.js를 불러오지 않고 외부 요청·쿠키 없이
 * 클릭 감지만 합니다(콘솔 에러 0). ID를 넣는 순간부터 자동으로 전송이 시작됩니다.
 *   · 코드에서 채우기: 아래 GA4_ID 상수
 *   · 페이지에서 채우기: <script>window.MN_GA4_ID='G-XXXXXXX'</script> (이 파일보다 먼저)
 */
(function () {
  'use strict';

  /* ── 1. GA4 측정 ID ────────────────────────────────────────────────────
     예: var GA4_ID = 'G-AB12CD34EF';
     비어 있으면 아무것도 전송하지 않습니다. */
  var GA4_ID = '';
  if (!GA4_ID && typeof window.MN_GA4_ID === 'string') GA4_ID = window.MN_GA4_ID.trim();

  var STORAGE_KEY = 'mn_origin_utm_v1';

  /* ── 2. 최초 유입 UTM 캡처 ─────────────────────────────────────────── */
  function captureOriginUtm() {
    var params = new URLSearchParams(window.location.search);
    var src = params.get('utm_source');
    var med = params.get('utm_medium');
    var cmp = params.get('utm_campaign');

    if (src || med || cmp) {
      var data = {
        source: src || '(direct)',
        medium: med || '(none)',
        campaign: cmp || '(not set)'
      };
      try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
      return data;
    }

    try {
      var saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {}

    var refHost = '';
    try { refHost = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { refHost = ''; }

    return {
      source: refHost || '(direct)',
      medium: refHost ? 'referral' : '(none)',
      campaign: '(not set)'
    };
  }

  var originUtm = captureOriginUtm();

  /* ── 3. GA4 로더 (ID가 있을 때만) ──────────────────────────────────── */
  function loadGtag(id) {
    if (window.__mnGtagLoaded) return;
    window.__mnGtagLoaded = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id);

    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    (document.head || document.documentElement).appendChild(s);
  }
  if (GA4_ID) loadGtag(GA4_ID);

  /* ── 4. 크로스 도메인으로 나갈 때 최초 유입 정보를 URL에 실어 보냄 ── */
  function carryOriginUtm(link) {
    try {
      var url = new URL(link.href, window.location.href);
      if (url.hostname === window.location.hostname) return;      /* 같은 출처는 sessionStorage로 이어짐 */
      if (url.searchParams.has('utm_source')) return;             /* 이미 UTM이 붙은 링크는 그대로 */
      if (!originUtm || !originUtm.source || originUtm.source === '(direct)') return;

      url.searchParams.set('utm_source', originUtm.source);
      url.searchParams.set(
        'utm_medium',
        originUtm.medium && originUtm.medium !== '(none)' ? originUtm.medium : 'crosslink'
      );
      if (originUtm.campaign && originUtm.campaign !== '(not set)') {
        url.searchParams.set('utm_campaign', originUtm.campaign);
      }
      link.href = url.toString();
    } catch (e) { /* 링크를 못 고쳐도 이동은 그대로 진행 */ }
  }

  /* ── 5. CTA 클릭 추적 (이벤트 위임) ────────────────────────────────── */
  document.addEventListener('click', function (event) {
    var link = event.target && event.target.closest
      ? event.target.closest('a[data-mn-cta="true"]')
      : null;
    if (!link) return;

    var destType = link.dataset.destType || 'unknown';
    var eventName = destType === 'internal_tool' ? 'cta_crosslink_click' : 'cta_outbound_click';

    var payload = {
      tool_name: link.dataset.tool || 'unknown',
      dest_type: destType,
      item_id: link.dataset.itemId || 'unknown',
      cta_tier: link.dataset.ctaTier || 'primary',
      link_url: link.href,
      origin_source: originUtm.source,
      origin_medium: originUtm.medium,
      origin_campaign: originUtm.campaign,
      transport_type: 'beacon'
    };

    if (destType === 'internal_tool') carryOriginUtm(link);

    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, payload);
    } else if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      console.log('[MN-CTA-DEBUG]', eventName, payload);
    }
  }, false);

  /* ── 6. 자취생 계산기 허브 전용 CTA 분기 헬퍼 ──────────────────────── */
  window.setHubCta = function (mode) {
    var housingEl = document.getElementById('mn-hub-cta-housing');
    var budgetEl = document.getElementById('mn-hub-cta-budget');
    if (!housingEl || !budgetEl) return;

    if (mode === 'budget') {
      housingEl.classList.add('mn-hidden');
      budgetEl.classList.remove('mn-hidden');
    } else {
      budgetEl.classList.add('mn-hidden');
      housingEl.classList.remove('mn-hidden');
    }
  };
})();
