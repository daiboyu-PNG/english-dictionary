/* ============================================================
   Lexi · English Dictionary
   纯前端：Free Dictionary API（主）+ Open Dictionary（备）
   建议：Datamuse /sug（拼写纠错 + 前缀），本地高频词兜底
   翻译：MyMemory（按需，失败优雅降级）
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 工具 ---------- */
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const escapeHtml = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const normalizeUrl = (u) => (!u ? '' : u.startsWith('//') ? 'https:' + u : u);
  const debounce = (fn, wait) => {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
  };

  /* ---------- 内置高频词（仅当在线建议不可用时兜底） ---------- */
  const COMMON_WORDS = (
    `a ability able about above accept according account achieve across act action active actual add address administration admit adult advance advantage advice afford after again against age agency agent agree aid aim air all allow almost alone along already also although always amazing among amount an analysis and animal another answer any anyone anything appear apply approach appropriate area argue argument arm army around arrange art article as ask at attack attempt attend attention attract audience author available avoid award aware away back bad bag balance ball band bank bar base basic battle be beach bear beat beautiful because become bed before begin behavior behind believe benefit best better between beyond big bill bird birth bit black blood blue board boat body book born both bottle box boy brain branch brand bread break bridge brief bright bring broad broken brother brown build building business but buy by call calm camera camp can cancel cancer candidate capital car card care career carry case cash cat catch cause cell central century certain chain chair challenge chance change channel character charge chart cheap check cheese child choice choose church circle city class clean clear climb clock close clothes cloud club clue coach coast coffee cold collect college color come comfort common company compare complete computer concern condition conference consider contain content context control cook cool copy corner cost could count country couple course court cover create credit crime crisis criteria crop cross crowd cry culture cup current customer cut cycle daily damage dance danger dark data date daughter day dead deal debate debt decade decide decision deep degree demand demo describe design desire desk detail determine develop development difference difficult dinner direction discover discussion disease distance do doctor dog dollar door double doubt down draw dream dress drink drive drop dry due during each early earn earth east easy eat economy edge education effect effort eight either election electric element else email emerge emotion employ empty enable encounter end energy engage engine enjoy enough ensure enter entire environment especially establish even evening event ever every everyone everything evidence exactly example excellent exchange exist expect experience experiment expert explain explore export expose express extend extra eye face fact factor factory fail fair fall family famous fan far farm fast fat father fault favorite fear feature federal fee feed feel female few field fight figure fill film final financial find fine finger finish fire firm first fish fit five fix flag flight floor flower fly focus follow food foot for force foreign forest forget form former forward four frame free fresh friend from front fruit fuel full fun function fund future game garden gas gate gather general generation get girl give glass global go goal god gold good government grab grade grand grant great green ground group grow growth guess guide gun guy hair half hall hand handle hang happen happy hard hat have he head health hear heart heavy help her here hero hide high hill him his history hit hold hole home hope horse hospital host hot hotel hour house how however huge human hundred hungry hunt hurry hurt husband ice idea identify if ignore image imagine impact implement imply import important improve in include income increase indeed independent index indicate individual industry influence information initial initiative injury inside insist install instance instead institution interest interesting international internet interview into introduce investment involve issue it item its itself job join journey joy judge jump junior just keep key kid kill kind king kitchen knee know knowledge lab labor lack lady lake land language large last late later laugh law lawyer lay lead leader leaf learn least leave left leg legal length less let letter level life light like line link list listen little live local long look loose lose loss lot loud love low machine magazine main maintain major make manage management manager many map march mark market marriage mass match material math matter may maybe me mean measure media medical meet meeting member memory mental mention menu mere message method middle might military million mind mine minute miss mission mistake mix model modern moment money monitor month moon more morning most mother motion motivate mountain mouth move movement movie much music must my myself name nation natural nature near necessary need network never new news next nice night no nobody nod noise none normal north not note nothing notice now n't number nurse object objective observe obtain obvious occur ocean offer office officer often oil old on once one only open operation opportunity option or orange order organization other our out outside over own owner page pain paint pair paper parent park part particular partner party pass past path patient pattern pay peace people per perform perhaps period person personal personality perspective phase phone photo physical pick picture piece place plan plant play please plenty plus point police policy political poor popular population position positive possible potential power practice prefer prepare present president press pressure pretty prevent price pride print private probably problem process produce product profession professor profile program project promise promote proof proper protect prove provide public pull purpose push put quality question quick quiet quite race radio rain range rate rather reach react read ready real reality realize really reason receive recent recognize record red reduce refer reflect reform refuse regard region relate relationship remain remember remove report represent research resource respond response rest result return reveal review revolution rich ride right ring rise risk river road rock role roll romantic roof room root rope rose rough round route row rule run safe safety said same sample sand save say scale scene schedule school science score screen sea search season seat second secret section security see seed seek seem select sell send senior sense sentence series serious serve service set settle seven several shade shake share she sheet shelf shell shift shine ship shirt shock shoe shoot shop short should shoulder show side sign significant silence similar simple since sing single sister sit site situation size skill skin sky sleep slide slow small smart smile smoke smooth snow so social society soldier solid solution some someone something sometimes son song soon sort sound source south space speak special specific speech speed spell spend spirit sport spot spread spring staff stage stand standard star start state statement station stay step still stock stop store storm story straight strange street strength stress stretch strike strong structure struggle student study stuff style subject success such sudden suffer suggest summer sun support sure surface surprise survey survive suspect sustain swallow swamp swear sweep sweet swim swing switch symbol system table take talk tall tank tap tape target task taste tax tea teach team technology teen telephone television tell temperature ten tend term test text than thank that. their them themselves then theory there these they thick thing think third this those though thought thousand threat three through throw thus time tiny tip tired title today together tomorrow tone tongue tonight too tool top total touch tough tour toward town trade traditional traffic train transfer travel treat treatment tree trend trial trip trouble truck true trust truth try turn twelve twenty twice two type typical under understand union unique unit until up upon upper upset urban us use used useful user usual utility vacation valley value variety various vast vehicle version very victim video view village violence visit visual vital voice volume vote wait walk wall want war warm warn wash waste watch water wave way we weak wealth weapon wear weather web wedding week weight welcome well west western what wheat wheel when where whether which while whisper white who whole whom whose why wide wife wild will win wind window wine wing winter wire wish with within without woman wonder wood wool word work world worry worth would wound write wrong yard year yellow yes yet you young your yours yourself youth zone`
  ).split(/\s+/).filter(Boolean);

  /* ---------- 国际化 ---------- */
  const I18N = {
    zh: {
      heroTitle: '查一个英语单词',
      heroSub: '音标、释义、例句、同义词与相似词，一目了然。',
      searchPlaceholder: '输入单词，例如 serendipity',
      historyLabel: '最近搜索',
      clearHistory: '清空',
      emptyTitle: '开始你的单词探索',
      emptyText: '在上方输入英文单词，搜索框会实时给出拼写与相似词建议。',
      quickWords: ['serendipity', 'ephemeral', 'resilient', 'ubiquitous', 'ambiguous'],
      loading: '正在查询词典…',
      loadingSub: '正在从开源词典获取释义',
      notFoundTitle: '没有找到这个单词',
      notFoundText: '词典中暂未收录该词条，可能是拼写有误，或属于较新的网络词汇。试试下面的建议，或到 Wiktionary 搜索。',
      wiktionary: '在 Wiktionary 中搜索',
      retry: '重试',
      networkTitle: '网络或数据源异常',
      networkText: '无法连接到词典服务。请检查网络连接后重试；若在 GitHub Pages 上访问，也可能是第三方接口临时不可用。',
      phonetic: '音标',
      origin: '词源',
      originToggle: '查看词源',
      translate: '翻译成中文',
      translating: '翻译中…',
      translationNote: '机器翻译，仅供参考；权威释义请以英文原文为准。',
      translateFailed: '翻译服务暂时不可用（可能是免费额度已用尽），请稍后再试。',
      synonyms: '同义词',
      antonyms: '反义词',
      related: '相关 / 近义词',
      moreDefs: '其他 {n} 个含义',
      relatedEmpty: '暂无相关词。',
      suggestionsEmpty: '没有匹配的建议',
      speakFail: '发音暂时不可用，请稍后再试',
      speaking: '播放发音…',
      footerText: '数据来自 Wiktionary 等开源词典 · 仅供学习参考',
      aboutLink: '关于与数据说明',
      aboutTitle: '关于 Lexi 与数据说明',
      aboutBody: `
        <h3>这是什么</h3>
        <p>Lexi 是一个纯静态的英语词典网站，无需后端、无需构建，可直接部署到 GitHub Pages。界面支持中文 / English 切换，并提供深色模式。</p>
        <h3>词汇覆盖与“最新”说明（重要）</h3>
        <p>在线释义来自 <a href="https://dictionaryapi.dev/" target="_blank" rel="noopener">Free Dictionary API</a>（数据源自 Wiktionary），并在其无结果时尝试 <a href="https://api.opendictionary.dev/" target="_blank" rel="noopener">Open Dictionary</a>。Wiktionary 收录数百万词条且持续更新，但它<strong>并非穷尽所有英语词汇</strong>，部分新词、网络俚语、专业术语可能缺失或存在延迟。</p>
        <p>纯静态网站无法内置“全部英语词汇”的离线词库：Wiktionary 全量数据导出（dump）达数十 GB，远超 GitHub Pages 与仓库的体积限制，也不适合在浏览器中做全文检索。若你需要完全离线、全量的词库，可下载 Wiktionary 数据或 Open Dictionary 数据集，用脚本切分为分片 JSON / SQLite，并配合前端搜索索引（如 MiniSearch、Lunr）自建检索。</p>
        <h3>搜索建议与相似词</h3>
        <p>输入时的拼写纠错与前缀建议来自 <a href="https://www.datamuse.com/api/" target="_blank" rel="noopener">Datamuse</a>（无需密钥）；当在线建议不可用时，会使用内置常用词表做前缀匹配。结果页的同义词、反义词来自词典数据，“相关词”来自 Datamuse 的语义相近结果。</p>
        <p>注意：Datamuse 官方已宣布自 2027 年起对部分请求要求 API Key。你可以在 <code>js/app.js</code> 顶部或浏览器控制台设置 <code>localStorage.setItem('lexi.datamuseKey','你的密钥')</code> 后继续使用。</p>
        <h3>中文翻译</h3>
        <p>“翻译成中文”按需调用 MyMemory 免费翻译接口，匿名额度有限，可能失败；英文释义本身才是权威内容。</p>
        <h3>部署到 GitHub Pages</h3>
        <p>把本目录推送到 GitHub 仓库，在 <code>Settings → Pages</code> 中选择 <code>Deploy from a branch</code>，分支选 <code>main</code>、目录选 <code>/root</code> 即可。详细步骤见项目 <code>README.md</code>。</p>
      `,
      sourceLabel: '数据来源',
      copied: '已复制'
    },
    en: {
      heroTitle: 'Look up any English word',
      heroSub: 'Phonetics, definitions, examples, synonyms and similar words — at a glance.',
      searchPlaceholder: 'Type a word, e.g. serendipity',
      historyLabel: 'Recent',
      clearHistory: 'Clear',
      emptyTitle: 'Start exploring words',
      emptyText: 'Type an English word above. Suggestions and spelling corrections appear as you type.',
      quickWords: ['serendipity', 'ephemeral', 'resilient', 'ubiquitous', 'ambiguous'],
      loading: 'Looking up…',
      loadingSub: 'Fetching definitions from open dictionaries',
      notFoundTitle: 'No definition found',
      notFoundText: 'This word is not in the dictionary yet. It may be misspelled, or a very new slang/term. Try a suggestion below or search Wiktionary.',
      wiktionary: 'Search on Wiktionary',
      retry: 'Retry',
      networkTitle: 'Network or data source error',
      networkText: 'Could not reach the dictionary service. Check your connection and retry. On GitHub Pages, a third-party API may be temporarily unavailable.',
      phonetic: 'Pronunciation',
      origin: 'Etymology',
      originToggle: 'Show etymology',
      translate: 'Translate to Chinese',
      translating: 'Translating…',
      translationNote: 'Machine translation for reference only; the English definition is authoritative.',
      translateFailed: 'Translation is unavailable right now (free quota may be exhausted). Please try later.',
      synonyms: 'Synonyms',
      antonyms: 'Antonyms',
      related: 'Related words',
      moreDefs: '{n} other meanings',
      relatedEmpty: 'No related words.',
      suggestionsEmpty: 'No matching suggestions',
      speakFail: 'Pronunciation unavailable right now',
      speaking: 'Playing…',
      footerText: 'Data from Wiktionary and other open dictionaries · For learning reference only',
      aboutLink: 'About & data',
      aboutTitle: 'About Lexi & data sources',
      aboutBody: `
        <h3>What it is</h3>
        <p>Lexi is a fully static English dictionary. No backend or build step is required, and it deploys to GitHub Pages. The UI supports English / 中文 and a dark mode.</p>
        <h3>Coverage &amp; “latest words” (important)</h3>
        <p>Definitions come from the <a href="https://dictionaryapi.dev/" target="_blank" rel="noopener">Free Dictionary API</a> (sourced from Wiktionary), with <a href="https://api.opendictionary.dev/" target="_blank" rel="noopener">Open Dictionary</a> as a fallback. Wiktionary contains millions of entries and is updated continuously, but it is <strong>not exhaustive</strong> — some new words, internet slang and technical terms may be missing or delayed.</p>
        <p>A static site cannot ship an “all English words” offline dictionary: a full Wiktionary dump is tens of gigabytes, far beyond GitHub Pages / repository limits and impractical for in-browser full-text search. For a fully offline, complete lexicon, download a Wiktionary or Open Dictionary dataset, split it into sharded JSON / SQLite, and add a client-side index such as MiniSearch or Lunr.</p>
        <h3>Suggestions &amp; similar words</h3>
        <p>Live spelling correction and prefix suggestions come from <a href="https://www.datamuse.com/api/" target="_blank" rel="noopener">Datamuse</a> (no key required). A built-in common-word list is used as a fallback when online suggestions fail. Synonyms and antonyms come from the dictionary; “related words” come from Datamuse semantic matches.</p>
        <p>Note: Datamuse announced that an API key may be required from 2027. Set <code>localStorage.setItem('lexi.datamuseKey','YOUR_KEY')</code> or configure it in <code>js/app.js</code> to keep using it.</p>
        <h3>Chinese translation</h3>
        <p>“Translate to Chinese” calls the free MyMemory API on demand; anonymous quota is limited and it may fail. The English definitions remain authoritative.</p>
        <h3>Deploy to GitHub Pages</h3>
        <p>Push this folder to a GitHub repository, then go to <code>Settings → Pages</code>, choose <code>Deploy from a branch</code>, branch <code>main</code> and folder <code>/root</code>. See <code>README.md</code> for details.</p>
      `,
      sourceLabel: 'Source',
      copied: 'Copied'
    }
  };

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
    get datamuseKey() { return localStorage.getItem('lexi.datamuseKey') || window.DATAMUSE_KEY || ''; }
  };

  const state = {
    lang: store.lang,
    currentWord: '',
    suggestions: [],
    activeIndex: -1,
    reqId: 0,
    related: [],
    suppressSuggest: false
  };

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || key;

  /* ---------- DOM ---------- */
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
    brandLink: $('#brandLink')
  };

  /* ---------- 主题 ---------- */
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

  /* ---------- 语言 ---------- */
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
    if (state.currentWord) renderResult(state.currentWord, state.lastData);
  }

  /* ---------- 历史 / 快捷词 ---------- */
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

  /* ---------- 建议 ---------- */
  async function fetchSuggestions(q) {
    const key = store.datamuseKey;
    const url = `https://api.datamuse.com/sug?s=${encodeURIComponent(q)}&max=8` +
      (key ? `&api_key=${encodeURIComponent(key)}` : '');
    try {
      const res = await fetchWithTimeout(url, 8000);
      if (!res.ok) throw new Error('datamuse ' + res.status);
      const data = await res.json();
      if (Array.isArray(data) && data.length) {
        return data.map(d => ({ word: d.word, meta: '' }));
      }
      throw new Error('empty');
    } catch (e) {
      // 本地高频词前缀兜底
      const lower = q.toLowerCase();
      return COMMON_WORDS.filter(w => w.startsWith(lower)).slice(0, 8)
        .map(w => ({ word: w, meta: state.lang === 'zh' ? '常用词' : 'common' }));
    }
  }

  function renderSuggestions(list) {
    state.suggestions = list;
    state.activeIndex = -1;
    if (!list.length) {
      els.suggestions.innerHTML = `<li class="sug-empty">${escapeHtml(t('suggestionsEmpty'))}</li>`;
      els.suggestions.hidden = false;
      return;
    }
    els.suggestions.innerHTML = list.map((s, i) => `
      <li role="option" data-index="${i}" data-word="${escapeHtml(s.word)}" aria-selected="false">
        <span class="sug-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>
        </span>
        <span class="sug-word">${escapeHtml(s.word)}</span>
        ${s.meta ? `<span class="sug-meta">${escapeHtml(s.meta)}</span>` : ''}
      </li>`).join('');
    els.suggestions.hidden = false;
  }
  function hideSuggestions() {
    els.suggestions.hidden = true;
    state.activeIndex = -1;
  }
  function setActive(index) {
    const items = $$('li[data-index]', els.suggestions);
    items.forEach(li => {
      const on = Number(li.dataset.index) === index;
      li.classList.toggle('active', on);
      li.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    state.activeIndex = index;
  }

  /* ---------- 网络 ---------- */
  async function fetchWithTimeout(url, ms = 12000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try { return await fetch(url, { signal: ctrl.signal }); }
    finally { clearTimeout(timer); }
  }

  /* ---------- 词典数据归一化 ---------- */
  function extractRelations(rel) {
    const out = { synonyms: [], antonyms: [] };
    if (!rel || typeof rel !== 'object') return out;
    const pick = (arr) => (Array.isArray(arr) ? arr.map(x => (typeof x === 'string' ? x : x.word)).filter(Boolean) : []);
    out.synonyms = pick(rel.synonyms);
    out.antonyms = pick(rel.antonyms);
    return out;
  }

  /* 词性常用度权重：专有名词与最常见词性排前面，冷门词性靠后 */
  const POS_RANK = {
    'proper noun': 0, 'noun': 1, 'adjective': 2, 'verb': 3, 'adverb': 4,
    'pronoun': 5, 'preposition': 6, 'conjunction': 7, 'interjection': 8,
    'numeral': 9, 'article': 10, 'determiner': 11, 'abbreviation': 0
  };
  function posRank(pos) {
    const p = (pos || '').toLowerCase();
    if (POS_RANK[p] !== undefined) return POS_RANK[p];
    if (p.includes('proper')) return 0;
    return 20;
  }

  /* 判断是否为全大写缩写（如 PRC, USA, NATO） */
  function isAcronym(word) {
    return /^[A-Z]{2,}(\.[A-Z])*\.?$/.test(word || '');
  }

  /* 义项内：国家/地名/专名类释义优先；生僻组合义项靠后 */
  const GEO_KEYWORDS = ['country', 'republic', 'kingdom', 'state of', 'nation', 'capital', 'city', 'river', 'mountain', 'official name', 'east asia', 'continent'];
  const ODD_PATTERNS = [/\(in combination\)/i, /slaphappy|trigger-happy/i, /compound/i, /derogatory/i, /archaic/i, /obsolete/i, /slang/i];
  function senseScore(def) {
    const d = (def || '').toLowerCase();
    let s = 0;
    GEO_KEYWORDS.forEach(k => { if (d.includes(k)) s += 2; });
    ODD_PATTERNS.forEach(p => { if (p.test(def || '')) s -= 1; });
    return -s;
  }

  /* 合并两个归一化结果：义项按词性优先级合并去重，保留更丰富的释义 */
  function mergeDatasets(a, b) {
    if (!a) return b;
    if (!b) return a;
    const byPos = new Map();
    const pushMeaning = (m) => {
      const key = (m.pos || '').toLowerCase();
      if (!byPos.has(key)) byPos.set(key, { pos: m.pos, definitions: [] });
      const slot = byPos.get(key);
      const seen = new Set(slot.definitions.map(d => d.definition));
      m.definitions.forEach(d => {
        if (d.definition && !seen.has(d.definition)) { slot.definitions.push(d); seen.add(d.definition); }
      });
    };
    a.meanings.forEach(pushMeaning);
    b.meanings.forEach(pushMeaning);
    const meanings = [...byPos.values()]
      .map(m => ({
        pos: m.pos,
        definitions: m.definitions
          .slice()
          .sort((x, y) => senseScore(x.definition) - senseScore(y.definition))
      }))
      .filter(m => m.definitions.length)
      .sort((x, y) => posRank(x.pos) - posRank(y.pos));
    const syn = [...new Set([...(a.synonyms || []), ...(b.synonyms || [])])];
    const ant = [...new Set([...(a.antonyms || []), ...(b.antonyms || [])])];
    const sources = [...new Set([a.source, b.source].filter(Boolean))];
    return {
      word: a.word || b.word,
      phonetics: a.phonetics.length ? a.phonetics : b.phonetics,
      origin: a.origin || b.origin,
      meanings,
      synonyms: syn,
      antonyms: ant,
      source: sources.join(' + ')
    };
  }

  function normalizeFreeDictionary(data) {
    const entry = Array.isArray(data) ? data[0] : data;
    if (!entry) return null;
    const phonetics = (entry.phonetics || [])
      .filter(p => p.text || p.audio)
      .map(p => ({ text: p.text || '', audio: normalizeUrl(p.audio || '') }));
    if (entry.phonetic && !phonetics.some(p => p.text)) phonetics.unshift({ text: entry.phonetic, audio: '' });

    const meanings = (entry.meanings || []).map(m => ({
      pos: m.partOfSpeech || '',
      definitions: (m.definitions || []).map(d => {
        const rel = extractRelations(d);
        return {
          definition: d.definition || '',
          example: d.example || '',
          synonyms: (d.synonyms || []).concat(rel.synonyms),
          antonyms: (d.antonyms || []).concat(rel.antonyms)
        };
      })
    })).filter(m => m.definitions.length);

    const topSyn = new Set(); const topAnt = new Set();
    (entry.meanings || []).forEach(m => {
      (m.synonyms || []).forEach(w => topSyn.add(w));
      (m.antonyms || []).forEach(w => topAnt.add(w));
    });

    return {
      word: entry.word || '',
      phonetics,
      origin: entry.origin || '',
      meanings,
      synonyms: [...topSyn],
      antonyms: [...topAnt],
      source: 'Free Dictionary API'
    };
  }

  function normalizeOpenDictionary(data) {
    const entry = (data.entries && data.entries[0]) || data;
    if (!entry) return null;
    const phonetics = (entry.pronunciations || [])
      .filter(p => p.ipa)
      .map(p => ({ text: p.ipa, audio: '' }));
    const audio = (entry.audio || []).find(a => a.mp3Url);
    if (audio) phonetics.forEach(p => { if (!p.audio) p.audio = normalizeUrl(audio.mp3Url); });

    const meanings = (entry.partsOfSpeech || []).map(pos => {
      const defs = (pos.senses || []).map(s => {
        const rel = extractRelations(s.relations);
        const ex = (s.examples || []).map(e => e.text).filter(Boolean)[0] || '';
        return {
          definition: s.definition || '',
          example: ex,
          synonyms: rel.synonyms,
          antonyms: rel.antonyms
        };
      }).filter(d => d.definition);
      return { pos: pos.partOfSpeech || '', definitions: defs };
    }).filter(m => m.definitions.length);

    return {
      word: entry.word || '',
      phonetics,
      origin: entry.etymology || '',
      meanings,
      synonyms: [], antonyms: [],
      source: 'Open Dictionary'
    };
  }

  async function fetchFreeDictionary(word) {
    try {
      const res = await fetchWithTimeout(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
      if (res.ok) {
        const data = await res.json();
        return normalizeFreeDictionary(data);
      }
    } catch (e) { /* 落到备用源 */ }
    return null;
  }

  async function fetchOpenDictionary(word) {
    try {
      const res = await fetchWithTimeout(`https://api.opendictionary.dev/api/v3/entries/en/${encodeURIComponent(word)}`);
      if (res.ok) {
        const data = await res.json();
        return normalizeOpenDictionary(data);
      }
    } catch (e) { /* 忽略 */ }
    return null;
  }

  async function fetchDictionary(word) {
    const trimmed = word.trim();
    const lower = trimmed.toLowerCase();
    // 先按原大小写（保留专名/缩写），再回退小写
    const queries = trimmed === lower ? [trimmed] : [trimmed, lower];
    let merged = null;

    for (const q of queries) {
      const [free, open] = await Promise.all([fetchFreeDictionary(q), fetchOpenDictionary(q)]);
      merged = mergeDatasets(merged, free);
      merged = mergeDatasets(merged, open);
    }
    return (merged && merged.meanings.length) ? merged : null;
  }

  async function fetchRelated(word) {
    try {
      const res = await fetchWithTimeout(
        `https://api.datamuse.com/words?ml=${encodeURIComponent(word)}&max=12`);
      if (!res.ok) return [];
      const data = await res.json();
      return (Array.isArray(data) ? data : []).map(d => d.word).filter(Boolean);
    } catch { return []; }
  }

  async function translateText(text) {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|zh-CN`;
    const res = await fetchWithTimeout(url, 10000);
    const data = await res.json();
    const out = data && data.responseData && data.responseData.translatedText;
    if (!out || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE/i.test(out)) {
      throw new Error('quota');
    }
    return out;
  }

  /* ---------- 渲染结果 ---------- */
  function chipList(words, cls) {
    if (!words || !words.length) return '';
    const uniq = [...new Set(words)].slice(0, 12);
    return `<div class="rel-chips">${uniq.map(w =>
      `<button class="rel-chip ${cls || ''}" data-word="${escapeHtml(w)}">${escapeHtml(w)}</button>`).join('')}</div>`;
  }

  function renderResult(word, data) {
    state.currentWord = word;
    state.lastData = data;
    els.empty.hidden = true;
    els.status.hidden = true;
    els.result.hidden = false;

    const phonetics = (data.phonetics || []).filter(p => p.text || p.audio);
    const audio = phonetics.find(p => p.audio) || {};
    const phoneticHtml = phonetics.length ? `
      <div class="phonetics">
        ${phonetics.map(p => `
          <span class="phonetic">
            ${p.text ? `<span>${escapeHtml(p.text)}</span>` : ''}
            ${p.audio ? `<button class="speak-btn" data-audio="${escapeHtml(p.audio)}" aria-label="Play pronunciation" style="width:28px;height:28px">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>
            </button>` : ''}
          </span>`).join('')}
      </div>` : '';

    const originHtml = data.origin ? `
      <details class="word-origin">
        <summary>${escapeHtml(t('originToggle'))}</summary>
        <p>${escapeHtml(data.origin)}</p>
      </details>` : '';

    const meaningsHtml = data.meanings.map(m => {
      const defs = m.definitions;
      // 义项较多时：首条展开，其余折叠（缩写词与普通词统一处理）
      const FOLD_AFTER = 1;
      const primary = defs.slice(0, FOLD_AFTER);
      const extra = defs.slice(FOLD_AFTER);
      const renderDef = (d) => `
            <li class="def-item">
              <div class="def-text">${escapeHtml(d.definition)}</div>
              ${d.example ? `<div class="def-example">${escapeHtml(d.example)}</div>` : ''}
              ${(d.synonyms && d.synonyms.length) || (d.antonyms && d.antonyms.length) ? `
                <div class="rel-block">
                  ${d.synonyms && d.synonyms.length ? `<p class="rel-title">${escapeHtml(t('synonyms'))}</p>${chipList(d.synonyms, 'syn')}` : ''}
                  ${d.antonyms && d.antonyms.length ? `<p class="rel-title" style="margin-top:12px">${escapeHtml(t('antonyms'))}</p>${chipList(d.antonyms, 'ant')}` : ''}
                </div>` : ''}
            </li>`;
      const extraHtml = extra.length ? `
        <details class="more-defs">
          <summary>${escapeHtml(t('moreDefs').replace('{n}', extra.length))}</summary>
          <ol class="def-list">${extra.map(renderDef).join('')}</ol>
        </details>` : '';
      return `
      <article class="meaning">
        <div class="pos-head">
          <span class="pos">${escapeHtml(m.pos)}</span>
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
        ${topSyn.length ? `<p class="rel-title">${escapeHtml(t('synonyms'))}</p>${chipList(topSyn, 'syn')}` : ''}
        ${topAnt.length ? `<p class="rel-title" style="margin-top:14px">${escapeHtml(t('antonyms'))}</p>${chipList(topAnt, 'ant')}` : ''}
      </div>` : '';

    els.result.innerHTML = `
      <div class="word-head">
        <div class="word-title-row">
          <h1 class="word-title">${escapeHtml(data.word || word)}</h1>
          ${audio.audio ? `<button class="speak-btn" id="mainSpeak" data-audio="${escapeHtml(audio.audio)}" aria-label="Play">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>
          </button>` : ''}
        </div>
        ${phoneticHtml}
        ${originHtml}
        <div class="translate-row">
          <button class="btn-ghost" id="translateBtn">${escapeHtml(t('translate'))}</button>
          <span style="font-size:12px;color:var(--text-3)">${escapeHtml(t('sourceLabel'))}: ${escapeHtml(data.source)}</span>
        </div>
        <div class="translation" id="translationBox" hidden></div>
      </div>
      ${meaningsHtml}
      ${topRelHtml}
      <div class="related" id="relatedBox">
        <p class="rel-title">${escapeHtml(t('related'))}</p>
        <div id="relatedChips"><span style="color:var(--text-3);font-size:14px">…</span></div>
      </div>`;

    // 发音
    $$('[data-audio]', els.result).forEach(btn => {
      btn.addEventListener('click', () => playAudio(btn.dataset.audio, data.word || word, btn));
    });
    // 翻译
    $('#translateBtn').addEventListener('click', () => doTranslate(word, data));
    // 词条内 chip 点击
    $$('.rel-chip[data-word]', els.result).forEach(c => {
      c.addEventListener('click', () => search(c.dataset.word));
    });

    // 相关词（异步）
    fetchRelated(word).then(rel => {
      if (state.currentWord !== word) return; // 已切换到其他单词
      state.related = rel;
      const box = $('#relatedChips');
      if (!box) return;
      box.innerHTML = rel.length
        ? chipList(rel, '')
        : `<span style="color:var(--text-3);font-size:14px">${escapeHtml(t('relatedEmpty'))}</span>`;
      $$('.rel-chip[data-word]', box).forEach(c => c.addEventListener('click', () => search(c.dataset.word)));
    });
  }

  /* 播放单个 mp3，resolve(true) 成功播放，resolve(false) 失败 */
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

  /* 浏览器内置语音合成（最后兜底） */
  function speakTts(text) {
    try {
      if (!('speechSynthesis' in window)) return false;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
      return true;
    } catch { return false; }
  }

  async function playAudio(url, word, btn) {
    const speakWord = (word || '').trim();
    // 点击即给出“播放中”提示，避免看起来卡住
    const note = showSpeakPending(btn);
    const done = () => { if (note) note.remove(); };
    try {
      // 1) 主源（Free Dictionary / Open Dictionary 自带音频）
      if (url) {
        const ok = await playMp3(url);
        if (ok) return;
      }
      // 2) 降级：有道发音 mp3（美式 type=2）
      if (speakWord) {
        const youdao = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(speakWord)}&type=2`;
        const ok = await playMp3(youdao);
        if (ok) return;
        // 3) 再降级：浏览器语音合成
        if (speakTts(speakWord)) return;
      }
      // 全部失败：给可见提示
      done();
      flashSpeakFail(btn);
    } catch {
      done();
      flashSpeakFail(btn);
    }
  }

  /* 点击后即时显示“播放中…”提示，返回提示节点 */
  function showSpeakPending(btn) {
    if (!btn || !btn.parentNode) return null;
    const note = document.createElement('span');
    note.className = 'speak-pending';
    note.textContent = t('speaking');
    btn.parentNode.appendChild(note);
    btn.classList.add('is-speaking');
    const stop = () => {
      note.remove();
      btn.classList.remove('is-speaking');
    };
    setTimeout(stop, 6000);
    return { remove: stop };
  }

  function flashSpeakFail(btn) {
    const note = document.createElement('span');
    note.className = 'speak-fail';
    note.textContent = t('speakFail');
    if (btn && btn.parentNode) {
      btn.parentNode.appendChild(note);
      btn.classList.remove('is-speaking');
      setTimeout(() => note.remove(), 2600);
    } else {
      const box = $('#translationBox');
      if (box) { box.hidden = false; box.innerHTML = `<span style="color:var(--danger)">${escapeHtml(t('speakFail'))}</span>`; }
    }
  }

  async function doTranslate(word, data) {
    const btn = $('#translateBtn');
    const box = $('#translationBox');
    if (!btn || !box) return;
    btn.disabled = true;
    btn.textContent = t('translating');
    // 只翻译单词 + 前 3 条释义，控制长度
    const defs = [];
    data.meanings.forEach(m => m.definitions.slice(0, 2).forEach(d => defs.push(d.definition)));
    let text = `${word}. ${defs.slice(0, 3).join(' ')}`;
    if (text.length > 480) text = text.slice(0, 480);
    try {
      const zh = await translateText(text);
      box.hidden = false;
      box.innerHTML = `${escapeHtml(zh)}<span class="tr-note">${escapeHtml(t('translationNote'))}</span>`;
    } catch {
      box.hidden = false;
      box.innerHTML = `<span style="color:var(--danger)">${escapeHtml(t('translateFailed'))}</span>`;
    } finally {
      btn.disabled = false;
      btn.textContent = t('translate');
    }
  }

  /* ---------- 错误 / 未找到 ---------- */
  function renderNotFound(word) {
    els.empty.hidden = true;
    els.status.hidden = true;
    els.result.hidden = false;
    const sug = state.suggestions.length ? state.suggestions : [];
    els.result.innerHTML = `
      <div class="error-card">
        <h3>${escapeHtml(t('notFoundTitle'))}</h3>
        <p>${escapeHtml(t('notFoundText'))}</p>
        ${sug.length ? `<div class="rel-chips" style="margin-bottom:18px">${sug.slice(0, 8).map(s =>
          `<button class="rel-chip" data-word="${escapeHtml(s.word)}">${escapeHtml(s.word)}</button>`).join('')}</div>` : ''}
        <div class="error-actions">
          <a class="btn-primary" href="https://en.wiktionary.org/wiki/${encodeURIComponent(word)}" target="_blank" rel="noopener">${escapeHtml(t('wiktionary'))}</a>
          <button class="btn-secondary" id="retryBtn">${escapeHtml(t('retry'))}</button>
        </div>
      </div>`;
    $$('.rel-chip[data-word]', els.result).forEach(c => c.addEventListener('click', () => search(c.dataset.word)));
    $('#retryBtn').addEventListener('click', () => search(word));
  }

  function renderNetworkError() {
    els.empty.hidden = true;
    els.status.hidden = true;
    els.result.hidden = false;
    els.result.innerHTML = `
      <div class="error-card">
        <h3>${escapeHtml(t('networkTitle'))}</h3>
        <p>${escapeHtml(t('networkText'))}</p>
        <div class="error-actions">
          <button class="btn-primary" id="retryBtn">${escapeHtml(t('retry'))}</button>
        </div>
      </div>`;
    $('#retryBtn').addEventListener('click', () => search(els.input.value));
  }

  function renderLoading() {
    els.empty.hidden = true;
    els.result.hidden = true;
    els.status.hidden = false;
    els.status.innerHTML = `
      <div class="spinner"></div>
      <div class="status-text">${escapeHtml(t('loading'))}</div>
      <div style="color:var(--text-3);font-size:13px;margin-top:4px">${escapeHtml(t('loadingSub'))}</div>`;
  }

  /* ---------- 搜索主流程 ---------- */
  async function search(raw) {
    const word = (raw || '').trim();
    if (!word) return;
    els.input.value = word;
    els.clearBtn.hidden = false;
    state.suppressSuggest = true;
    els.hero.classList.add('compact');
    hideSuggestions();
    const reqId = ++state.reqId;
    renderLoading();
    const data = await fetchDictionary(word);
    if (reqId !== state.reqId) return; // 已被新请求取代
    if (data) {
      pushHistory(data.word || word);
      renderResult(data.word || word, data);
    } else {
      // 拉取建议用于纠错
      const sug = await fetchSuggestions(word);
      if (reqId !== state.reqId) return;
      state.suggestions = sug;
      renderNotFound(word);
    }
  }

  /* ---------- 输入交互 ---------- */
  const onInput = debounce(async () => {
    if (state.suppressSuggest) return; // 已提交搜索，等待用户再次输入
    const q = els.input.value.trim();
    els.clearBtn.hidden = !q;
    if (!q) { hideSuggestions(); return; }
    const list = await fetchSuggestions(q);
    if (!state.suppressSuggest && els.input.value.trim() === q) renderSuggestions(list);
  }, 220);

  function onKeydown(e) {
    const open = !els.suggestions.hidden && state.suggestions.length;
    if (e.key === 'ArrowDown' && open) {
      e.preventDefault();
      const next = state.activeIndex < 0 ? 0 : Math.min(state.activeIndex + 1, state.suggestions.length - 1);
      setActive(next);
    } else if (e.key === 'ArrowUp' && open) {
      e.preventDefault();
      const prev = state.activeIndex <= 0 ? state.suggestions.length - 1 : state.activeIndex - 1;
      setActive(prev);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && state.activeIndex >= 0) search(state.suggestions[state.activeIndex].word);
      else search(els.input.value);
    } else if (e.key === 'Escape') {
      hideSuggestions();
    }
  }

  /* ---------- 事件绑定 ---------- */
  function bind() {
    els.input.addEventListener('input', () => {
      state.suppressSuggest = false; // 用户重新输入，恢复建议
      onInput();
    });
    els.input.addEventListener('keydown', onKeydown);
    els.input.addEventListener('focus', () => {
      if (els.input.value.trim()) onInput();
    });
    els.clearBtn.addEventListener('click', () => {
      els.input.value = '';
      els.clearBtn.hidden = true;
      hideSuggestions();
      els.input.focus();
    });
    els.suggestions.addEventListener('mousedown', (e) => {
      const li = e.target.closest('li[data-word]');
      if (li) { e.preventDefault(); search(li.dataset.word); }
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) hideSuggestions();
    });

    els.langZh.addEventListener('click', () => { store.lang = 'zh'; applyLang(); });
    els.langEn.addEventListener('click', () => { store.lang = 'en'; applyLang(); });
    els.themeToggle.addEventListener('click', toggleTheme);

    els.aboutBtn.addEventListener('click', () => els.dialog.showModal());
    els.footerAbout.addEventListener('click', (e) => { e.preventDefault(); els.dialog.showModal(); });
    els.aboutClose.addEventListener('click', () => els.dialog.close());
    els.dialog.addEventListener('click', (e) => { if (e.target === els.dialog) els.dialog.close(); });

    els.clearHistory.addEventListener('click', () => {
      store.history = [];
      renderHistory();
    });

    // 历史 / 快捷词 / 空状态点击（事件委托）
    document.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip[data-word]');
      if (chip && !chip.closest('#result')) search(chip.dataset.word);
    });

    els.brandLink.addEventListener('click', (e) => {
      e.preventDefault();
      els.input.value = '';
      els.clearBtn.hidden = true;
      els.result.hidden = true;
      els.status.hidden = true;
      els.empty.hidden = false;
      els.hero.classList.remove('compact');
      state.suppressSuggest = false;
      hideSuggestions();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------- 初始化 ---------- */
  applyTheme();
  applyLang();
  bind();
})();