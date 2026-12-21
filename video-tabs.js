(() => {
  const tabs = [...document.querySelectorAll('#videoTabs [role="tab"]')];
  const players = [...document.querySelectorAll('.video-section video')];
  const states = new Map();

  function inView(video) {
    const r = video.getBoundingClientRect();
    return !video.closest('[role="tabpanel"]').hidden &&
      (document.pictureInPictureElement === video || document.fullscreenElement === video ||
       video.webkitDisplayingFullscreen || (!document.hidden && r.bottom > 0 && r.top < innerHeight && r.width > 0));
  }

  for (const video of players) {
    video.muted = true;
    const primary = video.getAttribute('src');
    const fallback = video.dataset.fallback;
    const hevcType = 'video/mp4; codecs="hvc1.2.4.L120.90"';
    if (fallback && !video.canPlayType(hevcType)) video.src = fallback;
    const notice = document.createElement('div');
    notice.className = 'playback-help';
    notice.hidden = true;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Retry playback';
    const link = document.createElement('a');
    link.href = primary;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Open original video';
    notice.append(retry, link);
    video.after(notice);
    const state = {active:false, ticket:0, waiting:false, tried:false, notice};
    states.set(video, state);

    function clear() {
      clearTimeout(state.timer);
      notice.hidden = true;
      state.waiting = false;
    }
    function watch() {
      if (!state.active || state.waiting) return;
      state.waiting = true;
      state.timer = setTimeout(() => {
        if (state.active && state.waiting) notice.hidden = false;
      }, 10000);
    }
    state.start = () => {
      const ticket = ++state.ticket;
      video.preload = 'auto';
      watch();
      const promise = video.play();
      if (promise) promise.catch(error => {
        if (ticket !== state.ticket || !state.active) return;
        console.warn('Could not start', video.getAttribute('aria-label'), error.name);
        if (!state.tried && error.name === 'AbortError') {
          state.tried = true;
          requestAnimationFrame(() => {
            if (ticket === state.ticket && state.active && video.paused) state.start();
          });
        } else notice.hidden = false;
      });
    };
    state.stop = () => {
      state.ticket++;
      video.autoplay = false;
      video.pause();
      clear();
    };
    retry.onclick = () => {
      const position = video.currentTime;
      clear();
      state.tried = false;
      if (video.error || video.readyState < 3) {
        video.load();
        if (position > 0) video.currentTime = position;
      }
      state.start();
    };
    video.addEventListener('error', () => {
      // Only change sources for a codec or decode failure, never a slow connection.
      if (fallback && video.getAttribute('src') === primary && [3, 4].includes(video.error?.code)) {
        const at = video.currentTime;
        const resume = state.active && (state.waiting || !video.paused);
        state.ticket++;
        clear();
        video.src = fallback;
        if (at > 0 && at < 24) video.currentTime = at;
        if (resume || (state.active && !at)) state.start();
        return;
      }
      if (state.active) notice.hidden = false;
    });
    video.addEventListener('waiting', watch);
    video.addEventListener('playing', clear);
    video.addEventListener('timeupdate', () => {
      if (!video.paused && video.readyState >= 2 && video.currentTime > 0) clear();
    });
    video.addEventListener('leavepictureinpicture', () => sync());
  }

  function sync(chosen) {
    for (const [video, state] of states) {
      const active = inView(video);
      if (state.active === active && video !== chosen) continue;
      state.active = active;
      if (!active) {
        state.stop();
        continue;
      }
      state.tried = false;
      video.autoplay = true;
      state.start();
    }
  }

  function selectTab(selected) {
    const selectedPanel = document.getElementById(selected.getAttribute('aria-controls'));
    const player = selectedPanel.querySelector('video');
    const restart = selectedPanel.hidden && selected.id === 'walkingTab';
    for (const tab of tabs) {
      const active = tab === selected;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      panel.hidden = !active;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    if (restart && player.currentTime > 0) player.currentTime = 0;
    sync(player);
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
    const observer = new IntersectionObserver(() => sync());
    players.forEach(player => observer.observe(player));
  } else {
    window.addEventListener('scroll', () => sync(), { passive: true });
    window.addEventListener('resize', () => sync());
  }
  document.addEventListener('visibilitychange', () => sync());
  document.addEventListener('fullscreenchange', () => sync());
  sync();
})();
