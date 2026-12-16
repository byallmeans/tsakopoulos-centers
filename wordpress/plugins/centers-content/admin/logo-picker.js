document.querySelectorAll('[data-logo-picker]').forEach((picker) => {
  const input = picker.querySelector('input');
  const preview = picker.querySelector('[data-logo-preview]');
  const updatePreview = () => {
    preview.hidden = !input.value;
    if (input.value) preview.src = input.value;
    else preview.removeAttribute('src');
  };

  input.addEventListener('input', updatePreview);
  picker.querySelector('[data-logo-select]').addEventListener('click', () => {
    const frame = wp.media({ title: 'Choose a tenant logo', button: { text: 'Use this logo' }, library: { type: 'image' }, multiple: false });
    frame.on('select', () => {
      input.value = frame.state().get('selection').first().toJSON().url;
      updatePreview();
    });
    frame.open();
  });
  picker.querySelector('[data-logo-clear]').addEventListener('click', () => {
    input.value = '';
    updatePreview();
  });
});
