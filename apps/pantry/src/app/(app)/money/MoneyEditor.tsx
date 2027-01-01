'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslate } from '@/i18n/client';
import { saveMoneyAction } from './actions';
export type Row={kind:string;category:string;plan:number;paid:number};
const CATS=['salary','other-income','rent','utilities','internet','supermarket','transport','subscriptions','savings','children','pets','loan','card','financed','leisure','personal','extras','other'];
export default function MoneyEditor({initial,sample}:{initial:Row[];sample:boolean}){
 const t=useTranslate(); const [rows,setRows]=useState(initial); const [msg,setMsg]=useState('');
 const [inst,setInst]=useState({monthly:41.10,count:3,paid:2});
 const sum=(k:string,f:'plan'|'paid')=>rows.filter(r=>r.kind===k).reduce((a,r)=>a+(+r[f]||0),0);
 const balance=rows.find(r=>r.kind==='balance')?.paid??0;
 const still=Math.max(0,sum('expense','plan')+sum('transfer','plan')-sum('expense','paid')-sum('transfer','paid'));
 const cards=[[t('Ingresos recibidos'),sum('income','paid')],[t('Gastos planificados'),sum('expense','plan')+sum('transfer','plan')],[t('Gastos pagados'),sum('expense','paid')+sum('transfer','paid')],[t('Falta pagar'),still],[t('Saldo en cuenta'),balance],[t('Queda libre'),balance-still]];
 const eur=(n:number)=>`${n.toFixed(2).replace('.',',')} €`;
 async function save(){const r=await saveMoneyAction(rows,inst);setMsg(r.error??t('Guardado'));}
 return <div className="min-w-0">
  {sample&&<p className="mt-3 rounded-xl bg-amber-100 p-3 text-sm font-semibold">{t('Datos de ejemplo — edita y guarda para usar los tuyos.')}</p>}
  <section className="mt-4 grid grid-cols-2 gap-3">{cards.map(([l,v])=><div key={l as string} className="min-w-0 rounded-xl border p-3"><p className="text-xs opacity-70">{l}</p><p className="break-words text-lg font-bold">{eur(v as number)}</p></div>)}</section>
  <h3 className="mt-6 font-bold">{t('Editar entradas y salidas')}</h3>
  <p className="text-sm opacity-70">{t('Solo categorías genéricas: sin nombres, bancos ni tarjetas.')}</p>
  <div className="mt-3 space-y-2">{rows.map((r,i)=><div key={i} className="grid grid-cols-[1fr_84px_84px] gap-2">
   <select aria-label={t('Categoría')} className="min-w-0 rounded-lg border bg-white p-2 text-sm" value={r.category} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,category:e.target.value,kind:e.target.value==='salary'||e.target.value==='other-income'?'income':e.target.value==='account-balance'?'balance':'expense'}:x))}>
    {[...CATS,'account-balance'].map(c=><option key={c} value={c}>{c}</option>)}</select>
   <input aria-label={t('Planificado')} type="number" step="0.01" className="min-w-0 rounded-lg border p-2" value={r.plan} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,plan:+e.target.value}:x))}/>
   <input aria-label={t('Pagado')} type="number" step="0.01" className="min-w-0 rounded-lg border p-2" value={r.paid} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,paid:+e.target.value}:x))}/>
  </div>)}</div>
  <div className="mt-3 flex flex-wrap gap-2">
   <button className="rounded-full bg-white px-3 py-2 text-sm font-semibold" onClick={()=>setRows([...rows,{kind:'income',category:'other-income',plan:0,paid:0}])}>+ {t('Ingreso')}</button>
   <button className="rounded-full bg-white px-3 py-2 text-sm font-semibold" onClick={()=>setRows([...rows,{kind:'expense',category:'other',plan:0,paid:0}])}>+ {t('Gasto')}</button>
   <Link className="rounded-full bg-white px-3 py-2 text-sm font-semibold" href="/import-bulk">{t('Importar Excel/CSV')}</Link>
  </div>
  <h3 className="mt-6 font-bold">{t('Cuotas')}</h3>
  <div className="mt-2 grid grid-cols-3 gap-2">
   {(['monthly','count','paid'] as const).map(k=><label key={k} className="text-xs">{t(k==='monthly'?'Mensual':k==='count'?'Cuotas':'Pagadas')}<input type="number" step="0.01" className="mt-1 w-full min-w-0 rounded-lg border p-2" value={inst[k]} onChange={e=>setInst({...inst,[k]:+e.target.value})}/></label>)}
  </div>
  <p className="mt-2 text-sm">{eur(inst.monthly)} × {inst.count} · {t('quedan')} {Math.max(0,inst.count-inst.paid)} ({eur(inst.monthly*Math.max(0,inst.count-inst.paid))})</p>
  <button onClick={save} className="mt-5 w-full rounded-full bg-[var(--color-brand)] py-3 font-bold text-white">{t('Guardar')}</button>
  {msg&&<p className="mt-2 text-sm">{msg}</p>}
 </div>;
}
