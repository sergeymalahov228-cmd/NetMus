# NetMus

NetMus — десктопный музыкальный проигрыватель на Electron с бесплатной легальной музыкой из интернета. Источник — открытые коллекции [Internet Archive](https://archive.org) (Live Music Archive, Netlabels с музыкой по лицензии Creative Commons, Musopen, коллекция 78 rpm), всё доступно легально и без API-ключей.

## Возможности

- Каталоги бесплатной музыки: Live Music Archive, Netlabels (CC), классика Musopen, 78 rpm и валики
- Поиск по всей аудиоколлекции Internet Archive
- Воспроизведение альбомов и плейлистов: play/pause, next/prev, перемотка, громкость
- Горячие клавиши: `Space` — пауза/плей, `Alt+←`/`Alt+→` — предыдущий/следующий трек
- Избранные альбомы (сохраняются локально)
- Тёмная тема

## Запуск

Требуется Node.js 18+.

```bash
npm install
npm start
```

## Структура

- `main.js` — главный процесс Electron (окно, безопасность: contextIsolation + sandbox)
- `preload.js` — безопасный мост в рендерер
- `index.html` / `styles.css` / `app.js` — интерфейс и логика плеера

## Лицензия

MIT. Музыка предоставляется Internet Archive в соответствии с лицензиями соответствующих коллекций.
