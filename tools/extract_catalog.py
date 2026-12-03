# Extrae los registros POPE005 F05..F13 a un catálogo JSON para la app.
import openpyxl, glob, json, re, sys, os
SRC = sys.argv[1]; OUT = sys.argv[2]
FORMS = {
 'F05': 'REGISTRO DE COMISIONADO DE VÁLVULAS', 'F06': 'REGISTRO DE COMISIONADO PIPING',
 'F07': 'REGISTRO DE COMISIONADO MECÁNICO', 'F08': 'REGISTRO DE COMISIONADO CIVIL',
 'F09': 'REGISTRO DE COMISIONADO ELÉCTRICO', 'F10': 'REGISTRO DE COMISIONADO PROTECCIÓN CATÓDICA',
 'F11': 'REGISTRO DE COMISIONADO GASODUCTO', 'F12': 'REGISTRO DE COMISIONADO INSTRUMENTACIÓN Y CONTROL',
 'F13': 'REGISTRO DE COMISIONADO ESPECÍFICO FILTRO SEPARADOR'}
def clean(s):
    s = re.sub(r'\s+', ' ', str(s)).strip()
    return s
def cells(ws):
    out = []
    for row in ws.iter_rows():
        v = [(c.column_letter, clean(c.value)) for c in row if c.value is not None and clean(c.value)]
        if v: out.append((row[0].row, v))
    return out
def parse_sheet(ws):
    rows = cells(ws); d = {'sheet': ws.title, 'items': [], 'extra': [], 'cierre': None}
    flat = [(r, col, t) for r, v in rows for col, t in v]
    txt = lambda: [t for _, _, t in flat]
    d['traza'] = any(t.startswith('PROGRESIVAS') for t in txt())
    d['itemLabel'] = 'Item' if any(t == 'Item:' for t in txt()) else 'TAG del Equipo / Item'
    d['ubicLabel'] = 'Servicio' if any(t == 'Servicio:' for t in txt()) else 'Ubicación'
    for r, v in rows:
        ts = [t for _, t in v]
        if ts[0] == 'REGISTRO DE COMISIONADO' or (len(ts) > 1 and ts[1].startswith('ESPECIALIDAD')): pass
    # especialidad: fila 3, celda W
    for r, v in rows:
        if r == 3 and len(v) > 1: d['especialidad'] = v[-1][1]
    desc = None
    for r, col, t in flat:
        if t.startswith('Descripción:') or t.startswith('DESCRIPCION:'):
            rest = t.split(':', 1)[1].strip()
            if rest: desc = rest
            else:
                same = [tt for rr, cc, tt in flat if rr == r and (len(cc), cc) > (len(col), col)]
                desc = same[0] if same else ''
            break
    d['desc'] = (desc or '').rstrip('.- ').strip()
    # zona de items
    start = next((r for r, v in rows if any(t.startswith('Orden') for _, t in v)), None)
    hdr_rows = [(r, v) for r, v in rows if start and 11 < r < start]
    for r, v in hdr_rows:
        for col, t in v:
            if t.endswith(':') or t in ('MODELO', 'NRO DE SERIE'):
                lab = t.rstrip(':').strip()
                if lab not in ('P&ID', 'SERVICIO') : d['extra'].append(lab)
    sec = None
    for r, v in rows:
        if not start or r <= start: continue
        m = dict(v); b = m.get('B', ''); dtx = m.get('D', '')
        if b.startswith('Referencia'): break
        if b.startswith('CONTINUA'): continue
        if b.startswith('PUNCH'): d['punch'] = True; break
        if 'LIBERADO' in b.upper(): d['cierre'] = b.rstrip('.'); continue
        if dtx.startswith('CHEQUEO ACEPTADO'): d['cierre'] = 'CHEQUEO ACEPTADO'; continue
        if dtx:
            it = {'t': dtx}
            others = [t for c, t in v if c not in ('B', 'D') and not re.fullmatch(r'\d+', t)]
            if others: it['opts'] = others
            if sec: it['sec'] = sec
            d['items'].append(it)
        elif b and not re.fullmatch(r'\d+', b):
            sec = b.title()
    return d

catalog = {'version': 1, 'forms': []}
files = sorted(glob.glob(os.path.join(SRC, '*POPE005-F*.xlsx')))
for f in files:
    code = re.search(r'POPE005-(F\d\d)', f).group(1)
    if code not in FORMS: continue
    wb = openpyxl.load_workbook(f, data_only=True)
    sheets = [parse_sheet(ws) for ws in wb.worksheets if not ws.title.lower().startswith('hoja')]
    # agrupar hojas consecutivas con misma descripción (registros de varias hojas)
    groups = []
    for s in sheets:
        key = re.sub(r'[^A-Z]', '', s['desc'].upper())[:12]
        if groups and groups[-1]['key'] == key: groups[-1]['parts'].append(s)
        else: groups.append({'key': key, 'parts': [s]})
    regs = []
    for g in groups:
        p0 = g['parts'][0]
        items = []; seen = set()
        for p in g['parts']:
            here = set()
            for it in p['items']:
                k = it['t'].upper()
                if k in seen: continue
                here.add(k); items.append(it)
            seen |= here
        extra = []
        for p in g['parts']:
            for e in p['extra']:
                if e not in extra: extra.append(e)
        reg = {'id': '', 'desc': p0['desc'] or FORMS[code], 'esp': p0.get('especialidad', ''),
               'header': 'traza' if p0['traza'] else 'planta', 'itemLabel': p0['itemLabel'],
               'ubicLabel': p0['ubicLabel'], 'extra': extra, 'items': items,
               'sheets': [p['sheet'].strip() for p in g['parts']]}
        cz = next((p['cierre'] for p in g['parts'] if p['cierre']), None)
        if cz: reg['cierre'] = cz
        if any(p.get('punch') for p in g['parts']): reg['punch'] = True
        regs.append(reg)
    for i, r in enumerate(regs, 1): r['id'] = f'{code}-{i:02d}'
    catalog['forms'].append({'code': code, 'title': FORMS[code], 'regs': regs})
json.dump(catalog, open(OUT, 'w'), ensure_ascii=False, indent=1)
for fm in catalog['forms']:
    for r in fm['regs']:
        print(r['id'], '|', r['desc'], '|', r['esp'], '|', r['header'], r['itemLabel'], r['ubicLabel'], '| items', len(r['items']), '| extra', r['extra'], '| sheets', r['sheets'], r.get('cierre',''), 'PUNCH' if r.get('punch') else '')
