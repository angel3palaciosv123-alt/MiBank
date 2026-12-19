/**
 * MiBank - Capa de datos Supabase (GitHub Pages)
 * Conserva logos por defecto de Nu, Nequi y Falabella cuando la cuenta no tiene logo personalizado.
 */
(function (global) {
  const SUPABASE_URL = 'https://pyjzkenbcfitraseayoo.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_EMhf2RLCWiS_jwRsswn6NQ_zc-Y9J0T';
  const HEADERS = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json'
  };

  // Iconos SVG integrados (Data URL) para las 3 cuentas por defecto: Nu, Nequi y Falabella
  const LOGO_NU = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='26' fill='%23820AD1'/%3E%3Ctext x='48' y='63' font-family='Inter,Arial,sans-serif' font-size='44' font-weight='800' text-anchor='middle' fill='%23FFFFFF'%3Enu%3C/text%3E%3C/svg%3E";
  const LOGO_NEQUI = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='26' fill='%23200020'/%3E%3Ccircle cx='34' cy='34' r='9' fill='%23FF0080'/%3E%3Cpath d='M32 68V40l32 28V28' stroke='%23FFFFFF' stroke-width='9' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3C/svg%3E";
  const LOGO_FALABELLA = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='26' fill='%23AAD63E'/%3E%3Cpath d='M36 70V34c0-7 5-12 13-12h15v12H52c-2.5 0-4 1.5-4 4v6h14v11H48v15H36z' fill='%23FFFFFF'/%3E%3C/svg%3E";

  const CUENTAS_DEFAULT = [
    { cuenta: 'Nu', saldoInicial: 0, color: '#820AD1', enTotal: 'SI', logo: LOGO_NU },
    { cuenta: 'Nequi', saldoInicial: 0, color: '#200020', enTotal: 'SI', logo: LOGO_NEQUI },
    { cuenta: 'Falabella', saldoInicial: 0, color: '#84B818', enTotal: 'SI', logo: LOGO_FALABELLA }
  ];

  function logoPorDefecto(nombre) {
    const n = String(nombre || '').trim().toLowerCase();
    if (n === 'nu' || n.includes('nubank') || n.includes('cuenta nu')) return { logo: LOGO_NU, color: '#820AD1' };
    if (n.includes('nequi')) return { logo: LOGO_NEQUI, color: '#200020' };
    if (n.includes('falabella') || n.includes('fallabela') || n.includes('cmr')) return { logo: LOGO_FALABELLA, color: '#84B818' };
    return null;
  }

  function normEnTotal(val) {
    if (val === false || val === 0) return 'NO';
    if (typeof val === 'string') {
      const up = val.trim().toUpperCase();
      if (up === 'NO' || up === 'FALSE' || up === '0') return 'NO';
    }
    return 'SI';
  }

  function normalizeConfig(rows) {
    if (Array.isArray(rows) && rows.length === 1 && rows[0] && typeof rows[0] === 'object' && !('clave' in rows[0])) {
      return rows[0];
    }
    const cfg = {};
    (rows || []).forEach(r => {
      if (r && r.clave !== undefined) cfg[r.clave] = r.valor;
    });
    return cfg;
  }

  async function sbGet(table) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, { headers: HEADERS });
    if (!r.ok) {
      const txt = await r.text().catch(() => '');
      throw new Error(`${table}: HTTP ${r.status} ${txt}`);
    }
    return r.json();
  }

  async function sbInsert(table, row) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST',
      headers: { ...HEADERS, Prefer: 'return=representation' },
      body: JSON.stringify(row)
    });
    if (!r.ok) throw new Error(await r.text() || `Error insertando en ${table}`);
    return r.json();
  }

  async function sbPatch(table, filterQuery, patch) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${filterQuery}`, {
      method: 'PATCH',
      headers: { ...HEADERS, Prefer: 'return=representation' },
      body: JSON.stringify(patch)
    });
    if (!r.ok) throw new Error(await r.text() || `Error actualizando ${table}`);
    return r.json();
  }

  async function sbDelete(table, filterQuery) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${filterQuery}`, {
      method: 'DELETE',
      headers: HEADERS
    });
    if (!r.ok) throw new Error(await r.text() || `Error eliminando en ${table}`);
  }

  const TABLA_MAP = {
    Apuestas: 'apuestas',
    CajaApuestas: 'caja_apuestas',
    Finanzas: 'finanzas',
    Traslados: 'traslados',
    Cuentas: 'cuentas',
    Categorias: 'categorias'
  };

  function calcGanancia(cuota, stake, resultado) {
    if (resultado === 'G') return Number(stake) * (Number(cuota) - 1);
    if (resultado === 'P') return -Number(stake);
    return 0;
  }

  function withFila(arr) {
    return (arr || []).map((x, i) => ({ ...x, _fila: x._fila ?? i + 1 }));
  }

  async function getDatos() {
    const [cfgRows, caja, apuestas, cuentasRaw, finanzas, traslados, categoriasRaw] = await Promise.all([
      sbGet('config').catch(() => []),
      sbGet('caja_apuestas').catch(() => []),
      sbGet('apuestas').catch(() => []),
      sbGet('cuentas').catch(() => []),
      sbGet('finanzas').catch(() => []),
      sbGet('traslados').catch(() => []),
      sbGet('categorias').catch(() => [])
    ]);

    const config = normalizeConfig(cfgRows);
    let cuentas = withFila(cuentasRaw).map(c => {
      const nombre = c.cuenta ?? c.nombre;
      const def = logoPorDefecto(nombre);
      return {
        ...c,
        cuenta: nombre,
        saldoInicial: Number(c.saldoInicial ?? c.saldo_inicial ?? 0) || 0,
        color: c.color || (def ? def.color : '#10b981'),
        logo: c.logo || (def ? def.logo : ''),
        enTotal: normEnTotal(c.enTotal ?? c.en_total ?? c.incluir_total)
      };
    });

    // Si todavía no hay cuentas en Supabase, mostrar Nu, Nequi y Falabella por defecto
    if (!cuentas.length) {
      cuentas = CUENTAS_DEFAULT.map((c, i) => ({ ...c, _fila: i + 1 }));
    }

    const categorias = withFila(categoriasRaw).map(c => ({
      ...c,
      categoria: c.categoria ?? c.nombre,
      tipo: (c.tipo || 'gasto').toLowerCase(),
      color: c.color || '#64748b'
    }));

    return {
      config,
      CajaApuestas: withFila(caja),
      Apuestas: withFila(apuestas),
      Cuentas: cuentas,
      Finanzas: withFila(finanzas),
      Traslados: withFila(traslados),
      Categorias: categorias
    };
  }

  async function guardarCuenta(obj) {
    const nombre = obj.cuenta;
    const def = logoPorDefecto(nombre);
    const patch = {};
    if (obj.saldoInicial !== undefined) patch.saldo_inicial = Number(obj.saldoInicial) || 0;
    if (obj.color !== undefined) patch.color = obj.color;
    if (obj.logo !== undefined) patch.logo = obj.logo;
    if (obj.enTotal !== undefined) patch.en_total = obj.enTotal !== 'NO';

    // Intentar actualizar por columna 'cuenta' o 'nombre'
    const res = await fetch(`${SUPABASE_URL}/rest/v1/cuentas?cuenta=eq.${encodeURIComponent(nombre)}`, {
      method: 'PATCH',
      headers: { ...HEADERS, Prefer: 'return=representation' },
      body: JSON.stringify(patch)
    });
    const text = await res.text();
    if (!res.ok || text.trim() === '[]') {
      const insertRow = {
        cuenta: nombre,
        saldo_inicial: Number(obj.saldoInicial ?? 0) || 0,
        color: obj.color || (def ? def.color : '#10b981'),
        logo: obj.logo !== undefined ? obj.logo : (def ? def.logo : ''),
        en_total: obj.enTotal !== 'NO'
      };
      await sbInsert('cuentas', insertRow).catch(() => {});
    }
    return getDatos();
  }

  async function eliminarCuenta(cuenta, pin) {
    const datos = await getDatos();
    const pinCfg = String(datos.config.pin || datos.config.fin_pin || '').trim();
    if (pinCfg && String(pin).trim() !== pinCfg) {
      throw new Error('PIN incorrecto');
    }
    await sbDelete('cuentas', `cuenta=eq.${encodeURIComponent(cuenta)}`);
    return getDatos();
  }

  async function guardarConfig(obj) {
    for (const [clave, valor] of Object.entries(obj)) {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/config?clave=eq.${encodeURIComponent(clave)}`, {
        method: 'PATCH',
        headers: { ...HEADERS, Prefer: 'return=representation' },
        body: JSON.stringify({ valor: String(valor) })
      });
      const txt = await r.text();
      if (!r.ok || txt.trim() === '[]') {
        await sbInsert('config', { clave, valor: String(valor) }).catch(() => {});
      }
    }
    return getDatos();
  }

  async function agregar(hoja, obj) {
    const tabla = TABLA_MAP[hoja] || hoja.toLowerCase();
    if (hoja === 'Apuestas') {
      await sbInsert('apuestas', { ...obj, ganancia: calcGanancia(obj.cuota, obj.stake, obj.resultado) });
    } else {
      await sbInsert(tabla, obj);
    }
    return getDatos();
  }

  async function marcarResultado(id, r, apuestasActuales) {
    const ap = (apuestasActuales || []).find(x => String(x.id) === String(id));
    if (!ap) throw new Error('Jugada no encontrada');
    await sbPatch('apuestas', `id=eq.${encodeURIComponent(id)}`, {
      resultado: r,
      ganancia: calcGanancia(ap.cuota, ap.stake, r)
    });
    return getDatos();
  }

  async function eliminar(hoja, id) {
    const tabla = TABLA_MAP[hoja] || hoja.toLowerCase();
    if (hoja === 'Categorias') {
      await sbDelete('categorias', `categoria=eq.${encodeURIComponent(id)}`);
    } else {
      await sbDelete(tabla, `id=eq.${encodeURIComponent(id)}`);
      if (hoja === 'CajaApuestas') {
        await sbDelete('finanzas', `origen=eq.${encodeURIComponent(id)}`).catch(() => {});
      }
    }
    return getDatos();
  }

  async function movimientoBank(m) {
    const insertedArr = await sbInsert('caja_apuestas', {
      fecha: m.fecha,
      tipo: m.tipo,
      monto: m.monto,
      nota: m.nota || '',
      cuenta: m.cuenta
    });
    const inserted = Array.isArray(insertedArr) ? insertedArr[0] : insertedArr;
    if (m.vinculado && inserted && inserted.id !== undefined) {
      await sbInsert('finanzas', {
        fecha: m.fecha,
        tipo: 'transferencia',
        categoria: m.tipo === 'deposito' ? 'Depósito a apuestas' : 'Retiro de apuestas',
        monto: m.tipo === 'deposito' ? -Math.abs(Number(m.monto)) : Math.abs(Number(m.monto)),
        nota: m.nota || '',
        cuenta: m.cuenta,
        origen: inserted.id
      }).catch(() => {});
    }
    return getDatos();
  }

  async function ejecutar(fn, args, contexto) {
    if (fn === 'getDatos') return getDatos();
    if (fn === 'agregar') return agregar(args[0], args[1]);
    if (fn === 'eliminar') return eliminar(args[0], args[1]);
    if (fn === 'guardarCuenta') return guardarCuenta(args[0]);
    if (fn === 'eliminarCuenta') return eliminarCuenta(args[0], args[1]);
    if (fn === 'guardarConfig') return guardarConfig(args[0]);
    if (fn === 'movimientoBank') return movimientoBank(args[0]);
    if (fn === 'marcarResultado') return marcarResultado(args[0], args[1], contexto && contexto.Apuestas);
    throw new Error('Operación no soportada: ' + fn);
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  global.MiBankAPI = {
    SUPABASE_URL,
    SUPABASE_KEY,
    LOGOS: { Nu: LOGO_NU, Nequi: LOGO_NEQUI, Falabella: LOGO_FALABELLA },
    logoPorDefecto,
    getDatos,
    ejecutar
  };
})(window);
