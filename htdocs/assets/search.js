// Buscador de la página Escenarios. Filtra la lista que ya está en la página; sin JavaScript no aparece y se ve la lista entera.
{
  const form = document.querySelector('#search'), d = form.dataset, box = form.elements;
  const status = form.querySelector('[role=status]'), clear = form.querySelector('[type=reset]'), nothing = form.querySelector('.nothing');
  // Enlaces antiguos a lo que ahora tiene página propia
  if (location.hash === '#winners') location.replace(d.compare + location.hash);
  if (/^#p-/.test(location.hash)) location.replace(d.prep + location.hash);
  const groups = [...document.querySelectorAll('details.group')];
  let before = null;  // cuáles estaban abiertos antes de buscar
  const blocks = [...document.querySelectorAll('.block')];
  // Lo demás de la página (ejercicios, mapa, preparativos) se esconde mientras se busca
  const others = [...document.querySelectorAll('main > section:not(.block)')];
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const words = s => ' ' + plain(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const items = [...document.querySelectorAll('.block li[data-id]')].map(li => ({ li, text: words(li.textContent), full: '', raw: '' }));
  const FILTERS = ['theme', 'block', 'people', 'spec', 'depth'];
  const themes = [...form.querySelectorAll('.themes button')];

  // Palabras cortas, enteras; las demás, por el principio y sin el plural
  const tokens = q => words(q).trim().split(' ').filter(Boolean).map(w => w.length < 4 ? ` ${w} ` : ' ' + (w.length > 4 ? w.replace(/e?s$/, '') : w));

  // Frase de la ficha en la que aparece lo buscado, si no se ve ya en la lista
  function quote(it, ts) {
    const t = ts.find(t => !it.text.includes(t));
    const s = t && (it.raw.match(/[^.?!]+[.?!]*/g) || []).find(x => words(x).includes(t));
    if (!s) return '';
    const all = s.trim().split(/\s+/), at = Math.max(0, all.findIndex(w => words(w).includes(t.trimEnd())) - 9);
    return (at ? '… ' : '') + all.slice(at, at + 24).join(' ') + (at + 24 < all.length ? ' …' : '');
  }

  function run() {
    const ts = tokens(box.q.value), on = ts.length > 0 || FILTERS.some(f => box[f].value);
    let n = 0;
    for (const it of items) {
      const ok = FILTERS.every(f => !box[f].value || it.li.dataset[f].split(' ').includes(box[f].value)) && ts.every(t => it.text.includes(t) || it.full.includes(t));
      it.li.hidden = !ok;
      n += ok;
      it.li.querySelector('.found')?.remove();
      const s = ok && ts.length ? quote(it, ts) : '';
      if (s) {
        const p = document.createElement('span');
        p.className = 'found';
        p.textContent = s;
        it.li.querySelector('span').append(p);
      }
    }
    blocks.forEach(b => { b.hidden = !b.querySelector('li[data-id]:not([hidden])'); });
    if (on) before ??= groups.map(g => g.open);
    groups.forEach((g, i) => { g.hidden = !g.querySelector('li[data-id]:not([hidden])'); if (on) g.open = !g.hidden; else if (before) g.open = before[i]; });
    if (!on) before = null;
    others.forEach(o => { o.hidden = on; });
    document.querySelectorAll('.block .more').forEach(x => { x.hidden = on; });
    status.textContent = n === 0 ? d.none : n === 1 ? d.one : d.many.replace('{n}', n);
    clear.hidden = !on;
    themes.forEach(b => b.setAttribute('aria-pressed', b.value === box.theme.value));
    nothing.hidden = n > 0;
    const p = new URLSearchParams();
    for (const f of ['q', ...FILTERS]) if (box[f].value.trim()) p.set(f, box[f].value.trim());
    history.replaceState(null, '', location.pathname + (on ? '?' + p : '') + (on ? '' : location.hash));
  }

  const p = new URLSearchParams(location.search);
  for (const f of ['q', ...FILTERS]) if (p.has(f)) box[f].value = p.get(f);
  if (!themes.some(b => b.value === box.theme.value)) box.theme.value = '';
  form.hidden = false;
  // Un enlace a algo plegado (#g-work, #p-simple) lo abre
  const unfold = () => { const x = location.hash && document.getElementById(location.hash.slice(1)); if (x?.tagName === 'DETAILS') { x.open = true; x.scrollIntoView(); } };
  const focus = () => { if (location.hash === '#search') { form.scrollIntoView(); box.q.focus({ preventScroll: true }); } };
  focus();
  addEventListener('hashchange', () => { focus(); unfold(); });
  run();
  unfold();
  form.addEventListener('input', run);
  // Un tema cada vez; al volver a pulsarlo se quita
  themes.forEach(b => b.addEventListener('click', () => { box.theme.value = box.theme.value === b.value ? '' : b.value; run(); }));
  form.addEventListener('submit', e => { e.preventDefault(); run(); });
  form.addEventListener('reset', () => setTimeout(() => { box.theme.value = ''; run(); box.q.focus(); }));
  // La guía de colores lleva a un bloque que puede estar escondido: antes se limpia la búsqueda
  document.querySelectorAll('.guide a').forEach(a => a.addEventListener('click', () => { if (!clear.hidden) { form.querySelectorAll('input,select').forEach(x => { x.value = ''; }); run(); } }));
  fetch(d.index).then(r => r.json()).then(j => {
    for (const it of items) { it.raw = j[it.li.dataset.id] || ''; it.full = words(it.raw); }
    if (box.q.value) run();
  }).catch(() => {});  // sin el índice se sigue buscando en títulos y resúmenes
}
