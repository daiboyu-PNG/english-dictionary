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

  const GEO_KEYWORDS = ['country', 'republic', 'kingdom', 'state of', 'nation', 'capital', 'city', 'river', 'mountain', 'official name', 'east asia', 'continent'];
  const ODD_PATTERNS = [/\(in combination\)/i, /slaphappy|trigger-happy/i, /compound/i, /derogatory/i, /archaic/i, /obsolete/i, /slang/i];
  function senseScore(def) {
    const d = (def || '').toLowerCase();
    let s = 0;
    GEO_KEYWORDS.forEach(k => { if (d.includes(k)) s += 2; });
    ODD_PATTERNS.forEach(p => { if (p.test(def || '')) s -= 1; });
    return -s;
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
      word: a.word || b.word,
      phonetics: a.phonetics.length ? a.phonetics : b.phonetics,
      origin: a.origin || b.origin,
      meanings, synonyms: syn, antonyms: ant, source: sources.join(' + ')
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
          definition: d.definition || '', example: d.example || '',
          synonyms: (d.synonyms || []).concat(rel.synonyms),
          antonyms: (d.antonyms || []).concat(rel.antonyms)
        };
      })
    })).filter(m => m.definitions.length);
    const topSyn = new Set(); const topAnt = new Set();
    (entry.meanings || []).forEach(m => { (m.synonyms || []).forEach(w => topSyn.add(w)); (m.antonyms || []).forEach(w => topAnt.add(w)); });
    return { word: entry.word || '', phonetics, origin: entry.origin || '', meanings, synonyms: [...topSyn], antonyms: [...topAnt], source: 'Free Dictionary API' };
  }

  function normalizeOpenDictionary(data) {
    const entry = (data.entries && data.entries[0]) || data;
    if (!entry) return null;
    const phonetics = (entry.pronunciations || []).filter(p => p.ipa).map(p => ({ text: p.ipa, audio: '' }));
    const audio = (entry.audio || []).find(a => a.mp3Url);
    if (audio) phonetics.forEach(p => { if (!p.audio) p.audio = normalizeUrl(audio.mp3Url); });
    const meanings = (entry.partsOfSpeech || []).map(pos => {
      const defs = (pos.senses || []).map(s => {
        const rel = extractRelations(s.relations);
        const ex = (s.examples || []).map(e => e.text).filter(Boolean)[0] || '';
        return { definition: s.definition || '', example: ex, synonyms: rel.synonyms, antonyms: rel.antonyms };
      }).filter(d => d.definition);
      return { pos: pos.partOfSpeech || '', definitions: defs };
    }).filter(m => m.definitions.length);
    return { word: entry.word || '', phonetics, origin: entry.etymology || '', meanings, synonyms: [], antonyms: [], source: 'Open Dictionary' };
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
    return (merged && merged.meanings.length) ? merged : null;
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
