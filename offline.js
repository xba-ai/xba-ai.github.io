if ('serviceWorker' in navigator && window.isSecureContext) {
  const install = () => navigator.serviceWorker.register('/sw.js').catch(function () {});
  if (document.readyState === 'complete') install();
  else window.addEventListener('load', install, {once:true});
}
