(() => {
  const transparency = matchMedia('(prefers-reduced-transparency: reduce)');
  const contrast = matchMedia('(prefers-contrast: more)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const rails = document.querySelectorAll('.review-header nav, .panorama-toolbar, .panorama-lighting:not([hidden]), .lighting-menu');
  const labels = document.querySelectorAll('.image-badge, #comparisonDivider .grip');
  const menu = document.getElementById('lightingMenu');
  let menuSurface;
  menu?.addEventListener('glass-open', () => menuSurface?.refresh());
  let surfaces = [];

  // Move only the reflected light. Never translate the controls or the media.
  function reflect(event) {
    if (event.pointerType === 'touch') return;
    const rail = event.currentTarget;
    const x = event.clientX - rail.getBoundingClientRect().left;
    rail.style.setProperty('--reflection-x', Math.round(x) + 'px');
  }
  function reset(event) {
    event.currentTarget.style.removeProperty('--reflection-x');
  }
  function configure() {
    surfaces.forEach(surface => surface.destroy());
    surfaces = [];
    menuSurface = null;
    const clear = !transparency.matches && !contrast.matches;
    for (const rail of rails) {
      rail.removeEventListener('pointermove', reflect);
      rail.removeEventListener('pointerleave', reset);
      rail.style.removeProperty('--reflection-x');
      if (clear && !motion.matches) {
        rail.addEventListener('pointermove', reflect);
        rail.addEventListener('pointerleave', reset);
      }
    }
    if (!clear || !window.liquidGlass) return;
    // Story Systems v4 optics for navigation and the floating menu.
    const standard = {scale:-112, chroma:5, blur:3, saturate:1.35, fallbackBlur:20, border:.12};
    for (const rail of rails) {
      const lens = rail.querySelector('.lighting-lens');
      // Scale the optical rim to the control height over the textured panorama.
      const surface = lens ? window.liquidGlass(lens, {
        ...standard, radius: 24, scale: rail === menu ? -60 : -38,
        chroma: 1.4, border: rail === menu ? .06 : .1,
        mapBlur: rail === menu ? 5 : 3, blur: rail === menu ? 5 : 3, fallbackBlur: 14
      }) : window.liquidGlass(rail, standard);
      if (rail === menu) menuSurface = surface;
      surfaces.push(surface);
    }
    for (const label of labels) {
      surfaces.push(window.liquidGlass(label, {
        ...standard, radius: label.matches('.grip') ? 20 : 15,
        scale: -36, chroma: 2, mapBlur: 3, blur: 2, fallbackBlur: 9
      }));
    }
  }
  for (const pref of [transparency, contrast, motion]) pref.addEventListener('change', configure);
  configure();
})();
