// Flechas de cada escenario. Si se viene del carrusel, siguen su orden; si no, el de lectura, que ya está en la página.
{
  const sides = ['prev', 'next'].map(c => document.querySelector('.photo .' + c));
  const pager = document.querySelectorAll('.pager a');
  let list = [];
  try { list = JSON.parse(sessionStorage.getItem('steps')) || []; } catch { /* sin almacenamiento */ }
  const at = list.findIndex(([path]) => path === location.pathname);
  if (at >= 0) [-1, 1].forEach((d, i) => {
    const [path, title] = list[(at + d + list.length) % list.length], label = pager[i].querySelector('small');
    sides[i].href = pager[i].href = path;
    sides[i].title = title;
    sides[i].setAttribute('aria-label', label.textContent + ': ' + title);
    pager[i].replaceChildren(label, title);
  });
  // También con las flechas del teclado, mientras se ve la imagen
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || scrollY > innerHeight / 2) return;
    const i = ['ArrowLeft', 'ArrowRight'].indexOf(e.key);
    if (i >= 0) { e.preventDefault(); sides[i].click(); }
  });
}
