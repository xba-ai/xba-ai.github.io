// On a phone the error line often sits below the screen, so pressing a button seems to do nothing.
// This brings the line into view whenever a message appears in it.
const height = () => window.visualViewport?.height || innerHeight;

const watcher = new MutationObserver((changes) => {
  for (const line of new Set(changes.map(({ target }) => (target.closest ? target : target.parentElement)?.closest('[role="alert"]')))) {
    if (!line?.textContent.trim() || !line.getClientRects().length) continue;
    const { top, bottom } = line.getBoundingClientRect();
    if (top < 0 || bottom > height() - 16) line.scrollIntoView({ block: 'center' });
  }
});

export function watchError(line) {
  watcher.observe(line, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
}

document.querySelectorAll('[role="alert"]').forEach(watchError);
