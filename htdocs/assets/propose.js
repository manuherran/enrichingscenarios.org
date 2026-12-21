// Envía el formulario sin salir de la página. Si falla, no se pierde lo escrito.
{
  const form = document.querySelector('.propose'), status = form.querySelector('.status'), b = form.querySelector('[type=submit]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    b.disabled = true;
    status.classList.remove('error');
    status.textContent = form.dataset.sending;
    let text = form.dataset.fail, ok = false;
    try {
      const r = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
      const a = await r.json();
      ok = r.ok && a.ok;
      if (ok) text = form.dataset.ok;
      else if (r.status === 400) text = form.dataset.bad;
    } catch { /* sin conexión o respuesta rara: vale el mensaje de fallo */ }
    if (ok) form.reset();
    status.textContent = text;
    status.classList.toggle('error', !ok);
    status.focus();
    b.disabled = false;
  });
}
