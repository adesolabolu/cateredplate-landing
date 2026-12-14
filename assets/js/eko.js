/* Eko Table — Centralized WhatsApp links, FAQ accordion, snappy anchor scroll, and reveals */
(function () {
  'use strict';

  var BRAND_NAME = 'Eko Table';
  // Use either a numeric phone (e.g. '2348094247474') OR a WhatsApp Business shortlink
  // (e.g. 'https://wa.me/message/XXXX'). If WHATSAPP_LINK is set, it takes precedence.
  var WHATSAPP_NUMBER = '2348094247474';
  var WHATSAPP_LINK = '';

  function buildWhatsAppHref(msg) {
    if (WHATSAPP_LINK) {
      if (/wa\.me\/message\//i.test(WHATSAPP_LINK) || !msg) {
        return WHATSAPP_LINK;
      }
      var sep = WHATSAPP_LINK.indexOf('?') === -1 ? '?' : '&';
      return WHATSAPP_LINK + sep + 'text=' + encodeURIComponent(msg);
    }
    return 'https://wa.me/' + WHATSAPP_NUMBER + (msg ? '?text=' + encodeURIComponent(msg) : '');
  }

  function initWhatsAppLinks() {
    document.querySelectorAll('[data-wa-message]').forEach(function (link) {
      var msg = link.getAttribute('data-wa-message') || '';
      link.setAttribute('href', buildWhatsAppHref(msg));
    });
  }

  function initFaqAccordion() {
    var accordion = document.querySelector('[data-eko-faq]');
    if (!accordion) return;

    var items = accordion.querySelectorAll('.eko-faq-item');
    items.forEach(function (item) {
      var trigger = item.querySelector('.eko-faq-trigger');
      if (!trigger) return;

      trigger.addEventListener('click', function () {
        var isOpen = item.classList.contains('is-open');

        items.forEach(function (other) {
          other.classList.remove('is-open');
          var btn = other.querySelector('.eko-faq-trigger');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });

        if (!isOpen) {
          item.classList.add('is-open');
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  function initSnappyAnchorScroll() {
    document.addEventListener(
      'click',
      function (event) {
        var link = event.target.closest('a[href^="#"]');
        if (!link) return;

        var hash = link.getAttribute('href');
        if (!hash || hash === '#') return;

        var target = document.querySelector(hash);
        if (!target) return;

        event.preventDefault();
        event.stopImmediatePropagation();

        var menuButton = document.querySelector('.nav-menu-button.w--open');
        if (menuButton) menuButton.click();

        var navOffset = 72;
        var startY = window.pageYOffset || document.documentElement.scrollTop || 0;
        var targetY = Math.max(0, target.getBoundingClientRect().top + startY - navOffset);
        var distance = targetY - startY;

        document.querySelectorAll('[data-reveal]').forEach(function (el) {
          var rect = el.getBoundingClientRect();
          if (rect.top + startY <= targetY + window.innerHeight) {
            el.classList.add('is-revealed');
          }
        });

        var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion || Math.abs(distance) < 4) {
          window.scrollTo({ top: targetY, behavior: 'instant' });
          return;
        }

        var duration = Math.min(440, Math.max(240, Math.abs(distance) * 0.08));
        var startTime = null;

        function step(timestamp) {
          if (!startTime) startTime = timestamp;
          var elapsed = timestamp - startTime;
          var t = Math.min(1, elapsed / duration);
          var eased = 1 - Math.pow(1 - t, 3);
          window.scrollTo({ top: startY + distance * eased, behavior: 'instant' });
          if (t < 1) {
            window.requestAnimationFrame(step);
          }
        }

        window.requestAnimationFrame(step);
      },
      true
    );
  }

  function initScrollReveals() {
    var nodes = document.querySelectorAll('[data-reveal]');
    if (!nodes.length) return;

    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      nodes.forEach(function (el) {
        el.classList.add('is-revealed');
      });
      return;
    }

    document.documentElement.classList.add('eko-reveal-ready');

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          var delay = parseInt(el.getAttribute('data-reveal-delay') || '0', 10);
          if (delay > 0) {
            setTimeout(function () {
              el.classList.add('is-revealed');
            }, delay);
          } else {
            el.classList.add('is-revealed');
          }
          observer.unobserve(el);
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px 100px 0px' }
    );

    nodes.forEach(function (el) {
      observer.observe(el);
    });
  }

  function initHeroMarquee() {
    var track = document.querySelector('.eko-hero-marquee .hero-image-block');
    if (!track || track.getAttribute('data-marquee-cloned') === 'true') return;

    var items = Array.prototype.slice.call(track.children);
    if (!items.length) return;

    var frag = document.createDocumentFragment();
    items.forEach(function (item) {
      var clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      frag.appendChild(clone);
    });
    track.appendChild(frag);
    track.setAttribute('data-marquee-cloned', 'true');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initWhatsAppLinks();
      initFaqAccordion();
      initSnappyAnchorScroll();
      initScrollReveals();
      initHeroMarquee();
    });
  } else {
    initWhatsAppLinks();
    initFaqAccordion();
    initSnappyAnchorScroll();
    initScrollReveals();
    initHeroMarquee();
  }
})();
