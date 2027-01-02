/* ============================================================
   Lexi · English Dictionary（主逻辑 / 编排）
   视图层 js/view.js，数据层 js/data.js，文案 js/i18n.js，兜底词表 js/words.js
   账号与生词本：纯前端 localStorage，按账号隔离（仅本机保存）
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const escapeHtml = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const debounce = (fn, wait) => {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
  };
  const nowIso = () => new Date().toISOString();

  const I18N = window.LEXI_I18N;
  const DATA = window.LEXI_DATA;
  const VIEW = window.LX_VIEW;

  /* ---------- 状态 ---------- */
  const store = {
    get lang() {
      const saved = localStorage.getItem('lexi.lang');
      if (saved === 'zh' || saved === 'en') return saved;
      return (navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
    },
    set lang(v) { localStorage.setItem('lexi.lang', v); },
    get theme() { return localStorage.getItem('lexi.theme'); },
    set theme(v) { localStorage.setItem('lexi.theme', v); },
    get history() { try { return JSON.parse(localStorage.getItem('lexi.history') || '[]'); } catch { return []; } },
    set history(v) { localStorage.setItem('lexi.history', JSON.stringify(v.slice(0, 10))); },
    get accounts() { try { return JSON.parse(localStorage.getItem('lexi.accounts') || '{}'); } catch { return {}; } },
    set accounts(v) { localStorage.setItem('lexi.accounts', JSON.stringify(v)); },
    get session() { try { return JSON.parse(localStorage.getItem('lexi.session') || 'null'); } catch { return null; } },
    set session(v) { localStorage.setItem('lexi.session', JSON.stringify(v)); }
  };

  const state = {
    lang: store.lang,
    currentUser: (store.session && store.session.user) || null,
    currentWord: '',
    lastData: null,
    suggestions: [],
    activeIndex: -1,
    reqId: 0,
    related: [],
    suppressSuggest: false,
    authMode: 'login'
  };

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || key;

  const els = {
    html: document.documentElement,
    langZh: $('#langZh'), langEn: $('#langEn'),
    themeToggle: $('#themeToggle'), aboutBtn: $('#aboutBtn'),
    hero: $('#hero'),
    heroTitle: $('#heroTitle'), heroSub: $('#heroSub'),
    input: $('#searchInput'), clearBtn: $('#clearBtn'),
    suggestions: $('#suggestions'),
    historyWrap: $('#historyWrap'), historyLabel: $('#historyLabel'),
    historyChips: $('#historyChips'), clearHistory: $('#clearHistoryBtn'),
    result: $('#result'), empty: $('#emptyState'), status: $('#status'),
    quickChips: $('#quickChips'),
    footerText: $('#footerText'), footerAbout: $('#footerAbout'),
    dialog: $('#aboutDialog'), aboutClose: $('#aboutClose'),
    aboutTitle: $('#aboutTitle'), aboutBody: $('#aboutBody'),
    brandLink: $('#brandLink'),
    authBtn: $('#authBtn'), authDialog: $('#authDialog'), authClose: $('#authClose'),
    authTitle: $('#authTitle'), authTabLogin: $('#authTabLogin'), authTabRegister: $('#authTabRegister'),
    authForm: $('#authForm'), authUser: $('#authUser'), authPass: $('#authPass'),
    authError: $('#authError'), authSubmit: $('#authSubmit'), authHint: $('#authHint'),
    wordbookBtn: $('#wordbookBtn'), wordbookDialog: $('#wordbookDialog'), wordbookClose: $('#wordbookClose'),
    wordbookTitle: $('#wordbookTitle'), wordbookBody: $('#wordbookBody'), wbExport: $('#wbExport')
  };

  /* ================= 账号与生词本（本地 localStorage） ================= */
  async function hashPassword(user, pass) {
    const data = `${user}::${pass}`;
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 0;
    for (let i = 0; i < data.length; i++) h = (h * 31 + data.charCodeAt(i)) >>> 0;
    return 'x' + h.toString(16);
  }

  function normalizeUser(u) { return String(u || '').trim().toLowerCase(); }
  function getAccount(user) { return store.accounts[normalizeUser(user)] || null; }

  function myWordbook() {
    const acc = getAccount(state.currentUser);
    return acc && Array.isArray(acc.wordbook) ? acc.wordbook : [];
  }
  function saveWordbook(list) {
    const accounts = store.accounts;
    const acc = accounts[normalizeUser(state.currentUser)];
    if (!acc) return;
    acc.wordbook = list;
    store.accounts = accounts;
  }
  function isSaved(word) {
    const w = String(word || '').toLowerCase();
    return myWordbook().some(item => item.word.toLowerCase() === w);
  }
  function addToWordbook(word, phonetic) {
    if (!state.currentUser) { flashAuthNeedLogin(); return false; }
    const w = String(word || '').trim();
    if (!w) return false;
    const list = myWordbook();
    if (list.some(i => i.word.toLowerCase() === w.toLowerCase())) return true;
    list.unshift({ word: w, phonetic: phonetic || '', addedAt: nowIso() });
    saveWordbook(list);
    return true;
  }
  function removeFromWordbook(word) {
    if (!state.currentUser) return;
    const list = myWordbook().filter(i => i.word.toLowerCase() !== String(word).toLowerCase());
    saveWordbook(list);
  }
  function fmtDate(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleString(state.lang === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch { return iso; }
  }
  function flashAuthNeedLogin() {
    const note = document.createElement('span');
    note.className = 'speak-fail';
    note.textContent = t('authNeedLogin');
    const box = $('#translationBox');
    if (box) { box.hidden = false; box.innerHTML = ''; box.appendChild(note); }
    openAuth('login');
  }

  function openAuth(mode) {
    state.authMode = mode || 'login';
    syncAuthForm();
    els.authError.hidden = true;
    els.authDialog.showModal();
  }
  function syncAuthForm() {
    const isReg = state.authMode === 'register';
    els.authTabLogin.setAttribute('aria-pressed', String(!isReg));
    els.authTabRegister.setAttribute('aria-pressed', String(isReg));
    els.authTitle.textContent = isReg ? t('authTabRegister') : t('authTabLogin');
    els.authSubmit.textContent = isReg ? t('authSubmitRegister') : t('authSubmitLogin');
    els.authHint.textContent = t('authHint');
    els.authUser.value = ''; els.authPass.value = '';
    els.authError.hidden = true;
  }
  function showAuthError(msg) { els.authError.textContent = msg; els.authError.hidden = false; }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    const user = els.authUser.value;
    const pass = els.authPass.value;
    if (!user.trim()) return showAuthError(t('errUserEmpty'));
    if (!pass) return showAuthError(t('errPassEmpty'));
    if (user.trim().length < 3) return showAuthError(t('errUserShort'));
    if (pass.length < 4) return showAuthError(t('errPassShort'));

    const accounts = store.accounts;
    const key = normalizeUser(user);
    const existing = accounts[key];
    const hash = await hashPassword(key, pass);

    if (state.authMode === 'register') {
      if (existing) return showAuthError(t('errUserTaken'));
      accounts[key] = { user: key, display: user.trim(), passHash: hash, wordbook: [] };
      store.accounts = accounts;
      store.session = { user: key, display: user.trim(), ts: nowIso() };
      state.currentUser = key;
      els.authDialog.close();
      refreshAuthUI();
      if (state.currentWord) VIEW.renderSaveButtonState();
      return;
    }

    if (!existing) return showAuthError(t('errNoUser'));
    if (existing.passHash !== hash) return showAuthError(t('errWrongPass'));
    store.session = { user: key, display: existing.display || key, ts: nowIso() };
    state.currentUser = key;
    els.authDialog.close();
    refreshAuthUI();
    if (state.currentWord) VIEW.renderSaveButtonState();
  }

  function logout() {
    state.currentUser = null;
    store.session = null;
    refreshAuthUI();
    closeWordbook();
    if (state.currentWord) VIEW.renderSaveButtonState();
  }

  function refreshAuthUI() {
    if (state.currentUser) {
      const acc = getAccount(state.currentUser);
      const name = (acc && acc.display) || state.currentUser;
      els.authBtn.textContent = t('logout');
      els.authBtn.title = t('welcome').replace('{name}', escapeHtml(name));
    } else {
      els.authBtn.textContent = t('login');
      els.authBtn.title = t('login');
    }
  }

  function openWordbook() {
    if (!state.currentUser) { openAuth('login'); return; }
    renderWordbook();
    els.wordbookDialog.showModal();
  }
  function closeWordbook() { els.wordbookDialog.close(); }

  function renderWordbook() {
    if (!state.currentUser) {
      els.wordbookTitle.textContent = t('wordbook');
      els.wbExport.hidden = true;
      els.wordbookBody.innerHTML = `<p class="wb-empty">${escapeHtml(t('wbNeedLogin'))}</p>`;
      return;
    }
    const list = myWordbook();
    els.wordbookTitle.textContent = `${t('wordbook')} · ${t('wbCount').replace('{n}', list.length)}`;
    els.wbExport.hidden = list.length === 0;
    if (!list.length) {
      els.wordbookBody.innerHTML = `<p class="wb-empty">${escapeHtml(t('wbEmpty'))}</p>`;
      return;
    }
    els.wordbookBody.innerHTML = `<ul class="wb-list">${list.map(item => `
      <li class="wb-item" data-word="${escapeHtml(item.word)}">
        <div class="wb-main">
          <button class="wb-word" data-word="${escapeHtml(item.word)}">${escapeHtml(item.word)}</button>
          ${item.phonetic ? `<span class="wb-phonetic">${escapeHtml(item.phonetic)}</span>` : ''}
          <span class="wb-date">${escapeHtml(t('addedAt').replace('{date}', fmtDate(item.addedAt)))}</span>
        </div>
        <button type="button" class="wb-remove" data-remove="${escapeHtml(item.word)}" aria-label="${escapeHtml(t('remove'))}">${escapeHtml(t('remove'))}</button>
      </li>`).join('')}</ul>`;

    $$('.wb-word', els.wordbookBody).forEach(btn => {
      btn.addEventListener('click', () => { closeWordbook(); search(btn.dataset.word); });
    });
    $$('.wb-remove', els.wordbookBody).forEach(btn => {
      btn.addEventListener('click', () => {
        removeFromWordbook(btn.dataset.remove);
        renderWordbook();
        if (state.currentWord) VIEW.renderSaveButtonState();
      });
    });
  }

  function exportWordbook() {
    const list = myWordbook();
    if (!list.length) return;
    const header = state.lang === 'zh' ? '单词,音标,加入时间' : 'Word,Phonetic,Added';
    const rows = list.map(i => [i.word, i.phonetic || '', fmtDate(i.addedAt)].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
    const csv = '﻿' + header + '\n' + rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordbook-${state.lang}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* ================= 主题 / 语言 ================= */
  function applyTheme() {
    const theme = store.theme;
    if (theme === 'light' || theme === 'dark') els.html.setAttribute('data-theme', theme);
    else els.html.removeAttribute('data-theme');
  }
  function toggleTheme() {
    const isDark = els.html.getAttribute('data-theme') === 'dark' ||
      (!els.html.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    store.theme = isDark ? 'light' : 'dark';
    applyTheme();
  }

  function applyLang() {
    state.lang = store.lang;
    document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
    els.langZh.setAttribute('aria-pressed', state.lang === 'zh');
    els.langEn.setAttribute('aria-pressed', state.lang === 'en');
    els.heroTitle.textContent = t('heroTitle');
    els.heroSub.textContent = t('heroSub');
    els.input.placeholder = t('searchPlaceholder');
    els.historyLabel.textContent = t('historyLabel');
    els.clearHistory.textContent = t('clearHistory');
    $('#emptyTitle').textContent = t('emptyTitle');
    $('#emptyText').textContent = t('emptyText');
    els.footerText.textContent = t('footerText');
    els.footerAbout.textContent = t('aboutLink');
    els.aboutTitle.textContent = t('aboutTitle');
    els.aboutBody.innerHTML = t('aboutBody');
    renderQuick();
    renderHistory();
    refreshAuthUI();
    if (state.currentWord) VIEW.renderResult(state.currentWord, state.lastData);
  }

  function renderHistory() {
    const h = store.history;
    if (!h.length) { els.historyWrap.hidden = true; return; }
    els.historyWrap.hidden = false;
    els.historyChips.innerHTML = h.map(w =>
      `<button class="chip" data-word="${escapeHtml(w)}">${escapeHtml(w)}</button>`).join('');
  }
  function pushHistory(word) {
    const h = store.history.filter(w => w.toLowerCase() !== word.toLowerCase());
    h.unshift(word);
    store.history = h;
    renderHistory();
  }
  function renderQuick() {
    els.quickChips.innerHTML = t('quickWords').map(w =>
      `<button class="chip" data-word="${escapeHtml(w)}">${escapeHtml(w)}</button>`).join('');
  }

  /* ---------- 搜索主流程 ---------- */
  async function search(raw) {
    const word = (raw || '').trim();
    if (!word) return;
    els.input.value = word;
    els.clearBtn.hidden = false;
    state.suppressSuggest = true;
    els.hero.classList.add('compact');
    VIEW.hideSuggestions();
    const reqId = ++state.reqId;
    VIEW.renderLoading();
    const data = await DATA.fetchDictionary(word);
    if (reqId !== state.reqId) return;
    if (data) {
      pushHistory(data.word || word);
      VIEW.renderResult(data.word || word, data);
    } else {
      const sug = await DATA.fetchSuggestions(word, state.lang);
      if (reqId !== state.reqId) return;
      state.suggestions = sug;
      VIEW.renderNotFound(word);
    }
  }

  const onInput = debounce(async () => {
    if (state.suppressSuggest) return;
    const q = els.input.value.trim();
    els.clearBtn.hidden = !q;
    if (!q) { VIEW.hideSuggestions(); return; }
    const list = await DATA.fetchSuggestions(q, state.lang);
    if (!state.suppressSuggest && els.input.value.trim() === q) VIEW.renderSuggestions(list);
  }, 220);

  function onKeydown(e) {
    const open = !els.suggestions.hidden && state.suggestions.length;
    if (e.key === 'ArrowDown' && open) {
      e.preventDefault();
      VIEW.setActive(state.activeIndex < 0 ? 0 : Math.min(state.activeIndex + 1, state.suggestions.length - 1));
    } else if (e.key === 'ArrowUp' && open) {
      e.preventDefault();
      VIEW.setActive(state.activeIndex <= 0 ? state.suggestions.length - 1 : state.activeIndex - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && state.activeIndex >= 0) search(state.suggestions[state.activeIndex].word);
      else search(els.input.value);
    } else if (e.key === 'Escape') { VIEW.hideSuggestions(); }
  }

  /* ---------- 全局桥（供视图层访问主状态与方法） ---------- */
  window.LX = {
    state, store, els, t, escapeHtml, DATA,
    search, flashAuthNeedLogin, isSaved, addToWordbook, removeFromWordbook,
    renderSaveButtonState: () => VIEW.renderSaveButtonState()
  };

  /* ---------- 事件绑定 ---------- */
  function bind() {
    els.input.addEventListener('input', () => { state.suppressSuggest = false; onInput(); });
    els.input.addEventListener('keydown', onKeydown);
    els.input.addEventListener('focus', () => { if (els.input.value.trim()) onInput(); });
    els.clearBtn.addEventListener('click', () => {
      els.input.value = ''; els.clearBtn.hidden = true; VIEW.hideSuggestions(); els.input.focus();
    });
    els.suggestions.addEventListener('mousedown', (e) => {
      const li = e.target.closest('li[data-word]');
      if (li) { e.preventDefault(); search(li.dataset.word); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) VIEW.hideSuggestions(); });

    els.langZh.addEventListener('click', () => { store.lang = 'zh'; applyLang(); });
    els.langEn.addEventListener('click', () => { store.lang = 'en'; applyLang(); });
    els.themeToggle.addEventListener('click', toggleTheme);

    els.aboutBtn.addEventListener('click', () => els.dialog.showModal());
    els.footerAbout.addEventListener('click', (e) => { e.preventDefault(); els.dialog.showModal(); });
    els.aboutClose.addEventListener('click', () => els.dialog.close());
    els.dialog.addEventListener('click', (e) => { if (e.target === els.dialog) els.dialog.close(); });

    els.clearHistory.addEventListener('click', () => { store.history = []; renderHistory(); });

    els.authBtn.addEventListener('click', () => {
      if (state.currentUser) logout(); else openAuth('login');
    });
    els.authClose.addEventListener('click', () => els.authDialog.close());
    els.authDialog.addEventListener('click', (e) => { if (e.target === els.authDialog) els.authDialog.close(); });
    els.authTabLogin.addEventListener('click', () => { state.authMode = 'login'; syncAuthForm(); });
    els.authTabRegister.addEventListener('click', () => { state.authMode = 'register'; syncAuthForm(); });
    els.authForm.addEventListener('submit', handleAuthSubmit);

    els.wordbookBtn.addEventListener('click', openWordbook);
    els.wordbookClose.addEventListener('click', closeWordbook);
    els.wordbookDialog.addEventListener('click', (e) => { if (e.target === els.wordbookDialog) closeWordbook(); });
    els.wbExport.addEventListener('click', exportWordbook);

    document.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip[data-word]');
      if (chip && !chip.closest('#result')) search(chip.dataset.word);
    });

    els.brandLink.addEventListener('click', (e) => {
      e.preventDefault();
      els.input.value = ''; els.clearBtn.hidden = true;
      els.result.hidden = true; els.status.hidden = true; els.empty.hidden = false;
      els.hero.classList.remove('compact');
      state.suppressSuggest = false; VIEW.hideSuggestions();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------- 初始化 ---------- */
  applyTheme();
  applyLang();
  bind();
})();
