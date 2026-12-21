// Keep the existing selector as the single source of texture IDs and paths.
(() => {
  const select = document.getElementById('panoramaLighting');
  if (!select) return;
  const native = select.closest('label');
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'panorama-lighting';
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'lightingMenu');
  // The optical surface sits inside the clipped shell, below crisp text and icons.
  function lens() {
    const layer = document.createElement('span');
    layer.className = 'lighting-lens';
    layer.setAttribute('aria-hidden', 'true');
    return layer;
  }
  function icon(path) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    const stroke = document.createElementNS(svg.namespaceURI, 'path');
    stroke.setAttribute('d', path);
    svg.append(stroke);
    return svg;
  }
  const caption = document.createElement('span');
  caption.className = 'lighting-caption';
  caption.textContent = 'Lighting';
  const current = document.createElement('span');
  current.className = 'lighting-value';
  const value = document.createElement('span');
  current.append(value, icon('M3.5 6 8 10.5 12.5 6'));
  trigger.append(lens(), caption, current);

  // Siblings sample the panorama independently, including in full screen.
  const menu = document.createElement('div');
  menu.id = 'lightingMenu';
  menu.className = 'lighting-menu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Lighting');
  menu.hidden = true;
  menu.append(lens());
  const items = Array.from(select.options, (option, index) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.tabIndex = -1;
    item.textContent = option.text;
    item.append(icon('M2.75 8.5 6.25 12 13.25 4'));
    item.setAttribute('role', 'menuitemradio');
    item.addEventListener('click', () => {
      close(true);
      if (select.selectedIndex === index) return;
      select.selectedIndex = index;
      sync();
      select.dispatchEvent(new Event('change', {bubbles:true}));
    });
    menu.append(item);
    return item;
  });

  function sync() {
    value.textContent = select.selectedOptions[0].text;
    trigger.setAttribute('aria-label', 'Lighting, ' + value.textContent);
    items.forEach((item, i) => item.setAttribute('aria-checked', String(i === select.selectedIndex)));
  }
  function open(index) {
    sync();
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    menu.dispatchEvent(new Event('glass-open'));
    items[index].focus({preventScroll:true});
  }
  function close(restore) {
    if (menu.hidden) return;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restore) trigger.focus({preventScroll:true});
  }
  trigger.addEventListener('click', () => menu.hidden ? open(select.selectedIndex) : close(true));
  trigger.addEventListener('keydown', event => {
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    open(event.key === 'ArrowDown' ? 0 : items.length - 1);
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      close(true);
      return;
    }
    const i = items.indexOf(event.target);
    const next = {ArrowUp:(i + items.length - 1) % items.length,
      ArrowDown:(i + 1) % items.length, Home:0, End:items.length - 1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next].focus({preventScroll:true});
  });
  function dismiss(event) {
    if (!menu.hidden && !menu.contains(event.target) && !trigger.contains(event.target)) close(false);
  }
  document.addEventListener('pointerdown', dismiss, true);
  document.addEventListener('focusin', dismiss);
  document.addEventListener('fullscreenchange', () => close(false));
  select.addEventListener('change', sync);
  select.addEventListener('lighting-restored', sync);
  native.after(trigger, menu);
  native.hidden = true;
  sync();
})();
