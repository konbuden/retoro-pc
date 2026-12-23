(() => {
  'use strict';
  const el = document.currentScript;
  const id = el.dataset.measurement || '';
  const game_id = el.dataset.game;
  const prod = location.origin === 'https://konbuden.github.io' && location.pathname.startsWith('/retoro-pc/')
    || location.origin === 'https://sky-rush-39.konbuden.chatgpt.site';
  if (!prod || !/^G-[A-Z0-9]{6,15}$/.test(id) || !game_id ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  function emit(event) {
    gtag('event', event, {send_to: id, game_id, page_location: location.origin + location.pathname});
  }
  gtag('js', new Date());
  gtag('set', 'allow_google_signals', false);
  gtag('set', 'allow_ad_personalization_signals', false);
  gtag('config', id, {send_page_view:false, page_location:location.origin + location.pathname});
  if (game_id !== 'library') window.x1GameStarted = () => emit('game_start');
  emit('page_view');
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.append(script);
})();
