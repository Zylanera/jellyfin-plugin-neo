/* Neo for Jellyfin: home screen hero and header state.
   Reads through the regular client API only and changes nothing on the server.
   If anything is missing it backs off quietly and the stock home screen stays as it is. */
(function () {
  'use strict';

  var cfg = window.NeoConfig || {};
  if (cfg.theme !== false) document.documentElement.classList.add('neo-theme');
  var HERO = cfg.hero !== false;
  var ROTATE_MS = (typeof cfg.heroRotateSeconds === 'number' ? cfg.heroRotateSeconds : 9) * 1000;
  var MAX_ITEMS = Math.max(1, Math.min(20, cfg.heroMaxItems || 6));
  var EXCLUDE_LIBRARY = null;
  try { if (cfg.heroExclude) EXCLUDE_LIBRARY = new RegExp(cfg.heroExclude, 'i'); } catch (e) { EXCLUDE_LIBRARY = null; }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var STRINGS = {
    en: { play: 'Play', resume: 'Resume', details: 'Details', season: 'season', seasons: 'seasons', h: 'h', min: 'min', featured: 'Featured', pick: 'Choose a title', carousel: 'carousel' },
    de: { play: 'Abspielen', resume: 'Fortsetzen', details: 'Details', season: 'Staffel', seasons: 'Staffeln', h: 'Std.', min: 'Min.', featured: 'Empfehlungen', pick: 'Titel wählen', carousel: 'Karussell' }
  };
  function lang() {
    var l = (document.documentElement.getAttribute('lang') || navigator.language || 'en').toLowerCase().slice(0, 2);
    return STRINGS[l] ? l : 'en';
  }
  function t(k) { return STRINGS[lang()][k]; }

  var cache = { key: null, items: null, at: 0 };
  var timer = null;

  function api() { return window.ApiClient; }

  function measure() {
    var h = document.querySelector('.skinHeader');
    document.documentElement.style.setProperty('--neo-header-h', (h ? h.offsetHeight : 0) + 'px');
    // Line the hero text up with the row titles below it
    var title = document.querySelector('.homePage:not(.hide) .sectionTitleContainer');
    if (title) {
      var left = title.getBoundingClientRect().left + (parseFloat(getComputedStyle(title).paddingLeft) || 0);
      if (left > 0) document.documentElement.style.setProperty('--neo-gutter', Math.round(left) + 'px');
    }
  }

  function onScroll() {
    var h = document.querySelector('.skinHeader');
    if (h) h.classList.toggle('neo-scrolled', (window.scrollY || document.documentElement.scrollTop) > 40);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fetchItems() {
    var c = api();
    if (!c || !c.getCurrentUserId || !c.getCurrentUserId()) return Promise.resolve([]);
    var userId = c.getCurrentUserId();
    var key = c.serverId() + ':' + userId;
    if (cache.key === key && cache.items && Date.now() - cache.at < 10 * 60 * 1000) {
      return Promise.resolve(cache.items);
    }
    return c.getUserViews({}, userId).then(function (res) {
      var views = (res.Items || []).filter(function (v) {
        if (v.CollectionType !== 'movies' && v.CollectionType !== 'tvshows') return false;
        return !(EXCLUDE_LIBRARY && EXCLUDE_LIBRARY.test(v.Name || ''));
      });
      return Promise.all(views.map(function (v) {
        return c.getItems(userId, {
          ParentId: v.Id,
          Recursive: true,
          IncludeItemTypes: 'Movie,Series',
          ImageTypes: 'Backdrop',
          SortBy: 'Random',
          Limit: MAX_ITEMS,
          Fields: 'Overview,Genres,ProductionYear,OfficialRating,CommunityRating,RunTimeTicks,ChildCount,UserData',
          EnableImageTypes: 'Backdrop,Logo',
          ImageTypeLimit: 1
        }).then(function (r) { return r.Items || []; }, function () { return []; });
      }));
    }).then(function (lists) {
      var all = [].concat.apply([], lists).filter(function (i) { return i.Overview && i.BackdropImageTags && i.BackdropImageTags.length; });
      for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = all[i]; all[i] = all[j]; all[j] = tmp; }
      all = all.slice(0, MAX_ITEMS);
      cache = { key: key, items: all, at: Date.now() };
      return all;
    }).catch(function () { return []; });
  }

  function runtime(item) {
    if (item.Type === 'Series') {
      return item.ChildCount ? item.ChildCount + ' ' + (item.ChildCount === 1 ? t('season') : t('seasons')) : '';
    }
    if (!item.RunTimeTicks) return '';
    var m = Math.round(item.RunTimeTicks / 600000000);
    return m >= 60 ? Math.floor(m / 60) + ' ' + t('h') + ' ' + (m % 60) + ' ' + t('min') : m + ' ' + t('min');
  }

  function slideHtml(item, idx) {
    var c = api();
    var bg = c.getScaledImageUrl
      ? c.getScaledImageUrl(item.Id, { type: 'Backdrop', index: 0, maxWidth: 1920, tag: item.BackdropImageTags[0], quality: 90 })
      : c.getUrl('Items/' + item.Id + '/Images/Backdrop/0', { maxWidth: 1920, tag: item.BackdropImageTags[0] });
    var logo = '';
    if (item.ImageTags && item.ImageTags.Logo) {
      var lu = c.getUrl('Items/' + item.Id + '/Images/Logo', { maxWidth: 700, tag: item.ImageTags.Logo, quality: 90 });
      logo = '<img class="neo-hero__logo" alt="' + esc(item.Name) + '" src="' + esc(lu) + '">';
    }
    var meta = [];
    if (item.CommunityRating) meta.push('<span class="neo-score">★ ' + item.CommunityRating.toFixed(1) + '</span>');
    if (item.ProductionYear) meta.push('<span>' + item.ProductionYear + '</span>');
    if (item.OfficialRating) meta.push('<span class="neo-chip">' + esc(item.OfficialRating) + '</span>');
    var rt = runtime(item); if (rt) meta.push('<span>' + esc(rt) + '</span>');
    if (item.Genres && item.Genres.length) meta.push('<span>' + esc(item.Genres.slice(0, 3).join(', ')) + '</span>');
    var resume = item.UserData && item.UserData.PlaybackPositionTicks > 0;
    var tab = idx === 0 ? '' : ' tabindex="-1"';
    return '<div class="neo-hero__slide' + (idx === 0 ? ' is-active' : '') + '" data-index="' + idx + '" aria-hidden="' + (idx === 0 ? 'false' : 'true') + '">' +
      '<div class="neo-hero__img" style="background-image:url(\'' + esc(bg) + '\')"></div>' +
      '<div class="neo-hero__body">' +
        (logo || '<h2 class="neo-hero__title">' + esc(item.Name) + '</h2>') +
        '<div class="neo-hero__meta">' + meta.join('') + '</div>' +
        '<p class="neo-hero__overview">' + esc(item.Overview) + '</p>' +
        '<div class="neo-hero__actions">' +
          '<button type="button" class="neo-btn neo-btn--play" data-play="' + esc(item.Id) + '"' + tab + '><span class="material-icons" aria-hidden="true">play_arrow</span>' + esc(resume ? t('resume') : t('play')) + '</button>' +
          '<a class="neo-btn neo-btn--info" href="#/details?id=' + encodeURIComponent(item.Id) + '&serverId=' + encodeURIComponent(item.ServerId || c.serverId()) + '"' + tab + '><span class="material-icons" aria-hidden="true">info_outline</span>' + esc(t('details')) + '</a>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function show(hero, n) {
    var slides = hero.querySelectorAll('.neo-hero__slide');
    var dots = hero.querySelectorAll('.neo-hero__dot');
    if (!slides.length) return;
    n = (n + slides.length) % slides.length;
    var prev = +hero.dataset.current || 0;
    if (n === prev && slides[n].classList.contains('is-active')) return;
    hero.dataset.current = n;
    clearTimeout(hero._leaveTimer);
    for (var i = 0; i < slides.length; i++) {
      var on = i === n;
      // The previous slide stays underneath until the new one has fully faded in
      slides[i].classList.toggle('is-leaving', i === prev && !on);
      slides[i].classList.toggle('is-active', on);
      slides[i].setAttribute('aria-hidden', on ? 'false' : 'true');
      var f = slides[i].querySelectorAll('button, a');
      for (var k = 0; k < f.length; k++) { if (on) f[k].removeAttribute('tabindex'); else f[k].setAttribute('tabindex', '-1'); }
      if (dots[i]) { dots[i].classList.toggle('is-active', on); dots[i].setAttribute('aria-current', on ? 'true' : 'false'); }
    }
    hero._leaveTimer = setTimeout(function () {
      var l = hero.querySelectorAll('.neo-hero__slide.is-leaving');
      for (var j = 0; j < l.length; j++) l[j].classList.remove('is-leaving');
    }, 1400);
  }

  function startRotation(hero) {
    stopRotation();
    if (reduceMotion || ROTATE_MS <= 0 || hero.querySelectorAll('.neo-hero__slide').length < 2) return;
    timer = setInterval(function () {
      if (!document.body.contains(hero)) { stopRotation(); return; }
      if (hero.matches(':hover') || hero.contains(document.activeElement) || document.hidden) return;
      show(hero, (+hero.dataset.current || 0) + 1);
    }, ROTATE_MS);
  }
  function stopRotation() { if (timer) { clearInterval(timer); timer = null; } }

  function playItem(id) {
    // Play through the detail page so the client's own player path is used
    try { sessionStorage.setItem('neo-autoplay', id); } catch (e) { /* ignore */ }
    location.hash = '#/details?id=' + encodeURIComponent(id) + '&serverId=' + encodeURIComponent(api().serverId());
  }

  function tryAutoplay() {
    var id; try { id = sessionStorage.getItem('neo-autoplay'); } catch (e) { return; }
    if (!id || location.hash.indexOf(id) === -1) return;
    var tries = 0;
    var iv = setInterval(function () {
      var page = document.querySelector('.itemDetailPage:not(.hide)');
      var btn = page && (page.querySelector('.mainDetailButtons .btnResume:not(.hide)') || page.querySelector('.mainDetailButtons .btnPlay:not(.hide)'));
      if (btn || ++tries > 40) {
        clearInterval(iv);
        try { sessionStorage.removeItem('neo-autoplay'); } catch (e) { /* ignore */ }
        if (btn) btn.click();
      }
    }, 150);
  }

  function findHomeTarget() {
    var page = document.querySelector('.homePage:not(.hide)');
    if (!page) return null;
    var tab = page.querySelector('.tabContent.is-active') || page.querySelector('.tabContent[data-index="0"]');
    if (!tab || tab.getAttribute('data-index') !== '0') return null;
    var sections = tab.querySelector('.sections, .homeSectionsContainer');
    return sections ? { tab: tab, sections: sections, page: page } : null;
  }

  var building = false;
  function ensureHero() {
    if (!HERO || building) return;
    var target = findHomeTarget();
    if (!target) { stopRotation(); return; }
    var existing = target.tab.querySelector(':scope > .neo-hero');
    if (existing) { measure(); if (!timer) startRotation(existing); return; }
    building = true;
    fetchItems().then(function (items) {
      building = false;
      if (!items.length) return;
      var tgt = findHomeTarget();
      if (!tgt || tgt.tab.querySelector(':scope > .neo-hero')) return;
      measure();
      var hero = document.createElement('section');
      hero.className = 'neo-hero';
      hero.setAttribute('aria-roledescription', t('carousel'));
      hero.setAttribute('aria-label', t('featured'));
      var dots = items.length > 1 ? '<div class="neo-hero__dots" role="group" aria-label="' + esc(t('pick')) + '">' + items.map(function (it, i) {
        return '<button type="button" class="neo-hero__dot' + (i === 0 ? ' is-active' : '') + '" data-goto="' + i + '" aria-label="' + esc(it.Name) + '" aria-current="' + (i === 0) + '"></button>';
      }).join('') + '</div>' : '';
      hero.innerHTML = items.map(slideHtml).join('') + dots;
      hero.dataset.current = 0;
      hero.addEventListener('click', function (e) {
        var p = e.target.closest('[data-play]');
        if (p) { e.preventDefault(); playItem(p.getAttribute('data-play')); return; }
        var d = e.target.closest('[data-goto]');
        if (d) { show(hero, +d.getAttribute('data-goto')); startRotation(hero); }
      });
      tgt.sections.parentNode.insertBefore(hero, tgt.sections);
      tgt.page.classList.add('neo-has-hero');
      startRotation(hero);
    }, function () { building = false; });
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () { scheduled = false; ensureHero(); tryAutoplay(); onScroll(); }, 250);
  }

  function init() {
    document.addEventListener('viewshow', schedule, true);
    window.addEventListener('hashchange', schedule);
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.emby-tab-button')) schedule(); }, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: false });
    // The home screen renders asynchronously: retry a few times after load
    var n = 0, iv = setInterval(function () { schedule(); if (++n > 20) clearInterval(iv); }, 600);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
