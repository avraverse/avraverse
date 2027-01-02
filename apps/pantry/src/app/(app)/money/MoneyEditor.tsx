'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslate } from '@/i18n/client';
import type { MessageKey } from '@/i18n';
import { saveMoneyAction, closeMonthAction, reopenMonthAction } from './actions';
import { formatAmount } from '@/lib/currency';
import { useCurrency } from '@/lib/useCurrency';
export const parseAmount=(v:string)=>{const n=parseFloat(v.replace(',','.'));return Number.isFinite(n)?n:0;};
export const sanitizeAmount=(v:string)=>{let x=v.replace(/[^0-9.,]/g,'');const i=x.search(/[.,]/);if(i>=0)x=x.slice(0,i+1)+x.slice(i+1).replace(/[.,]/g,'');return x;};
export type Row={kind:string;category:string;plan:number;paid:number;section?:string;monthly?:number;count?:number;paidCount?:number;startDate?:string;tae?:number|null;tin?:number|null};
const BASE=[['income','Ingresos'],['mandatory','Gastos obligatorios'],['debts','Deudas y cuotas'],['cards','Tarjetas de crédito'],['extras','Extras'],['balance','Saldo en cuenta']] as const;
const SUGGEST:MessageKey[]=['salario','otros ingresos','alquiler','servicios','internet','supermercado','transporte','suscripciones','ahorros','niños','mascotas','préstamo','tarjeta','financiado','ocio','personal','extras','otros'];
export const slug=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}]+/gu,'-').replace(/^-|-$/g,'').slice(0,40)||'other';
const infer=(r:Row)=>r.section??(r.kind==='income'?'income':r.kind==='balance'?'balance':['loan','financed','prestamo','financiado'].includes(r.category)?'debts':['card','tarjeta'].includes(r.category)?'cards':['rent','alquiler','utilities','servicios','internet','supermarket','supermercado','transport','transporte'].includes(r.category)?'mandatory':'extras');
// Old English sample rows saved before localization duplicate the user's
// renamed rows (rent+alquiler, supermarket+supermercado). Drop the English
// sample twin when its localized twin exists; next save removes it from DB.
const TWINS:Record<string,string[]>={salary:['salario'],rent:['alquiler'],supermarket:['supermercado'],card:['tarjeta'],financed:['financiado'],'account-balance':['saldo-en-cuenta']};
export const dedupeSampleTwins=(rows:Row[])=>rows.filter((r,i)=>{const twins=TWINS[r.category];if(twins&&rows.some((x,j)=>j!==i&&twins.includes(x.category)))return false;return rows.findIndex(x=>x.section===r.section&&x.category===r.category&&x.plan===r.plan&&x.paid===r.paid)===i;});
export default function MoneyEditor({initial,sample,month,closed,carry}:{initial:Row[];sample:boolean;month:string;closed:boolean;carry?:number}){
 const t=useTranslate(); const router=useRouter(); const currency=useCurrency(); const [drafts,setDrafts]=useState<Record<string,string>>({}); const [saving,setSaving]=useState(false); const [rows,setRows]=useState<Row[]>(initial.map(r=>({...r,section:infer(r)})));
 const [custom,setCustom]=useState<string[]>([]); const [newSection,setNewSection]=useState(''); const [msg,setMsg]=useState(''); const [pendingDelete,setPendingDelete]=useState<number|null>(null); const [focusRow,setFocusRow]=useState<number|null>(null);
 const sections=useMemo(()=>[...new Set([...BASE.map(b=>b[0]),...custom,...rows.map(r=>r.section!)])],[custom,rows]);
 const label=(id:string)=>{const b=BASE.find(x=>x[0]===id);return b?t(b[1]):id.replace(/-/g,' ')};
 const eur=(n:number)=>formatAmount(n,currency);
 const addMonths=(iso:string,n:number)=>{const d=new Date(iso+'T00:00:00Z');const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);};
 const fmtDate=(iso:string)=>iso.split('-').reverse().join('/');
 const upd=(i:number,p:Partial<Row>)=>setRows(rows.map((x,j)=>j===i?{...x,...p}:x));
 const amt=(key:string,val:number|null|undefined,set:(n:number|null)=>void,decimals=true,label=key)=>{const shown=drafts[key]??(val==null||val===0?'':String(val).replace('.',','));return <input aria-label={label} inputMode={decimals?'decimal':'numeric'} placeholder={decimals?'0,00':'0'} className="min-w-0 w-full rounded-lg border bg-transparent p-2" value={shown} onChange={e=>{const raw=decimals?sanitizeAmount(e.target.value):e.target.value.replace(/[^0-9]/g,'');setDrafts({...drafts,[key]:raw});set(raw===''?null:parseAmount(raw));}} onBlur={()=>{const d={...drafts};delete d[key];setDrafts(d);}}/>;};
 const add=(section:string)=>setRows([...rows,{kind:section==='income'?'income':section==='balance'?'balance':'expense',section,category:'',plan:0,paid:0,...(section==='debts'?{monthly:0,count:1,paidCount:0,startDate:month+'-01',tae:null,tin:null}:{})}]);
 const total=(section:string,f:'plan'|'paid')=>rows.filter(r=>r.section===section).reduce((a,r)=>a+(+r[f]||0),0);
 const still=rows.filter(r=>r.kind==='expense').reduce((a,r)=>a+Math.max(0,(+r.plan||0)-(+r.paid||0)),0);
 const balance=rows.find(r=>r.kind==='balance')?.paid??0;
 async function save(){if(saving)return;setSaving(true);setMsg('');try{const clean=rows.filter(r=>r.category.trim()).map(r=>({...r,category:slug(r.category)}));const r=await saveMoneyAction(clean,month);if(r.error){setMsg(r.error);}else{setMsg(t('Guardado')+' \u2713');router.refresh();}}finally{setSaving(false);}}
 const result=rows.some(r=>r.kind==='balance')?balance-still:total('income','paid')-rows.filter(r=>r.kind==='expense').reduce((a,r)=>a+(+r.paid||0),0);
 async function close(){const r=await closeMonthAction(month);setMsg(r.error?t('Guarda primero y vuelve a intentarlo'):t('Mes cerrado'));if(!r.error)location.href=`/money?month=${r.next}`;}
 async function reopen(){const r=await reopenMonthAction(month);setMsg(r.error??t('Mes reabierto'));if(!r.error)location.reload();}
 return <div className="min-w-0">
  {closed?<p className="mt-3 rounded-xl bg-emerald-100 p-3 text-sm font-semibold text-emerald-950">{t('Mes cerrado')} · {(carry??0)>=0?t('Superávit al mes siguiente'):t('Déficit al mes siguiente')}: {eur(Math.abs(carry??0))}</p>
  :<p className="mt-3 text-sm opacity-80">{t('Al cerrar, el resultado pasa al mes siguiente')}: <strong>{eur(result)}</strong></p>}
  {sample&&<p className="mt-3 rounded-xl bg-[var(--color-brand)] p-3 text-sm font-semibold text-[var(--color-on-brand)]">{t('Datos de ejemplo — edita y guarda para usar los tuyos.')}</p>}
  <p className="mt-3 rounded-xl border border-[var(--color-foreground)]/40 p-3 text-sm">{t('Escribe categorías genéricas. No pongas nombres, bancos, tarjetas ni números: se guardan solo como texto genérico en minúsculas.')}</p>
  <fieldset disabled={closed} className="min-w-0 border-0 p-0 m-0">
  {sections.map(section=><section key={section} className="mt-7">
   <div className="flex items-end justify-between gap-3"><h3 className="text-lg font-extrabold capitalize">{label(section)}</h3>
   <p className="text-right text-xs opacity-70">{t('Planificado')} {eur(total(section,'plan'))}<br/>{section==='income'?t('Recibido'):t('Pagado')} {eur(total(section,'paid'))}</p></div>
   <div className="mt-3 grid grid-cols-[minmax(0,1fr)_66px_66px_34px] items-end gap-1.5 border-b-2 border-[var(--color-foreground)]/70 pb-1 text-[10px] font-extrabold uppercase leading-tight text-[var(--color-foreground)]"><span>{t('Categoría')}</span><span>{t('Planificado')}</span><span>{section==='income'?t('Recibido'):t('Pagado')}</span><span aria-hidden="true" className="text-center text-sm">×</span></div>
   <div className="mt-1 space-y-2">{rows.map((r,i)=>r.section!==section?null:<div key={i}>
    <div className="grid grid-cols-[minmax(0,1fr)_66px_66px_34px] gap-1.5">
     <input aria-label={t('Categoría')} onFocus={()=>setFocusRow(i)} onBlur={()=>setTimeout(()=>setFocusRow(null),150)} placeholder={t('Categoría genérica')} className="min-w-0 rounded-lg border bg-transparent p-2 text-sm" value={r.category} onChange={e=>upd(i,{category:e.target.value})}/>
     {amt(`plan-${i}`,r.plan,n=>upd(i,{plan:n??0}),true,t('Planificado'))}
     {amt(`paid-${i}`,r.paid,n=>upd(i,{paid:n??0}),true,section==='income'?t('Recibido'):t('Pagado'))}
     <button type="button" aria-label={`${t('Eliminar')} ${r.category||t('Categoría')}`} title={t('Eliminar')} className="min-h-10 rounded-lg border border-[var(--color-warn-text)] text-lg font-bold text-[var(--color-warn-text)]" onClick={()=>setPendingDelete(i)}>×</button>
    </div>
    {focusRow===i&&<div className="mt-1 flex flex-wrap gap-1.5">{SUGGEST.map(c=>t(c)).filter(c=>c.toLowerCase().includes(r.category.toLowerCase())&&c!==r.category).slice(0,6).map(c=><button key={c} type="button" className="rounded-full border border-[var(--color-foreground)]/50 px-2.5 py-1 text-xs font-semibold" onMouseDown={e=>{e.preventDefault();upd(i,{category:c});setFocusRow(null);}}>{c}</button>)}</div>}
    {(section==='debts'||r.count!==undefined)&&(()=>{const count=Math.max(0,r.count??0),paidC=Math.min(count,Math.max(0,r.paidCount??0)),left=count-paidC,start=r.startDate||month+'-01';return <div className="mt-1 grid grid-cols-3 gap-2 pl-2 text-xs">
     <label className="col-span-3 sm:col-span-1">{t('Fecha de inicio')}<input type="date" className="mt-1 w-full min-w-0 rounded-lg border bg-transparent p-2" value={start} onChange={e=>upd(i,{startDate:e.target.value})}/></label>
     {([['monthly','Mensual'],['count','Cuotas'],['paidCount','Pagadas']] as const).map(([k,l])=><label key={k}>{t(l)}<span className="mt-1 block">{amt(`${k}-${i}`,r[k]??0,n=>upd(i,{[k]:n??0}),k==='monthly',t(l))}</span></label>)}
     {([['tin','TIN % (opcional)'],['tae','TAE % (opcional)']] as const).map(([k,l])=><label key={k}>{t(l)}<span className="mt-1 block">{amt(`${k}-${i}`,r[k],n=>upd(i,{[k]:n}),true,t(l))}</span></label>)}
     <p className="col-span-3 opacity-70">{eur(r.monthly??0)} × {count} = {eur((r.monthly??0)*count)} · {t('quedan')} {left} ({eur((r.monthly??0)*left)}){left>0?<> · {t('Próxima cuota')}: {fmtDate(addMonths(start,paidC))} · {t('Última cuota')}: {fmtDate(addMonths(start,Math.max(0,count-1)))}</>:<> · {t('Terminada')}</>}{(r.tin!=null||r.tae!=null)&&<> · {r.tin!=null&&<>TIN {r.tin}%</>}{r.tin!=null&&r.tae!=null&&' · '}{r.tae!=null&&<>TAE {r.tae}%</>}</>}</p>
    </div>;})()}
   </div>)}</div>
   <button className="mt-2 rounded-full bg-white px-3 py-2 text-sm font-semibold text-slate-900" onClick={()=>add(section)}>+ {section==='income'?t('Ingreso'):t('Gasto')}</button>
  </section>)}
  <div className="mt-7 flex gap-2"><input aria-label={t('Nueva sección')} placeholder={t('Nueva sección genérica')} className="min-w-0 flex-1 rounded-lg border bg-transparent p-2 text-sm" value={newSection} onChange={e=>setNewSection(e.target.value)}/>
   <button className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-slate-900" onClick={()=>{const id=slug(newSection);if(id&&!sections.includes(id)){setCustom([...custom,id]);add(id);}setNewSection('')}}>+ {t('Sección')}</button></div>
  <p className="mt-5 text-sm"><strong>{t('Falta pagar')}:</strong> {eur(still)} · <strong>{t('Queda libre')}:</strong> {eur(balance-still)}</p>
  <div className="mt-3"><Link className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-slate-900" href="/import-bulk">{t('Importar Excel/CSV')}</Link></div>
  </fieldset>
  {closed?<button onClick={reopen} className="mt-5 w-full rounded-full bg-white py-3 font-bold text-slate-900">{t('Reabrir mes')}</button>:<>
  <button onClick={save} disabled={saving} className="mt-5 w-full rounded-full bg-[var(--color-brand)] py-3 font-bold text-[var(--color-on-brand)] disabled:opacity-60">{saving?t('Guardando...'):t('Guardar')}</button>
  <button onClick={close} className="mt-3 w-full rounded-full border border-[var(--color-brand)] py-3 font-bold">{t('Cerrar mes y pasar el resultado')}</button></>}
  {msg&&<p role="status" className={`mt-2 rounded-xl p-3 text-sm font-semibold ${msg.includes('\u2713')?'bg-emerald-100 text-emerald-950':'bg-red-50 text-red-700'}`}>{msg}</p>}
  {pendingDelete!==null&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={t('¿Eliminar esta fila?')}>
   <div className="w-full max-w-sm rounded-2xl bg-slate-900 p-5 text-white shadow-xl">
    <h3 className="text-lg font-extrabold">{t('¿Eliminar esta fila?')}</h3>
    <p className="mt-2 text-sm opacity-80">{rows[pendingDelete]?.category||t('Categoría')} · {eur(rows[pendingDelete]?.plan??0)} / {eur(rows[pendingDelete]?.paid??0)}</p>
    <div className="mt-5 grid grid-cols-2 gap-3">
     <button type="button" className="rounded-full bg-white py-3 font-bold text-slate-900" onClick={()=>setPendingDelete(null)}>{t('Cancelar')}</button>
     <button type="button" className="rounded-full bg-red-600 py-3 font-bold text-white" onClick={()=>{setRows(rows.filter((_,j)=>j!==pendingDelete));setPendingDelete(null);}}>{t('Eliminar')}</button>
    </div>
   </div>
  </div>}
 </div>;
}
