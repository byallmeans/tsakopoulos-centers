document.querySelectorAll('[data-category-card-picker]').forEach((picker) => {
  const input = picker.querySelector('[data-card-image-id]');
  const preview = picker.querySelector('[data-card-image-preview]');
  const status = picker.querySelector('[data-card-image-status]');
  const defaultImage = picker.dataset.defaultImage;
  const clear = () => {
    input.value = '';
    preview.hidden = !defaultImage;
    status.hidden = !defaultImage;
    if (defaultImage) preview.src = defaultImage;
    else preview.removeAttribute('src');
    status.textContent = 'Default image';
  };

  picker.querySelector('[data-card-image-select]').addEventListener('click', () => {
    const frame = wp.media({ title: 'Choose a home page card image', button: { text: 'Use this image' }, library: { type: 'image' }, multiple: false });
    frame.on('select', () => {
      const image = frame.state().get('selection').first().toJSON();
      input.value = image.id;
      preview.src = image.sizes?.medium?.url || image.url;
      preview.hidden = false;
      status.hidden = false;
      status.textContent = 'Custom image';
    });
    frame.open();
  });
  picker.querySelector('[data-card-image-clear]').addEventListener('click', clear);

  // WordPress creates categories with AJAX and resets the form after success.
  if (picker.closest('#addtag') && window.jQuery) {
    jQuery(document).ajaxSuccess((event, xhr, settings) => {
      if (settings.data?.includes('action=add-tag') && xhr.responseXML?.querySelector('term_id')) clear();
    });
  }
});
