(() => {
  const tabs = [...document.querySelectorAll('#videoTabs [role="tab"]')];
  const players = [...document.querySelectorAll('.video-section video')];

  // Enable autoplay only for the visible tab so the other clip stays idle.
  function syncPlayback() {
    for (const player of players) {
      const panel = player.closest('[role="tabpanel"]');
      const rect = player.getBoundingClientRect();
      const visible = rect.bottom >= 0 && rect.top <= window.innerHeight && rect.width > 0;
      const detached = !!(document.pictureInPictureElement === player ||
        document.fullscreenElement === player || player.webkitDisplayingFullscreen);
      const active = !panel.hidden && (detached || (!document.hidden && visible));
      if (player.autoplay === active) continue;
      player.autoplay = active;
      if (active) {
        player.play().catch(() => {
          // Browsers can require a gesture. Leave native playback controls available.
        });
      } else {
        player.pause();
      }
    }
  }

  function selectTab(selected) {
    for (const tab of tabs) {
      const active = tab === selected;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      if (active && panel.hidden && tab.id === 'walkingTab') {
        panel.querySelector('video').currentTime = 0;
      }
      panel.hidden = !active;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    syncPlayback();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const next = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0, End: tabs.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectTab(tabs[next]);
      tabs[next].focus();
    });
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(syncPlayback);
    players.forEach(player => observer.observe(player));
  } else {
    window.addEventListener('scroll', syncPlayback, { passive: true });
    window.addEventListener('resize', syncPlayback);
  }
  document.addEventListener('visibilitychange', syncPlayback);
  document.addEventListener('fullscreenchange', syncPlayback);
  players.forEach(player => player.addEventListener('leavepictureinpicture', syncPlayback));
  syncPlayback();
})();
