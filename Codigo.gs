/******************************************************
 *  MI BANK · Backend (Google Apps Script)  v3 - Cuentas
 *  ?app=apuestas  -> Bank de apuestas
 *  ?app=finanzas  -> Mis finanzas (dividido por cuentas)
 *  Las hojas y columnas nuevas se crean solas.
 ******************************************************/

const HOJAS = {
  // ---- Bank de apuestas ----
  Apuestas:     ['id', 'fecha', 'partido', 'cuota', 'stake', 'resultado', 'ganancia'],
  CajaApuestas: ['id', 'fecha', 'tipo', 'monto', 'nota', 'vinculado', 'cuenta'],          // tipo: deposito | retiro
  // ---- Finanzas personales ----
  Finanzas:     ['id', 'fecha', 'tipo', 'categoria', 'monto', 'nota', 'origen', 'cuenta'], // tipo: ingreso | gasto | transferencia
  Traslados:    ['id', 'fecha', 'desde', 'hacia', 'monto', 'nota'],                        // entre tus propias cuentas
  Cuentas:      ['cuenta', 'saldoInicial', 'color', 'logo', 'enTotal'],   // enTotal: SI/NO suma al balance general
  Categorias:   ['categoria', 'tipo', 'color'],
  // ---- Ajustes ----
  Config:       ['clave', 'valor']
};

const CONFIG_DEF = {
  ap_bankInicial: 100000,       // con cuánto arranca el bank de apuestas
  ap_metaGanancia: 200000,      // cuánto quieres ganar
  ap_cuenta: 'Nu',              // de dónde sale / a dónde vuelve la plata de apuestas
  fin_cuentaGastos: 'Nequi',    // cuenta que se marca por defecto al anotar un gasto
  fin_presupuesto: 600000,      // tope de gastos al mes
  pin_borrar: '1908'            // PIN para eliminar cuentas
};

const CUENTAS_DEF = [
  ['Nu', 0, '#820ad1'],
  ['Falabella', 0, '#007a33'],
  ['Nequi', 0, '#da0081']
];

/* Íconos de las cuentas (recortados de tu captura de la Play Store, 96x96).
   Se ponen solos la primera vez; puedes cambiarlos en Finanzas → Ajustes. */
const LOGOS = {
  'Nu': 'data:image/png;base64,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',
  'Falabella': 'data:image/png;base64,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',
  'Nequi': 'data:image/png;base64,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'
};


const CATS_DEF = [
  ['Comida', 'gasto', '#10b981'], ['Transporte', 'gasto', '#0ea5e9'], ['Universidad', 'gasto', '#8b5cf6'],
  ['Salidas', 'gasto', '#f59e0b'], ['Servicios', 'gasto', '#ef4444'], ['Otros gastos', 'gasto', '#64748b'],
  ['Monitoría', 'ingreso', '#059669'], ['Asesorías', 'ingreso', '#14b8a6'], ['Familia', 'ingreso', '#84cc16'],
  ['Otros ingresos', 'ingreso', '#94a3b8']
];

/* ---------- Páginas ---------- */
function doGet(e) {
  setup();
  const app = (e && e.parameter && e.parameter.app) || 'inicio';
  const archivo = { inicio: 'Inicio', apuestas: 'Apuestas', finanzas: 'Finanzas' }[app] || 'Inicio';
  const t = HtmlService.createTemplateFromFile(archivo);
  t.url = ScriptApp.getService().getUrl();
  return t.evaluate()
    .setTitle('Mis Finanzas')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)   // permite verla dentro de Google Sites
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setFaviconUrl('https://lh3.googleusercontent.com/d/1gXUfMbi2ToF_F6j2BHmCDrElyE2yEfeX=s128#.png');   // ícono azul con $
}

/** Devuelve el HTML de una página para cambiar de pantalla sin recargar
 *  (así la app funciona igual dentro de Google Sites). */
function paginaHtml(app) {
  const archivo = { inicio: 'Inicio', apuestas: 'Apuestas', finanzas: 'Finanzas' }[app] || 'Inicio';
  const t = HtmlService.createTemplateFromFile(archivo);
  t.url = ScriptApp.getService().getUrl();
  return t.evaluate().getContent();
}

/* ---------- Utilidades ---------- */
function ss_() { return SpreadsheetApp.getActive(); }

function setup() {
  const ss = ss_();
  Object.entries(HOJAS).forEach(([nombre, cab]) => {
    let h = ss.getSheetByName(nombre);
    if (!h) {
      h = ss.insertSheet(nombre);
      h.getRange(1, 1, 1, cab.length).setValues([cab]);
      h.setFrozenRows(1);
      if (nombre === 'Categorias') h.getRange(2, 1, CATS_DEF.length, 3).setValues(CATS_DEF);
      if (nombre === 'Cuentas') h.getRange(2, 1, CUENTAS_DEF.length, 5).setValues(CUENTAS_DEF.map(c => [...c, LOGOS[c[0]] || '', 'SI']));
    } else {
      // Si la hoja ya existía, agrega al final las columnas nuevas (ej. "cuenta")
      const actual = h.getRange(1, 1, 1, Math.max(h.getLastColumn(), 1)).getValues()[0].filter(String);
      const faltan = cab.filter(c => !actual.includes(c));
      if (faltan.length) h.getRange(1, actual.length + 1, 1, faltan.length).setValues([faltan]);
    }
    h.getRange(1, 1, 1, h.getLastColumn()).setFontWeight('bold').setBackground('#064e3b').setFontColor('#ffffff');
    if (nombre === 'Config') {
      const existentes = h.getLastRow() > 1 ? h.getRange(2, 1, h.getLastRow() - 1, 1).getValues().flat() : [];
      Object.entries(CONFIG_DEF).forEach(([k, v]) => { if (!existentes.includes(k)) h.appendRow([k, v]); });
    }
  });
  migrarV4_();
}

function cabecera_(h) {
  return h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0];
}

function leer_(nombre) {
  const ss = ss_(), tz = ss.getSpreadsheetTimeZone();
  const v = ss.getSheetByName(nombre).getDataRange().getValues();
  const cab = v.shift();
  return v.map((r, i) => {
    if (r.join('') === '') return null;
    const o = { _fila: i };
    cab.forEach((c, j) => {
      if (!c) return;
      let x = r[j];
      if (x instanceof Date) x = Utilities.formatDate(x, tz, 'yyyy-MM-dd');
      o[c] = x;
    });
    return o;
  }).filter(Boolean);
}

/** Escribe una fila respetando el orden REAL de columnas de la hoja */
function append_(nombre, obj) {
  const h = ss_().getSheetByName(nombre);
  h.appendRow(cabecera_(h).map(c => obj[c] ?? ''));
}

function buscarFila_(h, col, valor) {
  const n = h.getLastRow() - 1;
  if (n < 1) return -1;
  const v = h.getRange(2, col, n, 1).getValues();
  for (let i = 0; i < v.length; i++) if (String(v[i][0]) === String(valor)) return i + 2;
  return -1;
}
function col_(h, nombre) { return cabecera_(h).indexOf(nombre) + 1; }

function nuevoId_() { return Utilities.getUuid().slice(0, 8); }

function ganancia_(a) {
  const s = Number(a.stake) || 0, c = Number(a.cuota) || 0;
  if (a.resultado === 'G') return Math.round(s * (c - 1));
  if (a.resultado === 'P') return -s;
  return 0;
}

/* ---------- API ---------- */
function getDatos() {
  setup();
  const config = {};
  leer_('Config').forEach(r => config[r.clave] = r.valor);
  delete config.pin_borrar;   // el PIN no se manda a la página
  const d = { config };
  ['Apuestas', 'CajaApuestas', 'Finanzas', 'Traslados', 'Cuentas', 'Categorias'].forEach(n => d[n] = leer_(n));
  return d;
}

/** Migración v4 (se ejecuta una sola vez):
 *  - renombra la cuenta "X" a "Nequi" en todas las hojas
 *  - pone los íconos a Nu, Falabella y Nequi si no tienen */
function migrarV4_() {
  const ss = ss_(), hc = ss.getSheetByName('Config');
  if (buscarFila_(hc, 1, 'v4_migrado') > 0) return;
  const reemplazar = (hoja, cols) => {
    const h = ss.getSheetByName(hoja);
    if (!h || h.getLastRow() < 2) return;
    cols.forEach(c => {
      const col = col_(h, c); if (col < 1) return;
      const r = h.getRange(2, col, h.getLastRow() - 1, 1), v = r.getValues();
      if (v.some(x => x[0] === 'X')) r.setValues(v.map(x => [x[0] === 'X' ? 'Nequi' : x[0]]));
    });
  };
  const hcu = ss.getSheetByName('Cuentas');
  const nombres = hcu.getLastRow() > 1 ? hcu.getRange(2, 1, hcu.getLastRow() - 1, 1).getValues().flat() : [];
  if (nombres.includes('X') && !nombres.includes('Nequi')) {
    reemplazar('Cuentas', ['cuenta']);
    reemplazar('Finanzas', ['cuenta']);
    reemplazar('CajaApuestas', ['cuenta']);
    reemplazar('Traslados', ['desde', 'hacia']);
    reemplazar('Config', ['valor']);
    const f = buscarFila_(hcu, 1, 'Nequi');
    if (f > 0) hcu.getRange(f, col_(hcu, 'color')).setValue('#da0081');
  }
  // si fin_cuentaGastos seguía en "X" sin filas viejas, déjalo en Nequi
  const fg = buscarFila_(hc, 1, 'fin_cuentaGastos');
  if (fg > 0 && hc.getRange(fg, 2).getValue() === 'X') hc.getRange(fg, 2).setValue('Nequi');
  // logos
  const cl = col_(hcu, 'logo');
  Object.entries(LOGOS).forEach(([n, url]) => {
    const f = buscarFila_(hcu, 1, n);
    if (f > 0 && !hcu.getRange(f, cl).getValue()) hcu.getRange(f, cl).setValue(url);
  });
  hc.appendRow(['v4_migrado', 'SI']);
}

function agregar(hoja, obj) {
  if (!HOJAS[hoja] || ['Config', 'CajaApuestas', 'Cuentas'].includes(hoja)) throw new Error('Hoja inválida');
  if (hoja !== 'Categorias') obj.id = nuevoId_();
  if (hoja === 'Apuestas') {
    obj.resultado = obj.resultado || 'pendiente';
    obj.ganancia = ganancia_(obj);
  }
  if (hoja === 'Traslados' && obj.desde === obj.hacia) throw new Error('Elige dos cuentas distintas');
  append_(hoja, obj);
  return getDatos();
}

/** Depósito o retiro del bank de apuestas, ligado a una cuenta (por defecto Nu). */
function movimientoBank(obj) {
  const id = nuevoId_();
  append_('CajaApuestas', { id, fecha: obj.fecha, tipo: obj.tipo, monto: obj.monto, nota: obj.nota || '',
    vinculado: obj.vinculado ? 'SI' : 'NO', cuenta: obj.cuenta || '' });
  if (obj.vinculado) {
    const signo = obj.tipo === 'deposito' ? -1 : 1;
    append_('Finanzas', { id: nuevoId_(), fecha: obj.fecha, tipo: 'transferencia', categoria: 'Apuestas',
      monto: signo * Number(obj.monto), cuenta: obj.cuenta || '', origen: id,
      nota: obj.tipo === 'deposito' ? 'Enviado al bank de apuestas' : 'Retirado del bank de apuestas' });
  }
  return getDatos();
}

function marcarResultado(id, res) {
  const h = ss_().getSheetByName('Apuestas');
  const f = buscarFila_(h, col_(h, 'id'), id);
  if (f < 0) throw new Error('Apuesta no encontrada');
  const cab = cabecera_(h), fila = h.getRange(f, 1, 1, cab.length).getValues()[0], o = {};
  cab.forEach((c, i) => o[c] = fila[i]);
  o.resultado = res;
  h.getRange(f, col_(h, 'resultado')).setValue(res);
  h.getRange(f, col_(h, 'ganancia')).setValue(ganancia_(o));
  return getDatos();
}

function eliminar(hoja, id) {
  if (hoja === 'Cuentas' && !eliminar._conPin) throw new Error('Para eliminar una cuenta necesitas el PIN');
  const ss = ss_();
  const h = ss.getSheetByName(hoja);
  const clave = { Categorias: 'categoria', Cuentas: 'cuenta' }[hoja] || 'id';
  const f = buscarFila_(h, col_(h, clave), id);
  if (hoja === 'Finanzas' && f > 0 && h.getRange(f, col_(h, 'origen')).getValue())
    throw new Error('Esta transferencia se borra desde el bank de apuestas (Caja)');
  if (hoja === 'Cuentas') {
    const usada = leer_('Finanzas').some(x => x.cuenta === id) || leer_('Traslados').some(t => t.desde === id || t.hacia === id)
      || leer_('CajaApuestas').some(m => m.cuenta === id);
    if (usada) throw new Error('Esa cuenta tiene movimientos; no se puede borrar');
  }
  if (f > 0) h.deleteRow(f);
  if (hoja === 'CajaApuestas') {
    const hf = ss.getSheetByName('Finanzas');
    const ff = buscarFila_(hf, col_(hf, 'origen'), id);
    if (ff > 0) hf.deleteRow(ff);
  }
  return getDatos();
}

/** Elimina una cuenta solo con el PIN correcto (clave pin_borrar en Config) */
function eliminarCuenta(cuenta, pin) {
  const cfg = {};
  leer_('Config').forEach(r => cfg[r.clave] = r.valor);
  if (String(pin) !== String(cfg.pin_borrar || '1908')) throw new Error('PIN incorrecto');
  eliminar._conPin = true;
  try { return eliminar('Cuentas', cuenta); } finally { eliminar._conPin = false; }
}

/** Crea o actualiza una cuenta (nombre, saldo inicial, color) */
function guardarCuenta(c) {
  const h = ss_().getSheetByName('Cuentas');
  if (c.logo && String(c.logo).length > 48000) throw new Error('La imagen del logo es muy pesada');
  const f = buscarFila_(h, col_(h, 'cuenta'), c.cuenta);
  if (f > 0) {
    ['saldoInicial', 'color', 'logo', 'enTotal'].forEach(k => {
      if (c[k] !== undefined) h.getRange(f, col_(h, k)).setValue(k === 'saldoInicial' ? Number(c[k]) || 0 : c[k]);
    });
  } else {
    append_('Cuentas', { cuenta: c.cuenta, saldoInicial: Number(c.saldoInicial) || 0, color: c.color || '#64748b', logo: c.logo || '', enTotal: c.enTotal || 'SI' });
  }
  return getDatos();
}

function guardarConfig(cfg) {
  const h = ss_().getSheetByName('Config');
  Object.entries(cfg).forEach(([k, v]) => {
    const f = buscarFila_(h, 1, k);
    if (f > 0) h.getRange(f, 2).setValue(v); else h.appendRow([k, v]);
  });
  return getDatos();
}
