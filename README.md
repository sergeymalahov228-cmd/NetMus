# NetMus

NetMus — десктопный музыкальный проигрыватель на Electron с бесплатной легальной музыкой из интернета. Источник — открытые коллекции [Internet Archive](https://archive.org) (Live Music Archive, Netlabels с музыкой по лицензии Creative Commons, Musopen, коллекция 78 rpm), всё доступно легально и без API-ключей.

## Возможности

- Каталоги бесплатной музыки: Live Music Archive, Netlabels (CC), классика Musopen, 78 rpm и валики
- Разделы Openverse (CC): музыка и звуки/эффекты из Freesound, Jamendo, Wikimedia и других открытых источников
- Поиск по всем источникам
- Непрерывная прокрутка выдачи: результаты подгружаются автоматически при листании вниз (и по кнопке «Загрузить ещё»)
- Воспроизведение альбомов и треков: play/pause, next/prev, перемотка, громкость
- Горячие клавиши: `Space` — пауза/плей, `Alt+←`/`Alt+→` — предыдущий/следующий трек
- Избранные альбомы (сохраняются локально)
- Тёмная тема

> Примечание: Voicy (`voicy.network`) и Myinstants сейчас требуют персональный API-ключ, поэтому напрямую не подключены. Если получите ключ Voicy (`X-API-KEY`), его можно добавить в заголовок запроса в `openverseSearch`-подобной функции.

## Запуск (десктоп)

Требуется Node.js 18+.

```bash
npm install
npm start
```

## Android (APK)

В `android/` лежит Android-версия плеера (WebView-обёртка того же интерфейса). APK собирается автоматически через GitHub Actions:

1. Откройте вкладку **Actions → Build Android APK → Run workflow** (или запушьте тег `v*`, например `v1.0.0`)
2. Скачайте артефакт `NetMus-debug-apk` (или файл `NetMus-debug.apk` из релиза, если собирали по тегу)
3. Установите APK на устройство Android 7.0+

Или соберите локально при установленном Android SDK:

```bash
gradle -p android assembleDebug
```

## Структура

- `main.js` — главный процесс Electron (окно, безопасность: contextIsolation + sandbox)
- `preload.js` — безопасный мост в рендерер
- `index.html` / `styles.css` / `app.js` — интерфейс и логика плеера
- `android/` — Android-проект (WebView-обёртка, minSdk 24)
- `.github/workflows/android-apk.yml` — CI-сборка APK (артефакт + релиз по тегу)

## Лицензия

MIT. Музыка предоставляется Internet Archive в соответствии с лицензиями соответствующих коллекций.
