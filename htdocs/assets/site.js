// Carrusel de escenarios. Sin JavaScript se puede recorrer igual, deslizando, y sin preguntas.
{
  const stage = document.querySelector('.stage');
  const track = stage.querySelector('.track');
  const dotBox = stage.querySelector('.dots');
  const next = stage.querySelector('.next'), prev = stage.querySelector('.prev');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const dotOf = new Map();
  { const ds = [...dotBox.querySelectorAll('a:not(.more)')]; [...track.children].forEach((c, i) => dotOf.set(c, ds[i])); }
  let cur = 0, timer, hold = 0;

  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // Un bloque de hasta cinco escenarios va entero, con una sola pausa detrás. Los mayores, en grupos de tres (de cuatro si
  // solo quedan cuatro, para no dejar uno suelto). Si en el grupo hay un escenario que se presta a malentendidos (los que tienen
  // plantilla quiz-…), la pausa comprueba si se ha entendido; si hay varios, uno al azar en cada visita; si no hay, pregunta cuál interesa más. Los grupos no mezclan
  // bloques; en cada bloque van primero los que tienen data-fixed y los demás se barajan.
  const copy = id => stage.querySelector('#' + id).content.firstElementChild.cloneNode(true);
  const hasQuiz = c => !!stage.querySelector('#quiz-' + c.dataset.id);
  const guide = [...stage.querySelectorAll('.guide a')];
  const all = [...track.children], groups = [];
  let join;  // la invitación a proponer va tras el segundo grupo del último bloque
  guide.forEach(g => {
    const mine = all.filter(c => c.dataset.b === g.dataset.b), free = shuffle(mine.filter(c => !('fixed' in c.dataset)));
    const list = [...mine.filter(c => 'fixed' in c.dataset), ...free];
    join = groups.length + 1;
    if (mine.length < 6) groups.push(list);
    else while (list.length) groups.push(list.splice(0, list.length === 4 ? 4 : 3));
  });
  groups.forEach((three, i) => {
    track.append(...three);
    three.forEach(c => dotBox.append(dotOf.get(c)));
    const tricky = shuffle(three.filter(hasQuiz))[0];
    const pause = tricky ? quiz(tricky) : i === join ? copy('join') : three.length === 3 || three.length === 4 ? question(three) : null;
    if (pause) { pause.dataset.b = three[0].dataset.b; track.append(pause); }
  });
  const cards = [...track.children];
  // En los bloques largos solo se ven los seis primeros círculos y el último; los de en medio se resumen en los puntos suspensivos
  const moreOf = new Map();
  dotBox.querySelectorAll('.more').forEach(m => {
    const ds = [...dotOf.values()].filter(d => d.dataset.b === m.dataset.b), mine = cards.filter(c => dotOf.has(c) && c.dataset.b === m.dataset.b);
    ds.forEach(d => d.classList.remove('off'));
    mine.slice(6, -1).forEach(c => { dotOf.get(c).classList.add('off'); moreOf.set(c, m); });
    dotOf.get(mine[mine.length - 1]).before(m);
  });
  // Las flechas de cada escenario siguen este mismo orden (steps.js)
  try {
    sessionStorage.setItem('steps', JSON.stringify(cards.filter(c => c.dataset.id).map(c => [new URL(c.querySelector('.cap a').href).pathname, c.querySelector('h2').textContent])));
  } catch { /* sin almacenamiento, vale el orden de lectura */ }

  function send(url, data) { return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); }
  function goOn(q) { q.querySelector('.go-on').addEventListener('click', e => { e.stopPropagation(); go(cur + 1); track.focus({ preventScroll: true }); }); }

  // Pregunta A/B/C: la respuesta se explica siempre, se acierte o no
  function quiz(card) {
    const q = copy('quiz-' + card.dataset.id), d = q.dataset, acts = q.querySelector('.acts'), box = q.querySelector('.opts');
    const bs = shuffle([...box.children]);
    bs.forEach((b, i) => {
      b.querySelector('b').textContent = 'ABC'[i];
      b.addEventListener('click', e => {
        if (cards[cur] !== q) return;
        e.stopPropagation();
        const ok = b.dataset.r === 'ok';
        bs.forEach(x => {
          x.disabled = true;
          x.setAttribute('aria-pressed', x === b);
          if (x.dataset.r === 'ok') { x.classList.add('right'); x.querySelector('b').textContent += ' ✓'; }
          else if (x === b) x.querySelector('b').textContent += ' ✗';
        });
        q.querySelector('.msg').textContent = ok ? d.yes : d.no;
        q.querySelector('.why').hidden = acts.hidden = false;
        q.classList.add('done');
        acts.querySelector('a').focus({ preventScroll: true });
        send(d.url, { pregunta: d.quiz, respuesta: b.dataset.r }).catch(() => {});  // si no se guarda, la explicación sirve igual
      });
    });
    box.append(...bs);
    goOn(q);
    return q;
  }

  function question(three) {
    const q = copy('ask'), d = q.dataset, msg = q.querySelector('.msg'), acts = q.querySelector('.acts');
    if (three.length === 4) { q.querySelector('h2').textContent = d.h4; q.querySelector('.hint').textContent = d.p4; q.classList.add('four'); }
    const bs = three.map(c => {
      const b = document.createElement('button'), im = document.createElement('img'), s = document.createElement('span');
      b.type = 'button';
      im.src = c.querySelector('img').getAttribute('src');
      im.alt = '';
      im.loading = 'lazy';
      s.textContent = c.querySelector('h2').textContent;
      b.append(im, s);
      b.addEventListener('click', async e => {
        if (cards[cur] !== q) return;  // aún no está en el centro: solo se acerca
        e.stopPropagation();
        bs.forEach(x => { x.disabled = true; x.setAttribute('aria-pressed', x === b); });
        const a = acts.querySelector('a');
        a.href = c.querySelector('.cap a').href;
        a.textContent = d.read.replace('{t}', s.textContent);
        acts.hidden = false;
        q.classList.add('done');
        msg.textContent = d.ok;
        a.focus({ preventScroll: true });
        try {
          const r = await send(d.url, { vistos: three.map(x => x.dataset.id), elegido: c.dataset.id });
          if (!r.ok) throw 0;
          const p = (await r.json()).porcentajes;
          msg.textContent = `${d.ok} ${p ? d.res : d.few}`;
          if (p) bs.forEach((x, i) => {
            const n = document.createElement('b');
            n.textContent = p[three[i].dataset.id] + ' %';
            x.append(n);
          });
        } catch { msg.textContent = d.fail; }
      });
      return b;
    });
    q.querySelector('.opts').append(...bs);
    goOn(q);
    return q;
  }

  const mark = i => {
    cur = i;
    const asks = cards[i].classList.contains('ask');
    stage.classList.toggle('asking', asks);
    cards.forEach((c, k) => c.classList.toggle('on', k === i));
    // Las preguntas no tienen punto: se queda marcado el del último escenario visto
    const at = asks ? cards[i - 1] : cards[i];
    stage.dataset.b = cards[i].dataset.b;
    guide.forEach(g => g.dataset.b === stage.dataset.b ? g.setAttribute('aria-current', 'true') : g.removeAttribute('aria-current'));
    const lit = moreOf.get(at) || dotOf.get(at);
    dotBox.querySelectorAll('a').forEach(d => d === lit ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
  };
  const go = (i, smooth = true) => {
    i = (i + cards.length) % cards.length;
    const c = cards[i];
    hold = Date.now() + 1500;
    mark(i);
    track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.clientWidth) / 2, behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
  };
  const nearest = () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    const d = cards.map(c => Math.abs(c.offsetLeft + c.clientWidth / 2 - mid));
    return d.indexOf(Math.min(...d));
  };

  // Mientras dura un desplazamiento pedido con las flechas no se cambia de escenario a mitad de camino.
  const settle = () => {
    const n = nearest();
    if (n !== cur && Date.now() < hold) timer = setTimeout(settle, 120);
    else mark(n);
  };
  track.addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(settle, 120); }, { passive: true });
  ['touchstart', 'wheel'].forEach(t => track.addEventListener(t, () => { hold = 0; }, { passive: true }));
  next.addEventListener('click', () => go(cur + 1));
  prev.addEventListener('click', () => go(cur - 1));
  dotOf.forEach((d, c) => d.addEventListener('click', e => { e.preventDefault(); go(cards.indexOf(c)); }));
  guide.forEach(g => g.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    go(cards.findIndex(c => c.dataset.b === g.dataset.b));
  }));
  cards.forEach((c, i) => c.addEventListener('click', e => { if (i !== cur) { e.preventDefault(); go(i); } }));
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || scrollY > innerHeight / 2) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  });
  addEventListener('resize', () => go(cur, false));
  next.hidden = prev.hidden = false;
  mark(nearest());
}
