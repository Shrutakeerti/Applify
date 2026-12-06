(() => {
  // Ordered rules: label text -> canonical profile key. Multiple matches = ambiguous = never guessed.
  const RULES = [
    ['firstName', /first\s*name|given name/],
    ['lastName', /last\s*name|family name|surname/],
    ['fullName', /full name|^name\b|your name/],
    ['email', /e-?mail/],
    ['phone', /phone|mobile|contact number/],
    ['linkedin', /linkedin/],
    ['github', /github/],
    ['portfolio', /portfolio|personal (web)?site|^website/],
    ['noticePeriod', /notice period|how soon can you (join|start)|available to start|earliest start/],
    ['currentCTC', /current (ctc|salary|compensation)|present (ctc|salary)/],
    ['expectedCTC', /expected (ctc|salary|compensation)|salary expectation|desired (salary|compensation)/],
    ['yearsExperience', /years? of (total |relevant |professional )?experience|total experience/],
    ['currentCompany', /current (company|employer)|present (company|employer)|^org$/],
    ['currentTitle', /current (title|role|position)|job title/],
    ['sponsorship', /sponsorship|require.*visa/],
    ['workAuth', /authori[sz]ed to work|legally (authori[sz]ed|eligible)|right to work|work authori[sz]ation/],
    ['relocate', /relocat/],
    ['country', /^\s*country\b|country of (residence|citizenship)/],
    ['highestEducation', /highest (level of )?(education|degree|qualification)/],
    ['location', /\b(current )?location\b|\bcity\b|where are you (based|located)/],
  ];

  const OPTION_SEL = '[role=option],[id*="-option-"]';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const txt = (n) => (n?.innerText || n?.textContent || '').replace(/[*✱]/g, '').replace(/\s+/g, ' ').trim();
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const isCombo = (el) => el.getAttribute('role') === 'combobox';

  // Exact match first, then "starts with" and "contains" on word boundaries ("No" must not match "Not applicable").
  function pickBest(items, textOf, want) {
    const w = want.trim().toLowerCase();
    const t = (x) => textOf(x).trim().toLowerCase();
    return (
      items.find((x) => t(x) === w) ||
      items.find((x) => new RegExp('^' + reEsc(w) + '\\b', 'i').test(t(x))) ||
      items.find((x) => new RegExp('\\b' + reEsc(w) + '\\b', 'i').test(t(x)))
    );
  }

  function keyFor(s) {
    const m = RULES.filter(([, r]) => r.test(s.toLowerCase())).map((x) => x[0]);
    return m.length === 1 ? m[0] : m.length ? 'AMBIG' : null;
  }

  function labelOf(el) {
    if (el.id) {
      const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l) return txt(l);
    }
    const wrap = el.closest('label');
    if (wrap) return txt(wrap);
    const aria = el.getAttribute('aria-label');
    if (aria) return aria;
    const by = el.getAttribute('aria-labelledby');
    if (by) {
      const n = document.getElementById(by.split(' ')[0]);
      if (n) return txt(n);
    }
    return el.placeholder || '';
  }

  function groupLabel(radio) {
    const fs = radio.closest('fieldset')?.querySelector('legend');
    if (fs) return txt(fs);
    let node = radio.parentElement;
    for (let i = 0; i < 5 && node; i++, node = node.parentElement) {
      const q = node.querySelector('legend, .application-label, label:not(:has(input))');
      if (q) return txt(q);
    }
    return '';
  }

  function collect() {
    const out = [], seen = new Set();
    const sel = 'input,select,textarea,[role=combobox]:not(input):not(select)';
    for (const el of document.querySelectorAll(sel)) {
      const t = (el.type || '').toLowerCase();
      if (['hidden', 'submit', 'button', 'password', 'image', 'reset', 'checkbox', 'file'].includes(t) && !isCombo(el)) continue;
      if (el.disabled) continue;
      if (el.readOnly && !isCombo(el)) continue;
      if (t === 'radio') {
        if (seen.has(el.name)) continue;
        seen.add(el.name);
      } else if (!visible(el)) continue;
      out.push(el);
    }
    return out;
  }

  function fire(el) {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function setText(el, v) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    fire(el);
    return true;
  }

  function setSelect(el, v) {
    const o = pickBest([...el.options].filter((x) => x.value !== ''), (x) => x.text, v);
    if (!o) return false;
    el.value = o.value;
    fire(el);
    return true;
  }

  function setRadio(el, v) {
    const group = [...document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`)];
    const hit = pickBest(group, labelOf, v);
    if (!hit) return false;
    hit.click();
    return true;
  }

  /* ---------- custom dropdowns (react-select, Radix, Workday style) ---------- */
  const mouse = (el, type) => el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
  const key = (el, k, code) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, keyCode: code === 'Escape' ? 27 : 40, bubbles: true }));

  function openOptions(el) {
    const id = el.getAttribute('aria-controls') || el.getAttribute('aria-owns');
    const scoped = id && document.getElementById(id);
    let o = scoped ? [...scoped.querySelectorAll('[role=option]')] : [];
    if (!o.length) o = [...document.querySelectorAll(OPTION_SEL)];
    return o.filter(visible);
  }

  async function comboFill(el, v) {
    const ctrl = el.closest('[class*="control"]') || el;
    el.focus();
    ['mousedown', 'mouseup', 'click'].forEach((t) => mouse(ctrl, t));
    await sleep(200);
    if (!openOptions(el).length) {
      key(el, 'ArrowDown', 'ArrowDown');
      await sleep(200);
    }
    let pick = pickBest(openOptions(el), txt, v);
    if (!pick && el.tagName === 'INPUT') {
      setText(el, v); // searchable dropdown: type to filter
      await sleep(350);
      pick = pickBest(openOptions(el), txt, v);
    }
    if (!pick) {
      if (el.tagName === 'INPUT') setText(el, '');
      key(el, 'Escape', 'Escape');
      el.blur();
      return false;
    }
    ['mousedown', 'mouseup', 'click'].forEach((t) => mouse(pick, t));
    await sleep(150);
    return true;
  }

  async function apply(el, v) {
    if (isCombo(el)) return comboFill(el, v);
    if (el.type === 'radio') return setRadio(el, v);
    if (el.tagName === 'SELECT') return setSelect(el, v);
    return setText(el, v);
  }

  function alreadyFilled(el) {
    if (el.type === 'radio') return [...document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`)].some((r) => r.checked);
    if (isCombo(el)) {
      const box = el.closest('[class*="container"],[class*="select"]') || el.parentElement;
      return !!box?.querySelector('[class*="single-value"],[class*="singleValue"]') || (el.tagName !== 'INPUT' && !!txt(el) && !/select|choose/i.test(txt(el)));
    }
    return el.value !== '' && el.value != null;
  }

  /* ---------- learning from what the user fills in ---------- */
  let comboActive = null;
  function learn(el, k) {
    if (el.tagName === 'TEXTAREA') return; // essays are company-specific: never reused automatically
    if (isCombo(el)) {
      const arm = () => { comboActive = { k }; };
      el.addEventListener('focus', arm);
      (el.closest('[class*="control"]') || el).addEventListener('mousedown', arm);
      if (!window.__jmComboListener) {
        window.__jmComboListener = true;
        document.addEventListener('click', async (e) => {
          const o = e.target.closest?.(OPTION_SEL);
          if (!o || !comboActive) return;
          const v = txt(o);
          if (!v) return;
          const { bank = {} } = await chrome.storage.local.get('bank');
          bank[comboActive.k] = v;
          await chrome.storage.local.set({ bank });
          comboActive = null;
        }, true);
      }
      return;
    }
    const handler = async () => {
      let v;
      if (el.type === 'radio') {
        const c = document.querySelector(`input[type=radio][name="${CSS.escape(el.name)}"]:checked`);
        v = c ? labelOf(c) : '';
      } else if (el.tagName === 'SELECT') v = el.selectedOptions[0]?.text || '';
      else v = el.value;
      if (!v) return;
      const { bank = {} } = await chrome.storage.local.get('bank');
      bank[k] = v.trim();
      await chrome.storage.local.set({ bank });
    };
    const targets = el.type === 'radio' ? document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`) : [el];
    targets.forEach((t) => t.addEventListener('change', handler));
  }

  async function uploadResume(resume) {
    for (const el of document.querySelectorAll('input[type=file]')) {
      const hint = (labelOf(el) + ' ' + el.name + ' ' + el.id + ' ' + (el.closest('div')?.innerText || '').slice(0, 80)).toLowerCase();
      if (!/resume|cv/.test(hint) || /cover/.test(hint)) continue;
      const bytes = Uint8Array.from(atob(resume.b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], resume.name, { type: resume.type || 'application/pdf' }));
      el.files = dt.files;
      fire(el);
      return true;
    }
    return false;
  }

  // resumeKey = a track name, or "__tailored" for the tailored PDF
  async function run(resumeKey) {
    const { profile = {}, resumes = {}, bank = {} } = await chrome.storage.local.get(['profile', 'resumes', 'bank']);
    const val = (k) => (k === 'fullName' ? [profile.firstName, profile.lastName].filter(Boolean).join(' ') : profile[k]);
    const filled = [], unknown = [];

    for (const el of collect()) {
      const isRadio = el.type === 'radio';
      const label = isRadio ? groupLabel(el) : labelOf(el);
      if (!label || alreadyFilled(el)) continue;
      const attr = (el.name + ' ' + el.id).replace(/[_\[\]-]+/g, ' ');
      let k = keyFor(label);
      if (k === null) k = keyFor(attr);

      let v = k && k !== 'AMBIG' ? val(k) : null;
      let source = 'profile';
      if (!v) {
        v = bank[norm(label)];
        source = 'learned';
      }
      let ok = false;
      try { ok = v ? await apply(el, v) : false; } catch { ok = false; }
      if (ok) {
        filled.push(`${label}  (${source}${isCombo(el) ? ', custom dropdown' : ''})`);
      } else {
        unknown.push({ label, kind: el.tagName === 'TEXTAREA' ? 'long' : isRadio || el.tagName === 'SELECT' || isCombo(el) ? 'choice' : 'text' });
        el.style.outline = '2px solid #f59e0b';
        learn(el, norm(label));
      }
    }

    const resume = resumes[resumeKey];
    const resumeUploaded = resume ? await uploadResume(resume) : false;
    return { filled, unknown, resumeUploaded, resumeMissing: !resume };
  }

  // Put a drafted answer into the question with this exact label
  function insert(label, text) {
    for (const el of collect()) {
      if (isCombo(el) || el.type === 'radio' || el.tagName === 'SELECT') continue;
      if (labelOf(el) === label) {
        setText(el, text);
        el.style.outline = '2px solid #22c55e';
        return true;
      }
    }
    return false;
  }

  window.__jobmatch = { run, insert };
})();
