import { getTranslate } from "@/i18n/server";
import type { Translate } from "@/i18n";
import { openFamilyPantry } from "@/lib/pantry/session";
import MoneyEditor, { type Row, dedupeSampleTwins } from "./MoneyEditor";
import Link from "next/link";
// Sample categories in the currently selected language.
const sampleRows=(t:Translate): Row[] => [
 {kind:'income',section:'income',category:t('salario'),plan:3000,paid:3000},
 {kind:'expense',section:'mandatory',category:t('alquiler'),plan:1000,paid:1000},
 {kind:'expense',section:'mandatory',category:t('supermercado'),plan:485,paid:62.98},
 {kind:'expense',section:'cards',category:t('tarjeta'),plan:110,paid:60},
 {kind:'expense',section:'debts',category:t('financiado'),plan:41.10,paid:41.10,monthly:41.10,count:3,paidCount:2,startDate:'2026-11-15',tin:null,tae:null},
 {kind:'balance',section:'balance',category:t('saldo en cuenta'),plan:0,paid:1251.61},
];
export default async function MoneyPage({searchParams}:{searchParams:Promise<{month?:string}>}){
 const sp=await searchParams; const month=/^\d{4}-\d{2}$/.test(sp.month??'')?sp.month!:new Date().toISOString().slice(0,7);
 const shift=(n:number)=>{const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7);};
 const t=await getTranslate(); let rows:Row[]=[]; let sample=false; let everSaved=false; let closed=false; let carry:number|undefined;
 try{
  const {supabase,familyGroupId}=await openFamilyPantry();
  const {data}=await supabase.from('household_money_entries').select('kind,category,plan_cents,paid_cents').eq('family_group_id',familyGroupId).eq('month',month+'-01').order('created_at');
  const all=data??[]; const mark=all.find((r:any)=>r.category==='month--closed'); closed=!!mark; carry=mark?mark.paid_cents/100:undefined; everSaved=all.some((r:any)=>r.category==='month--saved'); rows=dedupeSampleTwins(all.filter((r:any)=>r.category!=='month--closed'&&r.category!=='month--saved').map((r:any)=>{const [section,...rest]=String(r.category).split('--');return {kind:r.kind,section:rest.length?section:undefined,category:rest.length?rest.join('--'):r.category,plan:r.plan_cents/100,paid:r.paid_cents/100}}));
  const {data:inst}=await supabase.from('household_money_installments').select('*').eq('family_group_id',familyGroupId).order('slot');
  let di=0; rows=rows.map(r=>r.section!=='debts'?r:(()=>{const x=(inst??[])[di++];if(!x)return {...r,monthly:r.plan,count:1,paidCount:r.paid>0?1:0,startDate:month+'-01',tin:null,tae:null};const start=String(x.start_month).slice(0,8)+String(x.due_day??1).padStart(2,'0');return {...r,monthly:x.monthly_cents/100,count:x.installment_count,paidCount:x.paid_count,startDate:start,tin:x.tin_bps==null?null:x.tin_bps/100,tae:x.tae_bps==null?null:x.tae_bps/100};})());
  if(!everSaved){const {count}=await supabase.from('household_money_entries').select('id',{count:'exact',head:true}).eq('family_group_id',familyGroupId); everSaved=(count??0)>0;}
 }catch{ rows=[]; everSaved=true; }
 if(!rows.length&&!everSaved&&month===new Date().toISOString().slice(0,7)){rows=sampleRows(t);sample=true;}
 return <main className="min-w-0 overflow-x-clip pb-36">
  <h2 className="text-2xl font-extrabold">{t("Dinero de casa")}</h2>
  <p className="mt-1 text-sm opacity-70">{t("Entradas y salidas del hogar, sin nombres ni cuentas: solo categorías genéricas.")}</p>
  <nav className="mt-4 flex items-center gap-2">
   <Link aria-label="←" className="rounded-full bg-white px-3 py-2 font-bold text-slate-900" href={`/money?month=${shift(-1)}`}>←</Link>
   <form method="get" className="flex flex-1 gap-2"><input type="month" name="month" defaultValue={month} className="min-w-0 flex-1 rounded-lg border bg-transparent p-2"/><button className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-slate-900">{t('Ir')}</button></form>
   <Link aria-label="→" className="rounded-full bg-white px-3 py-2 font-bold text-slate-900" href={`/money?month=${shift(1)}`}>→</Link>
  </nav>
  <MoneyEditor key={month} initial={rows} sample={sample} month={month} closed={closed} carry={carry}/>
 </main>;
}
