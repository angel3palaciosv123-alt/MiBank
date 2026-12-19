
/* MiBank - conexión directa con Supabase */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://pyjzkenbcfitraseayoo.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_EMhf2RLCWiS_jwRsswn6NQ_zc-Y9J0T';
  const REST = `${SUPABASE_URL}/rest/v1`;

  const DEFAULT = {
    config: {
      ap_bankInicial: 100000,
      ap_metaGanancia: 200000,
      ap_cuenta: 'Nu',
      fin_cuentaGastos: 'Nequi',
      fin_presupuesto: 600000,
      pin_borrar: '1908'
    },
    Apuestas: [],
    CajaApuestas: [],
    Finanzas: [],
    Traslados: [],
    Cuentas: [
      { cuenta: 'Nu', saldoInicial: 0, color: '#820ad1', logo: '', enTotal: 'SI' },
      { cuenta: 'Falabella', saldoInicial: 0, color: '#007a33', logo: '', enTotal: 'SI' },
      { cuenta: 'Nequi', saldoInicial: 0, color: '#da0081', logo: '', enTotal: 'SI' }
    ],
    Categorias: [
      ['Comida','gasto','#10b981'],
      ['Transporte','gasto','#0ea5e9'],
      ['Universidad','gasto','#8b5cf6'],
      ['Salidas','gasto','#f59e0b'],
      ['Servicios','gasto','#ef4444'],
      ['Otros gastos','gasto','#64748b'],
      ['Monitoría','ingreso','#059669'],
      ['Asesorías','ingreso','#14b8a6'],
      ['Familia','ingreso','#84cc16'],
      ['Otros ingresos','ingreso','#94a3b8']
    ].map(([categoria,tipo,color]) => ({ categoria,tipo,color }))
  };

  const TABLE = {
    Apuestas: 'apuestas',
    CajaApuestas: 'caja_apuestas',
    Finanzas: 'finanzas',
    Traslados: 'traslados',
    Cuentas: 'cuentas',
    Categorias: 'categorias',
    Config: 'config'
  };

  const FIELDS = {
    Apuestas: {
      id:'id', fecha:'fecha', partido:'partido',
      cuota:'cuota', stake:'stake',
      resultado:'resultado', ganancia:'ganancia'
    },
    CajaApuestas: {
      id:'id', fecha:'fecha', tipo:'tipo',
      monto:'monto', nota:'nota',
      vinculado:'vinculado', cuenta:'cuenta'
    },
    Finanzas: {
      id:'id', fecha:'fecha', tipo:'tipo',
      categoria:'categoria', monto:'monto',
      nota:'nota', origen:'origen', cuenta:'cuenta'
    },
    Traslados: {
      id:'id', fecha:'fecha', desde:'desde',
      hacia:'hacia', monto:'monto', nota:'nota'
    },
    Cuentas: {
      cuenta:'cuenta',
      saldoInicial:'saldo_inicial',
      color:'color',
      logo:'logo',
      enTotal:'en_total'
    },
    Categorias: {
      categoria:'categoria',
      tipo:'tipo',
      color:'color'
    }
  };

  const num = value => Number(value) || 0;

  const makeId = () =>
    'mb-' + Date.now().toString(36) + '-' +
    Math.random().toString(36).slice(2, 9);

  function toDb(section, obj) {
    const fields = FIELDS[section];
    if (!fields) throw new Error('Tabla no reconocida: ' + section);

    const result = {};
    Object.entries(fields).forEach(([front, back]) => {
      if (obj[front] !== undefined) result[back] = obj[front];
    });
    return result;
  }

  function fromDb(section, obj) {
    const reverse = Object.fromEntries(
      Object.entries(FIELDS[section]).map(([front, back]) => [back, front])
    );

    const result = {};
    Object.entries(obj).forEach(([key, value]) => {
      if (reverse[key]) result[reverse[key]] = value;
    });
    return result;
  }

  async function request(path, options = {}) {
    let response;

    try {
      response = await fetch(`${REST}/${path}`, {
        ...options,
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          ...(options.headers || {})
        }
      });
    } catch (error) {
      throw new Error('No se pudo conectar con Supabase. Revisa tu conexión a internet.');
    }

    const body = await response.text();

    if (!response.ok) {
      let message = body;
      try {
        const json = JSON.parse(body);
        message = json.message || json.details || json.hint || body;
      } catch (_) {}

      throw new Error(`Supabase (${response.status}): ${message}`);
    }

    if (!body) return null;

    try {
      return JSON.parse(body);
    } catch (_) {
      return body;
    }
  }

  async function list(section) {
    const data = await request(`${TABLE[section]}?select=*`);
    return (data || []).map(item => fromDb(section, item));
  }

  async function insert(section, obj) {
    return request(TABLE[section], {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(toDb(section, obj))
    });
  }

  async function upsert(section, obj, conflict) {
    return request(
      `${TABLE[section]}?on_conflict=${encodeURIComponent(conflict)}`,
      {
        method: 'POST',
        headers: {
          Prefer: 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify(toDb(section, obj))
      }
    );
  }

  async function patch(section, key, value, obj) {
    return request(
      `${TABLE[section]}?${key}=eq.${encodeURIComponent(value)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(toDb(section, obj))
      }
    );
  }

  async function del(section, key, value) {
    return request(
      `${TABLE[section]}?${key}=eq.${encodeURIComponent(value)}`,
      {
        method: 'DELETE',
        headers: { Prefer: 'return=representation' }
      }
    );
  }

  async function seedIfEmpty() {
    const [accounts, categories, config] = await Promise.all([
      list('Cuentas'),
      list('Categorias'),
      request('config?select=clave')
    ]);

    if (!accounts.length) {
      for (const item of DEFAULT.Cuentas) {
        await upsert('Cuentas', item, 'cuenta');
      }
    }

    if (!categories.length) {
      for (const item of DEFAULT.Categorias) {
        await upsert('Categorias', item, 'categoria');
      }
    }

    if (!config.length) {
      const rows = Object.entries(DEFAULT.config).map(
        ([clave, valor]) => ({ clave, valor })
      );

      await request('config?on_conflict=clave', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows)
      });
    }
  }

  async function getDatos() {
    const [
      Apuestas,
      CajaApuestas,
      Finanzas,
      Traslados,
      Cuentas,
      Categorias,
      cfgRows
    ] = await Promise.all([
      list('Apuestas'),
      list('CajaApuestas'),
      list('Finanzas'),
      list('Traslados'),
      list('Cuentas'),
      list('Categorias'),
      request('config?select=*')
    ]);

    const config = { ...DEFAULT.config };

    (cfgRows || []).forEach(item => {
      config[item.clave] = item.valor;
    });

    return {
      config,
      Apuestas: Apuestas.map((x, i) => ({ ...x, _fila: i })),
      CajaApuestas: CajaApuestas.map((x, i) => ({ ...x, _fila: i })),
      Finanzas: Finanzas.map((x, i) => ({ ...x, _fila: i })),
      Traslados: Traslados.map((x, i) => ({ ...x, _fila: i })),
      Cuentas: Cuentas.map((x, i) => ({ ...x, _fila: i })),
      Categorias: Categorias.map((x, i) => ({ ...x, _fila: i }))
    };
  }

  const gain = apuesta => {
    if (apuesta.resultado === 'G') {
      return Math.round(
        num(apuesta.stake) * (num(apuesta.cuota) - 1)
      );
    }

    if (apuesta.resultado === 'P') {
      return -num(apuesta.stake);
    }

    return 0;
  };

  async function run(fn, ...args) {
    await seedIfEmpty();

    switch (fn) {

      case 'getDatos':
        return getDatos();

      case 'agregar': {
        const section = args[0];
        const obj = { ...(args[1] || {}) };

        if (!FIELDS[section] ||
            ['CajaApuestas', 'Cuentas'].includes(section)) {
          throw new Error('Sección no válida');
        }

        if (section !== 'Categorias') {
          obj.id = obj.id || makeId();
        }

        if (section === 'Apuestas') {
          obj.resultado = obj.resultado || 'pendiente';
          obj.ganancia = gain(obj);
        }

        if (section === 'Traslados' && obj.desde === obj.hacia) {
          throw new Error('Elige dos cuentas distintas');
        }

        await insert(section, obj);
        return getDatos();
      }

      case 'movimientoBank': {
        const obj = args[0] || {};

        if (!['deposito', 'retiro'].includes(obj.tipo)) {
          throw new Error('Tipo de movimiento no válido');
        }

        const id = makeId();

        await insert('CajaApuestas', {
          id,
          fecha: obj.fecha,
          tipo: obj.tipo,
          monto: num(obj.monto),
          nota: obj.nota || '',
          vinculado: obj.vinculado ? 'SI' : 'NO',
          cuenta: obj.cuenta || ''
        });

        if (obj.vinculado) {
          await insert('Finanzas', {
            id: makeId(),
            fecha: obj.fecha,
            tipo: 'transferencia',
            categoria: 'Apuestas',
            monto: (obj.tipo === 'deposito' ? -1 : 1) * num(obj.monto),
            cuenta: obj.cuenta || '',
            origen: id,
            nota: obj.tipo === 'deposito'
              ? 'Enviado al bank de apuestas'
              : 'Retirado del bank de apuestas'
          });
        }

        return getDatos();
      }

      case 'marcarResultado': {
        const id = args[0];
        const resultado = args[1];

        const rows = await list('Apuestas');
        const item = rows.find(x => String(x.id) === String(id));

        if (!item) throw new Error('Apuesta no encontrada');

        await patch('Apuestas', 'id', id, {
          resultado,
          ganancia: gain({ ...item, resultado })
        });

        return getDatos();
      }

      case 'eliminar': {
        const section = args[0];
        const value = args[1];

        if (!TABLE[section] || section === 'Config') {
          throw new Error('Sección no válida');
        }

        const key =
          section === 'Categorias' ? 'categoria' :
          section === 'Cuentas' ? 'cuenta' : 'id';

        if (section === 'Finanzas') {
          const rows = await list('Finanzas');
          const item = rows.find(x => String(x.id) === String(value));

          if (item && item.origen) {
            throw new Error('Esta transferencia se borra desde el bank de apuestas (Caja)');
          }
        }

        if (section === 'Cuentas') {
          const [finanzas, traslados, caja] = await Promise.all([
            list('Finanzas'),
            list('Traslados'),
            list('CajaApuestas')
          ]);

          const usada =
            finanzas.some(x => x.cuenta === value) ||
            traslados.some(x => x.desde === value || x.hacia === value) ||
            caja.some(x => x.cuenta === value);

          if (usada) {
            throw new Error('Esa cuenta tiene movimientos; no se puede borrar');
          }
        }

        await del(section, key, value);

        if (section === 'CajaApuestas') {
          await del('Finanzas', 'origen', value);
        }

        return getDatos();
      }

      case 'eliminarCuenta': {
        const cuenta = args[0];
        const pin = args[1];

        const cfg = await request(
          'config?clave=eq.pin_borrar&select=valor'
        );

        if (String(pin) !== String(cfg[0]?.valor ?? '1908')) {
          throw new Error('PIN incorrecto');
        }

        return run('eliminar', 'Cuentas', cuenta);
      }

      case 'guardarCuenta': {
        const c = args[0] || {};

        if (!c.cuenta) {
          throw new Error('Escribe el nombre de la cuenta');
        }

        if (c.logo && String(c.logo).length > 48000) {
          throw new Error('La imagen del logo es demasiado pesada');
        }

        await upsert('Cuentas', {
          cuenta: c.cuenta,
          saldoInicial: num(c.saldoInicial),
          color: c.color || '#64748b',
          logo: c.logo || '',
          enTotal: c.enTotal || 'SI'
        }, 'cuenta');

        return getDatos();
      }

      case 'guardarConfig': {
        const rows = Object.entries(args[0] || {}).map(
          ([clave, valor]) => ({ clave, valor })
        );

        if (rows.length) {
          await request('config?on_conflict=clave', {
            method: 'POST',
            headers: {
              Prefer: 'resolution=merge-duplicates,return=minimal'
            },
            body: JSON.stringify(rows)
          });
        }

        return getDatos();
      }

      default:
        throw new Error('Operación no reconocida: ' + fn);
    }
  }

  window.MiBank = {
    run,

    async exportar() {
      return getDatos();
    },

    async importar(data) {
      if (!data || !data.config) {
        throw new Error('Archivo MiBank no válido');
      }

      for (const section of [
        'Apuestas',
        'CajaApuestas',
        'Finanzas',
        'Traslados'
      ]) {
        for (const item of (data[section] || [])) {
          const clean = { ...item };
          delete clean._fila;
          if (!clean.id) clean.id = makeId();
          await upsert(section, clean, 'id');
        }
      }

      for (const item of (data.Cuentas || [])) {
        await upsert('Cuentas', item, 'cuenta');
      }

      for (const item of (data.Categorias || [])) {
        await upsert('Categorias', item, 'categoria');
      }

      await run('guardarConfig', data.config);
      return getDatos();
    },

    async borrarDatos() {
      throw new Error(
        'Para borrar los datos, elimina los registros desde Supabase.'
      );
    }
  };

  console.log('MiBank: adaptador Supabase cargado correctamente.');
})();
