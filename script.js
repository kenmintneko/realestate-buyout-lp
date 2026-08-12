/* 物上げ業者向け 買取LP #1
   JS は 3つ：スクロール表示／モバイル固定CTA／2ステップフォーム

   フォームは index.html に2つ（FV・最下部）と no-myosoku.html に1つ。
   どれも同じ2ステップ構成：
     STEP1 物件情報 … index.html は販売図面の添付、no-myosoku.html は概要の選択
     STEP2 ご連絡先 … 会社名・担当者名・電話・メール・同意
   ページ遷移せず切り替えるのは、添付ファイルを保持したまま送信するため
   （GET では file を次ページに渡せない）。

   計測は fbq・gtag が読み込まれていれば送る（未設置でもエラーにしない） */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function track(name, params) {
    if (typeof window.fbq === 'function') window.fbq('track', name, params || {});
    if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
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
      window.requestAnimationFrame(function () { updateDock(); ticking = false; });
    }, { passive: true });
    updateDock();
  }

  /* ---------- 電話タップ計測 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-track]'), function (a) {
    a.addEventListener('click', function () {
      track('Contact', { method: 'tel', position: a.getAttribute('data-track') });
    });
  });

  /* ---------- 2ステップフォーム ---------- */
  var STEP2_RULES = [
    { name: 'company', msg: '会社名を入力してください' },
    { name: 'name',    msg: 'ご担当者名を入力してください' },
    { name: 'tel',     msg: '電話番号を入力してください',
      test: function (v) { return /^[0-9+\-()\s]{10,}$/.test(v); },
      invalidMsg: '電話番号の形式を確認してください' },
    { name: 'email',   msg: 'メールアドレスを入力してください',
      test: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); },
      invalidMsg: 'メールアドレスの形式を確認してください' }
  ];

  function clearError(field) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
    var existing = field.parentNode.querySelector('.form__error');
    if (existing) existing.remove();
  }

  function setError(field, msg) {
    clearError(field);
    if (!msg) return;
    field.setAttribute('aria-invalid', 'true');
    var p = document.createElement('p');
    p.className = 'form__error';
    p.textContent = msg;
    p.id = (field.id || field.name) + '-error';
    field.setAttribute('aria-describedby', p.id);
    field.parentNode.appendChild(p);
  }

  function showBlockError(container, msg) {
    var old = container.querySelector('.form__error--block');
    if (old) old.remove();
    if (!msg) return;
    var p = document.createElement('p');
    p.className = 'form__error form__error--block';
    p.setAttribute('role', 'alert');
    p.textContent = msg;
    container.appendChild(p);
  }

  /* STEP1：フォームの種類で条件が変わる
       index.html      … 販売図面（マイソク）の添付が必須（ない人は no-myosoku.html へ）
       no-myosoku.html … 物件名の入力が必須 */
  function validateStep1(form, step1) {
    var file = form.querySelector('[name="files"]');
    var property = form.querySelector('[name="property"]');

    if (property) {
      if (!property.value.trim()) {
        setError(property, '物件名をご入力ください');
        showBlockError(step1, null);
        property.focus();
        return false;
      }
      clearError(property);
    } else if (file) {
      var hasFile = file.files && file.files.length > 0;
      if (!hasFile) {
        showBlockError(step1, '販売図面（マイソク）を添付してください。お持ちでない場合は下のリンクからお進みください。');
        return false;
      }
    }

    showBlockError(step1, null);
    return true;
  }

  function validateStep2(form) {
    var firstBad = null;

    STEP2_RULES.forEach(function (rule) {
      var field = form.querySelector('[name="' + rule.name + '"]');
      if (!field) return;
      var v = field.value.trim();
      if (!v) {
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

    var consent = form.querySelector('.form__consent');
    var agree = form.querySelector('[name="agree"]');
    if (consent) {
      var old = consent.nextElementSibling;
      if (old && old.classList.contains('form__error')) old.remove();
    }
    if (agree && !agree.checked) {
      var p = document.createElement('p');
      p.className = 'form__error';
      p.textContent = '個人情報の取り扱いへの同意が必要です';
      consent.insertAdjacentElement('afterend', p);
      if (!firstBad) firstBad = agree;
    }
    return firstBad;
  }

  function initForm(form) {
    var step1 = form.querySelector('[data-step="1"]');
    var step2 = form.querySelector('[data-step="2"]');
    var next = form.querySelector('[data-next]');
    var back = form.querySelector('[data-back]');
    var indicator = form.closest('.quote, .formCard');
    if (indicator) indicator = indicator.querySelector('.qsteps');

    function setStep(n) {
      step1.hidden = (n !== 1);
      step2.hidden = (n !== 2);
      if (indicator) indicator.setAttribute('data-current', String(n));
      var top = form.getBoundingClientRect().top + window.pageYOffset - 90;
      window.scrollTo({ top: top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }

    if (next) {
      next.addEventListener('click', function () {
        if (!validateStep1(form, step1)) return;
        setStep(2);
        var first = form.querySelector('[name="company"]');
        if (first) {
          window.setTimeout(function () { first.focus({ preventScroll: true }); }, reduceMotion ? 0 : 450);
        }
        track('InitiateCheckout', { content_name: 'buyout_step1' });
      });
    }

    if (back) {
      back.addEventListener('click', function () { setStep(1); });
    }

    // 入力し直したらその場でエラーを消す
    Array.prototype.forEach.call(form.querySelectorAll('input, textarea, select'), function (field) {
      var ev = (field.tagName === 'SELECT' || field.type === 'file') ? 'change' : 'input';
      field.addEventListener(ev, function () {
        if (field.getAttribute('aria-invalid')) clearError(field);
        if (step1 && !step1.hidden) showBlockError(step1, null);
      });
    });

    form.addEventListener('submit', function (e) {
      var firstBad = validateStep2(form);
      if (firstBad) {
        e.preventDefault();
        firstBad.focus();
        firstBad.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
        return;
      }

      var action = form.getAttribute('action') || '';
      if (action.indexOf('REPLACE_WITH_FORM_ENDPOINT') !== -1) {
        e.preventDefault();
        var notice = form.querySelector('.form__error--endpoint');
        if (!notice) {
          notice = document.createElement('p');
          notice.className = 'form__error form__error--endpoint';
          notice.setAttribute('role', 'alert');
          notice.textContent = '送信先が未設定です。お急ぎの場合はお電話ください（050-8892-3591）。';
          form.querySelector('button[type="submit"]').insertAdjacentElement('afterend', notice);
        }
        console.error('[LP] form action が未設定です。README.md「フォーム送信先」を参照して差し替えてください。');
        return;
      }

      var src = form.querySelector('[name="source"]');
      track('Lead', { content_name: 'buyout_inquiry', source: src ? src.value : 'unknown' });
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.qform'), initForm);
})();
