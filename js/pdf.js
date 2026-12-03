// Generación del PDF con el formato de los registros POPE005 (todo en el teléfono, sin conexión)
(function () {
  const PTS_LAZO = [25, 50, 75, 100];
  const PTS_CARRERA = [0, 25, 50, 75, 100, 75, 50, 25, 0];
  const num = (v) => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  const fx = (n, d = 2) => (n == null ? '' : (Math.round(n * 10 ** d) / 10 ** d).toFixed(d).replace('.', ','));

  // ---------- Cálculos compartidos con la app ----------
  const CALC = {
    PTS_LAZO, PTS_CARRERA, num, fx,
    lazo(lz) {
      const lrv = num(lz.lrv), urv = num(lz.urv), tol = num(lz.tol) ?? 0.5;
      const span = lrv != null && urv != null ? urv - lrv : null;
      const rows = PTS_LAZO.map((p, i) => {
        const r = (lz.rows && lz.rows[i]) || {};
        const apl = num(r.apl) ?? (span ? lrv + span * p / 100 : null);
        const loc = num(r.loc), scada = num(r.scada), ma = num(r.ma);
        const maEsp = 4 + 16 * p / 100;
        const eLoc = span && loc != null && apl != null ? (loc - apl) / span * 100 : null;
        const eSc = span && scada != null && apl != null ? (scada - apl) / span * 100 : null;
        const eMa = ma != null ? (ma - maEsp) / 16 * 100 : null;
        const errs = [eLoc, eSc, eMa].filter((e) => e != null);
        const ok = errs.length ? errs.every((e) => Math.abs(e) <= tol + 1e-9) : null;
        return { p, apl, loc, scada, ma, maEsp, eLoc, eSc, eMa, ok };
      });
      const done = rows.filter((r) => r.ok != null);
      const res = done.length === rows.length ? (rows.every((r) => r.ok) ? 'APROBADO' : 'NO APROBADO') : (done.length ? 'INCOMPLETO' : '');
      return { lrv, urv, tol, span, rows, res };
    },
    carrera(cz) {
      const R = num(cz.recorrido), tol = num(cz.tol) ?? 1;
      const rows = PTS_CARRERA.map((p, i) => {
        const r = (cz.rows && cz.rows[i]) || {};
        const ini = num(r.ini), fin = num(r.fin);
        const med = fin != null ? fin : ini;
        const err = med != null ? med - p : null;
        return { p, ma: 4 + 16 * p / 100, teo: R != null ? R * p / 100 : null, ini, fin, err, ok: err != null ? Math.abs(err) <= tol + 1e-9 : null };
      });
      return { R, tol, rows };
    }
  };
  window.CALC = CALC;

  // ---------- utilidades de dibujo ----------
  const LAT = { 'φ': 'phi', 'Φ': 'Phi', 'Ω': 'Ohm', 'μ': 'u', '≤': '<=', '≥': '>=', '–': '-', '—': '-', '…': '...', '“': '"', '”': '"', '‘': "'", '’': "'", '´': "'", '•': '-', '→': '->', '±': '+/-' };
  const S = (t) => String(t == null ? '' : t).replace(/[^\x00-\xFF]/g, (c) => LAT[c] ?? '?');
  const W = 210, H = 297, M = 10, CW = 190;
  const NAVY = [29, 58, 125];

  function mk() {
    const { jsPDF } = window.jspdf;
    const d = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    d.setLineWidth(0.25); d.setDrawColor(40);
    return d;
  }
  function T(d, t, x, y, o = {}) {
    d.setFont('helvetica', o.b ? 'bold' : o.i ? 'italic' : 'normal');
    d.setFontSize(o.s || 8); d.setTextColor(...(o.c || [20, 20, 20]));
    d.text(S(t), x, y, { align: o.a || 'left', baseline: 'middle', maxWidth: o.w });
  }
  function wrap(d, t, w, s = 7.5, b = false) { d.setFont('helvetica', b ? 'bold' : 'normal'); d.setFontSize(s); return d.splitTextToSize(S(t), w); }
  function box(d, x, y, w, h, fill) { if (fill) { d.setFillColor(...fill); d.rect(x, y, w, h, 'FD'); } else d.rect(x, y, w, h); }

  function headerBlock(d, t1, t2, espLbl, esp) {
    const y = M, h = 20;
    box(d, M, y, 50, h); box(d, M + 50, y, 85, h); box(d, M + 135, y, 55, h);
    const lw = 38, lh = lw * (window.LOGO_RATIO || 0.41);
    try { d.addImage(window.LOGO_TGS, 'PNG', M + 6, y + (h - lh) / 2, lw, lh); } catch (e) { T(d, 'tgs', M + 25, y + 10, { b: 1, s: 18, a: 'center', c: NAVY }); }
    T(d, t1, M + 92.5, y + 7.5, { b: 1, s: 9.5, a: 'center' });
    T(d, t2, M + 92.5, y + 13, { b: 1, s: 9.5, a: 'center' });
    T(d, espLbl, M + 162.5, y + 7.5, { b: 1, s: 9.5, a: 'center' });
    T(d, esp, M + 162.5, y + 13, { b: 1, s: 9.5, a: 'center', w: 52 });
    return y + h;
  }
  // fila de encabezado con celdas [{l, v, w}]
  function hrow(d, y, cells, h = 6.2) {
    let x = M;
    cells.forEach((c) => {
      box(d, x, y, c.w, h);
      d.setFont('helvetica', 'bold'); d.setFontSize(8);
      const lw = c.l ? d.getTextWidth(S(c.l)) + 1.5 : 0;
      if (c.l) T(d, c.l, x + 1.2, y + h / 2, { b: 1 });
      if (c.v != null) {
        const vs = c.vs || 8;
        let v = S(c.v); d.setFont('helvetica', 'normal'); d.setFontSize(vs);
        while (v.length > 1 && d.getTextWidth(v) > c.w - lw - 2.5) v = v.slice(0, -1);
        T(d, v, x + 1.2 + lw, y + h / 2, { s: vs, b: c.vb });
      }
      x += c.w;
    });
    return y + h;
  }
  function footer(d, code, rev, fecha, cat) {
    d.setDrawColor(150); d.line(M, H - 12, W - M, H - 12); d.setDrawColor(40);
    T(d, 'Documento: ' + code, M, H - 9, { s: 7.5 });
    T(d, 'Categoría: ' + (cat || 'FORMULARIO') + '    Revisión: ' + rev, W / 2, H - 9, { s: 7.5, a: 'center' });
    T(d, 'Fecha: ' + fecha, W - M, H - 9, { s: 7.5, a: 'right' });
  }
  function trace(d, rec, meta) {
    T(d, `ID ${rec.id}  ·  ${rec.cerrado ? 'Huella ' + rec.cerrado.hash : 'BORRADOR – sin validez'}  ·  Generado ${meta.gen}  ·  App Comisionado POPE005`, M, H - 5, { s: 6, c: [120, 120, 120] });
  }
  function qr(d, text, x, y, size) {
    try {
      const q = window.qrcode(0, 'M'); q.addData(S(text)); q.make();
      const n = q.getModuleCount(), c = size / n; d.setFillColor(0, 0, 0);
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d.rect(x + k * c, y + r * c, c, c, 'F');
    } catch (e) {}
  }
  function watermark(d) {
    d.saveGraphicsState && d.saveGraphicsState();
    try { d.setGState(new d.GState({ opacity: 0.12 })); } catch (e) {}
    d.setFont('helvetica', 'bold'); d.setFontSize(80); d.setTextColor(192, 57, 43);
    d.text('BORRADOR', W / 2, H / 2, { align: 'center', angle: 35, baseline: 'middle' });
    d.restoreGraphicsState && d.restoreGraphicsState();
  }
  function firmas(d, y, rec, t1, t2) {
    const bw = CW / 2, bh = 30;
    [[rec.firmas.resp, t1], [rec.firmas.insp, t2]].forEach(([f, lbl], i) => {
      const x = M + i * bw; box(d, x, y, bw, bh);
      if (f && f.img) { try { d.addImage(f.img, 'PNG', x + 20, y + 1.5, 55, 19.8); } catch (e) {} }
      d.setDrawColor(150); d.line(x + 10, y + 21.5, x + bw - 10, y + 21.5); d.setDrawColor(40);
      T(d, (f && f.nombre) || '', x + bw / 2, y + 23.8, { s: 7.5, a: 'center', b: 1 });
      T(d, 'Firma y Aclaración / Sello', x + bw / 2, y + 26.4, { s: 6.5, a: 'center', i: 1 });
      T(d, lbl, x + bw / 2, y + 28.6, { s: 7, a: 'center', b: 1 });
    });
    return y + bh;
  }
  function obsBox(d, y, hgt, ol, title = 'Observaciones:') {
    box(d, M, y, CW, hgt); T(d, title, M + 1.5, y + 3, { b: 1, i: 1, s: 8 });
    d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(20); if (ol && ol.length) d.text(ol, M + 2, y + 7.2);
  }
  const hasMed = (reg) => !!(reg.carrera || (reg.tablas && reg.tablas.length));
  const RES_TXT = { OK: 'OK', NC: 'NC', NA: 'N/A' };
  const codeOf = (h) => [h.sistema, h.subsistema, h.tag].filter(Boolean).join(' - ');

  function itemText(it, r) {
    let t = it.t;
    if (it.val && r.val) t += ':  ' + r.val;
    if (it.opts) t += ':  ' + it.opts.map((o) => (r.opt === o ? '[X] ' : '[  ] ') + o).join('   ');
    return t;
  }

  // ---------- Registro principal ----------
  function drawRegistro(d, rec, reg, form, meta) {
    const h = rec.h, LIM = H - 16;
    const pages = [];
    const top = () => {
      pages.push(d.getNumberOfPages());
      let y = headerBlock(d, 'REGISTRO DE COMISIONADO', 'LISTA DE VERIFICACIONES', 'ESPECIALIDAD', reg.esp);
      if (reg.header === 'traza') {
        y = hrow(d, y, [{ l: 'PROYECTO:', v: h.proyecto, w: 160 }, { l: '', v: '', w: 30 }]);
        y = hrow(d, y, [{ l: 'UBICACIÓN:', v: h.ubic, w: 120 }, { l: 'FECHA:', v: meta.fecha, w: 70 }]);
        y = hrow(d, y, [{ l: 'DESCRIPCIÓN:', v: reg.desc, vb: 1, w: 190 }]);
        y = hrow(d, y, [{ l: 'PROGRESIVAS  DESDE PK:', v: h.pkDesde, w: 75 }, { l: 'HASTA PK:', v: h.pkHasta, w: 55 }, { l: 'P&ID:', v: h.pid, w: 60 }]);
      } else {
        y = hrow(d, y, [{ l: 'PROYECTO:', v: h.proyecto, w: 160 }, { l: '', v: '', w: 30 }]);
        y = hrow(d, y, [{ l: 'Sistema:', v: h.sistema, w: 120 }, { l: 'Fecha:', v: meta.fecha, w: 70 }]);
        y = hrow(d, y, [{ l: 'Subsistema:', v: h.subsistema, w: 105 }, { l: reg.ubicLabel + ':', v: h.ubic, w: 85 }]);
        y = hrow(d, y, [{ l: reg.itemLabel + ':', v: h.tag, w: 85 }, { l: 'Descripción:', v: reg.desc, vb: 1, vs: 7.5, w: 105 }]);
        y = hrow(d, y, [{ l: 'P&ID:', v: h.pid, w: 105 }, { l: 'Código:', v: codeOf(h), w: 85 }]);
      }
      return y;
    };
    let y = top();
    // Identificación + datos de placa
    if (reg.header !== 'traza') {
      const ex = (reg.extra || []).map((l) => (rec.extra[l] ? `${l}: ${rec.extra[l]}` : null)).filter(Boolean).join('   |   ');
      const txt = [h.ident, ex].filter(Boolean).join('   |   ');
      const ls = wrap(d, txt, CW - 4, 7.5);
      const bh = Math.max(9, 5 + ls.length * 3.3);
      box(d, M, y, CW, bh);
      T(d, 'Identificación del Equipo / Item' + (reg.extra && reg.extra.length ? ' (Datos de placa)' : ''), M + 1.5, y + 2.6, { s: 7, i: 1, c: [80, 80, 80] });
      d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(20); d.text(ls, M + 2, y + 6.2);
      y += bh;
    }
    // Instrumentos asociados (válvula de control)
    if (reg.tablaInstr) {
      y += 2; T(d, 'INSTRUMENTOS ASOCIADOS', M, y + 2, { b: 1, s: 7.5 }); y += 4;
      const cw = [40, 37, 37, 37, 39], hd = ['DESCRIPCIÓN', 'MARCA', 'N° DE SERIE', 'MODELO', 'SEÑAL DE CONTROL'];
      let x = M; hd.forEach((t, i) => { box(d, x, y, cw[i], 5, [235, 240, 248]); T(d, t, x + cw[i] / 2, y + 2.5, { s: 6.5, b: 1, a: 'center' }); x += cw[i]; }); y += 5;
      reg.tablaInstr.forEach((nm) => {
        const r = (rec.instr && rec.instr[nm]) || {};
        x = M; [nm, r.marca, r.serie, r.modelo, r.senal].forEach((v, i) => { box(d, x, y, cw[i], 4.8); T(d, v || '', i ? x + cw[i] / 2 : x + 1.2, y + 2.4, { s: 6.8, a: i ? 'center' : 'left', b: !i }); x += cw[i]; });
        y += 4.8;
      });
      y += 2;
    }
    // Tabla de verificaciones: página completa como el formulario original
    const SIG_H = 30, BOT = H - 15, SIG_Y = BOT - SIG_H;
    const cw = [12, 124, 24, 30];
    const thead = () => {
      let x = M; ['Orden', 'Verificar que:', 'Resultado', 'Faltante categoría'].forEach((t, i) => { box(d, x, y, cw[i], 7, [235, 240, 248]); T(d, t, i === 1 ? x + 2 : x + cw[i] / 2, y + 3.5, { b: 1, s: 7.5, a: i === 1 ? 'left' : 'center' }); x += cw[i]; });
      y += 7;
    };
    // elementos (subtítulos y puntos) con su alto natural
    const els = []; let lastSec = null;
    reg.items.forEach((it, i) => {
      if (it.sec && it.sec !== lastSec) { els.push({ sec: it.sec, h: 5 }); lastSec = it.sec; }
      const r = rec.res[i] || {};
      const ls = wrap(d, itemText(it, r), cw[1] - 3, 7.5);
      els.push({ i, r, ls, h: Math.max(5.6, ls.length * 3.05 + 1.9) });
    });
    // observaciones
    const obs = [];
    reg.items.forEach((it, i) => { const r = rec.res[i] || {}; if (r.obs) obs.push(`Pto ${i + 1}${r.r === 'NC' ? ' (NC' + (r.cat ? ' - Faltante ' + r.cat : '') + ')' : ''}: ${r.obs}`); });
    if (rec.obs) obs.push(rec.obs);
    if (hasMed(reg)) obs.push('Se adjunta Hoja de mediciones.');
    if (rec.lazo && rec.lazo.on) obs.push('Se adjunta Anexo – Protocolo de prueba de lazo (resultado: ' + (CALC.lazo(rec.lazo).res || 'sin datos') + ').');
    if ((rec.fotos || []).length) obs.push(`Se adjunta registro fotográfico (${rec.fotos.length} foto${rec.fotos.length > 1 ? 's' : ''}).`);
    const ol = wrap(d, obs.join('\n'), CW - 18, 7.5);
    const pl = (rec.punch || []).filter(Boolean), nPl = Math.max(3, pl.length);
    const tail = 7 + (reg.cierre ? 8 : 0) + (reg.punch ? 7 + 5 * nPl : 0) + Math.max(20, 8 + ol.length * 3.3) + SIG_H;
    y += 1; thead();
    let k = 0;
    while (k < els.length) {
      const rest = els.slice(k).reduce((a, e) => a + e.h, 0);
      if (y + rest + tail <= BOT) {
        // última hoja: estirar renglones (hasta 35 %) para ocupar la página como el original
        const room = BOT - tail - y - rest;
        const f = Math.min(1.35, 1 + room / rest);
        els.slice(k).forEach((e) => { e.h *= f; drawEl(e); });
        k = els.length; break;
      }
      if (y + els[k].h > BOT) { d.addPage(); y = top(); y += 1; thead(); continue; }
      drawEl(els[k]); k++;
    }
    function drawEl(e) {
      if (e.sec) { box(d, M, y, CW, e.h, [245, 247, 251]); T(d, e.sec.toUpperCase(), M + 14, y + e.h / 2, { b: 1, s: 7.5 }); y += e.h; return; }
      const r = e.r, rh = e.h; let x = M;
      box(d, x, y, cw[0], rh); T(d, String(e.i + 1), x + cw[0] / 2, y + rh / 2, { b: 1, s: 8, a: 'center' }); x += cw[0];
      box(d, x, y, cw[1], rh); d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(20); d.text(e.ls, x + 1.5, y + rh / 2 - (e.ls.length - 1) * 1.6, { baseline: 'middle' }); x += cw[1];
      const rc = r.r === 'OK' ? [27, 138, 75] : r.r === 'NC' ? [192, 57, 43] : [60, 60, 60];
      box(d, x, y, cw[2], rh); T(d, RES_TXT[r.r] || '', x + cw[2] / 2, y + rh / 2, { b: 1, s: 8.5, a: 'center', c: rc }); x += cw[2];
      box(d, x, y, cw[3], rh); T(d, r.r === 'NC' ? r.cat || '' : '', x + cw[3] / 2, y + rh / 2, { b: 1, s: 8.5, a: 'center' });
      y += rh;
    }
    if (y + tail > BOT + 0.5) { d.addPage(); y = top() + 2; }
    T(d, 'Referencia:   Resultado   OK (satisfactorio)     NC (No Cumple)     N/A (No Aplicable)     Faltante  A  o  B', M + 2, y + 3, { b: 1, i: 1, s: 7.3 }); y += 7;
    if (reg.cierre) {
      T(d, reg.cierre.toUpperCase() + ':', M + 2, y + 3, { b: 1, s: 8 });
      d.setFont('helvetica', 'bold'); d.setFontSize(8); const cx = M + 6 + d.getTextWidth(S(reg.cierre.toUpperCase() + ':'));
      ['SI', 'NO'].forEach((o, q) => { const xx = cx + q * 18; box(d, xx, y + 0.8, 4.4, 4.4); if (rec.cierre === o) T(d, 'X', xx + 2.2, y + 3, { b: 1, s: 8, a: 'center' }); T(d, o, xx + 6, y + 3, { s: 8 }); });
      y += 8;
    }
    if (reg.punch) {
      T(d, 'PUNCH LIST ITEMS', M, y + 2, { b: 1, s: 7.5 }); y += 4;
      for (let q = 0; q < nPl; q++) { box(d, M, y, 12, 5); T(d, String(q + 1), M + 6, y + 2.5, { a: 'center', s: 7.5, b: 1 }); box(d, M + 12, y, CW - 12, 5); T(d, pl[q] || '', M + 14, y + 2.5, { s: 7.5 }); y += 5; }
      y += 3;
    }
    obsBox(d, y, SIG_Y - y, ol);
    qr(d, `POPE005-${form.code}|${rec.id}|${codeOf(h)}|${meta.fecha}|${rec.cerrado ? rec.cerrado.hash : 'BORRADOR'}`, W - M - 13, SIG_Y - 14, 12);
    firmas(d, SIG_Y, rec, 'Responsable Comisionado', 'TGS · Inspección');
    return pages;
  }


  // ---------- Hoja de mediciones (carrera de válvula / tensiones y corrientes) ----------
  function drawMediciones(d, rec, reg, form, meta) {
    const h = rec.h;
    let y = headerBlock(d, 'REGISTRO DE COMISIONADO', 'HOJA DE MEDICIONES', 'ESPECIALIDAD', reg.esp);
    y = hrow(d, y, [{ l: 'PROYECTO:', v: h.proyecto, w: 130 }, { l: 'Fecha:', v: meta.fecha, w: 60 }]);
    y = hrow(d, y, [{ l: 'Sistema:', v: h.sistema, w: 95 }, { l: 'Subsistema:', v: h.subsistema, w: 95 }]);
    y = hrow(d, y, [{ l: reg.itemLabel + ':', v: h.tag, w: 85 }, { l: 'Descripción:', v: reg.desc, vb: 1, vs: 7.5, w: 105 }]);
    y = hrow(d, y, [{ l: 'P&ID:', v: h.pid, w: 105 }, { l: 'Código:', v: codeOf(h), w: 85 }]);
    y += 6;
    (reg.tablas || []).forEach((tb, ti) => {
      T(d, tb.t.toUpperCase(), M, y, { b: 1, s: 8 }); y += 3;
      const c0 = 50, cwi = (CW - c0) / tb.cols.length;
      let x = M + c0; box(d, M, y, c0, 7, [235, 240, 248]);
      tb.cols.forEach((c) => { box(d, x, y, cwi, 7, [235, 240, 248]); T(d, c, x + cwi / 2, y + 3.5, { b: 1, s: 8, a: 'center' }); x += cwi; }); y += 7;
      tb.rows.forEach((rw, ri) => {
        box(d, M, y, c0, 7); T(d, rw, M + 2, y + 3.5, { s: 8, b: 1 }); x = M + c0;
        tb.cols.forEach((c, ci) => { const v = rec.tablas && rec.tablas[ti] && rec.tablas[ti][ri] && rec.tablas[ti][ri][ci]; box(d, x, y, cwi, 7); T(d, v || '', x + cwi / 2, y + 3.5, { s: 9, a: 'center' }); x += cwi; });
        y += 7;
      });
      y += 8;
    });
    if (reg.carrera) {
      const cz = CALC.carrera(rec.carrera || {});
      T(d, 'DATOS ADQUIRIDOS – PRUEBA DE CARRERA', M, y, { b: 1, s: 8 });
      T(d, `Recorrido total: ${cz.R != null ? fx(cz.R, 1) + ' mm' : '-'}    Tolerancia: ±${fx(cz.tol, 1)} %`, W - M, y, { s: 7.5, a: 'right' }); y += 3;
      const ww = [20, 20, 32, 30, 30, 28, 30], hd = ['PUNTO %', 'mA', 'RECORRIDO TEÓRICO mm', 'RECORRIDO INICIAL %', 'RECORRIDO FINAL %', 'ERROR %', 'CUMPLE SI / NO'];
      let x = M; hd.forEach((t, i) => { box(d, x, y, ww[i], 9, [235, 240, 248]); const ls = wrap(d, t, ww[i] - 2, 6.8, true); d.setFont('helvetica', 'bold'); d.setFontSize(6.8); d.setTextColor(20); d.text(ls, x + ww[i] / 2, y + 4.5 - (ls.length - 1) * 1.4, { align: 'center', baseline: 'middle' }); x += ww[i]; }); y += 9;
      cz.rows.forEach((r) => {
        x = M; [r.p, fx(r.ma, 0), fx(r.teo, 1), fx(r.ini, 1), fx(r.fin, 1), fx(r.err, 2), r.ok == null ? '' : r.ok ? 'SI' : 'NO'].forEach((v, i) => {
          box(d, x, y, ww[i], 7); T(d, v, x + ww[i] / 2, y + 3.5, { s: 8.5, a: 'center', b: i === 0 || i === 6, c: i === 6 && r.ok === false ? [192, 57, 43] : [20, 20, 20] }); x += ww[i];
        });
        y += 7;
      });
      y += 6;
      const nd = cz.rows.filter((r) => r.ok != null), res = nd.length === cz.rows.length ? (nd.every((r) => r.ok) ? 'CUMPLE' : 'NO CUMPLE') : nd.length ? 'INCOMPLETA' : '';
      if (res) { box(d, M, y, CW, 9); T(d, 'RESULTADO DE LA PRUEBA DE CARRERA:', M + 3, y + 4.5, { b: 1, s: 9 }); T(d, res, M + 78, y + 4.5, { b: 1, s: 10, c: res === 'CUMPLE' ? [27, 138, 75] : [192, 57, 43] }); y += 13; }
    }
    const nl = wrap(d, 'Instrumentos utilizados: se registran en el Anexo General de Patrones del proyecto' + (meta.patrones ? ' (' + meta.patrones + ')' : '') + '.', CW, 7);
    d.setFont('helvetica', 'italic'); d.setFontSize(7); d.setTextColor(70); d.text(nl, M, y); y += nl.length * 3.1 + 4;
    const SIG_Y = H - 15 - 30;
    obsBox(d, y, SIG_Y - y, []);
    firmas(d, SIG_Y, rec, 'Responsable Comisionado', 'TGS · Inspección');
  }

  // ---------- Anexo prueba de lazo ----------
  function drawLazo(d, rec, reg, meta) {
    const h = rec.h, lz = rec.lazo, c = CALC.lazo(lz);
    let y = headerBlock(d, 'ANEXO POPE005-F12', 'PROTOCOLO DE PRUEBA DE LAZO', 'ESPECIALIDAD', 'INSTRUMENTACIÓN');
    y = hrow(d, y, [{ l: 'PROYECTO:', v: h.proyecto, w: 130 }, { l: 'Fecha:', v: meta.fecha, w: 60 }]);
    y = hrow(d, y, [{ l: 'Sistema:', v: h.sistema, w: 95 }, { l: 'Subsistema:', v: h.subsistema, w: 95 }]);
    y = hrow(d, y, [{ l: 'TAG:', v: h.tag, w: 70 }, { l: 'Descripción:', v: reg.desc, vb: 1, vs: 7.5, w: 120 }]);
    y = hrow(d, y, [{ l: 'Rango calibrado:', v: c.lrv != null && c.urv != null ? `${fx(c.lrv, 2)} a ${fx(c.urv, 2)} ${lz.unidad || ''}` : '', w: 95 }, { l: 'Señal:', v: lz.senal || '4-20 mA', w: 45 }, { l: 'Tolerancia:', v: `± ${fx(c.tol, 2)} % span`, w: 50 }]);
    y = hrow(d, y, [{ l: 'Destino de la señal (PLC / RTU / SCADA):', v: lz.destino, w: 190 }]);
    y += 4;
    T(d, 'LECTURAS', M, y, { b: 1, s: 8 }); y += 3;
    const u = lz.unidad ? ` (${lz.unidad})` : '';
    const ww = [16, 22, 22, 18, 20, 20, 24, 20, 28];
    const hd = ['Punto %', 'Valor aplicado' + u, 'Lectura local' + u, 'Error local %', 'mA esperado', 'mA medido', 'Lectura SCADA/HMI' + u, 'Error SCADA %', 'Cumple'];
    let x = M; hd.forEach((t, i) => { box(d, x, y, ww[i], 10, [235, 240, 248]); const ls = wrap(d, t, ww[i] - 2, 6.5, true); d.setFont('helvetica', 'bold'); d.setFontSize(6.5); d.setTextColor(20); d.text(ls, x + ww[i] / 2, y + 5 - (ls.length - 1) * 1.3, { align: 'center', baseline: 'middle' }); x += ww[i]; }); y += 10;
    c.rows.forEach((r) => {
      x = M;
      const err = r.eMa != null ? r.eMa : null;
      [r.p + ' %', fx(r.apl, 3), fx(r.loc, 3), fx(r.eLoc, 2), fx(r.maEsp, 2), fx(r.ma, 3), fx(r.scada, 3), fx(r.eSc, 2), r.ok == null ? '' : r.ok ? 'SI' : 'NO'].forEach((v, i) => {
        box(d, x, y, ww[i], 6.5); T(d, v, x + ww[i] / 2, y + 3.25, { s: 8, a: 'center', b: i === 0 || i === 8, c: i === 8 && r.ok === false ? [192, 57, 43] : [20, 20, 20] }); x += ww[i];
      });
      y += 6.5;
    });
    y += 4;
    const okc = c.res === 'APROBADO' ? [27, 138, 75] : c.res === 'NO APROBADO' ? [192, 57, 43] : [80, 80, 80];
    box(d, M, y, CW, 9); T(d, 'RESULTADO DE LA PRUEBA DE LAZO:', M + 3, y + 4.5, { b: 1, s: 9 }); T(d, c.res || 'SIN DATOS', M + 70, y + 4.5, { b: 1, s: 10, c: okc });
    y += 13;
    const crit = 'Criterio: el error se calcula como (lectura - valor aplicado) / span x 100 para la lectura local y la de SCADA/HMI, y como (mA medido - mA esperado) / 16 x 100 para la señal. Cada punto cumple si todos sus errores están dentro de la tolerancia indicada.';
    const pat = 'Patrones: los instrumentos patrón utilizados y sus certificados de calibración se registran en el Anexo General de Patrones del proyecto' + (meta.patrones ? ' (' + meta.patrones + ')' : '') + '.';
    const nl = wrap(d, crit + '\n' + pat, CW, 7);
    d.setFont('helvetica', 'italic'); d.setFontSize(7); d.setTextColor(70); d.text(nl, M, y); y += nl.length * 3.1 + 3;
    const SIG_Y = H - 15 - 30;
    obsBox(d, y, SIG_Y - y, wrap(d, lz.obs || '', CW - 4, 7.5));
    firmas(d, SIG_Y, rec, 'Responsable Comisionado', 'TGS · Inspección');
  }

  // ---------- Registro fotográfico ----------
  function drawFotos(d, rec, reg, form, meta) {
    const f = rec.fotos || []; if (!f.length) return;
    for (let p = 0; p < f.length; p += 6) {
      d.addPage();
      let y = headerBlock(d, 'REGISTRO FOTOGRÁFICO', 'POPE005-' + form.code, 'ESPECIALIDAD', reg.esp);
      y = hrow(d, y, [{ l: 'PROYECTO:', v: rec.h.proyecto, w: 130 }, { l: 'Fecha:', v: meta.fecha, w: 60 }]);
      y = hrow(d, y, [{ l: 'Código:', v: codeOf(rec.h) || rec.h.ubic, w: 95 }, { l: 'Descripción:', v: reg.desc, vb: 1, vs: 7.5, w: 95 }]);
      y += 4;
      f.slice(p, p + 6).forEach((ph, k) => {
        const col = k % 2, row = Math.floor(k / 2), x = M + col * 96, yy = y + row * 80;
        box(d, x, yy, 94, 76);
        try {
          const r = ph.h / ph.w; let iw = 90, ih = iw * r; if (ih > 66) { ih = 66; iw = ih / r; }
          d.addImage(ph.data, 'JPEG', x + (94 - iw) / 2, yy + 2 + (66 - ih) / 2, iw, ih);
        } catch (e) {}
        T(d, `Foto ${p + k + 1}${ph.cap ? ': ' + ph.cap : ''}`, x + 2, yy + 72, { s: 7.5, w: 90 });
      });
      footer(d, 'POPE005-' + form.code, form.rev, form.fecha, 'FORMULARIO – Registro fotográfico');
    }
  }

  window.PDFGEN = {
    build(rec, reg, form, opts = {}) {
      const d = mk();
      const meta = { fecha: (rec.h.fecha || '').split('-').reverse().join('/'), gen: new Date().toLocaleString('es-AR'), patrones: opts.patrones || '' };
      const pages = drawRegistro(d, rec, reg, form, meta);
      const nReg = d.getNumberOfPages();
      pages.forEach((pg, i) => {
        d.setPage(pg);
        d.setFillColor(255, 255, 255); d.rect(M + 160.3, M + 20.3, 29.4, 5.6, 'F');
        T(d, `Hoja: ${i + 1} de ${pages.length}`, M + 188.5, M + 23.1, { s: 8, a: 'right' });
      });
      for (let p = 1; p <= nReg; p++) { d.setPage(p); footer(d, 'POPE005-' + form.code, form.rev, form.fecha); }
      d.setPage(nReg);
      if (hasMed(reg)) {
        d.addPage(); drawMediciones(d, rec, reg, form, meta);
        footer(d, 'POPE005-' + form.code + ' – Hoja de mediciones', form.rev, form.fecha, 'FORMULARIO');
      }
      if (reg.lazo && rec.lazo && rec.lazo.on) {
        d.addPage(); drawLazo(d, rec, reg, meta);
        footer(d, 'POPE005-' + form.code + ' – Anexo prueba de lazo', '0', '12/2026', 'ANEXO DE REGISTRO');
      }
      drawFotos(d, rec, reg, form, meta);
      const n = d.getNumberOfPages();
      for (let p = 1; p <= n; p++) { d.setPage(p); trace(d, rec, meta); if (!rec.cerrado) watermark(d); }
      return d;
    },
    fileName(rec, form) {
      const code = [rec.h.sistema, rec.h.subsistema, rec.h.tag || rec.h.pkDesde].filter(Boolean).join('-') || rec.id;
      return `POPE005-${form.code}_${code}_${rec.h.fecha || ''}${rec.cerrado ? '' : '_BORRADOR'}.pdf`.replace(/[^\w.\-]+/g, '_');
    }
  };
})();
