# Ajustes curados sobre el catálogo extraído -> catalog.json definitivo de la app
import json, sys, re
c = json.load(open(sys.argv[1]))
REV = {f: {'rev': '0', 'fecha': '25/06/2013'} for f in ['F05','F06','F07','F08','F09','F10','F11','F12','F13']}
notes = []

def reg(rid):
    for f in c['forms']:
        for r in f['regs']:
            if r['id'] == rid: return r

for f in c['forms']:
    f.update(REV[f['code']])
    for r in f['regs']:
        r['esp'] = r['esp'].rstrip('.:').strip()
        r['desc'] = r['desc'].rstrip('.-').strip()
        r['extra'] = []
        if f['code'] == 'F12':
            r['lazo'] = True  # anexo de prueba de lazo opcional

# F13: descripción y numeración del pie (el Excel dice F05 por error)
r = reg('F13-01'); r['desc'] = 'FILTRO SEPARADOR'
notes.append('F13: el pie del Excel original dice "POPE005-F05"; en la app se usa POPE005-F13.')

# F12-01 Medidor de caudal: renumerado 1..13 (el Excel repetía el N° 9)
notes.append('F12 Medidor de caudal: los puntos 9 a 13 estaban todos numerados "9"; se renumeraron 9, 10, 11, 12 y 13.')
# F08-01 cerco: fila sin número
notes.append('F08 Cerco perimetral: el punto "portones" no tenía número; queda como punto 6 y se corre el resto.')

# F11: texto "Gasoductos" y cabecera de traza
for rr in c['forms']:
    if rr['code'] == 'F11':
        for r in rr['regs']: r['esp'] = 'GASODUCTOS'
r = reg('F11-04')
notes.append('F11 Excavación: el bloque "Voladura" reiniciaba la numeración en 1; queda numeración continua 1 a 11 con el subtítulo Voladura.')

# F07: datos de placa
for rid in ['F07-01', 'F07-02', 'F07-03']:
    reg(rid)['extra'] = ['Modelo', 'N° de serie']
r = reg('F07-01'); r['items'] = [i for i in r['items'] if i['t'] not in ('EQUIPO LIBERADO', 'OBSERVACIONES')]; r['cierre'] = 'EQUIPO LIBERADO'
r = reg('F07-04'); r['extra'] = ['Modelo', 'N° de serie', 'Tipo', 'Fabricante', 'Diagrama', 'Número / Posición', 'Tensión', 'Corriente', 'Potencia', 'Frecuencia', 'Cos φ', 'Velocidad', 'N° de fases', 'Conexión', 'Clase']

# F06-04 Estanqueidad: puntos con valor
r = reg('F06-04')
for it in r['items']:
    if it['t'] in ('PRESION DE OPERACIÓN', 'CRITERIO DE HERMETICIDAD', 'TIEMPO DE PRUEBA'): it['val'] = True

# F05-04 Válvula de control: unifica hojas 1-3 (la hoja 2 repetía puntos 1-6 y la 3 repetía 7-8)
r = reg('F05-04')
keep = [it for it in r['items'] if it['t'] not in ('LAS CONEXIONES RESPONDEN A LOS TÍPICOS DE INGENIERIA', 'TUBING MONTADOS Y AJUSTADOS')]
r['items'] = keep
r['extra'] = ['Servicio', 'Tipo', 'Marca', 'Modelo', 'N° de serie', 'Tamaño (pulg)', 'Recorrido', 'Bench set', 'Handwheel', 'Presión alim.', 'Tipo de asiento']
r['tablaInstr'] = ['SOLENOIDE', 'CONVERTIDOR IP', 'POSICIONADOR', 'IND. POSICIÓN', 'BOOSTER', 'CONTROLADOR']
r['carrera'] = True
notes.append('F05 Válvula de control: las 3 hojas se unificaron en un solo registro de 15 puntos (se quitaron los repetidos), con datos de la válvula, instrumentos asociados y la tabla de carrera 0-25-50-75-100-75-50-25-0 %. La sección "Unidad patrón" pasa al Anexo general de patrones.')

# F09-02 Motores eléctricos BT: estructura propia
r = reg('F09-02')
r['desc'] = 'MOTORES ELÉCTRICOS BT'
r['extra'] = ['Servicio', 'Tipo', 'Fabricante', 'Serie', 'N°', 'Diagrama', 'Número / Posición', 'Tensión', 'Corriente', 'Potencia', 'Frecuencia', 'Cos φ', 'Velocidad', 'N° de fases', 'Conexión', 'Clase']
r['nota'] = 'Abrir el acoplamiento a fin de separar el motor de la unidad de impulsión o remover del equipo, según corresponda.'
r['items'] = [{'t': t, 'sec': 'Controles previos'} for t in ['MONTAJE COMPLETO', 'VERIFICACIÓN DE LIMPIEZA', 'PUENTE CAJA BORNES VERIFICADOS', 'SENTIDO GIRO', 'AJUSTE DE PRENSACABLE VERIFICADO', 'ROTACIÓN LIBRE A MANO VERIFICADA', 'PLACA DE IDENTIFICACIÓN VERIFICADA']]
r['tablas'] = [
  {'t': 'Prueba de tensión aplicada a los bornes de alimentación de potencia', 'cols': ['R - S', 'S - T', 'R - T'], 'rows': ['Esperada (V)', 'De prueba (V)']},
  {'t': 'Prueba de corriente en bornes de potencia', 'cols': ['R', 'S', 'T'], 'rows': ['Esperada (A)', 'De prueba (A)']},
  {'t': 'Prueba de tensión aplicada a bornes de alimentación de heaters (si aplica)', 'cols': ['U - N'], 'rows': ['Esperada (V)', 'De prueba (V)']}]
r['cierre'] = 'EQUIPO LIBERADO'
notes.append('F09 Motores eléctricos BT: el campo "Instrumento utilizado" pasa al Anexo general de patrones.')

# F06-03 Skid: punch list libre
reg('F06-03')['punch'] = True

for f in c['forms']:
    for r in f['regs']:
        for it in r['items']:
            it['t'] = re.sub(r'\s+', ' ', it['t']).strip()

c['notas'] = notes
c['forms'].sort(key=lambda f: f['code'])
json.dump(c, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(notes), 'notas;', sum(len(f['regs']) for f in c['forms']), 'registros;', sum(len(r['items']) for f in c['forms'] for r in f['regs']), 'puntos')
