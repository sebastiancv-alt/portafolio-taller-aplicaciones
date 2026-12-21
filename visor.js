/* ═══════════════════════════════════════════════════════════════
   VISOR DE IMÁGENES CON ZOOM
   - Agrega un botón "Zoom" a cada archivo de imagen (PNG, JPG, etc.)
     junto a "Ver" y "Descargar". Funciona solo, también con las
     imágenes que agregues en el futuro.
   - Abre una pantalla donde se puede acercar, alejar y mover la imagen.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const EXT_IMAGEN = /^(PNG|JPG|JPEG|WEBP|GIF|SVG|BMP)$/i;

  const ICONOS = {
    lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>',
    mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    menos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    ajustar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
    bajar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    cerrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>',
    izq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
    der: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>'
  };

  /* ──────────── 1) Botón "Zoom" en cada imagen ──────────── */
  function agregarBotones() {
    document.querySelectorAll('.file-row').forEach(row => {
      if (row.querySelector('.btn-zoom')) return;
      const tipo = (row.querySelector('.file-icon')?.textContent || '').trim();
      if (!EXT_IMAGEN.test(tipo)) return;
      const ver = row.querySelector('.btn-view');
      const descargar = row.querySelector('.btn-download');
      const src = (ver || descargar)?.getAttribute('href');
      if (!src) return;

      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-zoom';
      b.setAttribute('aria-label', 'Ampliar imagen: ' + (row.querySelector('.file-name')?.textContent || '').trim());
      b.innerHTML = ICONOS.lupa + '<span>Zoom</span>';

      if (ver) ver.insertAdjacentElement('afterend', b);
      else if (descargar) descargar.insertAdjacentElement('beforebegin', b);
      else row.querySelector('.file-actions')?.appendChild(b);
    });
  }

  /* ──────────── 2) Pantalla del visor ──────────── */
  let root, stage, img, msg, nombre, cuenta, etiqueta, btnPrev, btnNext, btnDescargar, btnCerrar;
  let items = [], idx = 0, ultimoFoco = null;
  let fit = 1, min = 1, max = 8, scale = 1, tx = 0, ty = 0, cargada = false;
  const punteros = new Map();
  let arrastre = null, pinza = null;

  function crearVisor() {
    root = document.createElement('div');
    root.className = 'vz';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Vista ampliada de imagen');
    root.innerHTML = `
      <div class="vz-bar">
        <div class="vz-title">
          <div class="vz-name"></div>
          <div class="vz-count"></div>
        </div>
        <div class="vz-tools">
          <button type="button" class="vz-btn" data-a="menos" aria-label="Alejar" title="Alejar (tecla −)">${ICONOS.menos}</button>
          <span class="vz-zoom-label" aria-live="polite">100%</span>
          <button type="button" class="vz-btn" data-a="mas" aria-label="Acercar" title="Acercar (tecla +)">${ICONOS.mas}</button>
          <button type="button" class="vz-btn" data-a="ajustar" title="Ajustar a la pantalla (tecla 0)">${ICONOS.ajustar}<span class="vz-hide-sm" style="margin-left:6px">Ajustar</span></button>
          <button type="button" class="vz-btn vz-hide-sm" data-a="real" title="Tamaño real (tecla 1)">100%</button>
          <a class="vz-btn" data-a="descargar" download title="Descargar imagen">${ICONOS.bajar}<span class="vz-hide-sm" style="margin-left:6px">Descargar</span></a>
          <button type="button" class="vz-btn vz-close" data-a="cerrar" aria-label="Cerrar visor" title="Cerrar (Esc)">${ICONOS.cerrar}</button>
        </div>
      </div>
      <div class="vz-stage">
        <img class="vz-img" alt="" draggable="false" />
        <div class="vz-msg" role="alert"></div>
        <button type="button" class="vz-nav vz-prev" data-a="prev" aria-label="Imagen anterior">${ICONOS.izq}</button>
        <button type="button" class="vz-nav vz-next" data-a="next" aria-label="Imagen siguiente">${ICONOS.der}</button>
      </div>
      <div class="vz-help">Rueda del mouse o pellizco para acercar · arrastra para mover · doble clic para ampliar · ← → para cambiar de imagen · Esc para cerrar</div>`;
    document.body.appendChild(root);

    stage = root.querySelector('.vz-stage');
    img = root.querySelector('.vz-img');
    msg = root.querySelector('.vz-msg');
    nombre = root.querySelector('.vz-name');
    cuenta = root.querySelector('.vz-count');
    etiqueta = root.querySelector('.vz-zoom-label');
    btnPrev = root.querySelector('.vz-prev');
    btnNext = root.querySelector('.vz-next');
    btnDescargar = root.querySelector('[data-a="descargar"]');
    btnCerrar = root.querySelector('[data-a="cerrar"]');

    root.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      const c = centro();
      if (a === 'mas') zoomEn(scale * 1.4, c.x, c.y);
      else if (a === 'menos') zoomEn(scale / 1.4, c.x, c.y);
      else if (a === 'ajustar') ajustar();
      else if (a === 'real') zoomEn(1, c.x, c.y);
      else if (a === 'cerrar') cerrar();
      else if (a === 'prev') mostrar(idx - 1);
      else if (a === 'next') mostrar(idx + 1);
    });

    /* Rueda del mouse: zoom hacia el cursor */
    stage.addEventListener('wheel', e => {
      if (!cargada) return;
      e.preventDefault();
      const r = stage.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
      zoomEn(scale * factor, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    /* Arrastrar y pellizcar */
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('.vz-nav') || !cargada) return;
      stage.setPointerCapture(e.pointerId);
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (punteros.size === 1) {
        arrastre = { x: e.clientX, y: e.clientY, tx, ty };
        stage.classList.add('dragging');
      } else if (punteros.size === 2) {
        arrastre = null;
        const [p1, p2] = [...punteros.values()];
        pinza = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), s: scale };
      }
    });
    stage.addEventListener('pointermove', e => {
      if (!punteros.has(e.pointerId)) return;
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (punteros.size === 2 && pinza) {
        const [p1, p2] = [...punteros.values()];
        const r = stage.getBoundingClientRect();
        const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        zoomEn(pinza.s * (d / pinza.d), (p1.x + p2.x) / 2 - r.left, (p1.y + p2.y) / 2 - r.top);
      } else if (arrastre && punteros.size === 1) {
        tx = arrastre.tx + (e.clientX - arrastre.x);
        ty = arrastre.ty + (e.clientY - arrastre.y);
        aplicar();
      }
    });
    const soltar = e => {
      punteros.delete(e.pointerId);
      if (punteros.size < 2) pinza = null;
      if (punteros.size === 1) {
        const [p] = [...punteros.values()];
        arrastre = { x: p.x, y: p.y, tx, ty };
      } else if (punteros.size === 0) {
        arrastre = null;
        stage.classList.remove('dragging');
      }
    };
    stage.addEventListener('pointerup', soltar);
    stage.addEventListener('pointercancel', soltar);

    /* Doble clic: acercar o volver a ajustar */
    stage.addEventListener('dblclick', e => {
      if (!cargada || e.target.closest('.vz-nav')) return;
      const r = stage.getBoundingClientRect();
      if (scale > fit * 1.05) ajustar();
      else zoomEn(Math.max(fit * 2.5, 1), e.clientX - r.left, e.clientY - r.top);
    });

    img.addEventListener('load', alCargar);
    img.addEventListener('error', () => {
      cargada = false;
      img.style.visibility = 'hidden';
      msg.textContent = 'No se pudo cargar la imagen. Revisa que el archivo esté en la carpeta indicada y que el nombre sea exacto.';
      msg.classList.add('show');
      etiqueta.textContent = '—';
    });

    window.addEventListener('resize', () => { if (root.classList.contains('open') && cargada) recalcular(true); });
    document.addEventListener('keydown', teclado);
  }

  /* ──────────── Matemática del zoom ──────────── */
  const centro = () => ({ x: stage.clientWidth / 2, y: stage.clientHeight / 2 });

  function alCargar() {
    cargada = true;
    msg.classList.remove('show');
    img.style.visibility = 'visible';
    recalcular(false);
  }

  function recalcular(mantener) {
    const W = stage.clientWidth, H = stage.clientHeight;
    const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
    const margen = 24;
    const nuevoFit = Math.min((W - margen * 2) / nw, (H - margen * 2) / nh, 1);
    const eraAjustada = Math.abs(scale - fit) < 0.001;
    fit = Math.max(nuevoFit, 0.02);
    min = Math.min(fit, 1) * 0.9;
    max = Math.max(4, fit * 6);
    if (!mantener || eraAjustada) ajustar();
    else zoomEn(scale, W / 2, H / 2);
  }

  function ajustar() {
    scale = fit;
    tx = (stage.clientWidth - img.naturalWidth * scale) / 2;
    ty = (stage.clientHeight - img.naturalHeight * scale) / 2;
    aplicar();
  }

  function zoomEn(nuevo, px, py) {
    nuevo = Math.min(max, Math.max(min, nuevo));
    const k = nuevo / scale;
    tx = px - (px - tx) * k;
    ty = py - (py - ty) * k;
    scale = nuevo;
    aplicar();
  }

  function aplicar() {
    const W = stage.clientWidth, H = stage.clientHeight;
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    /* Si la imagen es más pequeña que la pantalla se centra; si no, no se deja salir del borde */
    tx = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, tx));
    ty = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, ty));
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    etiqueta.textContent = Math.round(scale * 100) + '%';
  }

  /* ──────────── Abrir / cerrar / navegar ──────────── */
  function mostrar(i) {
    if (i < 0 || i >= items.length) return;
    idx = i;
    const it = items[i];
    cargada = false;
    msg.classList.remove('show');
    img.style.visibility = 'hidden';
    nombre.textContent = it.titulo;
    cuenta.textContent = it.grupo + (items.length > 1 ? `  ·  ${i + 1} de ${items.length}` : '');
    btnPrev.disabled = i === 0;
    btnNext.disabled = i === items.length - 1;
    btnDescargar.href = it.src;
    btnDescargar.setAttribute('download', it.archivo || '');
    img.alt = it.titulo;
    etiqueta.textContent = '…';
    img.removeAttribute('src');
    img.src = it.src;
    if (img.complete && img.naturalWidth) alCargar();
  }

  function abrir(boton) {
    if (!root) crearVisor();
    const tarjeta = boton.closest('.week-card') || document;
    const grupo = (tarjeta.querySelector?.('.week-label')?.textContent || '').trim();
    items = [];
    let inicio = 0;
    tarjeta.querySelectorAll('.btn-zoom').forEach(b => {
      const fila = b.closest('.file-row');
      const a = fila.querySelector('.btn-view') || fila.querySelector('.btn-download');
      if (b === boton) inicio = items.length;
      items.push({
        src: a.getAttribute('href'),
        titulo: (fila.querySelector('.file-name')?.textContent || 'Imagen').trim(),
        archivo: (fila.querySelector('.file-meta')?.textContent || '').trim(),
        grupo
      });
    });
    ultimoFoco = boton;
    document.body.classList.add('vz-lock');
    root.classList.add('open');
    mostrar(inicio);
    btnCerrar.focus();
  }

  function cerrar() {
    root.classList.remove('open');
    document.body.classList.remove('vz-lock');
    punteros.clear();
    arrastre = pinza = null;
    stage.classList.remove('dragging');
    img.removeAttribute('src');
    ultimoFoco?.focus();
  }

  function teclado(e) {
    if (!root || !root.classList.contains('open')) return;
    const c = centro();
    switch (e.key) {
      case 'Escape': cerrar(); break;
      case 'ArrowLeft': mostrar(idx - 1); break;
      case 'ArrowRight': mostrar(idx + 1); break;
      case '+': case '=': if (cargada) zoomEn(scale * 1.4, c.x, c.y); break;
      case '-': case '_': if (cargada) zoomEn(scale / 1.4, c.x, c.y); break;
      case '0': if (cargada) ajustar(); break;
      case '1': if (cargada) zoomEn(1, c.x, c.y); break;
      case 'Tab': {
        /* Mantener el foco dentro del visor */
        const f = [...root.querySelectorAll('button:not(:disabled), a[href]')].filter(el => el.offsetParent !== null);
        if (!f.length) break;
        const primero = f[0], ultimo = f[f.length - 1];
        if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
        break;
      }
      default: return;
    }
    if (e.key !== 'Tab') e.preventDefault();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('.btn-zoom');
    if (b) { e.preventDefault(); abrir(b); }
  });

  function iniciar() { agregarBotones(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
