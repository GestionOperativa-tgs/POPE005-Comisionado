// App Comisionado POPE005 – lógica de pantallas
(function () {
  const C = window.CATALOG;
  const $ = (s, r = document) => r.querySelector(s);
  const view = $('#view'), bar = $('#bar');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const fmtD = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
  const REG = {}; const FORM = {};
  C.forms.forEach((f) => { FORM[f.code] = f; f.regs.forEach((r) => { REG[r.id] = r; r.form = f.code; }); });
  const ESP_NAME = { F05: 'Válvulas', F06: 'Piping', F07: 'Mecánica', F08: 'Civil', F09: 'Electricidad', F10: 'Protección catódica', F11: 'Gasoducto (traza)', F12: 'Instrumentación y control', F13: 'Filtro separador' };
  const ORDER = ['F12', 'F05', 'F09', 'F06', 'F07', 'F13', 'F10', 'F08', 'F11'];
  let settings = { responsable: '', legajo: '', proyecto: '', inspector: '', patrones: '' };
  let cur = null, saveT = null, filter = 'todos', selForm = 'F12';

  function toast(m, ms = 2600) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
  function setTitle(t, sub, back) {
    $('#title').innerHTML = esc(t) + (sub ? `<small>${esc(sub)}</small>` : '');
    $('#backBtn').classList.toggle('hidden', !back);
  }
  function dialog(title, body, buttons) {
    const d = $('#dlg'); $('#dlgH').textContent = title; $('#dlgB').innerHTML = body; const f = $('#dlgF'); f.innerHTML = '';
    return new Promise((res) => {
      buttons.forEach((b) => { const e = document.createElement('button'); e.className = 'btn ' + (b.cls || ''); e.textContent = b.t; e.onclick = () => { d.close(); res(b.v); }; f.appendChild(e); });
      d.onclose = () => res(undefined); d.showModal();
    });
  }
  const uid = () => 'C' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();

  // ---------- Red ----------
  function net() { const n = $('#net'); const on = navigator.onLine; n.textContent = on ? 'En línea' : 'Sin señal'; n.classList.toggle('off', !on); }
  addEventListener('online', net); addEventListener('offline', net); net();

  // ---------- Router ----------
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  addEventListener('hashchange', route);
  $('#backBtn').onclick = () => history.length > 1 ? history.back() : go('#/');
  $('#setBtn').onclick = () => go('#/ajustes');
  async function route() {
    flush();
    const h = location.hash || '#/';
    window.scrollTo(0, 0);
    if (h.startsWith('#/e/')) return viewForm(decodeURIComponent(h.slice(4)));
    if (h === '#/nuevo') return viewSelect();
    if (h === '#/ajustes') return viewSettings();
    return viewHome();
  }

  // ---------- Estado de un ensayo ----------
  function stats(rec) {
    const reg = REG[rec.regId]; let ok = 0, nc = 0, na = 0;
    reg.items.forEach((_, i) => { const r = rec.res[i] && rec.res[i].r; if (r === 'OK') ok++; else if (r === 'NC') nc++; else if (r === 'NA') na++; });
    return { ok, nc, na, tot: reg.items.length, done: ok + nc + na };
  }
  function newRec(regId, base) {
    const reg = REG[regId];
    const h = base ? { ...base.h, tag: '', pid: base.h.pid, ident: '', fecha: today() } : { proyecto: settings.proyecto, sistema: '', subsistema: '', tag: '', pid: '', fecha: today(), ubic: '', ident: '', pkDesde: '', pkHasta: '' };
    return {
      id: uid(), regId, form: reg.form, createdAt: Date.now(), updatedAt: Date.now(), status: 'borrador',
      h, extra: {}, instr: {}, res: {}, tablas: {}, carrera: { tol: '1', recorrido: '', rows: [] },
      lazo: { on: false, lrv: '', urv: '', unidad: '', senal: '4-20 mA', tol: '0.5', destino: '', obs: '', rows: [] },
      cierre: '', punch: ['', '', ''], obs: '', fotos: [],
      firmas: { resp: { nombre: settings.responsable, img: '' }, insp: { nombre: settings.inspector, img: '' } }, cerrado: null
    };
  }
  function save() { if (!cur || cur.cerrado) return; clearTimeout(saveT); saveT = setTimeout(() => { cur.updatedAt = Date.now(); DB.put(cur); }, 400); }
  function flush() { if (saveT && cur && !cur.cerrado) { clearTimeout(saveT); saveT = null; cur.updatedAt = Date.now(); DB.put(cur); } }

  // ---------- Inicio ----------
  async function viewHome() {
    cur = null; setTitle('Comisionado POPE005', 'Registros de pre-comisionado y comisionado', false);
    const all = (await DB.all()).sort((a, b) => b.updatedAt - a.updatedAt);
    const cl = all.filter((r) => r.cerrado), dr = all.filter((r) => !r.cerrado);
    const ncTot = all.reduce((s, r) => s + stats(r).nc, 0);
    const list = all.filter((r) => filter === 'todos' || (filter === 'borr' ? !r.cerrado : filter === 'cerr' ? r.cerrado : stats(r).nc > 0));
    view.innerHTML = `
      ${DB.volatile ? '<div class="alert warn">Este navegador no permite guardar datos en el teléfono: los ensayos se pierden al cerrar. Abrí la app desde Chrome o Safari e instalala en la pantalla de inicio.</div>' : ''}
      ${!settings.responsable ? `<div class="alert info">Primero cargá tu nombre en <b>Ajustes</b> (⚙). Así se completa solo en cada registro.</div>` : ''}
      <div class="stats">
        <div class="stat"><b>${all.length}</b><span>Ensayos</span></div>
        <div class="stat"><b>${dr.length}</b><span>Borradores</span></div>
        <div class="stat"><b>${cl.length}</b><span>Cerrados</span></div>
        <div class="stat"><b style="color:var(--nc)">${ncTot}</b><span>Puntos NC</span></div>
      </div>
      <div class="tabs">${[['todos', 'Todos'], ['borr', 'Borradores'], ['cerr', 'Cerrados'], ['nc', 'Con NC']].map(([k, t]) => `<button class="tab ${filter === k ? 'on' : ''}" data-f="${k}">${t}</button>`).join('')}</div>
      <div id="list">${list.length ? list.map(recRow).join('') : `<div class="empty"><b>${all.length ? 'Nada en este filtro' : 'Todavía no hay ensayos'}</b>Tocá <b>Nuevo ensayo</b> para elegir el registro del POPE005 y empezar.</div>`}</div>`;
    view.querySelectorAll('.tab').forEach((b) => (b.onclick = () => { filter = b.dataset.f; viewHome(); }));
    view.querySelectorAll('.rec').forEach((b) => (b.onclick = () => go('#/e/' + b.dataset.id)));
    bar.innerHTML = `<button class="fab" id="newBtn"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Nuevo ensayo</button>`;
    $('#newBtn').onclick = () => go('#/nuevo');
  }
  function recRow(r) {
    const reg = REG[r.regId], s = stats(r);
    const code = [r.h.sistema, r.h.subsistema, r.h.tag].filter(Boolean).join('-') || (r.h.pkDesde ? 'PK ' + r.h.pkDesde + ' – ' + r.h.pkHasta : 'Sin TAG');
    const st = r.cerrado ? '<span class="pill ok">Cerrado</span>' : `<span class="pill warn">${s.done}/${s.tot}</span>`;
    return `<div class="rec" data-id="${r.id}"><div class="ic">${r.form}</div><div class="t"><b>${esc(code)}</b><span>${esc(reg.desc)} · ${fmtD(r.h.fecha)}${s.nc ? ` · <b style="color:var(--nc);display:inline">${s.nc} NC</b>` : ''}${r.lazo && r.lazo.on ? ' · Lazo' : ''}</span></div>${st}</div>`;
  }

  // ---------- Selección de registro ----------
  function viewSelect() {
    setTitle('Nuevo ensayo', '¿Qué vas a verificar?', true); bar.innerHTML = '';
    view.innerHTML = `
      <input class="search" id="q" placeholder="Buscar: transmisor, válvula, tablero, PSV…" autocomplete="off">
      <div class="card"><h2>1 · Especialidad</h2><div class="chips" id="forms">${ORDER.map((k) => `<button class="chip ${k === selForm ? 'on' : ''}" data-k="${k}">${ESP_NAME[k]}<small>POPE005-${k}</small></button>`).join('')}</div></div>
      <div class="card"><h2>2 · Tipo de ítem / registro</h2><div id="regs"></div></div>`;
    const draw = () => {
      const q = $('#q').value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const regs = q ? Object.values(REG).filter((r) => (r.desc + ' ' + r.esp + ' ' + ESP_NAME[r.form]).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)) : FORM[selForm].regs;
      $('#regs').innerHTML = regs.map((r) => `<button class="regbtn" data-id="${r.id}"><span class="n">${r.form}</span><b>${esc(cap(r.desc))}</b><span class="tags">${r.lazo ? '<span class="pill blue">+ lazo</span>' : ''}${r.carrera ? '<span class="pill blue">+ carrera</span>' : ''}<span class="pill">${r.items.length} ptos</span></span></button>`).join('') || '<div class="empty">Sin resultados</div>';
      view.querySelectorAll('.regbtn').forEach((b) => (b.onclick = async () => { const rec = newRec(b.dataset.id); await DB.put(rec); location.replace('#/e/' + rec.id); }));
    };
    view.querySelectorAll('#forms .chip').forEach((b) => (b.onclick = () => { selForm = b.dataset.k; $('#q').value = ''; view.querySelectorAll('#forms .chip').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
    $('#q').oninput = draw; draw();
  }
  const ACR = /^(UM|TW|LG|TI|PSV|XNVP|XNBV|JB|CTI|HS|HD|BT|TK|SKID|IP|PEM|SAT|FAT|PAT|APE|TGS|P&ID)$/i;
  const cap = (s) => { const t = s.toLowerCase().replace(/[a-záéíóúñü&]+/gi, (w) => (ACR.test(w) ? w.toUpperCase() : w)); return t.charAt(0).toUpperCase() + t.slice(1); };

  // ---------- Formulario ----------
  async function viewForm(id) {
    const rec = await DB.get(id); if (!rec) return go('#/');
    cur = rec; const reg = REG[rec.regId], form = FORM[rec.form], ro = !!rec.cerrado;
    setTitle(cap(reg.desc), `POPE005-${rec.form} · ${ESP_NAME[rec.form]}`, true);
    const all = await DB.all();
    const opts = (k) => [...new Set(all.map((r) => r.h[k]).filter(Boolean))].slice(0, 30).map((v) => `<option value="${esc(v)}">`).join('');
    const fld = (k, label, o = {}) => `<label class="f ${o.req ? 'req' : ''}"><span>${esc(label)}</span><input data-h="${k}" value="${esc(rec.h[k])}" ${o.type ? `type="${o.type}"` : ''} ${o.list ? `list="dl-${k}"` : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${ro ? 'disabled' : ''} autocomplete="off" ${o.im ? `inputmode="${o.im}"` : ''}>${o.list ? `<datalist id="dl-${k}">${opts(k)}</datalist>` : ''}</label>`;
    const traza = reg.header === 'traza';
    let html = '';
    if (ro) html += `<div class="alert ok"><b>Registro cerrado</b> el ${new Date(rec.cerrado.at).toLocaleString('es-AR')} · huella <span class="code" style="padding:1px 6px">${rec.cerrado.hash}</span><br>Para cambiar algo, usá <b>Reabrir</b>: se genera una nueva huella.</div>`;
    html += `<div class="card"><h2>Encabezado <span class="pill" id="codeP"></span></h2><div class="grid2">
      ${fld('proyecto', 'Proyecto', { req: 1, list: 1 })}${fld('fecha', 'Fecha', { req: 1, type: 'date' })}
      ${traza ? fld('ubic', 'Ubicación', { req: 1, list: 1 }) + fld('pid', 'P&ID') + fld('pkDesde', 'Progresiva desde PK', { req: 1, im: 'decimal' }) + fld('pkHasta', 'Progresiva hasta PK', { im: 'decimal' })
      : fld('sistema', 'Sistema (XX)', { req: 1, list: 1, ph: '01', im: 'numeric' }) + fld('subsistema', 'Subsistema (YY)', { req: 1, list: 1, ph: '02', im: 'numeric' }) + fld('tag', reg.itemLabel === 'Item' ? 'Ítem' : 'TAG del equipo / ítem', { req: 1, ph: 'PT 7504' }) + fld('pid', 'P&ID') + fld('ubic', reg.ubicLabel, { list: 1 })}
      </div>${traza ? '' : `<label class="f" style="margin-top:10px"><span>Identificación del equipo / ítem${reg.extra.length ? '' : ' (datos de placa si corresponde)'}</span><textarea data-h="ident" rows="2" ${ro ? 'disabled' : ''}>${esc(rec.h.ident)}</textarea></label>`}
      <div class="small muted" style="margin-top:8px">Código según POPE005-A01: <span class="code" id="code"></span></div></div>`;
    if (reg.extra.length) html += `<details class="card" ${rec.cerrado ? '' : 'open'}><summary>Datos de placa / del equipo</summary><div class="grid2">${reg.extra.map((l) => `<label class="f"><span>${esc(l)}</span><input data-x="${esc(l)}" value="${esc(rec.extra[l])}" ${ro ? 'disabled' : ''}></label>`).join('')}</div></details>`;
    if (reg.tablaInstr) html += `<details class="card"><summary>Instrumentos asociados</summary><div class="scroll"><table class="tbl"><tr><th>Descripción</th><th>Marca</th><th>N° serie</th><th>Modelo</th><th>Señal ctrl.</th></tr>${reg.tablaInstr.map((n) => `<tr><td class="c">${n}</td>${['marca', 'serie', 'modelo', 'senal'].map((k) => `<td><input data-ins="${n}|${k}" value="${esc(rec.instr[n] && rec.instr[n][k])}" ${ro ? 'disabled' : ''}></td>`).join('')}</tr>`).join('')}</table></div></details>`;
    // checklist
    html += `<div class="card" id="chk"><h2>Lista de verificaciones <span class="pill" id="prog"></span></h2><div class="progress"><i id="progB"></i></div><div id="items">`;
    let lastSec = null;
    reg.items.forEach((it, i) => {
      const r = rec.res[i] || {};
      if (it.sec && it.sec !== lastSec) { html += `<div class="sec">${esc(it.sec)}</div>`; lastSec = it.sec; }
      html += `<div class="item" id="it${i}"><div class="q"><span class="num">${i + 1}</span><p>${esc(it.t)}</p></div>
        ${it.val ? `<div class="sub"><input data-val="${i}" placeholder="Valor" value="${esc(r.val)}" ${ro ? 'disabled' : ''}></div>` : ''}
        ${it.opts ? `<div class="seg" data-opt="${i}">${it.opts.map((o) => `<button class="${r.opt === o ? 'on cat' : ''}" data-v="${esc(o)}" ${ro ? 'disabled' : ''}>${esc(cap(o))}</button>`).join('')}</div>` : ''}
        <div class="seg" data-res="${i}">${['OK', 'NC', 'NA'].map((v) => `<button class="${v} ${r.r === v ? 'on' : ''}" data-v="${v}" ${ro ? 'disabled' : ''}>${v === 'NA' ? 'N/A' : v}</button>`).join('')}</div>
        <div class="seg cats ${r.r === 'NC' ? '' : 'hidden'}" data-cat="${i}"><span>Faltante</span>${['A', 'B'].map((v) => `<button class="${r.cat === v ? 'on cat' : ''}" data-v="${v}" ${ro ? 'disabled' : ''}>${v}</button>`).join('')}</div>
        <div class="sub ${r.r === 'NC' || r.obs ? '' : 'hidden'}" data-obsw="${i}"><input data-obs="${i}" placeholder="Observación del punto${r.r === 'NC' ? ' (obligatoria en NC)' : ''}" value="${esc(r.obs)}" ${ro ? 'disabled' : ''}></div>
      </div>`;
    });
    html += `</div><div class="small muted" style="margin-top:8px">Faltante <b>A</b>: impide la habilitación · <b>B</b>: no la impide, queda como pendiente.</div></div>`;
    // tablas
    (reg.tablas || []).forEach((tb, ti) => {
      html += `<div class="card"><h2>${esc(cap(tb.t))}</h2><div class="scroll"><table class="tbl"><tr><th></th>${tb.cols.map((c) => `<th>${c}</th>`).join('')}</tr>${tb.rows.map((rw, ri) => `<tr><td class="c">${rw}</td>${tb.cols.map((c, ci) => `<td><input inputmode="decimal" data-tb="${ti}|${ri}|${ci}" value="${esc(rec.tablas[ti] && rec.tablas[ti][ri] && rec.tablas[ti][ri][ci])}" ${ro ? 'disabled' : ''}></td>`).join('')}</tr>`).join('')}</table></div></div>`;
    });
    if (reg.carrera) {
      html += `<div class="card"><h2>Prueba de carrera (datos adquiridos)</h2><div class="grid2">
        <label class="f"><span>Recorrido total (mm)</span><input inputmode="decimal" data-cz="recorrido" value="${esc(rec.carrera.recorrido)}" ${ro ? 'disabled' : ''}></label>
        <label class="f"><span>Tolerancia (± %)</span><input inputmode="decimal" data-cz="tol" value="${esc(rec.carrera.tol)}" ${ro ? 'disabled' : ''}></label></div>
        <div class="scroll" style="margin-top:10px"><table class="tbl" id="czT"></table></div></div>`;
    }
    if (reg.lazo) {
      const lz = rec.lazo;
      html += `<div class="card" id="lazoC"><label class="switch"><input type="checkbox" id="lazoOn" ${lz.on ? 'checked' : ''} ${ro ? 'disabled' : ''}>Registrar prueba de lazo (25 · 50 · 75 · 100 %)</label>
        <div class="small muted" style="margin:6px 0 0 60px">Genera el Anexo del F12 con las lecturas. Los patrones van en el Anexo general del proyecto.</div>
        <div id="lazoB" class="${lz.on ? '' : 'hidden'}" style="margin-top:12px"><div class="grid2">
          <label class="f"><span>Rango mínimo (LRV)</span><input inputmode="decimal" data-lz="lrv" value="${esc(lz.lrv)}" ${ro ? 'disabled' : ''}></label>
          <label class="f"><span>Rango máximo (URV)</span><input inputmode="decimal" data-lz="urv" value="${esc(lz.urv)}" ${ro ? 'disabled' : ''}></label>
          <label class="f"><span>Unidad</span><input data-lz="unidad" list="dl-u" value="${esc(lz.unidad)}" ${ro ? 'disabled' : ''}><datalist id="dl-u">${['kg/cm2', 'bar', 'psi', 'kPa', '°C', 'mbar', 'inH2O', '%', 'm3/h', 'mm'].map((u) => `<option value="${u}">`).join('')}</datalist></label>
          <label class="f"><span>Tolerancia (± % del span)</span><input inputmode="decimal" data-lz="tol" value="${esc(lz.tol)}" ${ro ? 'disabled' : ''}></label>
          <label class="f"><span>Señal</span><input data-lz="senal" value="${esc(lz.senal)}" ${ro ? 'disabled' : ''}></label>
          <label class="f"><span>Destino (PLC / RTU / tag SCADA)</span><input data-lz="destino" value="${esc(lz.destino)}" ${ro ? 'disabled' : ''}></label></div>
          <div class="small muted" style="margin:10px 0 4px">El valor aplicado se calcula del rango; podés corregirlo. mA y lecturas son opcionales: cargá las que midas.</div>
          <div class="scroll"><table class="tbl" id="lzT"></table></div><div id="lzRes" style="margin-top:10px"></div>
          <label class="f" style="margin-top:10px"><span>Observaciones de la prueba</span><textarea data-lz="obs" rows="2" ${ro ? 'disabled' : ''}>${esc(lz.obs)}</textarea></label></div></div>`;
    }
    if (reg.cierre) html += `<div class="card"><h2>${esc(cap(reg.cierre))}</h2><div class="seg" style="margin-left:0" data-cierre>${['SI', 'NO'].map((v) => `<button class="${rec.cierre === v ? 'on ' + (v === 'SI' ? 'OK' : 'NC') : ''}" data-v="${v}" ${ro ? 'disabled' : ''}>${v === 'SI' ? 'Sí' : 'No'}</button>`).join('')}</div></div>`;
    if (reg.punch) html += `<div class="card"><h2>Punch list items</h2>${[0, 1, 2].map((k) => `<label class="f" style="margin-bottom:8px"><span>Ítem ${k + 1}</span><input data-pl="${k}" value="${esc(rec.punch[k])}" ${ro ? 'disabled' : ''}></label>`).join('')}</div>`;
    html += `<div class="card"><h2>Observaciones</h2><label class="f"><textarea id="obs" rows="3" placeholder="Observaciones generales del registro" ${ro ? 'disabled' : ''}>${esc(rec.obs)}</textarea></label></div>`;
    html += `<div class="card"><h2>Fotos de evidencia <span class="pill">${rec.fotos.length}</span></h2>${ro ? '' : `<label class="btn block"><input type="file" accept="image/*" capture="environment" multiple id="foto" hidden>📷 Agregar foto</label>`}<div class="thumbs" id="thumbs"></div></div>`;
    html += `<div class="card"><h2>Firmas</h2>${sigBlock('resp', 'Responsable Comisionado', rec, ro)}<div style="height:14px"></div>${sigBlock('insp', 'TGS · Inspección', rec, ro)}</div>`;
    html += `<div class="card"><h2>Acciones</h2><div class="row">
      <button class="btn" id="dupBtn">Duplicar para otro TAG</button>
      ${ro ? '<button class="btn" id="reBtn">Reabrir</button>' : ''}
      <button class="btn danger" id="delBtn">Eliminar</button></div></div>`;
    view.innerHTML = html;
    bar.innerHTML = ro
      ? `<div class="bottombar"><button class="btn primary" id="pdfBtn">Ver PDF</button><button class="btn cyan" id="shareBtn">Compartir PDF</button></div>`
      : `<div class="bottombar"><button class="btn" id="pdfBtn">PDF borrador</button><button class="btn primary" id="closeBtn">Cerrar y generar PDF</button></div>`;
    bind(rec, reg, form, ro);
  }
  function sigBlock(k, label, rec, ro) {
    const f = rec.firmas[k];
    return `<label class="f"><span>${label} – nombre y apellido</span><input data-fn="${k}" value="${esc(f.nombre)}" ${ro ? 'disabled' : ''}></label>
      <div class="sig" data-sig="${k}">${f.img ? `<img src="${f.img}" alt="firma">` : `<canvas></canvas><div class="hint">Firmá con el dedo</div>`}</div>
      ${ro ? '' : `<div style="text-align:right;margin-top:4px"><button class="btn" style="min-height:34px;font-size:13px" data-sclr="${k}">Borrar firma</button></div>`}`;
  }

  function bind(rec, reg, form, ro) {
    const upd = () => {
      const code = [rec.h.sistema, rec.h.subsistema, rec.h.tag].filter(Boolean).join(' – ');
      const c = $('#code'); if (c) c.textContent = code || '—';
      const s = stats(rec); $('#prog').textContent = `${s.done}/${s.tot}${s.nc ? ' · ' + s.nc + ' NC' : ''}`; $('#prog').className = 'pill ' + (s.nc ? 'nc' : s.done === s.tot ? 'ok' : 'warn');
      $('#progB').style.width = (100 * s.done / s.tot) + '%';
    };
    view.querySelectorAll('[data-h]').forEach((e) => (e.oninput = () => { rec.h[e.dataset.h] = e.value; upd(); save(); }));
    view.querySelectorAll('[data-x]').forEach((e) => (e.oninput = () => { rec.extra[e.dataset.x] = e.value; save(); }));
    view.querySelectorAll('[data-ins]').forEach((e) => (e.oninput = () => { const [n, k] = e.dataset.ins.split('|'); (rec.instr[n] = rec.instr[n] || {})[k] = e.value; save(); }));
    const R = (i) => (rec.res[i] = rec.res[i] || {});
    view.querySelectorAll('[data-res]').forEach((g) => g.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const i = g.dataset.res, r = R(i); r.r = r.r === b.dataset.v ? '' : b.dataset.v; if (r.r !== 'NC') r.cat = '';
      g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.v === r.r));
      $(`[data-cat="${i}"]`).classList.toggle('hidden', r.r !== 'NC');
      $(`[data-cat="${i}"]`).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.v === r.cat));
      $(`[data-obsw="${i}"]`).classList.toggle('hidden', !(r.r === 'NC' || r.obs));
      $(`#it${i}`).classList.remove('miss'); upd(); save();
    })));
    view.querySelectorAll('[data-cat]').forEach((g) => g.querySelectorAll('button').forEach((b) => (b.onclick = () => { const r = R(g.dataset.cat); r.cat = b.dataset.v; g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); x_cat(b); save(); })));
    const x_cat = (b) => b.classList.add('cat');
    view.querySelectorAll('[data-opt]').forEach((g) => g.querySelectorAll('button').forEach((b) => (b.onclick = () => { const r = R(g.dataset.opt); r.opt = b.dataset.v; g.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('cat', x === b); }); save(); })));
    view.querySelectorAll('[data-val]').forEach((e) => (e.oninput = () => { R(e.dataset.val).val = e.value; save(); }));
    view.querySelectorAll('[data-obs]').forEach((e) => (e.oninput = () => { R(e.dataset.obs).obs = e.value; save(); }));
    view.querySelectorAll('[data-tb]').forEach((e) => (e.oninput = () => { const [t, r, c] = e.dataset.tb.split('|'); ((rec.tablas[t] = rec.tablas[t] || {})[r] = rec.tablas[t][r] || {})[c] = e.value; save(); }));
    view.querySelectorAll('[data-pl]').forEach((e) => (e.oninput = () => { rec.punch[e.dataset.pl] = e.value; save(); }));
    const ob = $('#obs'); if (ob) ob.oninput = () => { rec.obs = ob.value; save(); };
    const ci = view.querySelector('[data-cierre]');
    if (ci) ci.querySelectorAll('button').forEach((b) => (b.onclick = () => { rec.cierre = b.dataset.v; ci.querySelectorAll('button').forEach((x) => { x.className = x === b ? 'on ' + (x.dataset.v === 'SI' ? 'OK' : 'NC') : ''; }); save(); }));
    // carrera
    if (reg.carrera) {
      const draw = () => {
        const c = CALC.carrera(rec.carrera);
        $('#czT').innerHTML = `<tr><th>%</th><th>mA</th><th>Teórico mm</th><th>Inicial %</th><th>Final %</th><th>Error %</th><th>Cumple</th></tr>` + c.rows.map((r, i) =>
          `<tr><td class="c">${r.p}</td><td class="c">${r.ma}</td><td class="c">${CALC.fx(r.teo, 1)}</td><td><input inputmode="decimal" data-czr="${i}|ini" value="${esc(rec.carrera.rows[i] && rec.carrera.rows[i].ini)}" ${ro ? 'disabled' : ''}></td><td><input inputmode="decimal" data-czr="${i}|fin" value="${esc(rec.carrera.rows[i] && rec.carrera.rows[i].fin)}" ${ro ? 'disabled' : ''}></td><td class="c" data-cze="${i}">${CALC.fx(r.err, 2)}</td><td class="res ${r.ok == null ? '' : r.ok ? 'ok' : 'nc'}" data-czo="${i}">${r.ok == null ? '' : r.ok ? 'SI' : 'NO'}</td></tr>`).join('');
        view.querySelectorAll('[data-czr]').forEach((e) => (e.oninput = () => { const [i, k] = e.dataset.czr.split('|'); (rec.carrera.rows[i] = rec.carrera.rows[i] || {})[k] = e.value; refresh(); save(); }));
      };
      const refresh = () => { const c = CALC.carrera(rec.carrera); c.rows.forEach((r, i) => { $(`[data-cze="${i}"]`).textContent = CALC.fx(r.err, 2); const o = $(`[data-czo="${i}"]`); o.textContent = r.ok == null ? '' : r.ok ? 'SI' : 'NO'; o.className = 'res ' + (r.ok == null ? '' : r.ok ? 'ok' : 'nc'); }); };
      view.querySelectorAll('[data-cz]').forEach((e) => (e.oninput = () => { rec.carrera[e.dataset.cz] = e.value; draw(); save(); }));
      draw();
    }
    // lazo
    if (reg.lazo) {
      const lz = rec.lazo;
      const draw = () => {
        const c = CALC.lazo(lz), u = lz.unidad ? ` (${esc(lz.unidad)})` : '';
        $('#lzT').innerHTML = `<tr><th>%</th><th>Aplicado${u}</th><th>Local${u}</th><th>mA</th><th>SCADA${u}</th><th>Err. %</th><th>OK</th></tr>` + c.rows.map((r, i) => {
          const v = (k) => esc(lz.rows[i] && lz.rows[i][k]);
          return `<tr><td class="c">${r.p}</td><td><input inputmode="decimal" data-lzr="${i}|apl" placeholder="${CALC.fx(r.apl, 3)}" value="${v('apl')}" ${ro ? 'disabled' : ''}></td><td><input inputmode="decimal" data-lzr="${i}|loc" value="${v('loc')}" ${ro ? 'disabled' : ''}></td><td><input inputmode="decimal" data-lzr="${i}|ma" placeholder="${CALC.fx(r.maEsp, 2)}" value="${v('ma')}" ${ro ? 'disabled' : ''}></td><td><input inputmode="decimal" data-lzr="${i}|scada" value="${v('scada')}" ${ro ? 'disabled' : ''}></td><td class="c" data-lze="${i}"></td><td class="res" data-lzo="${i}"></td></tr>`;
        }).join('');
        view.querySelectorAll('[data-lzr]').forEach((e) => (e.oninput = () => { const [i, k] = e.dataset.lzr.split('|'); (lz.rows[i] = lz.rows[i] || {})[k] = e.value; refresh(); save(); }));
        refresh();
      };
      const refresh = () => {
        const c = CALC.lazo(lz);
        c.rows.forEach((r, i) => {
          const errs = [r.eLoc, r.eSc, r.eMa].filter((e) => e != null); const mx = errs.length ? errs.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)) : null;
          $(`[data-lze="${i}"]`).textContent = CALC.fx(mx, 2);
          const o = $(`[data-lzo="${i}"]`); o.textContent = r.ok == null ? '' : r.ok ? 'SI' : 'NO'; o.className = 'res ' + (r.ok == null ? '' : r.ok ? 'ok' : 'nc');
          view.querySelectorAll(`[data-lzr^="${i}|"]`).forEach((inp) => { if (inp.dataset.lzr.endsWith('apl')) inp.placeholder = CALC.fx(r.apl, 3); });
        });
        $('#lzRes').innerHTML = c.res ? `<div class="alert ${c.res === 'APROBADO' ? 'ok' : c.res === 'NO APROBADO' ? 'nc' : 'warn'}"><b>Resultado: ${c.res}</b>${c.span ? '' : ' · cargá el rango'}</div>` : (c.span ? '' : '<div class="alert warn">Cargá el rango (LRV y URV) para calcular los valores aplicados.</div>');
      };
      $('#lazoOn').onchange = (e) => { lz.on = e.target.checked; $('#lazoB').classList.toggle('hidden', !lz.on); save(); };
      view.querySelectorAll('[data-lz]').forEach((e) => (e.oninput = () => { lz[e.dataset.lz] = e.value; if (['lrv', 'urv', 'tol', 'unidad'].includes(e.dataset.lz)) { if (e.dataset.lz === 'unidad') draw(); else refresh(); } save(); }));
      draw();
    }
    // fotos
    const thumbs = () => {
      $('#thumbs').innerHTML = rec.fotos.map((f, i) => `<div class="thumb"><img src="${f.data}" alt="">${ro ? '' : `<button data-fd="${i}" aria-label="Quitar">×</button>`}<input data-fc="${i}" placeholder="Leyenda" value="${esc(f.cap)}" ${ro ? 'disabled' : ''}></div>`).join('');
      view.querySelectorAll('[data-fd]').forEach((b) => (b.onclick = () => { rec.fotos.splice(+b.dataset.fd, 1); thumbs(); save(); }));
      view.querySelectorAll('[data-fc]').forEach((e) => (e.oninput = () => { rec.fotos[e.dataset.fc].cap = e.value; save(); }));
    };
    thumbs();
    const fi = $('#foto'); if (fi) fi.onchange = async () => { for (const f of fi.files) { try { rec.fotos.push(await shrink(f)); } catch (e) { toast('No se pudo leer la foto'); } } fi.value = ''; thumbs(); save(); };
    // firmas
    view.querySelectorAll('[data-fn]').forEach((e) => (e.oninput = () => { rec.firmas[e.dataset.fn].nombre = e.value; save(); }));
    if (!ro) view.querySelectorAll('.sig').forEach((s) => sigPad(s, rec));
    view.querySelectorAll('[data-sclr]').forEach((b) => (b.onclick = () => { const k = b.dataset.sclr; rec.firmas[k].img = ''; const s = $(`[data-sig="${k}"]`); s.innerHTML = '<canvas></canvas><div class="hint">Firmá con el dedo</div>'; sigPad(s, rec); save(); }));
    // acciones
    $('#pdfBtn').onclick = () => openPdf(rec, reg, form, false);
    const sb = $('#shareBtn'); if (sb) sb.onclick = () => openPdf(rec, reg, form, true);
    const cb = $('#closeBtn'); if (cb) cb.onclick = () => closeRec(rec, reg, form);
    $('#dupBtn').onclick = async () => { flush(); const n = newRec(rec.regId, rec); await DB.put(n); toast('Copia creada: mismo proyecto, sistema y subsistema. Cargá el TAG.'); location.hash = '#/e/' + n.id; };
    $('#delBtn').onclick = async () => { const v = await dialog('Eliminar ensayo', `<p>Se borra del teléfono el ensayo <b>${esc(rec.h.tag || rec.id)}</b>${rec.cerrado ? ' (cerrado)' : ''}. No se puede deshacer.</p>`, [{ t: 'Cancelar', v: 0 }, { t: 'Eliminar', v: 1, cls: 'danger' }]); if (v) { await DB.del(rec.id); cur = null; go('#/'); } };
    const rb = $('#reBtn'); if (rb) rb.onclick = async () => { const v = await dialog('Reabrir registro', '<p>El registro vuelve a borrador y pierde su huella. Al cerrarlo de nuevo se genera una revisión nueva.</p>', [{ t: 'Cancelar', v: 0 }, { t: 'Reabrir', v: 1, cls: 'primary' }]); if (v) { rec.rev = (rec.rev || 0) + 1; rec.cerrado = null; rec.status = 'borrador'; await DB.put(rec); viewForm(rec.id); } };
    upd();
  }

  function sigPad(box, rec) {
    const cv = box.querySelector('canvas'); if (!cv) return;
    const k = box.dataset.sig, ctx = cv.getContext('2d');
    const fit = () => { const r = box.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.scale(dpr, dpr); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b2a6b'; };
    fit();
    let drawing = false, last = null, dirty = false;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.onpointerdown = (e) => { drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); const h = box.querySelector('.hint'); if (h) h.remove(); };
    cv.onpointermove = (e) => { if (!drawing) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p; dirty = true; };
    cv.onpointerup = cv.onpointercancel = () => { if (!drawing) return; drawing = false; if (dirty) { rec.firmas[k].img = trimSig(cv); save(); } };
  }
  function trimSig(cv) {
    const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) return '';
    const pad = 8, tw = x1 - x0 + pad * 2, th = y1 - y0 + pad * 2;
    const t = document.createElement('canvas'); t.width = 500; t.height = 180; const c = t.getContext('2d');
    const s = Math.min(500 / tw, 180 / th); c.drawImage(cv, x0 - pad, y0 - pad, tw, th, (500 - tw * s) / 2, (180 - th * s) / 2, tw * s, th * s);
    return t.toDataURL('image/png');
  }
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const M = 1400, s = Math.min(1, M / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res({ data: c.toDataURL('image/jpeg', 0.72), w: c.width, h: c.height, cap: '' }); };
      img.onerror = rej; img.src = url;
    });
  }

  // ---------- Validación y cierre ----------
  function validate(rec, reg) {
    const e = [], miss = [];
    const h = rec.h;
    if (!h.proyecto) e.push('Proyecto'); if (!h.fecha) e.push('Fecha');
    if (reg.header === 'traza') { if (!h.ubic) e.push('Ubicación'); if (!h.pkDesde) e.push('Progresiva desde PK'); }
    else { if (!h.sistema) e.push('Sistema'); if (!h.subsistema) e.push('Subsistema'); if (!h.tag) e.push(reg.itemLabel === 'Item' ? 'Ítem' : 'TAG'); }
    reg.items.forEach((it, i) => { const r = rec.res[i] || {}; if (!r.r) miss.push(i); else if (r.r === 'NC') { if (!r.cat) e.push(`Punto ${i + 1}: falta categoría de faltante (A o B)`); if (!r.obs) e.push(`Punto ${i + 1}: falta la observación del NC`); } });
    if (miss.length) e.push(`Faltan resultados en ${miss.length} punto${miss.length > 1 ? 's' : ''} (${miss.slice(0, 8).map((i) => i + 1).join(', ')}${miss.length > 8 ? '…' : ''})`);
    if (reg.cierre && !rec.cierre) e.push(cap(reg.cierre) + ': indicar Sí o No');
    if (reg.lazo && rec.lazo.on) { const c = CALC.lazo(rec.lazo); if (!c.span) e.push('Prueba de lazo: falta el rango'); else if (c.res !== 'APROBADO' && c.res !== 'NO APROBADO') e.push('Prueba de lazo: faltan lecturas en algún punto'); }
    if (!rec.firmas.resp.nombre || !rec.firmas.resp.img) e.push('Firma y nombre del Responsable Comisionado');
    if (!rec.firmas.insp.nombre || !rec.firmas.insp.img) e.push('Firma y nombre de TGS · Inspección');
    return { e, miss };
  }
  async function hashRec(rec) {
    const o = JSON.stringify({ ...rec, cerrado: null, fotos: rec.fotos.map((f) => f.data.length + f.cap), updatedAt: 0 });
    try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(o)); return [...new Uint8Array(b)].slice(0, 6).map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(); }
    catch (e) { let h = 2166136261; for (let i = 0; i < o.length; i++) { h ^= o.charCodeAt(i); h = Math.imul(h, 16777619); } return ('00000000' + (h >>> 0).toString(16)).slice(-8).toUpperCase(); }
  }
  async function closeRec(rec, reg, form) {
    flush();
    const { e, miss } = validate(rec, reg);
    view.querySelectorAll('.item').forEach((x) => x.classList.remove('miss')); miss.forEach((i) => $(`#it${i}`).classList.add('miss'));
    if (e.length) { await dialog('Falta completar', `<div class="alert warn" style="margin:0">Para cerrar el registro completá:<ul>${e.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`, [{ t: 'Entendido', v: 1, cls: 'primary' }]); if (miss.length) $(`#it${miss[0]}`).scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const s = stats(rec);
    const v = await dialog('Cerrar registro', `<p>Resultado: <b>${s.ok} OK</b> · <b>${s.nc} NC</b> · <b>${s.na} N/A</b>${rec.lazo && rec.lazo.on ? ` · lazo <b>${CALC.lazo(rec.lazo).res}</b>` : ''}.</p><p class="small muted">Al cerrar, el registro queda bloqueado con una huella digital que figura en el PDF y en su QR.</p>`, [{ t: 'Cancelar', v: 0 }, { t: 'Cerrar y generar PDF', v: 1, cls: 'primary' }]);
    if (!v) return;
    rec.cerrado = { at: Date.now(), hash: await hashRec(rec) }; rec.status = 'cerrado'; rec.updatedAt = Date.now();
    await DB.put(rec); await viewForm(rec.id); openPdf(rec, reg, form, true);
  }
  async function openPdf(rec, reg, form, share) {
    flush();
    let doc; try { doc = PDFGEN.build(rec, reg, form, { patrones: settings.patrones }); } catch (e) { console.error(e); toast('Error al generar el PDF: ' + e.message, 5000); return; }
    const name = PDFGEN.fileName(rec, form), blob = doc.output('blob');
    window.__lastPdf = { name, size: blob.size };
    const file = new File([blob], name, { type: 'application/pdf' });
    if (share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name, text: `Registro POPE005-${form.code} ${[rec.h.sistema, rec.h.subsistema, rec.h.tag].filter(Boolean).join('-')}` }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000); toast('PDF descargado: ' + name);
  }

  // ---------- Ajustes ----------
  async function viewSettings() {
    cur = null; setTitle('Ajustes', 'Se guardan solo en este teléfono', true); bar.innerHTML = '';
    const all = await DB.all();
    view.innerHTML = `<div class="card"><h2>Mis datos</h2><div class="grid2">
      ${['responsable|Responsable Comisionado (nombre y apellido)', 'legajo|Legajo', 'proyecto|Proyecto por defecto', 'inspector|TGS · Inspección (nombre por defecto)'].map((x) => { const [k, l] = x.split('|'); return `<label class="f"><span>${l}</span><input data-s="${k}" value="${esc(settings[k])}"></label>`; }).join('')}
      </div><label class="f" style="margin-top:10px"><span>Referencia del Anexo general de patrones (sale en el anexo de lazo)</span><input data-s="patrones" value="${esc(settings.patrones)}" placeholder="Ej.: Anexo Patrones – Proyecto Ampliación PC Tratayén – Rev.0"></label></div>
      <div class="card"><h2>Respaldo</h2><p class="small muted" style="margin-top:0">${all.length} ensayos guardados en este teléfono. El respaldo incluye fotos y firmas; sirve para pasar los ensayos a otro equipo.</p>
      <div class="row"><button class="btn" id="expB">Exportar respaldo (.json)</button><button class="btn" id="csvB">Exportar resumen (.csv)</button><label class="btn"><input type="file" accept=".json,application/json" id="impI" hidden>Importar respaldo</label></div></div>
      <div class="card"><h2>Acerca de</h2><p class="small muted" style="margin:0">Catálogo POPE005 v${C.version}: ${Object.keys(REG).length} registros de ${C.forms.length} formularios (F05 a F13). Funciona sin conexión una vez instalada. Datos guardados solo en este teléfono hasta que se active la sincronización.</p></div>`;
    view.querySelectorAll('[data-s]').forEach((e) => (e.oninput = () => { settings[e.dataset.s] = e.value; DB.setKV('settings', settings); }));
    $('#expB').onclick = async () => dl(new Blob([JSON.stringify({ app: 'comisionado-pope005', at: new Date().toISOString(), ensayos: await DB.all() })], { type: 'application/json' }), `respaldo-comisionado_${today()}.json`);
    $('#csvB').onclick = async () => {
      const rows = [['id', 'formulario', 'registro', 'proyecto', 'sistema', 'subsistema', 'tag', 'fecha', 'estado', 'ok', 'nc', 'na', 'total', 'faltantes_A', 'faltantes_B', 'lazo', 'responsable', 'inspeccion', 'huella']];
      (await DB.all()).forEach((r) => { const s = stats(r), g = REG[r.regId]; const cats = Object.values(r.res).filter((x) => x.r === 'NC'); rows.push([r.id, 'POPE005-' + r.form, g.desc, r.h.proyecto, r.h.sistema, r.h.subsistema, r.h.tag || r.h.pkDesde, r.h.fecha, r.cerrado ? 'cerrado' : 'borrador', s.ok, s.nc, s.na, s.tot, cats.filter((x) => x.cat === 'A').length, cats.filter((x) => x.cat === 'B').length, r.lazo && r.lazo.on ? CALC.lazo(r.lazo).res : '', r.firmas.resp.nombre, r.firmas.insp.nombre, r.cerrado ? r.cerrado.hash : '']); });
      dl(new Blob(['﻿' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n')], { type: 'text/csv' }), `resumen-comisionado_${today()}.csv`);
    };
    $('#impI').onchange = async (ev) => {
      try { const j = JSON.parse(await ev.target.files[0].text()); let n = 0; for (const r of j.ensayos || []) { if (REG[r.regId] && !(await DB.get(r.id))) { await DB.put(r); n++; } } toast(`${n} ensayos importados`); viewSettings(); }
      catch (e) { toast('El archivo no es un respaldo válido'); }
    };
  }
  function dl(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  // ---------- Inicio ----------
  (async () => {
    const s = await DB.getKV('settings'); if (s) settings = { ...settings, ...s };
    addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    route();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  })();
})();
