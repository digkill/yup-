(function () {
  if (window.YupMessagerWidgetInjected) return;
  window.YupMessagerWidgetInjected = true;

  const widgetUrl =
    window.YUPMESSAGER_WIDGET_URL ||
    (document.currentScript && new URL(document.currentScript.src).origin + '/widget/index.html') ||
    '/widget/index.html';

  const apiUrl = window.YUPMESSAGER_API_URL || 'http://localhost:8080';

  const style = document.createElement('style');
  style.textContent = `
    .yupmessager-launcher {
      position: fixed;
      bottom: 20px;
      right: 20px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      border: none;
      background: linear-gradient(135deg, #ff5f52 0%, #ff8f1f 100%);
      color: #fff;
      font-size: 24px;
      cursor: pointer;
      box-shadow: 0 10px 25px rgba(0,0,0,0.15);
      z-index: 999999;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .yupmessager-frame {
      position: fixed;
      bottom: 86px;
      right: 20px;
      width: 380px;
      height: 600px;
      border: none;
      border-radius: 14px;
      box-shadow: 0 18px 40px rgba(0,0,0,0.2);
      z-index: 999998;
      display: none;
      overflow: hidden;
    }
    .yupmessager-frame.open {
      display: block;
    }
  `;
  document.head.appendChild(style);

  const frame = document.createElement('iframe');
  frame.className = 'yupmessager-frame';
  frame.allow = 'microphone; camera';
  frame.src = `${widgetUrl}?api=${encodeURIComponent(apiUrl)}`;

  const btn = document.createElement('button');
  btn.className = 'yupmessager-launcher';
  btn.setAttribute('aria-label', 'Open YupMessager');
  btn.innerHTML =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';

  btn.addEventListener('click', () => {
    const open = frame.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  document.body.appendChild(frame);
  document.body.appendChild(btn);
})();
