/* global document */
document.querySelectorAll('[data-map-picker]').forEach((picker) => {
  const input = picker.querySelector('input[name="centers[map_id]"]');
  const map = picker.querySelector('svg');
  const message = picker.querySelector('[data-map-message]');
  const clear = picker.querySelector('[data-map-clear]');
  const spaces = new Map(JSON.parse(picker.dataset.spaces).map((space) => [space.id, space]));
  let selected = picker.dataset.selected || '';
  const initial = selected;
  const groups = [...map.querySelectorAll('.shop-building[data-shop]')];
  const describe = (space) => space.suite ? `Suite ${space.suite}` : 'Space';
  const status = (space) => space.occupants.length ? `Assigned to ${space.occupants.join(', ')}` : space.id === selected ? 'Selected' : 'Available';
  const selectedMessage = () => {
    const space = spaces.get(selected);
    const change = selected !== initial ? ' Update to save this change.' : '';
    return space ? `Selected: ${describe(space)}${space.occupants.length ? ` — also assigned to ${space.occupants.join(', ')}` : ''}.${change}` : selected ? 'The saved location is not shown on this map. Choose a space.' : `No location selected.${change}`;
  };
  const paint = () => {
    for (const group of groups) {
      const space = spaces.get(group.dataset.shop);
      if (!space) continue;
      const isSelected = space.id === selected;
      group.classList.toggle('is-selected', isSelected);
      group.classList.toggle('is-occupied', space.occupants.length > 0);
      group.setAttribute('role', 'button');
      group.setAttribute('tabindex', '0');
      group.setAttribute('aria-pressed', String(isSelected));
      group.setAttribute('aria-label', `${describe(space)} — ${status(space)}${isSelected ? ', selected' : ''}`);
    }
  };
  const choose = (id) => {
    const space = spaces.get(id);
    if (!space) return;
    if (space.occupants.length) {
      message.textContent = `${describe(space)} is already assigned to ${space.occupants.join(', ')}. Update that tenant first or choose another space.`;
      return;
    }
    selected = id;
    input.value = id;
    paint();
    message.textContent = selectedMessage();
  };
  const groupFor = (target) => target.closest?.('.shop-building[data-shop]');
  map.addEventListener('click', (event) => {
    const group = groupFor(event.target);
    if (group) choose(group.dataset.shop);
  });
  map.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const group = groupFor(event.target);
    if (group) { event.preventDefault(); choose(group.dataset.shop); }
  });
  map.addEventListener('focusin', (event) => {
    const space = spaces.get(groupFor(event.target)?.dataset.shop);
    if (space) message.textContent = `${describe(space)} — ${status(space)}.`;
  });
  map.addEventListener('focusout', () => { message.textContent = selectedMessage(); });
  map.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const space = spaces.get(groupFor(event.target)?.dataset.shop);
    if (space) message.textContent = `${describe(space)} — ${status(space)}.`;
  });
  map.addEventListener('pointerleave', () => { message.textContent = selectedMessage(); });
  clear.addEventListener('click', () => {
    selected = '';
    input.value = '__none__';
    paint();
    message.textContent = selectedMessage();
  });
  paint();
  message.textContent = selectedMessage();
});
