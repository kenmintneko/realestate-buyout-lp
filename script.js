/* 物上げ業者向け 買取LP #1
   JS は 3つだけ：スクロール表示／モバイル固定CTA／フォーム検証
   計測は fbq・gtag が読み込まれていれば送る（未設置でもエラーにしない） */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 計測（タグ未設置でも落ちない） ---------- */
  function track(name, params) {
    if (typeof window.fbq === 'function') {
      window.fbq('track', name, params || {});
    }
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, params || {});
    }
  }

  /* ---------- FVの簡易フォーム → 本フォームへ引き継ぐ ---------- */
  var quoteBtn = document.querySelector('[data-jump]');
  if (quoteBtn) {
    quoteBtn.addEventListener('click', function () {
      var area = document.getElementById('q-area');
      var age = document.getElementById('q-age');
      var size = document.getElementById('q-size');
      var detail = document.getElementById('f-detail');

      // 選んだ内容を本フォームの「物件の所在・築年・現況」に書き出す
      if (detail) {
        var parts = [];
        if (area && area.value) parts.push('エリア：' + area.value);
        if (age && age.value) parts.push('築年数：' + age.value);
        if (size && size.value) parts.push('専有面積：' + size.value);
        if (parts.length) {
          var carried = parts.join('／');
          detail.value = detail.value
            ? carried + '\n' + detail.value
            : carried + '\n';
        }
      }

      var target = document.querySelector(quoteBtn.getAttribute('data-jump'));
      if (!target) return;
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });

      // スクロール後に最初の入力へフォーカスを送る
      var first = document.getElementById('f-company');
      if (first) {
        window.setTimeout(function () { first.focus({ preventScroll: true }); }, reduceMotion ? 0 : 600);
      }
      track('InitiateCheckout', { content_name: 'quote_form_fv' });
    });
  }

  /* ---------- スクロール表示 ---------- */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var targets = document.querySelectorAll('.sec-h, .reason, .step, .cases__item, .voice, .formCard, .cmp');
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          revealObs.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    Array.prototype.forEach.call(targets, function (el) {
      el.classList.add('reveal');
      revealObs.observe(el);
    });
  }

  /* ---------- 固定CTA（FV を過ぎたら出す／フォーム内では隠す） ---------- */
  var dock = document.getElementById('dock');
  var fv = document.querySelector('.fv');
  var formSec = document.getElementById('form');

  if (dock && fv) {
    dock.hidden = false;

    var updateDock = function () {
      var pastFv = fv.getBoundingClientRect().bottom < 0;
      var inForm = formSec
        ? formSec.getBoundingClientRect().top < window.innerHeight * 0.75
        : false;
      dock.classList.toggle('is-in', pastFv && !inForm);
    };

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        updateDock();
        ticking = false;
      });
    }, { passive: true });

    updateDock();
  }

  /* ---------- 電話タップ計測 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-track]'), function (a) {
    a.addEventListener('click', function () {
      track('Contact', { method: 'tel', position: a.getAttribute('data-track') });
    });
  });

  /* ---------- フォーム検証 ---------- */
  var form = document.querySelector('.form');
  if (!form) return;

  var RULES = [
    { id: 'f-company', msg: '会社名を入力してください' },
    { id: 'f-name',    msg: 'ご担当者名を入力してください' },
    { id: 'f-tel',     msg: '電話番号を入力してください', test: function (v) {
        return /^[0-9+\-()\s]{10,}$/.test(v);
      }, invalidMsg: '電話番号の形式を確認してください' },
    { id: 'f-email',   optional: true, test: function (v) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      }, invalidMsg: 'メールアドレスの形式を確認してください' }
  ];

  function errorNodeFor(field) {
    var next = field.nextElementSibling;
    while (next && !next.classList.contains('form__error')) {
      next = next.classList.contains('form__help') ? next.nextElementSibling : null;
    }
    return next;
  }

  function setError(field, msg) {
    clearError(field);
    if (!msg) return;
    field.setAttribute('aria-invalid', 'true');
    var p = document.createElement('p');
    p.className = 'form__error';
    p.textContent = msg;
    p.id = field.id + '-error';
    field.setAttribute('aria-describedby', p.id);
    field.parentNode.appendChild(p);
  }

  function clearError(field) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
    var existing = errorNodeFor(field) || field.parentNode.querySelector('.form__error');
    if (existing) existing.remove();
  }

  function validate() {
    var firstBad = null;

    RULES.forEach(function (rule) {
      var field = document.getElementById(rule.id);
      if (!field) return;
      var v = field.value.trim();

      if (!v) {
        if (rule.optional) { clearError(field); return; }
        setError(field, rule.msg);
        if (!firstBad) firstBad = field;
        return;
      }
      if (rule.test && !rule.test(v)) {
        setError(field, rule.invalidMsg || '入力内容を確認してください');
        if (!firstBad) firstBad = field;
        return;
      }
      clearError(field);
    });

    var agree = document.getElementById('f-agree');
    var consent = document.querySelector('.form__consent');
    var consentErr = consent ? consent.parentNode.querySelector('.form__consent + .form__error') : null;
    if (consentErr) consentErr.remove();

    if (agree && !agree.checked) {
      var p = document.createElement('p');
      p.className = 'form__error';
      p.textContent = '個人情報の取り扱いへの同意が必要です';
      consent.insertAdjacentElement('afterend', p);
      if (!firstBad) firstBad = agree;
    }

    return firstBad;
  }

  // 入力し直したらその場でエラーを消す
  Array.prototype.forEach.call(form.querySelectorAll('input, textarea'), function (field) {
    field.addEventListener('input', function () {
      if (field.getAttribute('aria-invalid')) clearError(field);
    });
  });

  form.addEventListener('submit', function (e) {
    var firstBad = validate();
    if (firstBad) {
      e.preventDefault();
      firstBad.focus();
      firstBad.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }

    // 送信先が未設定のまま公開されると問い合わせが消える
    var action = form.getAttribute('action') || '';
    if (action.indexOf('REPLACE_WITH_FORM_ENDPOINT') !== -1) {
      e.preventDefault();
      var notice = form.querySelector('.form__error--endpoint');
      if (!notice) {
        notice = document.createElement('p');
        notice.className = 'form__error form__error--endpoint';
        notice.setAttribute('role', 'alert');
        notice.textContent = '送信先が未設定です。お急ぎの場合はお電話ください（0120-xxxx-xxxx）。';
        form.querySelector('.btn--submit').insertAdjacentElement('afterend', notice);
      }
      console.error('[LP] form action が未設定です。README.md「フォーム送信先」を参照して差し替えてください。');
      return;
    }

    track('Lead', { content_name: 'buyout_inquiry_lp_v1' });
  });
})();
