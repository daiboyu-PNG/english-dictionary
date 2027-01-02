/* 视图层：建议列表、结果卡片、发音、翻译、错误页。经 window.LX 桥接主状态。 */
(function () {
  'use strict';
  const LX = () => window.LX;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  function chipList(words, cls) {
    if (!words || !words.length) return '';
    const uniq = [...new Set(words)].slice(0, 12);
    const esc = LX().escapeHtml;
    const search = LX().search;
    return `<div class="rel-chips">${uniq.map(w =>
      `<button class="rel-chip ${cls || ''}" data-word="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
  }

  function renderSuggestions(list) {
    const { state, els, t } = LX();
    const esc = LX().escapeHtml;
    state.suggestions = list;
    state.activeIndex = -1;
    if (!list.length) {
      els.suggestions.innerHTML = `<li class="sug-empty">${esc(t('suggestionsEmpty'))}</li>`;
      els.suggestions.hidden = false;
      return;
    }
    els.suggestions.innerHTML = list.map((s, i) => `
      <li role="option" data-index="${i}" data-word="${esc(s.word)}" aria-selected="false">
        <span class="sug-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>
        </span>
        <span class="sug-word">${esc(s.word)}</span>
        ${s.meta ? `<span class="sug-meta">${esc(s.meta)}</span>` : ''}
      </li>`).join('');
    els.suggestions.hidden = false;
  }
  function hideSuggestions() {
    const { state, els } = LX();
    els.suggestions.hidden = true;
    state.activeIndex = -1;
  }
  function setActive(index) {
    const { state, els } = LX();
    const items = $$('li[data-index]', els.suggestions);
    items.forEach(li => {
      const on = Number(li.dataset.index) === index;
      li.classList.toggle('active', on);
      li.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    state.activeIndex = index;
  }

  function renderResult(word, data) {
    const { state, els, t, DATA } = LX();
    const esc = LX().escapeHtml;
    const search = LX().search;
    state.currentWord = word;
    state.lastData = data;
    els.empty.hidden = true;
    els.status.hidden = true;
    els.result.hidden = false;

    const phonetics = (data.phonetics || []).filter(p => p.text || p.audio);
    const audio = phonetics.find(p => p.audio) || {};
    const firstPhonetic = (phonetics.find(p => p.text) || {}).text || '';
    const phoneticHtml = phonetics.length ? `
      <div class="phonetics">
        ${phonetics.map(p => `
          <span class="phonetic">
            ${p.text ? `<span>${esc(p.text)}</span>` : ''}
            ${p.audio ? `<button class="speak-btn" data-audio="${esc(p.audio)}" aria-label="Play pronunciation" style="width:28px;height:28px">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>
            </button>` : ''}
          </span>`).join('')}
      </div>` : '';

    const originHtml = data.origin ? `
      <details class="word-origin">
        <summary>${esc(t('originToggle'))}</summary>
        <p>${esc(data.origin)}</p>
      </details>` : '';

    const meaningsHtml = data.meanings.map(m => {
      const defs = m.definitions;
      const FOLD_AFTER = 1;
      const primary = defs.slice(0, FOLD_AFTER);
      const extra = defs.slice(FOLD_AFTER);
      const renderDef = (d) => `
            <li class="def-item">
              <div class="def-text">${esc(d.definition)}</div>
              ${d.example ? `<div class="def-example">${esc(d.example)}</div>` : ''}
              ${(d.synonyms && d.synonyms.length) || (d.antonyms && d.antonyms.length) ? `
                <div class="rel-block">
                  ${d.synonyms && d.synonyms.length ? `<p class="rel-title">${esc(t('synonyms'))}</p>${chipList(d.synonyms, 'syn')}` : ''}
                  ${d.antonyms && d.antonyms.length ? `<p class="rel-title" style="margin-top:12px">${esc(t('antonyms'))}</p>${chipList(d.antonyms, 'ant')}` : ''}
                </div>` : ''}
            </li>`;
      const extraHtml = extra.length ? `
        <details class="more-defs">
          <summary>${esc(t('moreDefs').replace('{n}', extra.length))}</summary>
          <ol class="def-list">${extra.map(renderDef).join('')}</ol>
        </details>` : '';
      return `
      <article class="meaning">
        <div class="pos-head">
          <span class="pos">${esc(m.pos)}</span>
          <span class="pos-count">${defs.length}</span>
        </div>
        <ol class="def-list">${primary.map(renderDef).join('')}</ol>
        ${extraHtml}
      </article>`;
    }).join('');

    const topSyn = data.synonyms || [];
    const topAnt = data.antonyms || [];
    const topRelHtml = (topSyn.length || topAnt.length) ? `
      <div class="related">
        ${topSyn.length ? `<p class="rel-title">${esc(t('synonyms'))}</p>${chipList(topSyn, 'syn')}` : ''}
        ${topAnt.length ? `<p class="rel-title" style="margin-top:14px">${esc(t('antonyms'))}</p>${chipList(topAnt, 'ant')}` : ''}
      </div>` : '';

    const saved = LX().isSaved(data.word || word);
    els.result.innerHTML = `
      <div class="word-head">
        <div class="word-title-row">
          <h1 class="word-title">${esc(data.word || word)}</h1>
          ${audio.audio ? `<button class="speak-btn" id="mainSpeak" data-audio="${esc(audio.audio)}" aria-label="Play">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>
          </button>` : ''}
        </div>
        ${phoneticHtml}
        ${originHtml}
        <div class="translate-row">
          <button class="btn-ghost" id="translateBtn">${esc(t('translate'))}</button>
          <button class="btn-ghost" id="saveBtn">${saved ? esc(t('inWordbook')) : esc(t('addWordbook'))}</button>
          <span style="font-size:12px;color:var(--text-3)">${esc(t('sourceLabel'))}: ${esc(data.source)}</span>
        </div>
        <div class="translation" id="translationBox" hidden></div>
      </div>
      ${meaningsHtml}
      ${topRelHtml}
      <div class="related" id="relatedBox">
        <p class="rel-title">${esc(t('related'))}</p>
        <div id="relatedChips"><span style="color:var(--text-3);font-size:14px">…</span></div>
      </div>`;

    $$('[data-audio]', els.result).forEach(btn => {
      btn.addEventListener('click', () => playAudio(btn.dataset.audio, data.word || word, btn));
    });
    $('#translateBtn').addEventListener('click', () => doTranslate(word, data));
    $('#saveBtn').addEventListener('click', () => handleSave(word, firstPhonetic));
    $$('.rel-chip[data-word]', els.result).forEach(c => {
      c.addEventListener('click', () => search(c.dataset.word));
    });

    DATA.fetchRelated(word).then(rel => {
      if (state.currentWord !== word) return;
      state.related = rel;
      const box = $('#relatedChips');
      if (!box) return;
      box.innerHTML = rel.length
        ? chipList(rel, '')
        : `<span style="color:var(--text-3);font-size:14px">${esc(t('relatedEmpty'))}</span>`;
      $$('.rel-chip[data-word]', box).forEach(c => c.addEventListener('click', () => search(c.dataset.word)));
    });
  }

  function handleSave(word, phonetic) {
    const L = LX();
    if (!L.state.currentUser) { L.flashAuthNeedLogin(); return; }
    const w = String(word || '').trim();
    if (L.isSaved(w)) {
      L.removeFromWordbook(w);
    } else {
      L.addToWordbook(w, phonetic);
    }
    L.renderSaveButtonState();
  }

  function renderSaveButtonState() {
    const { state, t } = LX();
    const btn = $('#saveBtn');
    if (!btn || !state.currentWord) return;
    const saved = LX().isSaved(state.currentWord);
    btn.textContent = saved ? t('inWordbook') : t('addWordbook');
  }

  /* ---------- 发音 ---------- */
  function playMp3(url) {
    return new Promise((resolve) => {
      const a = new Audio();
      let settled = false;
      const done = (ok) => { if (!settled) { settled = true; resolve(ok); } };
      a.addEventListener('playing', () => done(true));
      a.addEventListener('canplay', () => done(true));
      a.addEventListener('error', () => done(false));
      a.src = url;
      a.play().catch(() => done(false));
      setTimeout(() => done(false), 6000);
    });
  }
  function speakTts(text) {
    try {
      if (!('speechSynthesis' in window)) return false;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = 0.95;
      window.speechSynthesis.speak(u);
      return true;
    } catch { return false; }
  }

  async function playAudio(url, word, btn) {
    const t = LX().t;
    const esc = LX().escapeHtml;
    const speakWord = (word || '').trim();
    const note = showSpeakPending(btn);
    const done = () => { if (note) note.remove(); };
    try {
      if (url) { const ok = await playMp3(url); if (ok) return; }
      if (speakWord) {
        const youdao = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(speakWord)}&type=2`;
        const ok = await playMp3(youdao);
        if (ok) return;
        if (speakTts(speakWord)) return;
      }
      done(); flashSpeakFail(btn);
    } catch { done(); flashSpeakFail(btn); }
  }

  function showSpeakPending(btn) {
    const t = LX().t;
    if (!btn || !btn.parentNode) return null;
    const note = document.createElement('span');
    note.className = 'speak-pending';
    note.textContent = t('speaking');
    btn.parentNode.appendChild(note);
    btn.classList.add('is-speaking');
    const stop = () => { note.remove(); btn.classList.remove('is-speaking'); };
    setTimeout(stop, 6000);
    return { remove: stop };
  }

  function flashSpeakFail(btn) {
    const t = LX().t;
    const esc = LX().escapeHtml;
    const note = document.createElement('span');
    note.className = 'speak-fail';
    note.textContent = t('speakFail');
    if (btn && btn.parentNode) {
      btn.parentNode.appendChild(note);
      btn.classList.remove('is-speaking');
      setTimeout(() => note.remove(), 2600);
    } else {
      const box = $('#translationBox');
      if (box) { box.hidden = false; box.innerHTML = `<span style="color:var(--danger)">${esc(t('speakFail'))}</span>`; }
    }
  }

  async function doTranslate(word, data) {
    const { els, t, DATA } = LX();
    const esc = LX().escapeHtml;
    const btn = $('#translateBtn');
    const box = $('#translationBox');
    if (!btn || !box) return;
    btn.disabled = true;
    btn.textContent = t('translating');
    const defs = [];
    data.meanings.forEach(m => m.definitions.slice(0, 2).forEach(d => defs.push(d.definition)));
    let text = `${word}. ${defs.slice(0, 3).join(' ')}`;
    if (text.length > 480) text = text.slice(0, 480);
    try {
      const zh = await DATA.translateText(text);
      box.hidden = false;
      box.innerHTML = `${esc(zh)}<span class="tr-note">${esc(t('translationNote'))}</span>`;
    } catch {
      box.hidden = false;
      box.innerHTML = `<span style="color:var(--danger)">${esc(t('translateFailed'))}</span>`;
    } finally {
      btn.disabled = false;
      btn.textContent = t('translate');
    }
  }

  /* ---------- 错误 / 未找到 ---------- */
  function renderNotFound(word) {
    const { state, els, t } = LX();
    const esc = LX().escapeHtml;
    const search = LX().search;
    els.empty.hidden = true; els.status.hidden = true; els.result.hidden = false;
    const sug = state.suggestions.length ? state.suggestions : [];
    els.result.innerHTML = `
      <div class="error-card">
        <h3>${esc(t('notFoundTitle'))}</h3>
        <p>${esc(t('notFoundText'))}</p>
        ${sug.length ? `<div class="rel-chips" style="margin-bottom:18px">${sug.slice(0, 8).map(s =>
          `<button class="rel-chip" data-word="${esc(s.word)}">${esc(s.word)}</button>`).join('')}</div>` : ''}
        <div class="error-actions">
          <a class="btn-primary" href="https://en.wiktionary.org/wiki/${encodeURIComponent(word)}" target="_blank" rel="noopener">${esc(t('wiktionary'))}</a>
          <button class="btn-secondary" id="retryBtn">${esc(t('retry'))}</button>
        </div>
      </div>`;
    $$('.rel-chip[data-word]', els.result).forEach(c => c.addEventListener('click', () => search(c.dataset.word)));
    $('#retryBtn').addEventListener('click', () => search(word));
  }

  function renderNetworkError() {
    const { els, t } = LX();
    const esc = LX().escapeHtml;
    const search = LX().search;
    els.empty.hidden = true; els.status.hidden = true; els.result.hidden = false;
    els.result.innerHTML = `
      <div class="error-card">
        <h3>${esc(t('networkTitle'))}</h3>
        <p>${esc(t('networkText'))}</p>
        <div class="error-actions">
          <button class="btn-primary" id="retryBtn">${esc(t('retry'))}</button>
        </div>
      </div>`;
    $('#retryBtn').addEventListener('click', () => search(els.input.value));
  }

  function renderLoading() {
    const { els, t } = LX();
    const esc = LX().escapeHtml;
    els.empty.hidden = true; els.result.hidden = true; els.status.hidden = false;
    els.status.innerHTML = `
      <div class="spinner"></div>
      <div class="status-text">${esc(t('loading'))}</div>
      <div style="color:var(--text-3);font-size:13px;margin-top:4px">${esc(t('loadingSub'))}</div>`;
  }

  window.LX_VIEW = {
    renderSuggestions, hideSuggestions, setActive,
    renderResult, playAudio, doTranslate,
    renderNotFound, renderNetworkError, renderLoading,
    handleSave, renderSaveButtonState
  };
})();
