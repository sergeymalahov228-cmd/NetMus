const API = 'https://archive.org';

const COLLECTIONS = [
  { id: 'etree', name: 'Live Music Archive', icon: '🎤' },
  { id: 'netlabels', name: 'Netlabels (CC)', icon: '🎧' },
  { id: 'musopen', name: 'Классика (Musopen)', icon: '🎻' },
  { id: 'georgeblood', name: '78 rpm и валики', icon: '📻' }
];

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
  volume: document.getElementById('volume')
};

const state = {
  view: { type: 'home' },
  queue: [],
  queueIndex: -1,
  queueLabel: '',
  isPlaying: false,
  favorites: loadFavorites(),
  searchSeq: 0
};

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

function coverUrl(identifier) {
  return API + '/services/img/' + encodeURIComponent(identifier);
}

function fileUrl(identifier, name) {
  return API + '/download/' + encodeURIComponent(identifier) + '/' + name.split('/').map(encodeURIComponent).join('/');
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function searchItems(query, collection) {
  const clauses = ['mediatype:(audio)'];
  if (collection) clauses.push('collection:(' + collection + ')');
  if (query) clauses.push('(' + query + ')');
  const params = new URLSearchParams();
  params.set('q', clauses.join(' AND '));
  [['identifier'], ['title'], ['creator'], ['downloads']].forEach(f => params.append('fl[]', f[0]));
  params.append('sort[]', 'downloads desc');
  params.set('rows', '36');
  params.set('page', '1');
  params.set('output', 'json');
  const data = await fetchJson(API + '/advancedsearch.php?' + params.toString());
  const docs = (data.response && data.response.docs) || [];
  return docs
    .filter(d => d.identifier && d.title)
    .map(d => ({
      identifier: d.identifier,
      title: Array.isArray(d.title) ? d.title[0] : d.title,
      creator: Array.isArray(d.creator) ? d.creator[0] : (d.creator || 'Неизвестный исполнитель')
    }));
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
  const metadata = await fetchJson(API + '/metadata/' + encodeURIComponent(item.identifier));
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
    const btn = document.createElement('button');
    btn.className = 'nav-item' + (state.view.type === 'collection' && state.view.id === c.id ? ' active' : '');
    btn.innerHTML = '<span>' + c.icon + '</span><span>' + c.name + '</span>';
    btn.addEventListener('click', () => showCollection(c));
    els.nav.appendChild(btn);
  });
}

function renderCards(container, items, onOpen) {
  const cards = document.createElement('div');
  cards.className = 'cards';
  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'card';

    const img = document.createElement('img');
    img.className = 'card-cover';
    img.loading = 'lazy';
    img.src = coverUrl(item.identifier);
    img.alt = '';
    card.appendChild(img);

    const body = document.createElement('div');
    body.className = 'card-body';

    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = item.title;
    body.appendChild(title);

    const sub = document.createElement('div');
    sub.className = 'card-sub';
    sub.textContent = item.creator;
    body.appendChild(sub);

    card.appendChild(body);
    card.addEventListener('click', () => onOpen(item));
    cards.appendChild(card);
  });
  container.appendChild(cards);
}

function renderEmpty(container, text) {
  const div = document.createElement('div');
  div.className = 'empty';
  div.textContent = text;
  container.appendChild(div);
}

async function showHome() {
  state.view = { type: 'home' };
  renderNav();
  els.content.innerHTML = '';
  setStatus('Загрузка…', 'busy');

  for (const c of COLLECTIONS.slice(0, 2)) {
    const title = document.createElement('h2');
    title.className = 'section-title';
    title.textContent = c.name;
    els.content.appendChild(title);
    try {
      const items = await searchItems('', c.id);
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
    renderEmpty(els.content, 'Пока пусто. Нажимайте ♡ на альбомах, чтобы сохранить их здесь.');
    return;
  }
  renderCards(els.content, state.favorites, openAlbum);
}

async function runSearch(query, collection) {
  const seq = ++state.searchSeq;
  state.view = { type: 'search', query, collection: collection ? collection.id : null };
  renderNav();
  els.content.innerHTML = '';
  setStatus('Поиск…', 'busy');

  const title = document.createElement('h2');
  title.className = 'section-title';
  title.textContent = collection
    ? collection.name + (query ? ' — «' + query + '»' : '')
    : 'Результаты: «' + query + '»';
  els.content.appendChild(title);

  try {
    const items = await searchItems(query, collection ? collection.id : null);
    if (seq !== state.searchSeq) return;
    if (!items.length) {
      renderEmpty(els.content, 'Ничего не найдено. Попробуйте другой запрос.');
    } else {
      renderCards(els.content, items, openAlbum);
    }
    setStatus('Готов', '');
  } catch (e) {
    if (seq !== state.searchSeq) return;
    renderEmpty(els.content, 'Ошибка сети: ' + e.message + '. Проверьте подключение к интернету.');
    setStatus('Ошибка сети', 'error');
  }
}

async function openAlbum(item) {
  els.content.innerHTML = '';
  setStatus('Загрузка треков…', 'busy');

  const title = document.createElement('h2');
  title.className = 'section-title';

  const back = document.createElement('button');
  back.className = 'back';
  back.textContent = '← Назад';
  back.addEventListener('click', () => {
    if (state.view.type === 'search') {
      const col = COLLECTIONS.find(c => c.id === state.view.collection);
      if (col) showCollection(col);
      else runSearch(state.view.query, null);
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
  sub.textContent = item.creator + ' · ' + item.identifier;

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
    state.queue = tracks;
    state.queueLabel = item.title;
    renderTrackList(list, tracks);
    setStatus(tracks.length + ' трек(ов) · ' + item.title, '');
  } catch (e) {
    renderEmpty(els.content, 'Не удалось открыть альбом: ' + e.message);
    setStatus('Ошибка', 'error');
  }
}

function renderTrackList(list, tracks) {
  list.innerHTML = '';
  tracks.forEach((track, i) => {
    const row = document.createElement('div');
    row.className = 'track' + (state.queueIndex === i ? ' playing' : '');

    const num = document.createElement('span');
    num.className = 'track-num';
    num.textContent = String(i + 1);
    row.appendChild(num);

    const name = document.createElement('span');
    name.className = 'track-name';
    name.textContent = track.title;
    row.appendChild(name);

    const dur = document.createElement('span');
    dur.className = 'track-dur';
    dur.textContent = track.duration || '';
    row.appendChild(dur);

    row.addEventListener('click', () => playTrack(i));
    list.appendChild(row);
  });
}

function playTrack(index) {
  if (!state.queue.length || index < 0 || index >= state.queue.length) return;
  state.queueIndex = index;
  const track = state.queue[index];

  els.audio.src = track.url;
  els.audio.play().catch(() => setStatus('Не удалось воспроизвести трек', 'error'));

  els.playerCover.src = track.cover;
  els.playerTitle.textContent = track.title;
  els.playerArtist.textContent = track.artist + ' — ' + track.album;
  updateFavCurrent();
  const list = els.content.querySelector('.track-list');
  if (list && state.queueLabel) renderTrackList(list, state.queue);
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
  if (state.queueIndex < state.queue.length - 1) playTrack(state.queueIndex + 1);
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
  els.favCurrent.textContent = els.audio.src && isFavorite(state.queue[state.queueIndex]?.identifier) ? '★' : '♡';
}

els.searchInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && els.searchInput.value.trim()) {
    runSearch(els.searchInput.value.trim(), null);
  }
});

els.btnPlay.addEventListener('click', togglePlay);
els.btnNext.addEventListener('click', nextTrack);
els.btnPrev.addEventListener('click', prevTrack);

els.audio.addEventListener('play', () => {
  state.isPlaying = true;
  els.btnPlay.textContent = '⏸';
});
els.audio.addEventListener('pause', () => {
  state.isPlaying = false;
  els.btnPlay.textContent = '▶';
});
els.audio.addEventListener('ended', nextTrack);
els.audio.addEventListener('timeupdate', () => {
  if (els.audio.duration) {
    els.seek.value = Math.round((els.audio.currentTime / els.audio.duration) * 1000);
  }
  els.timeCur.textContent = fmtTime(els.audio.currentTime);
});
els.audio.addEventListener('loadedmetadata', () => {
  els.timeTotal.textContent = fmtTime(els.audio.duration);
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

document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.code === 'ArrowRight' && e.altKey) {
    nextTrack();
  } else if (e.code === 'ArrowLeft' && e.altKey) {
    prevTrack();
  }
});

renderNav();
showHome();
