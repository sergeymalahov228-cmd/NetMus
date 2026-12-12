const ARCHIVE_API = 'https://archive.org';
const OPENVERSE_API = 'https://api.openverse.org';
const CCMIXTER_API = 'https://ccmixter.org/api/query';

const RADIO_STATIONS = [
  { id: 'groovesalad', name: 'Groove Salad', genre: 'Ambient / Chill', url: 'https://ice1.somafm.com/groovesalad-128-mp3', from: '#7c3aed', to: '#4f46e5' },
  { id: 'dronezone', name: 'Drone Zone', genre: 'Ambient Space', url: 'https://ice1.somafm.com/dronezone-128-mp3', from: '#6d28d9', to: '#1e3a8a' },
  { id: 'indiepop', name: 'Indie Pop Rocks!', genre: 'Indie Pop', url: 'https://ice1.somafm.com/indiepop-128-mp3', from: '#a855f7', to: '#db2777' },
  { id: 'beatblender', name: 'Beat Blender', genre: 'Deep House', url: 'https://ice1.somafm.com/beatblender-128-mp3', from: '#9333ea', to: '#7c3aed' },
  { id: 'lush', name: 'Lush', genre: 'Vocal Chill', url: 'https://ice1.somafm.com/lush-128-mp3', from: '#c026d3', to: '#7c3aed' },
  { id: 'fluid', name: 'Fluid', genre: 'Instrumental Hip Hop', url: 'https://ice1.somafm.com/fluid-128-mp3', from: '#8b5cf6', to: '#2563eb' },
  { id: 'seventies', name: 'Seventies', genre: '70s Classic Rock', url: 'https://ice1.somafm.com/seventies-128-mp3', from: '#d946ef', to: '#9333ea' },
  { id: 'u80s', name: 'Underground 80s', genre: '80s Synth Pop', url: 'https://ice1.somafm.com/u80s-128-mp3', from: '#7c3aed', to: '#c026d3' }
];
const PAGE_SIZE_ARCHIVE = 24;
const PAGE_SIZE_OPENVERSE = 20;

const COLLECTIONS = [
  { id: 'etree', name: 'Live Music Archive', icon: '🎤' },
  { id: 'netlabels', name: 'Netlabels (CC)', icon: '🎧' },
  { id: 'musopen', name: 'Классика (Musopen)', icon: '🎻' },
  { id: 'georgeblood', name: '78 rpm и валики', icon: '📻' }
];

const OPENVERSE_SECTIONS = {
  music: { name: 'Музыка (Openverse, CC)', icon: '🎵', category: 'music' },
  sounds: { name: 'Звуки и эффекты (Openverse, CC)', icon: '🔊', category: 'sound_effect' }
};

const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="#242836"/><text x="80" y="96" font-size="52" text-anchor="middle" fill="#9aa0b4">\u266A</text></svg>'
);

const els = {
  nav: document.getElementById('nav'),
  content: document.getElementById('content'),
  searchInput: document.getElementById('search-input'),
  statusDot: document.getElementById('status-dot'),
  statusText: document.getElementById('status-text'),
  audio: document.getElementById('audio'),
  playerCover: document.getElementById('player-cover'),
  playerTitle: document.getElementById('player-title'),
  playerArtist: document.getElementById('player-artist'),
  favCurrent: document.getElementById('fav-current'),
  btnPlay: document.getElementById('btn-play'),
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  seek: document.getElementById('seek'),
  timeCur: document.getElementById('time-cur'),
  timeTotal: document.getElementById('time-total'),
  volume: document.getElementById('volume'),
  btnExpand: document.getElementById('btn-expand')
};

const np = {
  overlay: document.getElementById('np'),
  close: document.getElementById('np-close'),
  fav: document.getElementById('np-fav'),
  cover: document.getElementById('np-cover'),
  title: document.getElementById('np-title'),
  artist: document.getElementById('np-artist'),
  tabLyrics: document.getElementById('np-tab-lyrics'),
  tabQueue: document.getElementById('np-tab-queue'),
  content: document.getElementById('np-content'),
  seek: document.getElementById('np-seek'),
  timeCur: document.getElementById('np-time-cur'),
  timeTotal: document.getElementById('np-time-total'),
  play: document.getElementById('np-play'),
  prev: document.getElementById('np-prev'),
  next: document.getElementById('np-next'),
  repeat: document.getElementById('np-repeat'),
  shuffle: document.getElementById('np-shuffle')
};

const state = {
  view: { type: 'home' },
  queue: [],
  queueIndex: -1,
  queueLabel: '',
  isPlaying: false,
  favorites: loadFavorites(),
  searchSeq: 0,
  repeat: 'off',
  shuffle: false,
  npTab: 'lyrics',
  npSynced: null,
  npLine: -1
};

const lyricsCache = new Map();

function loadFavorites() {
  try {
    return JSON.parse(localStorage.getItem('netmus.favorites')) || [];
  } catch {
    return [];
  }
}

function saveFavorites() {
  localStorage.setItem('netmus.favorites', JSON.stringify(state.favorites));
}

function isFavorite(identifier) {
  return state.favorites.some(f => f.identifier === identifier);
}

function setStatus(text, kind) {
  els.statusText.textContent = text;
  els.statusDot.className = 'status-dot' + (kind ? ' ' + kind : '');
}

function fmtTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function first(value, fallback) {
  if (Array.isArray(value)) return value[0] || fallback || '';
  return value || fallback || '';
}

function coverUrl(identifier) {
  return ARCHIVE_API + '/services/img/' + encodeURIComponent(identifier);
}

function fileUrl(identifier, name) {
  return ARCHIVE_API + '/download/' + encodeURIComponent(identifier) + '/' + name.split('/').map(encodeURIComponent).join('/');
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function archiveSearch(query, collection, page) {
  const clauses = ['mediatype:(audio)'];
  if (collection) clauses.push('collection:(' + collection + ')');
  if (query) clauses.push('(' + query + ')');
  const params = new URLSearchParams();
  params.set('q', clauses.join(' AND '));
  ['identifier', 'title', 'creator', 'downloads'].forEach(f => params.append('fl[]', f));
  params.append('sort[]', 'downloads desc');
  params.set('rows', String(PAGE_SIZE_ARCHIVE));
  params.set('page', String(page));
  params.set('output', 'json');
  const data = await fetchJson(ARCHIVE_API + '/advancedsearch.php?' + params.toString());
  const docs = (data.response && data.response.docs) || [];
  const items = docs
    .filter(d => d.identifier && d.title)
    .map(d => ({
      source: 'archive',
      identifier: d.identifier,
      title: first(d.title, 'Без названия'),
      creator: first(d.creator, 'Неизвестный исполнитель')
    }));
  return { items, hasMore: docs.length >= PAGE_SIZE_ARCHIVE, type: 'albums' };
}

async function openverseSearch(query, category, page) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (category) params.set('category', category);
  params.set('page', String(page));
  params.set('page_size', String(PAGE_SIZE_OPENVERSE));
  const data = await fetchJson(OPENVERSE_API + '/v1/audio/?' + params.toString());
  const results = data.results || [];
  const items = results
    .filter(r => r.url)
    .map(r => ({
      source: 'openverse',
      identifier: r.id,
      title: r.title || 'Без названия',
      creator: r.creator || r.provider || 'Неизвестный автор',
      url: r.url,
      duration: r.duration ? fmtTime(r.duration / 1000) : '',
      cover: r.thumbnail || '',
      album: (r.audio_set && r.audio_set.title) || 'Openverse (CC)'
    }));
  const hasMore = typeof data.page_count === 'number' ? page < data.page_count : results.length >= PAGE_SIZE_OPENVERSE;
  return { items, hasMore, type: 'tracks' };
}

async function ccmixterSearch(query, limit) {
  const params = new URLSearchParams();
  params.set('f', 'json');
  params.set('limit', String(limit || 30));
  if (query) params.set('search', query);
  const data = await fetchJson(CCMIXTER_API + '?' + params.toString());
  const items = (Array.isArray(data) ? data : [])
    .filter(u => u.files && u.files.length)
    .map(u => {
      const mp3 = u.files.find(f => /mp3/.test((f.file_format_info && f.file_format_info.mime_type) || '') || /\.mp3$/i.test(f.file_name || '')) || u.files[0];
      const dur = mp3.file_format_info && mp3.file_format_info.ps;
      return {
        source: 'ccmixter',
        identifier: String(u.upload_id),
        title: u.upload_name,
        creator: (u.upload_extra && u.upload_extra.featuring) || u.user_real_name || u.user_name || 'Неизвестный автор',
        url: mp3.download_url,
        duration: dur && /^\d+:\d+$/.test(dur) ? dur : '',
        cover: '',
        album: 'ccMixter (CC)'
      };
    })
    .filter(t => t.url);
  return { items, hasMore: false, type: 'tracks' };
}

async function archiveTrackSearch(query, collection, page) {
  const albumRes = await archiveSearch(query, collection, page);
  const metas = await Promise.all(albumRes.items.map(a =>
    fetchJson(ARCHIVE_API + '/metadata/' + encodeURIComponent(a.identifier))
      .then(m => ({ album: a, files: pickAudioFiles(m) }))
      .catch(() => null)
  ));
  const tracks = [];
  metas.forEach(res => {
    if (!res) return;
    res.files.slice(0, 10).forEach(t => {
      tracks.push({
        url: fileUrl(res.album.identifier, t.name),
        title: t.title,
        artist: res.album.creator,
        duration: t.length,
        cover: coverUrl(res.album.identifier),
        album: res.album.title,
        identifier: res.album.identifier
      });
    });
  });
  return { items: tracks, hasMore: albumRes.hasMore, type: 'tracks' };
}

function pickAudioFiles(metadata) {
  const files = metadata.files || [];
  return files
    .filter(f => /\.mp3$/i.test(f.name || ''))
    .map(f => ({
      name: f.name,
      title: f.title || f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '),
      length: f.length && !isNaN(parseFloat(f.length)) && !f.length.includes(':')
        ? fmtTime(parseFloat(f.length))
        : (f.length || '')
    }));
}

async function loadAlbumTracks(item) {
  if (item.source === 'openverse' || item.source === 'ccmixter') {
    return [{
      url: item.url,
      title: item.title,
      artist: item.creator,
      duration: item.duration || '',
      cover: item.cover || PLACEHOLDER,
      album: item.album,
      identifier: item.identifier
    }];
  }
  const metadata = await fetchJson(ARCHIVE_API + '/metadata/' + encodeURIComponent(item.identifier));
  const tracks = pickAudioFiles(metadata);
  if (!tracks.length) throw new Error('В этом альбоме нет MP3-дорожек');
  return tracks.map(t => ({
    url: fileUrl(item.identifier, t.name),
    title: t.title,
    artist: item.creator,
    duration: t.length,
    cover: coverUrl(item.identifier),
    album: item.title,
    identifier: item.identifier
  }));
}

function renderNav() {
  const items = [
    { key: 'home', icon: '🏠', label: 'Главная', action: () => showHome() },
    { key: 'favorites', icon: '❤️', label: 'Избранное', action: () => showFavorites() }
  ];
  els.nav.innerHTML = '';
  items.forEach(it => {
    const btn = document.createElement('button');
    btn.className = 'nav-item' + (state.view.type === it.key ? ' active' : '');
    btn.innerHTML = '<span>' + it.icon + '</span><span>' + it.label + '</span>';
    btn.addEventListener('click', it.action);
    els.nav.appendChild(btn);
  });
  COLLECTIONS.forEach(c => {
    const active = state.view.type === 'search' && state.view.kind === 'archive' && state.view.collectionId === c.id;
    const btn = document.createElement('button');
    btn.className = 'nav-item' + (active ? ' active' : '');
    btn.innerHTML = '<span>' + c.icon + '</span><span>' + c.name + '</span>';
    btn.addEventListener('click', () => showCollection(c));
    els.nav.appendChild(btn);
  });
  Object.keys(OPENVERSE_SECTIONS).forEach(key => {
    const section = OPENVERSE_SECTIONS[key];
    const active = state.view.type === 'search' && state.view.kind === 'openverse' && state.view.ovKind === key;
    const btn = document.createElement('button');
    btn.className = 'nav-item' + (active ? ' active' : '');
    btn.innerHTML = '<span>' + section.icon + '</span><span>' + section.name + '</span>';
    btn.addEventListener('click', () => showOpenverse(key));
    els.nav.appendChild(btn);
  });

  const ccmBtn = document.createElement('button');
  ccmBtn.className = 'nav-item' + (state.view.type === 'search' && state.view.kind === 'ccmixter' ? ' active' : '');
  ccmBtn.innerHTML = '<span>🌀</span><span>ccMixter (CC)</span>';
  ccmBtn.addEventListener('click', () => showCcmixter());
  els.nav.appendChild(ccmBtn);

  const radioBtn = document.createElement('button');
  radioBtn.className = 'nav-item' + (state.view.type === 'radio' ? ' active' : '');
  radioBtn.innerHTML = '<span>📻</span><span>Радио (SomaFM)</span>';
  radioBtn.addEventListener('click', () => showRadio());
  els.nav.appendChild(radioBtn);
}

function stationCover(st) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="' + st.from + '"/><stop offset="1" stop-color="' + st.to + '"/>' +
    '</linearGradient></defs>' +
    '<rect width="160" height="160" fill="url(#g)"/>' +
    '<text x="80" y="98" font-size="56" text-anchor="middle" fill="rgba(255,255,255,0.9)">\u266A</text></svg>'
  );
}

function showRadio() {
  state.view = { type: 'radio', queueLabel: 'Радио' };
  renderNav();
  els.content.innerHTML = '';
  setStatus('Готов', '');

  const title = document.createElement('h2');
  title.className = 'section-title';
  title.textContent = 'Радио (SomaFM)';
  els.content.appendChild(title);

  const sub = document.createElement('div');
  sub.className = 'empty';
  sub.style.padding = '0 0 18px';
  sub.style.textAlign = 'left';
  sub.textContent = 'Прямые эфиры независимого интернет-радио SomaFM. Нажмите на станцию, чтобы слушать.';
  els.content.appendChild(sub);

  const cards = document.createElement('div');
  cards.className = 'cards';
  RADIO_STATIONS.forEach(st => {
    const card = document.createElement('div');
    card.className = 'card';

    const img = document.createElement('img');
    img.className = 'card-cover';
    img.src = stationCover(st);
    img.alt = '';
    card.appendChild(img);

    const body = document.createElement('div');
    body.className = 'card-body';
    const t = document.createElement('div');
    t.className = 'card-title';
    t.textContent = st.name;
    const s = document.createElement('div');
    s.className = 'card-sub';
    s.textContent = st.genre + ' · LIVE';
    body.appendChild(t);
    body.appendChild(s);
    card.appendChild(body);

    card.addEventListener('click', () => playStation(st));
    cards.appendChild(card);
  });
  els.content.appendChild(cards);
}

function playStation(st) {
  state.queue = [{
    url: st.url,
    title: st.name,
    artist: 'SomaFM радио',
    duration: 'LIVE',
    cover: stationCover(st),
    album: st.genre,
    identifier: st.id
  }];
  state.queueLabel = 'Радио';
  state.view.queueLabel = 'Радио';
  playTrack(0);
}

function showCcmixter() {
  runSearchView({
    title: 'ccMixter — CC ремиксы',
    loader: page => ccmixterSearch('', 30),
    onOpen: openAlbum,
    viewExtras: { kind: 'ccmixter', query: '', queueLabel: 'ccMixter' }
  });
}

function runCcmixterSearch(query) {
  runSearchView({
    title: 'ccMixter — «' + query + '»',
    loader: page => ccmixterSearch(query, 30),
    onOpen: openAlbum,
    viewExtras: { kind: 'ccmixter', query, queueLabel: 'Поиск: «' + query + '»' }
  });
}

function makeCard(item, onOpen) {
  const card = document.createElement('div');
  card.className = 'card';

  const img = document.createElement('img');
  img.className = 'card-cover';
  img.loading = 'lazy';
  img.src = item.source === 'openverse' ? (item.cover || PLACEHOLDER) : coverUrl(item.identifier);
  img.alt = '';
  img.onerror = () => {
    img.onerror = null;
    img.src = PLACEHOLDER;
  };
  card.appendChild(img);

  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('div');
  title.className = 'card-title';
  title.textContent = item.title;
  body.appendChild(title);

  const sub = document.createElement('div');
  sub.className = 'card-sub';
  sub.textContent = item.source === 'openverse' ? item.creator + ' · трек' : item.creator;
  body.appendChild(sub);

  card.appendChild(body);
  card.addEventListener('click', () => onOpen(item));
  return card;
}

function renderCards(container, items, onOpen) {
  let cards = container.querySelector(':scope > .cards');
  if (!cards) {
    cards = document.createElement('div');
    cards.className = 'cards';
    container.appendChild(cards);
  }
  items.forEach(item => cards.appendChild(makeCard(item, onOpen)));
}

function renderEmpty(container, text) {
  const div = document.createElement('div');
  div.className = 'empty';
  div.textContent = text;
  container.appendChild(div);
}

function renderMoreButton(container) {
  const btn = document.createElement('button');
  btn.className = 'more-btn';
  btn.textContent = 'Загрузить ещё';
  btn.addEventListener('click', () => loadMore());
  container.appendChild(btn);
}

async function loadMore() {
  const view = state.view;
  if (!view.loadPage || view.loading || !view.hasMore || !view.listWrap) return;
  const btn = els.content.querySelector(':scope > .more-btn');
  view.loading = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Загрузка…';
  }
  setStatus('Загрузка…', 'busy');
  try {
    const nextPage = view.page + 1;
    const res = await view.loadPage(nextPage);
    if (state.view !== view) return;
    view.page = nextPage;
    view.hasMore = res.hasMore;
    view.renderFn(view.listWrap, res.items);
    if (!view.hasMore && btn) btn.remove();
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Загрузить ещё';
    }
    setStatus('Готов', '');
  } catch (e) {
    if (state.view === view) setStatus('Ошибка сети: ' + e.message, 'error');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Повторить загрузку';
    }
  } finally {
    view.loading = false;
  }
}

async function runSearchView({ title, loader, onOpen, viewExtras, titleExtras }) {
  const seq = ++state.searchSeq;
  state.view = Object.assign(
    { type: 'search', page: 1, hasMore: false, loading: false, seq, onOpen },
    viewExtras
  );
  renderNav();
  els.content.innerHTML = '';
  setStatus('Загрузка…', 'busy');

  const titleEl = document.createElement('h2');
  titleEl.className = 'section-title';
  titleEl.appendChild(document.createTextNode(title));
  if (titleExtras) titleExtras(titleEl);
  els.content.appendChild(titleEl);

  const listWrap = document.createElement('div');
  els.content.appendChild(listWrap);
  state.view.listWrap = listWrap;

  try {
    const res = await loader(1);
    if (seq !== state.searchSeq) return;
    state.view.hasMore = res.hasMore;
    state.view.loadPage = loader;
    state.view.renderFn = res.type === 'tracks'
      ? (container, items) => renderTrackList(container, items, { append: true, withSub: true })
      : (container, items) => renderCards(container, items, state.view.onOpen || openAlbum);
    if (res.type === 'tracks') {
      state.view.tracks = (state.view.tracks || []).concat(res.items);
    }
    if (!res.items.length) {
      renderEmpty(listWrap, 'Ничего не найдено. Попробуйте другой запрос.');
    } else {
      state.view.renderFn(listWrap, res.items);
    }
    if (res.hasMore) renderMoreButton(els.content);
    setStatus('Готов', '');
  } catch (e) {
    if (seq !== state.searchSeq) return;
    renderEmpty(listWrap, 'Ошибка сети: ' + e.message + '. Проверьте подключение к интернету.');
    setStatus('Ошибка сети', 'error');
  }
}

function runSearch(query, collection, mode) {
  const m = mode || (query ? 'tracks' : 'albums');
  const title = collection
    ? collection.name + (query ? ' — «' + query + '»' : '')
    : 'Результаты: «' + query + '»';
  runSearchView({
    title,
    loader: page => m === 'tracks'
      ? archiveTrackSearch(query, collection ? collection.id : null, page)
      : archiveSearch(query, collection ? collection.id : null, page),
    onOpen: openAlbum,
    viewExtras: {
      kind: 'archive',
      query,
      collectionId: collection ? collection.id : null,
      mode: m,
      queueLabel: 'Поиск: «' + query + '»'
    },
    titleExtras: titleEl => {
      const toggle = document.createElement('button');
      toggle.className = 'back';
      toggle.style.marginLeft = '10px';
      toggle.textContent = m === 'tracks' ? 'Показать альбомы' : 'Показать треки';
      toggle.addEventListener('click', () => runSearch(query, collection, m === 'tracks' ? 'albums' : 'tracks'));
      titleEl.appendChild(toggle);
    }
  });
}

function showOpenverse(kind) {
  const section = OPENVERSE_SECTIONS[kind];
  runSearchView({
    title: section.name,
    loader: page => openverseSearch('', section.category, page),
    onOpen: openAlbum,
    viewExtras: { kind: 'openverse', query: '', ovKind: kind, queueLabel: section.name }
  });
}

function runOpenverseSearch(query, kind) {
  const section = OPENVERSE_SECTIONS[kind];
  runSearchView({
    title: section.name + ' — «' + query + '»',
    loader: page => openverseSearch(query, section.category, page),
    onOpen: openAlbum,
    viewExtras: { kind: 'openverse', query, ovKind: kind, queueLabel: 'Поиск: «' + query + '»' }
  });
}

async function playPopular() {
  setStatus('Собираю популярные треки…', 'busy');
  try {
    const res = await archiveTrackSearch('', null, 1);
    if (!res.items.length) throw new Error('Ничего не нашлось');
    state.queue = res.items;
    state.queueLabel = 'Популярное';
    state.view.queueLabel = 'Популярное';
    playTrack(0);
    setStatus('Готов', '');
  } catch (e) {
    setStatus('Не удалось загрузить популярное: ' + e.message, 'error');
  }
}

async function showHome() {
  state.view = { type: 'home', queueLabel: 'Популярное' };
  renderNav();
  els.content.innerHTML = '';
  setStatus('Загрузка…', 'busy');

  const hero = document.createElement('div');
  hero.className = 'hero';
  const heroText = document.createElement('div');
  heroText.innerHTML =
    '<div class="hero-kicker">NetMus · бесплатная музыка</div>' +
    '<div class="hero-title">Слушать популярное</div>' +
    '<div class="hero-sub">Live Music Archive · Openverse · Creative Commons</div>';
  hero.appendChild(heroText);
  const heroBtn = document.createElement('button');
  heroBtn.className = 'hero-play';
  heroBtn.textContent = '▶';
  heroBtn.title = 'Слушать популярные треки';
  heroBtn.addEventListener('click', playPopular);
  hero.appendChild(heroBtn);
  els.content.appendChild(hero);

  const sections = [
    { title: 'Live Music Archive', loader: () => archiveSearch('', 'etree', 1) },
    { title: 'Netlabels (CC)', loader: () => archiveSearch('', 'netlabels', 1) },
    { title: OPENVERSE_SECTIONS.music.name, loader: () => openverseSearch('', OPENVERSE_SECTIONS.music.category, 1) }
  ];

  for (const s of sections) {
    const title = document.createElement('h2');
    title.className = 'section-title';
    title.textContent = s.title;
    els.content.appendChild(title);
    try {
      const { items } = await s.loader();
      if (items.length) {
        renderCards(els.content, items.slice(0, 12), openAlbum);
      } else {
        renderEmpty(els.content, 'Пусто');
      }
    } catch {
      renderEmpty(els.content, 'Не удалось загрузить раздел');
    }
  }
  setStatus('Готов', '');
}

function showCollection(collection) {
  runSearch('', collection);
}

function showFavorites() {
  state.view = { type: 'favorites' };
  renderNav();
  els.content.innerHTML = '';
  const title = document.createElement('h2');
  title.className = 'section-title';
  title.textContent = 'Избранное';
  els.content.appendChild(title);

  if (!state.favorites.length) {
    renderEmpty(els.content, 'Пока пусто. Нажимайте ☆ на альбомах, чтобы сохранить их здесь.');
    return;
  }
  renderCards(els.content, state.favorites, openAlbum);
}

async function openAlbum(item) {
  const isSingle = item.source === 'openverse';
  els.content.innerHTML = '';
  setStatus(isSingle ? 'Открываю трек…' : 'Загрузка треков…', 'busy');

  const title = document.createElement('h2');
  title.className = 'section-title';

  const back = document.createElement('button');
  back.className = 'back';
  back.textContent = '← Назад';
  back.addEventListener('click', () => {
    if (state.view.type === 'search') {
      if (state.view.kind === 'openverse') showOpenverse(state.view.ovKind);
      else if (state.view.kind === 'ccmixter') showCcmixter();
      else if (state.view.collectionId) showCollection(COLLECTIONS.find(c => c.id === state.view.collectionId));
      else runSearch(state.view.query || '', null);
    } else if (state.view.type === 'favorites') {
      showFavorites();
    } else {
      showHome();
    }
  });
  title.appendChild(back);
  title.appendChild(document.createTextNode(item.title));

  const sub = document.createElement('div');
  sub.className = 'empty';
  sub.style.padding = '0 0 16px';
  sub.style.textAlign = 'left';
  sub.textContent = isSingle
    ? item.creator + ' · ' + item.album
    : item.creator + ' · ' + item.identifier;

  const favBtn = document.createElement('button');
  favBtn.className = 'back';
  favBtn.style.marginLeft = '10px';
  favBtn.textContent = isFavorite(item.identifier) ? '★ В избранном' : '☆ В избранное';
  favBtn.addEventListener('click', () => {
    toggleFavorite(item);
    favBtn.textContent = isFavorite(item.identifier) ? '★ В избранном' : '☆ В избранное';
  });
  title.appendChild(favBtn);

  els.content.appendChild(title);
  els.content.appendChild(sub);

  const list = document.createElement('div');
  list.className = 'track-list';
  els.content.appendChild(list);

  try {
    const tracks = await loadAlbumTracks(item);
    state.view.albumQueue = tracks;
    state.view.queueLabel = item.title;
    state.queue = tracks;
    state.queueIndex = -1;
    state.queueLabel = item.title;
    renderTrackList(els.content, tracks, {});
    setStatus(tracks.length + ' трек(ов) · ' + item.title, '');
  } catch (e) {
    renderEmpty(els.content, 'Не удалось открыть: ' + e.message);
    setStatus('Ошибка', 'error');
  }
}

function renderTrackList(container, tracks, opts) {
  const o = opts || {};
  let list = container.querySelector(':scope > .track-list');
  if (!list) {
    list = document.createElement('div');
    list.className = 'track-list';
    container.appendChild(list);
  }
  if (!o.append) list.innerHTML = '';
  const offset = list.querySelectorAll('.track').length;
  const view = state.view;
  tracks.forEach((track, i) => {
    const idx = offset + i;
    const isActive = state.queueIndex === idx && state.queueLabel === view.queueLabel;
    const row = document.createElement('div');
    row.className = 'track' + (isActive ? ' playing' : '');

    const cover = document.createElement('img');
    cover.className = 'track-cover';
    cover.loading = 'lazy';
    cover.src = track.cover || PLACEHOLDER;
    cover.alt = '';
    cover.onerror = () => {
      cover.onerror = null;
      cover.src = PLACEHOLDER;
    };
    row.appendChild(cover);

    const num = document.createElement('span');
    num.className = 'track-num';
    num.textContent = String(idx + 1);
    row.appendChild(num);

    const meta = document.createElement('div');
    meta.className = 'track-meta';

    const name = document.createElement('span');
    name.className = 'track-name';
    name.textContent = track.title;
    meta.appendChild(name);

    if (o.withSub) {
      const sub = document.createElement('div');
      sub.className = 'track-sub';
      sub.textContent = track.artist + ' — ' + track.album;
      meta.appendChild(sub);
    }
    row.appendChild(meta);

    const dur = document.createElement('span');
    dur.className = 'track-dur';
    dur.textContent = track.duration || '';
    row.appendChild(dur);

    row.addEventListener('click', () => playRow(idx));
    list.appendChild(row);
  });
}

function playRow(index) {
  const view = state.view;
  if (view.albumQueue) {
    state.queue = view.albumQueue;
  } else if (view.tracks) {
    state.queue = view.tracks;
  }
  if (view.queueLabel) state.queueLabel = view.queueLabel;
  playTrack(index);
}

function playTrack(index) {
  if (!state.queue.length || index < 0 || index >= state.queue.length) return;
  state.queueIndex = index;
  const track = state.queue[index];

  els.audio.src = track.url;
  els.audio.loop = state.repeat === 'one';
  els.audio.play().catch(() => setStatus('Не удалось воспроизвести трек', 'error'));

  els.playerCover.src = track.cover;
  els.playerTitle.textContent = track.title;
  els.playerArtist.textContent = track.artist + ' — ' + track.album;
  updateFavCurrent();
  updateNowPlaying();
  if (state.queueLabel && els.content.querySelector(':scope > .track-list')) {
    renderTrackList(els.content, state.queue, {
      withSub: !!state.view.tracks && !state.view.albumQueue
    });
  }
}

function togglePlay() {
  if (!els.audio.src) {
    if (state.queue.length) playTrack(Math.max(state.queueIndex, 0));
    return;
  }
  if (els.audio.paused) {
    els.audio.play().catch(() => {});
  } else {
    els.audio.pause();
  }
}

function nextTrack() {
  const len = state.queue.length;
  if (!len) return;
  if (state.shuffle && len > 1) {
    let n;
    do { n = Math.floor(Math.random() * len); } while (n === state.queueIndex);
    playTrack(n);
    return;
  }
  if (state.queueIndex < len - 1) playTrack(state.queueIndex + 1);
  else if (state.repeat === 'all') playTrack(0);
}

function prevTrack() {
  if (state.queueIndex > 0) playTrack(state.queueIndex - 1);
}

function toggleFavorite(item) {
  const idx = state.favorites.findIndex(f => f.identifier === item.identifier);
  if (idx >= 0) state.favorites.splice(idx, 1);
  else state.favorites.push(item);
  saveFavorites();
}

function updateFavCurrent() {
  const current = state.queue[state.queueIndex];
  els.favCurrent.textContent = els.audio.src && current && isFavorite(current.identifier) ? '★' : '♡';
}

function favItemFor(track) {
  if (!track) return null;
  if (track.source === 'archive') {
    return { source: 'archive', identifier: track.identifier, title: track.album, creator: track.artist };
  }
  return track;
}

function updateNowPlaying() {
  if (np.overlay.classList.contains('hidden')) return;
  const track = state.queue[state.queueIndex];
  np.cover.src = track ? track.cover : PLACEHOLDER;
  np.title.textContent = track ? track.title : 'Ничего не играет';
  np.artist.textContent = track ? track.artist + ' — ' + track.album : '';
  np.fav.textContent = track && els.audio.src && isFavorite(track.identifier) ? '★' : '♡';
  setTab(state.npTab, true);
}

function openNowPlaying() {
  np.overlay.classList.remove('hidden');
  updateNowPlaying();
}

function closeNowPlaying() {
  np.overlay.classList.add('hidden');
}

function setTab(tab, force) {
  if (state.npTab === tab && !force) return;
  state.npTab = tab;
  np.tabLyrics.classList.toggle('active', tab === 'lyrics');
  np.tabQueue.classList.toggle('active', tab === 'queue');
  if (tab === 'lyrics') renderLyricsTab();
  else renderQueueTab();
}

function parseSynced(text) {
  const lines = [];
  String(text).split('\n').forEach(l => {
    const times = [...l.matchAll(/\[(\d+):(\d+)(?:\.(\d+))?\]/g)];
    if (!times.length) return;
    const content = l.replace(/\[[^\]]*\]/g, '').trim();
    times.forEach(m => {
      const t = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + (m[3] ? parseFloat('0.' + m[3]) : 0);
      lines.push({ t, text: content });
    });
  });
  lines.sort((a, b) => a.t - b.t);
  return lines;
}

function parseDur(str) {
  const m = /^(\d+):(\d+)$/.exec(str || '');
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : 0;
}

async function loadLyrics(track) {
  const key = track.identifier + '|' + track.title;
  if (lyricsCache.has(key)) return lyricsCache.get(key);
  const clean = track.title
    .replace(/^\d+[\s.\-_]+/, '')
    .replace(/\s*[\(\[][^[\)\]]*[\)\]]\s*/g, ' ')
    .trim();
  let res = null;
  try {
    const dur = isFinite(els.audio.duration) ? Math.round(els.audio.duration) : parseDur(track.duration);
    const params = new URLSearchParams({ artist_name: track.artist || '', track_name: clean });
    if (dur) params.set('duration', String(dur));
    let r = await fetch('https://lrclib.net/api/get?' + params.toString());
    if (r.ok) res = await r.json();
    if (!res || (!res.plainLyrics && !res.syncedLyrics)) {
      r = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(clean + ' ' + (track.artist || '')));
      if (r.ok) {
        const list = await r.json();
        if (list.length) res = list[0];
      }
    }
  } catch {
    res = null;
  }
  const out = res && (res.syncedLyrics || res.plainLyrics) ? res : null;
  lyricsCache.set(key, out);
  return out;
}

async function renderLyricsTab() {
  const track = state.queue[state.queueIndex];
  state.npSynced = null;
  state.npLine = -1;
  if (!track || track.source === 'radio') {
    np.content.innerHTML = '<div class="np-empty">Текст недоступен для этого потока</div>';
    return;
  }
  np.content.innerHTML = '<div class="np-empty">Загрузка текста…</div>';
  const res = await loadLyrics(track);
  if (np.overlay.classList.contains('hidden') || state.npTab !== 'lyrics') return;
  if (!res) {
    np.content.innerHTML = '<div class="np-empty">Текст песни не найден в открытой базе LRCLIB.<br>Для Internet Archive-концертов и CC-ремиксов текста часто нет.</div>';
    return;
  }
  if (res.syncedLyrics) {
    const lines = parseSynced(res.syncedLyrics);
    if (lines.length) {
      state.npSynced = lines;
      np.content.innerHTML = '';
      lines.forEach((ln, i) => {
        const d = document.createElement('div');
        d.className = 'np-lyric';
        d.dataset.i = String(i);
        d.textContent = ln.text || '♪';
        np.content.appendChild(d);
      });
      return;
    }
  }
  np.content.innerHTML = '';
  const pre = document.createElement('div');
  pre.className = 'np-lyric';
  pre.textContent = res.plainLyrics || '';
  np.content.appendChild(pre);
}

function highlightLyric() {
  const lines = state.npSynced;
  if (!lines || !lines.length) return;
  const t = els.audio.currentTime;
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].t <= t) idx = i;
    else break;
  }
  if (idx === state.npLine) return;
  state.npLine = idx;
  const nodes = np.content.querySelectorAll('.np-lyric');
  nodes.forEach(n => n.classList.toggle('active', Number(n.dataset.i) === idx));
  const active = np.content.querySelector('.np-lyric.active');
  if (active) active.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function renderQueueTab() {
  np.content.innerHTML = '';
  if (!state.queue.length) {
    np.content.innerHTML = '<div class="np-empty">Очередь пуста</div>';
    return;
  }
  state.queue.forEach((t, i) => {
    const row = document.createElement('div');
    row.className = 'np-queue-track' + (i === state.queueIndex ? ' playing' : '');

    const img = document.createElement('img');
    img.className = 'np-queue-cover';
    img.src = t.cover || PLACEHOLDER;
    img.alt = '';
    img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER; };
    row.appendChild(img);

    const meta = document.createElement('div');
    meta.className = 'track-meta';
    const name = document.createElement('div');
    name.className = 'np-queue-name';
    name.textContent = t.title;
    const sub = document.createElement('div');
    sub.className = 'np-queue-sub';
    sub.textContent = t.artist + ' — ' + t.album;
    meta.appendChild(name);
    meta.appendChild(sub);
    row.appendChild(meta);

    row.addEventListener('click', () => playTrack(i));
    np.content.appendChild(row);
  });
}

function cycleRepeat() {
  state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
  els.audio.loop = state.repeat === 'one';
  np.repeat.classList.toggle('on', state.repeat !== 'off');
  np.repeat.textContent = state.repeat === 'one' ? '🔂' : '🔁';
  np.repeat.title = state.repeat === 'off' ? 'Повтор выключен'
    : state.repeat === 'all' ? 'Повтор всей очереди' : 'Повтор одного трека';
}

function toggleShuffle() {
  state.shuffle = !state.shuffle;
  np.shuffle.classList.toggle('on', state.shuffle);
}

els.searchInput.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !els.searchInput.value.trim()) return;
  const query = els.searchInput.value.trim();
  const view = state.view;
  if (view.type === 'search' && view.kind === 'openverse') runOpenverseSearch(query, view.ovKind);
  else if (view.type === 'search' && view.kind === 'ccmixter') runCcmixterSearch(query);
  else runSearch(query, view.type === 'search' && view.kind === 'archive' && view.collectionId
    ? COLLECTIONS.find(c => c.id === view.collectionId)
    : null);
});

els.btnPlay.addEventListener('click', togglePlay);
els.btnNext.addEventListener('click', nextTrack);
els.btnPrev.addEventListener('click', prevTrack);

els.audio.addEventListener('play', () => {
  state.isPlaying = true;
  els.btnPlay.textContent = '⏸';
  np.play.textContent = '⏸';
});
els.audio.addEventListener('pause', () => {
  state.isPlaying = false;
  els.btnPlay.textContent = '▶';
  np.play.textContent = '▶';
});
els.audio.addEventListener('ended', nextTrack);
els.audio.addEventListener('timeupdate', () => {
  if (els.audio.duration) {
    els.seek.value = Math.round((els.audio.currentTime / els.audio.duration) * 1000);
    np.seek.value = els.seek.value;
  }
  els.timeCur.textContent = fmtTime(els.audio.currentTime);
  np.timeCur.textContent = fmtTime(els.audio.currentTime);
  if (!np.overlay.classList.contains('hidden') && state.npTab === 'lyrics' && state.npSynced) {
    highlightLyric();
  }
});
els.audio.addEventListener('loadedmetadata', () => {
  els.timeTotal.textContent = isFinite(els.audio.duration) ? fmtTime(els.audio.duration) : 'LIVE';
  els.timeCur.textContent = isFinite(els.audio.duration) ? els.timeCur.textContent : 'LIVE';
  np.timeTotal.textContent = els.timeTotal.textContent;
});

els.seek.addEventListener('input', () => {
  if (els.audio.duration) {
    els.audio.currentTime = (els.seek.value / 1000) * els.audio.duration;
  }
});

els.volume.addEventListener('input', () => {
  els.audio.volume = els.volume.value / 100;
});
els.audio.volume = 0.8;

els.content.addEventListener('scroll', () => {
  const view = state.view;
  if (!view.loadPage || view.loading || !view.hasMore) return;
  if (els.content.scrollHeight <= els.content.clientHeight + 100) return;
  if (els.content.scrollTop + els.content.clientHeight >= els.content.scrollHeight - 500) {
    loadMore();
  }
});

document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.code === 'ArrowRight' && e.altKey) {
    nextTrack();
  } else if (e.code === 'ArrowLeft' && e.altKey) {
    prevTrack();
  } else if (e.code === 'Escape' && !np.overlay.classList.contains('hidden')) {
    closeNowPlaying();
  }
});

els.btnExpand.addEventListener('click', openNowPlaying);
els.playerCover.addEventListener('click', openNowPlaying);
els.playerTitle.addEventListener('click', openNowPlaying);
els.playerArtist.addEventListener('click', openNowPlaying);
els.favCurrent.addEventListener('click', e => e.stopPropagation());

np.close.addEventListener('click', closeNowPlaying);
np.tabLyrics.addEventListener('click', () => setTab('lyrics'));
np.tabQueue.addEventListener('click', () => setTab('queue'));
np.play.addEventListener('click', togglePlay);
np.prev.addEventListener('click', prevTrack);
np.next.addEventListener('click', nextTrack);
np.repeat.addEventListener('click', cycleRepeat);
np.shuffle.addEventListener('click', toggleShuffle);
np.seek.addEventListener('input', () => {
  if (els.audio.duration) {
    els.audio.currentTime = (np.seek.value / 1000) * els.audio.duration;
  }
});
np.fav.addEventListener('click', () => {
  const track = state.queue[state.queueIndex];
  const item = favItemFor(track);
  if (!item || !els.audio.src) return;
  toggleFavorite(item);
  np.fav.textContent = isFavorite(item.identifier) ? '★' : '♡';
  updateFavCurrent();
});

renderNav();
showHome();
