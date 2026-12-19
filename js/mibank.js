/* Mi Bank - sincronizacion directa con Supabase (sin inicio de sesion).
   IMPORTANTE: al usar politicas anonimas, cualquier persona con la URL y la clave
   publica puede leer/modificar los datos. No es un sistema privado. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://pyjzkenbcfitraseayoo.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_EMhf2RLCWiS_jwRsswn6NQ_zc-Y9J0T';
  const REST = `${SUPABASE_URL}/rest/v1`;
  const DEFAULT = {
    config: { ap_bankInicial: 100000, ap_metaGanancia: 200000, ap_cuenta: 'Nu', fin_cuentaGastos: 'Nequi', fin_presupuesto: 600000, pin_borrar: '1908' },
    Apuestas: [], CajaApuestas: [], Finanzas: [], Traslados: [],
    Cuentas: [
      { cuenta: 'Nu', saldoInicial: 0, color: '#820ad1', logo: '', enTotal: 'SI' },
      { cuenta: 'Falabella', saldoInicial: 0, color: '#007a33', logo: '', enTotal: 'SI' },
      { cuenta: 'Nequi', saldoInicial: 0, color: '#da0081', logo: '', enTotal: 'SI' }
    ],
    Categorias: [
      ['Comida','gasto','#10b981'],['Transporte','gasto','#0ea5e9'],['Universidad','gasto','#8b5cf6'],['Salidas','gasto','#f59e0b'],['Servicios','gasto','#ef4444'],['Otros gastos','gasto','#64748b'],['Monitoría','ingreso','#059669'],['Asesorías','ingreso','#14b8a6'],['Familia','ingreso','#84cc16'],['Otros ingresos','ingreso','#94a3b8']
    ].map(([categoria,tipo,color]) => ({categoria,tipo,color}))
  };
  const TABLE = { Apuestas:'apuestas', CajaApuestas:'caja_apuestas', Finanzas:'finanzas', Traslados:'traslados', Cuentas:'cuentas', Categorias:'categorias', Config:'config' };
  const FIELDS = {
    Apuestas: { fecha:'fecha', partido:'partido', cuota:'cuota', stake:'stake', resultado:'resultado', ganancia:'ganancia', id:'id' },
    CajaApuestas: { id:'id', fecha:'fecha', tipo:'tipo', monto:'monto', nota:'nota', vinculado:'vinculado', cuenta:'cuenta' },
    Finanzas: { id:'id', fecha:'fecha', tipo:'tipo', categoria:'categoria', monto:'monto', nota:'nota', origen:'origen', cuenta:'cuenta' },
    Traslados: { id:'id', fecha:'fecha', desde:'desde', hacia:'hacia', monto:'monto', nota:'nota' },
    Cuentas: { cuenta:'cuenta', saldoInicial:'saldo_inicial', color:'color', logo:'logo', enTotal:'en_total' },
    Categorias: { categoria:'categoria', tipo:'tipo', color:'color' }
  };
  const clone = x => JSON.parse(JSON.stringify(x));
  const makeId = () => 'mb-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,8);
  const num = x => Number(x) || 0;
  let cache = null;

  async function request(path, options = {}) {
    const response = await fetch(`${REST}/${path}`, {
      ...options,
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    const body = await response.text();
    if (!response.ok) {
      let message = body;
      try { const j = JSON.parse(body); message = j.message || j.details || j.hint || body; } catch (_) {}
      throw new Error(`Supabase (${response.status}): ${message}`);
    }
    return body ? JSON.parse(body) : null;
  }

  function toDb(section, obj) {
    const map = FIELDS[section];
    const out = {};
    Object.entries(map).forEach(([front, back]) => { if (obj[front] !== undefined) out[back] = obj[front]; });
    return out;
  }
  function fromDb(section, obj) {
    const reverse = Object.fromEntries(Object.entries(FIELDS[section]).map(([a,b]) => [b,a]));
    const out = {};
    Object.entries(obj).forEach(([k,v]) => { if (reverse[k]) out[reverse[k]] = v; });
    return out;
  }
  async function list(section) {
    const data = await request(`${TABLE[section]}?select=*`);
    return (data || []).map(x => fromDb(section, x));
  }
  async function upsert(section, obj, conflict) {
    return request(`${TABLE[section]}?on_conflict=${encodeURIComponent(conflict)}`, {
      method:'POST', headers:{Prefer:'resolution=merge-duplicates,return=representation'}, body:JSON.stringify(toDb(section,obj))
    });
  }
  async function insert(section, obj) {
    return request(TABLE[section], { method:'POST', headers:{Prefer:'return=representation'}, body:JSON.stringify(toDb(section,obj)) });
  }
  async function patch(section, key, value, obj) {
    return request(`${TABLE[section]}?${key}=eq.${encodeURIComponent(value)}`, { method:'PATCH', headers:{Prefer:'return=representation'}, body:JSON.stringify(toDb(section,obj)) });
  }
  async function del(section, key, value) {
    return request(`${TABLE[section]}?${key}=eq.${encodeURIComponent(value)}`, { method:'DELETE', headers:{Prefer:'return=representation'} });
  }

  async function seedIfEmpty() {
    const [accounts, categories, config] = await Promise.all([list('Cuentas'),list('Categorias'),request('config?select=*')]);
    if (!accounts.length) for (const x of DEFAULT.Cuentas) await upsert('Cuentas',x,'cuenta');
    if (!categories.length) for (const x of DEFAULT.Categorias) await upsert('Categorias',x,'categoria');
    if (!config.length) {
      const rows = Object.entries(DEFAULT.config).map(([clave,valor]) => ({clave,valor}));
      await request('config?on_conflict=clave',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(rows)});
    }
  }

  async function getDatos() {
    const [Apuestas,CajaApuestas,Finanzas,Traslados,Cuentas,Categorias,cfgRows] = await Promise.all([
      list('Apuestas'),list('CajaApuestas'),list('Finanzas'),list('Traslados'),list('Cuentas'),list('Categorias'),request('config?select=*')
    ]);
    const config = {...DEFAULT.config};
    (cfgRows || []).forEach(x => { config[x.clave] = x.valor; });
    cache = {config,Apuestas,CajaApuestas,Finanzas,Traslados,Cuentas,Categorias};
    Object.keys(cache).filter(k => k !== 'config').forEach(k => cache[k] = cache[k].map((x,i) => ({...x,_fila:i})));
    return clone(cache);
  }
  const refresh = async () => getDatos();
  const gain = a => a.resultado === 'G' ? Math.round(num(a.stake)*(num(a.cuota)-1)) : a.resultado === 'P' ? -num(a.stake) : 0;

  async function run(fn,...a) {
    await seedIfEmpty();
    switch (fn) {
      case 'getDatos': return refresh();
      case 'agregar': {
        const section=a[0], obj={...(a[1]||{})};
        if (!FIELDS[section] || ['CajaApuestas','Cuentas'].includes(section)) throw Error('Sección no válida');
        if (section !== 'Categorias') obj.id = makeId();
        if (section === 'Apuestas') { obj.resultado=obj.resultado||'pendiente'; obj.ganancia=gain(obj); }
        if (section === 'Traslados' && obj.desde===obj.hacia) throw Error('Elige dos cuentas distintas');
        await insert(section,obj); return refresh();
      }
      case 'movimientoBank': {
        const obj=a[0]||{}; if (!['deposito','retiro'].includes(obj.tipo)) throw Error('Tipo de movimiento no válido');
        const id=makeId();
        await insert('CajaApuestas',{id,fecha:obj.fecha,tipo:obj.tipo,monto:num(obj.monto),nota:obj.nota||'',vinculado:obj.vinculado?'SI':'NO',cuenta:obj.cuenta||''});
        if (obj.vinculado) await insert('Finanzas',{id:makeId(),fecha:obj.fecha,tipo:'transferencia',categoria:'Apuestas',monto:(obj.tipo==='deposito'?-1:1)*num(obj.monto),cuenta:obj.cuenta||'',origen:id,nota:obj.tipo==='deposito'?'Enviado al bank de apuestas':'Retirado del bank de apuestas'});
        return refresh();
      }
      case 'marcarResultado': {
        const id=a[0], resultado=a[1], rows=await list('Apuestas'), item=rows.find(x=>String(x.id)===String(id));
        if (!item) throw Error('Apuesta no encontrada');
        await patch('Apuestas','id',id,{resultado,ganancia:gain({...item,resultado})}); return refresh();
      }
      case 'eliminar': {
        const section=a[0], value=a[1];
        if (!TABLE[section] || section==='Config') throw Error('Sección no válida');
        const key=section==='Categorias'?'categoria':section==='Cuentas'?'cuenta':'id';
        if (section==='Finanzas') { const f=(await list(section)).find(x=>String(x.id)===String(value)); if(f&&f.origen) throw Error('Esta transferencia se borra desde el bank de apuestas (Caja)'); }
        if(section==='Cuentas') {
          const [f,t,c]=await Promise.all([list('Finanzas'),list('Traslados'),list('CajaApuestas')]);
          if(f.some(x=>x.cuenta===value)||t.some(x=>x.desde===value||x.hacia===value)||c.some(x=>x.cuenta===value)) throw Error('Esa cuenta tiene movimientos; no se puede borrar');
        }
        await del(section,key,value);
        if(section==='CajaApuestas') await del('Finanzas','origen',value);
        return refresh();
      }
      case 'eliminarCuenta': {
        const [cuenta,pin]=a; const cfg=await request('config?clave=eq.pin_borrar&select=valor');
        if(String(pin)!==String(cfg[0]?.valor??'1908')) throw Error('PIN incorrecto');
        return run('eliminar','Cuentas',cuenta);
      }
      case 'guardarCuenta': {
        const c=a[0]||{}; if(c.logo&&String(c.logo).length>48000) throw Error('La imagen del logo es muy pesada');
        await upsert('Cuentas',{cuenta:c.cuenta,saldoInicial:num(c.saldoInicial),color:c.color||'#64748b',logo:c.logo||'',enTotal:c.enTotal||'SI'},'cuenta');
        return refresh();
      }
      case 'guardarConfig': {
        const rows=Object.entries(a[0]||{}).map(([clave,valor])=>({clave,valor}));
        if(rows.length) await request('config?on_conflict=clave',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(rows)});
        return refresh();
      }
      default: throw Error('Operación no reconocida: '+fn);
    }
  }

  window.MiBank = {
    run,
    async exportar(){return refresh();},
    async importar(data){
      if(!data||!data.config) throw Error('Archivo Mi Bank no válido');
      for(const s of ['Apuestas','CajaApuestas','Finanzas','Traslados']) {
        for(const x of (data[s]||[])) { const clean={...x}; delete clean._fila; if(!clean.id) clean.id=makeId(); await upsert(s,clean,'id'); }
      }
      for(const x of (data.Cuentas||[])) await upsert('Cuentas',x,'cuenta');
      for(const x of (data.Categorias||[])) await upsert('Categorias',x,'categoria');
      await run('guardarConfig',data.config); return refresh();
    },
    async borrarDatos(){ throw Error('Para borrar los datos, elimina los registros desde Supabase.'); }
  };
})();
