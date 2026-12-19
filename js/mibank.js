/* Mi Bank · almacenamiento local compatible con el backend original.
   Los datos permanecen en este navegador/dispositivo. La sincronización cloud se añadirá
   cuando se configure el acceso seguro a Supabase. */
(() => {
  'use strict';
  const KEY='mibank_datos_v1';
  const DEFAULT={
    config:{ap_bankInicial:100000,ap_metaGanancia:200000,ap_cuenta:'Nu',fin_cuentaGastos:'Nequi',fin_presupuesto:600000,pin_borrar:'1908'},
    Apuestas:[],CajaApuestas:[],Finanzas:[],Traslados:[],
    Cuentas:[
      {cuenta:'Nu',saldoInicial:0,color:'#820ad1',logo:'',enTotal:'SI'},
      {cuenta:'Falabella',saldoInicial:0,color:'#007a33',logo:'',enTotal:'SI'},
      {cuenta:'Nequi',saldoInicial:0,color:'#da0081',logo:'',enTotal:'SI'}
    ],
    Categorias:[
      ['Comida','gasto','#10b981'],['Transporte','gasto','#0ea5e9'],['Universidad','gasto','#8b5cf6'],['Salidas','gasto','#f59e0b'],['Servicios','gasto','#ef4444'],['Otros gastos','gasto','#64748b'],['Monitoría','ingreso','#059669'],['Asesorías','ingreso','#14b8a6'],['Familia','ingreso','#84cc16'],['Otros ingresos','ingreso','#94a3b8']
    ].map(([categoria,tipo,color])=>({categoria,tipo,color}))
  };
  const clone=x=>JSON.parse(JSON.stringify(x));
  function read(){try{const x=JSON.parse(localStorage.getItem(KEY));return x&&x.config?x:clone(DEFAULT)}catch(e){return clone(DEFAULT)}}
  let db=read();
  function save(){localStorage.setItem(KEY,JSON.stringify(db));}
  const id=()=>('mb-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8));
  const num=x=>Number(x)||0;
  function rows(a){return (a||[]).map((x,i)=>({...x,_fila:i}));}
  function datos(){return {config:clone(db.config),Apuestas:rows(db.Apuestas),CajaApuestas:rows(db.CajaApuestas),Finanzas:rows(db.Finanzas),Traslados:rows(db.Traslados),Cuentas:rows(db.Cuentas),Categorias:rows(db.Categorias)}}
  function ganancia(a){const s=num(a.stake),c=num(a.cuota);if(a.resultado==='G')return Math.round(s*(c-1));if(a.resultado==='P')return -s;return 0;}
  function add(table,obj){if(!db[table]||['CajaApuestas','Cuentas'].includes(table))throw Error('Sección no válida');const x={...obj};if(table!=='Categorias')x.id=id();if(table==='Apuestas'){x.resultado=x.resultado||'pendiente';x.ganancia=ganancia(x)}if(table==='Traslados'&&x.desde===x.hacia)throw Error('Elige dos cuentas distintas');db[table].push(x);save();return datos();}
  function movimiento(obj){if(!['deposito','retiro'].includes(obj.tipo))throw Error('Tipo de movimiento no válido');const ident=id();db.CajaApuestas.push({id:ident,fecha:obj.fecha,tipo:obj.tipo,monto:num(obj.monto),nota:obj.nota||'',vinculado:obj.vinculado?'SI':'NO',cuenta:obj.cuenta||''});if(obj.vinculado){db.Finanzas.push({id:id(),fecha:obj.fecha,tipo:'transferencia',categoria:'Apuestas',monto:(obj.tipo==='deposito'?-1:1)*num(obj.monto),cuenta:obj.cuenta||'',origen:ident,nota:obj.tipo==='deposito'?'Enviado al bank de apuestas':'Retirado del bank de apuestas'});}save();return datos();}
  function remove(table,key){const arr=db[table];if(!Array.isArray(arr))throw Error('Sección no válida');const field=table==='Categorias'?'categoria':table==='Cuentas'?'cuenta':'id';const idx=arr.findIndex(x=>String(x[field])===String(key));if(table==='Cuentas'){if(!window.__mbPinOk)throw Error('Para eliminar una cuenta necesitas el PIN');const usada=db.Finanzas.some(x=>x.cuenta===key)||db.Traslados.some(x=>x.desde===key||x.hacia===key)||db.CajaApuestas.some(x=>x.cuenta===key);if(usada)throw Error('Esa cuenta tiene movimientos; no se puede borrar');}
    if(table==='Finanzas'&&idx>=0&&arr[idx].origen)throw Error('Esta transferencia se borra desde el bank de apuestas (Caja)');
    if(idx>=0){const gone=arr.splice(idx,1)[0];if(table==='CajaApuestas'&&gone)db.Finanzas=db.Finanzas.filter(x=>x.origen!==gone.id);}save();return datos();}
  async function run(fn,...a){
    switch(fn){
      case 'getDatos':return datos();
      case 'agregar':return add(a[0],a[1]||{});
      case 'movimientoBank':return movimiento(a[0]||{});
      case 'marcarResultado':{const x=db.Apuestas.find(x=>String(x.id)===String(a[0]));if(!x)throw Error('Apuesta no encontrada');x.resultado=a[1];x.ganancia=ganancia(x);save();return datos();}
      case 'eliminar':return remove(a[0],a[1]);
      case 'eliminarCuenta':{if(String(a[1])!==String(db.config.pin_borrar||'1908'))throw Error('PIN incorrecto');window.__mbPinOk=true;try{return remove('Cuentas',a[0])}finally{window.__mbPinOk=false}}
      case 'guardarCuenta':{const c=a[0]||{};if(c.logo&&String(c.logo).length>48000)throw Error('La imagen del logo es muy pesada');let x=db.Cuentas.find(x=>x.cuenta===c.cuenta);if(!x){x={cuenta:c.cuenta,saldoInicial:0,color:'#64748b',logo:'',enTotal:'SI'};db.Cuentas.push(x)};['saldoInicial','color','logo','enTotal'].forEach(k=>{if(c[k]!==undefined)x[k]=k==='saldoInicial'?num(c[k]):c[k]});save();return datos();}
      case 'guardarConfig':Object.entries(a[0]||{}).forEach(([k,v])=>db.config[k]=v);save();return datos();
      default:throw Error('Operación no reconocida: '+fn);
    }
  }
  window.MiBank={run,exportar:()=>clone(db),importar(x){if(!x||!x.config)throw Error('Archivo Mi Bank no válido');db=x;save();return datos()},borrarDatos(){localStorage.removeItem(KEY);db=clone(DEFAULT);save();return datos()}};
  save();
})();
