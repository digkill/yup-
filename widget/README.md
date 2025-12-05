# YupMessager Widget

Виджет для интеграции мессенджера в любой сайт.

## Использование

1. Скопируйте файл `index.html` на ваш сервер
2. Добавьте скрипт на ваш сайт:

```html
<script>
  window.YUPMESSAGER_API_URL = 'http://your-api-url:8080';
</script>
<script src="https://your-domain.com/widget/index.html"></script>
```

Или используйте iframe:

```html
<iframe 
  src="https://your-domain.com/widget/index.html" 
  style="position: fixed; bottom: 20px; right: 20px; width: 380px; height: 600px; border: none; border-radius: 12px; box-shadow: 0 8px 32px rgba(0,0,0,0.2);"
  allow="microphone; camera">
</iframe>
```

## Настройка

Установите URL API через переменную `window.YUPMESSAGER_API_URL` перед загрузкой виджета.

