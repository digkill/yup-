# YupMessager Widget

Виджет для интеграции мессенджера в любой сайт.

## Использование

### Быстрый вариант (кнопка + iframe)
Разместите файлы `/widget/index.html` и `/widget/embed.js` на вашем домене (или используйте из этого репо), затем вставьте:
```html
<script>
  window.YUPMESSAGER_API_URL = 'https://api.yourdomain.com';
  window.YUPMESSAGER_WIDGET_URL = 'https://yourdomain.com/widget/index.html'; // опционально
</script>
<script src="https://yourdomain.com/widget/embed.js" async></script>
```
Скрипт создаст плавающую кнопку 💬 и iframe 380×600 px, в который загрузится виджет.

### Вариант через iframe
```html
<iframe 
  src="https://yourdomain.com/widget/index.html?api=https://api.yourdomain.com&logo=https://yourdomain.com/widget/logo-icon.svg" 
  style="position: fixed; bottom: 20px; right: 20px; width: 380px; height: 600px; border: none; border-radius: 12px; box-shadow: 0 8px 32px rgba(0,0,0,0.2);" 
  allow="microphone; camera">
</iframe>
```

### Параметры
- `api` или `window.YUPMESSAGER_API_URL` — URL API (например, `https://api.yourdomain.com`).
-- `logo` или `window.YUPMESSAGER_LOGO` — путь к логотипу (по умолчанию `https://yupmessager.com/logo-icon.svg`).
-- `window.YUPMESSAGER_WIDGET_URL` — явный URL на `index.html`, если embed.js лежит отдельно.

### Стили/иконка
Размеры и позицию плавающей кнопки/iframe можно переопределить своими стилями (классы `.yupmessager-launcher` и `.yupmessager-frame` подключаются внутри `embed.js`).
