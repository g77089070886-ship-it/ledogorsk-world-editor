# User guide / Руководство

## Start / Запуск

Download the repository ZIP, extract it, then open index.html. Windows users can also double-click start-windows.cmd. Linux/macOS users can run `sh start-linux-macos.sh`. These launch the offline browser editor.

Скачайте ZIP репозитория, распакуйте и откройте index.html. В Windows можно запустить start-windows.cmd, в Linux/macOS — `sh start-linux-macos.sh`. Установка дополнительных пакетов для редактора не нужна.

## Controls / Управление

| Action | Control |
|---|---|
| Rotate camera / вращать камеру | Right mouse drag / ПКМ |
| Pan / перемещать камеру | WASD, middle mouse, Shift+drag |
| Zoom / масштаб | Mouse wheel |
| Paint, sculpt, place / редактирование | Left mouse / ЛКМ |
| Select an object / выбор объекта | Select tool, click object |
| Undo / redo | Ctrl+Z / Ctrl+Y |
| GPU fallback / резервный режим | GPU button |
| Disable particle animation | Animate button |

Choose a terrain tile and paint the ground; use Sculpt for elevation. Use a built-in object or import a GLB/embedded GLTF mesh, select it, and click a tile to place it. The inspector changes position, orientation, and size; duplicate and delete are also available.

Выберите тип поверхности, рисуйте кистью, используйте панель рельефа для высот. Импортируйте модель или выберите встроенный объект. Нажмите на землю для размещения. В инспекторе можно изменить координаты, поворот и масштаб, дублировать или удалить объект.

## Save / Сохранение

Export project JSON is the portable format including terrain, metadata, objects and embedded mesh materials. Save to file uses the browser file-picker when supported and falls back to a download. Save exports regularly: local autosave is best-effort and browser-dependent. Classic CSV, elevation CSV and object CSV are separate integration formats.

Экспорт JSON — полный формат проекта. «Сохранить в файл» использует диалог браузера, если поддерживается, иначе скачивает JSON. Важно регулярно сохранять файл: локальное автосохранение не заменяет резервную копию.

## Update / Обновление

The app checks the public GitHub version file and links to the new ZIP. Optional Python updater: run `python tools/update.py` (or `python3 tools/update.py`); it installs the official source in a new sibling directory without running downloaded code or touching the prior copy. Use `--yes` to skip the confirmation if you intentionally want unattended extraction. Export project JSON before switching folders.

Редактор проверяет версию GitHub и предлагает скачать ZIP. Обновлятор `python tools/update.py` распаковывает новую версию в отдельную соседнюю папку, оставляя старую и личные файлы нетронутыми. Перед переходом сохраните проект в JSON.
