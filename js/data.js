/* 数据层：词典归一化、在线建议、相关词、翻译。挂载 window.LEXI_DATA */
(function () {
  'use strict';

  const normalizeUrl = (u) => (!u ? '' : u.startsWith('//') ? 'https:' + u : u);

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

  const SOVEREIGN_WORDS = ['country', 'republic', 'kingdom', 'nation', 'empire', 'continent', 'state of', 'official name'];
  const GEO_KEYWORDS = ['capital', 'city', 'region', 'civilization', 'province', 'island', 'peninsula', 'desert', 'ocean', 'sea', 'district', 'prefecture', 'valley', 'coast', 'town', 'river', 'mountain', 'east asia'];
  const ODD_PATTERNS = [/\(in combination\)/i, /slaphappy|trigger-happy/i, /compound/i, /derogatory/i, /archaic/i, /obsolete/i, /slang/i];
  function senseScore(def) {
    const d = (def || '').toLowerCase();
    let s = 0;
    SOVEREIGN_WORDS.forEach(k => { if (d.includes(k)) s += 3; });
    GEO_KEYWORDS.forEach(k => { if (d.includes(k)) s += 1; });
    ODD_PATTERNS.forEach(p => { if (p.test(def || '')) s -= 1; });
    return -s;
  }

  function pickWord(words) {
    const list = words.filter(Boolean);
    return list.find(w => /^[A-Z]/.test(w)) || list[0] || '';
  }

  /* 高频专有名词 / 缩写本地兜底：在线词典常缺常用义或收录冷门义，这里前置最常用义。 */
  const LOCAL_GLOSSARY = {
    'prc': { word: 'PRC', phonetics: [], origin: '', synonyms: ['China'], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: "Initialism of People's Republic of China.", example: '' }] }] },
    'usa': { word: 'USA', phonetics: [], origin: '', synonyms: ['United States'], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: 'Initialism of United States of America.', example: '' }] }] },
    'us': { word: 'US', phonetics: [], origin: '', synonyms: ['United States'], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: 'Initialism of United States.', example: '' }] }] },
    'uk': { word: 'UK', phonetics: [], origin: '', synonyms: ['Britain'], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: 'Initialism of United Kingdom.', example: '' }] }] },
    'un': { word: 'UN', phonetics: [], origin: '', synonyms: [], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: 'Initialism of United Nations.', example: '' }] }] },
    'eu': { word: 'EU', phonetics: [], origin: '', synonyms: [], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: 'Initialism of European Union.', example: '' }] }] },
    'nato': { word: 'NATO', phonetics: [], origin: '', synonyms: [], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: 'Acronym of North Atlantic Treaty Organization.', example: '' }] }] },
    'who': { word: 'WHO', phonetics: [], origin: '', synonyms: [], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: 'Initialism of World Health Organization.', example: '' }] }] },
    'wto': { word: 'WTO', phonetics: [], origin: '', synonyms: [], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'proper noun', definitions: [{ definition: 'Initialism of World Trade Organization.', example: '' }] }] },
    'gdp': { word: 'GDP', phonetics: [], origin: '', synonyms: [], antonyms: [], source: '本地词表',
      meanings: [{ pos: 'noun', definitions: [{ definition: 'Acronym of gross domestic product: the total value of goods and services produced by a country in a year.', example: '' }] }] } 
  };

  function mergeLocal(merged, local) {
    if (!local) return merged;
    if (!merged) return local;
    const byPos = new Map();
    const push = (m) => {
      const k = (m.pos || '').toLowerCase();
      if (!byPos.has(k)) byPos.set(k, { pos: m.pos, definitions: [] });
      const slot = byPos.get(k);
      const seen = new Set(slot.definitions.map(d => d.definition));
      m.definitions.forEach(d => { if (d.definition && !seen.has(d.definition)) { slot.definitions.push(d); seen.add(d.definition); } });
    };
    push(local.meanings[0]);
    merged.meanings.forEach(push);
    const meanings = [...byPos.values()]
      .map(m => ({ pos: m.pos, definitions: m.definitions.slice().sort((x, y) => senseScore(x.definition) - senseScore(y.definition)) }))
      .filter(m => m.definitions.length)
      .sort((x, y) => posRank(x.pos) - posRank(y.pos));
    return {
      word: pickWord([local.word, merged.word]),
      phonetics: merged.phonetics.length ? merged.phonetics : local.phonetics,
      origin: merged.origin || local.origin,
      meanings,
      synonyms: [...new Set([...(local.synonyms || []), ...(merged.synonyms || [])])],
      antonyms: [...new Set([...(local.antonyms || []), ...(merged.antonyms || [])])],
      source: [local.source, merged.source].filter(Boolean).join(' + ')
    };
  }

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
        definitions: m.definitions.slice().sort((x, y) => senseScore(x.definition) - senseScore(y.definition))
      }))
      .filter(m => m.definitions.length)
      .sort((x, y) => posRank(x.pos) - posRank(y.pos));
    const syn = [...new Set([...(a.synonyms || []), ...(b.synonyms || [])])];
    const ant = [...new Set([...(a.antonyms || []), ...(b.antonyms || [])])];
    const sources = [...new Set([a.source, b.source].filter(Boolean))];
    return {
      word: pickWord([a.word, b.word]),
      phonetics: a.phonetics.length ? a.phonetics : b.phonetics,
      origin: a.origin || b.origin,
      meanings, synonyms: syn, antonyms: ant, source: sources.join(' + ')
    };
  }

  function normalizeFreeDictionary(data) {
    const entries = Array.isArray(data) ? data : (data ? [data] : []);
    if (!entries.length) return null;
    let phonetics = [];
    let origin = '';
    const meanings = [];
    const topSyn = new Set(); const topAnt = new Set();
    const pickedWords = [];
    entries.forEach(entry => {
      if (entry.word) pickedWords.push(entry.word);
      (entry.phonetics || [])
        .filter(p => p.text || p.audio)
        .forEach(p => {
          const ph = { text: p.text || '', audio: normalizeUrl(p.audio || '') };
          if (!phonetics.some(x => x.text === ph.text)) phonetics.push(ph);
        });
      if (entry.phonetic && !phonetics.some(p => p.text)) phonetics.unshift({ text: entry.phonetic, audio: '' });
      if (!origin && entry.origin) origin = entry.origin;
      (entry.meanings || []).forEach(m => {
        const defs = (m.definitions || []).map(d => {
          const rel = extractRelations(d);
          return {
            definition: d.definition || '', example: d.example || '',
            synonyms: (d.synonyms || []).concat(rel.synonyms),
            antonyms: (d.antonyms || []).concat(rel.antonyms)
          };
        });
        if (defs.length) meanings.push({ pos: m.partOfSpeech || '', definitions: defs });
        (m.synonyms || []).forEach(w => topSyn.add(w));
        (m.antonyms || []).forEach(w => topAnt.add(w));
      });
    });
    const capitalized = pickedWords.find(w => /^[A-Z]/.test(w));
    return { word: capitalized || pickedWords[0] || '', phonetics, origin, meanings, synonyms: [...topSyn], antonyms: [...topAnt], source: 'Free Dictionary API' };
  }

  function normalizeOpenDictionary(data) {
    const entries = Array.isArray(data.entries) ? data.entries : (data ? [data] : []);
    if (!entries.length) return null;
    let phonetics = [];
    let audio = '';
    let origin = '';
    const meanings = [];
    const pickedWords = [];
    entries.forEach(entry => {
      if (entry.word) pickedWords.push(entry.word);
      (entry.pronunciations || []).filter(p => p.ipa).forEach(p => {
        if (!phonetics.some(x => x.text === p.ipa)) phonetics.push({ text: p.ipa, audio: '' });
      });
      const au = (entry.audio || []).find(a => a.mp3Url);
      if (au && !audio) audio = normalizeUrl(au.mp3Url);
      if (!origin && entry.etymology) origin = entry.etymology;
      (entry.partsOfSpeech || []).forEach(pos => {
        const defs = (pos.senses || []).map(s => {
          const rel = extractRelations(s.relations);
          const ex = (s.examples || []).map(e => e.text).filter(Boolean)[0] || '';
          return { definition: s.definition || '', example: ex, synonyms: rel.synonyms, antonyms: rel.antonyms };
        }).filter(d => d.definition);
        if (defs.length) meanings.push({ pos: pos.partOfSpeech || '', definitions: defs });
      });
    });
    if (audio) phonetics.forEach(p => { if (!p.audio) p.audio = audio; });
    // 优先保留首字母大写的词条词形（如 China），避免标题被小写瓷器义覆盖
    const capitalized = pickedWords.find(w => /^[A-Z]/.test(w));
    return { word: capitalized || pickedWords[0] || '', phonetics, origin, meanings, synonyms: [], antonyms: [], source: 'Open Dictionary' };
  }

  async function fetchFreeDictionary(word) {
    try {
      const res = await fetchWithTimeout(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
      if (res.ok) return normalizeFreeDictionary(await res.json());
    } catch (e) { }
    return null;
  }
  async function fetchOpenDictionary(word) {
    try {
      const res = await fetchWithTimeout(`https://api.opendictionary.dev/api/v3/entries/en/${encodeURIComponent(word)}`);
      if (res.ok) return normalizeOpenDictionary(await res.json());
    } catch (e) { }
    return null;
  }
  async function fetchDictionary(word) {
    const trimmed = word.trim();
    const lower = trimmed.toLowerCase();
    const queries = trimmed === lower ? [trimmed] : [trimmed, lower];
    let merged = null;
    for (const q of queries) {
      const [free, open] = await Promise.all([fetchFreeDictionary(q), fetchOpenDictionary(q)]);
      merged = mergeDatasets(merged, free);
      merged = mergeDatasets(merged, open);
    }
    const result = mergeLocal(merged, LOCAL_GLOSSARY[lower]);
    return (result && result.meanings.length) ? result : null;
  }

  async function fetchRelated(word) {
    try {
      const res = await fetchWithTimeout(`https://api.datamuse.com/words?ml=${encodeURIComponent(word)}&max=12`);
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
    if (!out || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE/i.test(out)) throw new Error('quota');
    return out;
  }

  async function fetchSuggestions(q, lang) {
    const key = localStorage.getItem('lexi.datamuseKey') || window.DATAMUSE_KEY || '';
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
      const lower = q.toLowerCase();
      const words = window.LEXI_WORDS || [];
      return words.filter(w => w.startsWith(lower)).slice(0, 8)
        .map(w => ({ word: w, meta: lang === 'zh' ? '常用词' : 'common' }));
    }
  }

  window.LEXI_DATA = { fetchDictionary, fetchRelated, translateText, fetchSuggestions };
})();
