'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslate } from '@/i18n/client';
import { saveMoneyAction } from './actions';
export type Row={kind:string;category:string;plan:number;paid:number;section?:string;monthly?:number;count?:number;paidCount?:number};
const BASE=[['income','Ingresos'],['mandatory','Gastos obligatorios'],['debts','Deudas y cuotas'],['cards','Tarjetas de crédito'],['extras','Extras'],['balance','Saldo en cuenta']] as const;
const SUGGEST=['salary','other-income','rent','utilities','internet','supermarket','transport','subscriptions','savings','children','pets','loan','card','financed','leisure','personal','extras','other'];
export const slug=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'other';
const infer=(r:Row)=>r.section??(r.kind==='income'?'income':r.kind==='balance'?'balance':['loan','financed'].includes(r.category)?'debts':r.category==='card'?'cards':['rent','utilities','internet','supermarket','transport'].includes(r.category)?'mandatory':'extras');
export default function MoneyEditor({initial,sample}:{initial:Row[];sample:boolean}){
 const t=useTranslate(); const [rows,setRows]=useState<Row[]>(initial.map(r=>({...r,section:infer(r)})));
 const [custom,setCustom]=useState<string[]>([]); const [newSection,setNewSection]=useState(''); const [msg,setMsg]=useState('');
 const sections=useMemo(()=>[...new Set([...BASE.map(b=>b[0]),...custom,...rows.map(r=>r.section!)])],[custom,rows]);
 const label=(id:string)=>{const b=BASE.find(x=>x[0]===id);return b?t(b[1]):id.replace(/-/g,' ')};
 const eur=(n:number)=>`${n.toFixed(2).replace('.',',')} €`;
 const upd=(i:number,p:Partial<Row>)=>setRows(rows.map((x,j)=>j===i?{...x,...p}:x));
 const add=(section:string)=>setRows([...rows,{kind:section==='income'?'income':section==='balance'?'balance':'expense',section,category:'',plan:0,paid:0,...(section==='debts'?{monthly:0,count:1,paidCount:0}:{})}]);
 const total=(section:string,f:'plan'|'paid')=>rows.filter(r=>r.section===section).reduce((a,r)=>a+(+r[f]||0),0);
 const still=rows.filter(r=>r.kind==='expense').reduce((a,r)=>a+Math.max(0,(+r.plan||0)-(+r.paid||0)),0);
 const balance=rows.find(r=>r.kind==='balance')?.paid??0;
 async function save(){const clean=rows.filter(r=>r.category.trim()).map(r=>({...r,category:slug(r.category)}));const r=await saveMoneyAction(clean);setMsg(r.error??t('Guardado'));}
 return <div className="min-w-0">
  {sample&&<p className="mt-3 rounded-xl bg-amber-100 p-3 text-sm font-semibold text-amber-950">{t('Datos de ejemplo — edita y guarda para usar los tuyos.')}</p>}
  <p className="mt-3 rounded-xl border border-amber-400/50 p-3 text-sm">{t('Escribe categorías genéricas. No pongas nombres, bancos, tarjetas ni números: se guardan solo como texto genérico en minúsculas.')}</p>
  <datalist id="money-cats">{SUGGEST.map(c=><option key={c} value={c}/>)}</datalist>
  {sections.map(section=><section key={section} className="mt-7">
   <div className="flex items-end justify-between gap-3"><h3 className="text-lg font-extrabold capitalize">{label(section)}</h3>
   <p className="text-right text-xs opacity-70">{t('Planificado')} {eur(total(section,'plan'))}<br/>{section==='income'?t('Recibido'):t('Pagado')} {eur(total(section,'paid'))}</p></div>
   <div className="mt-2 grid grid-cols-[1fr_76px_76px_28px] gap-2 text-xs font-semibold opacity-70"><span>{t('Categoría')}</span><span>{t('Planificado')}</span><span>{section==='income'?t('Recibido'):t('Pagado')}</span><span/></div>
   <div className="mt-1 space-y-2">{rows.map((r,i)=>r.section!==section?null:<div key={i}>
    <div className="grid grid-cols-[1fr_76px_76px_28px] gap-2">
     <input aria-label={t('Categoría')} list="money-cats" placeholder={t('Categoría genérica')} className="min-w-0 rounded-lg border bg-transparent p-2 text-sm" value={r.category} onChange={e=>upd(i,{category:e.target.value})}/>
     <input aria-label={t('Planificado')} type="number" step="0.01" className="min-w-0 rounded-lg border bg-transparent p-2" value={r.plan} onChange={e=>upd(i,{plan:+e.target.value})}/>
     <input aria-label={section==='income'?t('Recibido'):t('Pagado')} type="number" step="0.01" className="min-w-0 rounded-lg border bg-transparent p-2" value={r.paid} onChange={e=>upd(i,{paid:+e.target.value})}/>
     <button aria-label={t('Eliminar')} className="text-lg opacity-60" onClick={()=>setRows(rows.filter((_,j)=>j!==i))}>×</button>
    </div>
    {(section==='debts'||r.count!==undefined)&&<div className="mt-1 grid grid-cols-3 gap-2 pl-2 text-xs">
     {([['monthly','Mensual'],['count','Cuotas'],['paidCount','Pagadas']] as const).map(([k,l])=><label key={k}>{t(l)}<input type="number" step={k==='monthly'?'0.01':'1'} className="mt-1 w-full min-w-0 rounded-lg border bg-transparent p-2" value={r[k]??0} onChange={e=>upd(i,{[k]:+e.target.value})}/></label>)}
     <p className="col-span-3 opacity-70">{eur(r.monthly??0)} × {r.count??0} · {t('quedan')} {Math.max(0,(r.count??0)-(r.paidCount??0))} ({eur((r.monthly??0)*Math.max(0,(r.count??0)-(r.paidCount??0)))})</p>
    </div>}
   </div>)}</div>
   <button className="mt-2 rounded-full bg-white px-3 py-2 text-sm font-semibold text-slate-900" onClick={()=>add(section)}>+ {section==='income'?t('Ingreso'):t('Gasto')}</button>
  </section>)}
  <div className="mt-7 flex gap-2"><input aria-label={t('Nueva sección')} placeholder={t('Nueva sección genérica')} className="min-w-0 flex-1 rounded-lg border bg-transparent p-2 text-sm" value={newSection} onChange={e=>setNewSection(e.target.value)}/>
   <button className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-slate-900" onClick={()=>{const id=slug(newSection);if(id&&!sections.includes(id)){setCustom([...custom,id]);add(id);}setNewSection('')}}>+ {t('Sección')}</button></div>
  <p className="mt-5 text-sm"><strong>{t('Falta pagar')}:</strong> {eur(still)} · <strong>{t('Queda libre')}:</strong> {eur(balance-still)}</p>
  <div className="mt-3"><Link className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-slate-900" href="/import-bulk">{t('Importar Excel/CSV')}</Link></div>
  <button onClick={save} className="mt-5 w-full rounded-full bg-[var(--color-brand)] py-3 font-bold text-white">{t('Guardar')}</button>
  {msg&&<p className="mt-2 text-sm">{msg}</p>}
 </div>;
}
