import { getTranslate } from "@/i18n/server";
import { openFamilyPantry } from "@/lib/pantry/session";
import MoneyEditor, { type Row } from "./MoneyEditor";
import Link from "next/link";
import { getBudgetSummaryAction } from "../budget/actions";
import BudgetWidget from "../_components/BudgetWidget";
import BudgetClientWrapper from "../budget/_components/BudgetClientWrapper";
const SAMPLE: Row[] = [
 {kind:'income',section:'income',category:'salary',plan:3000,paid:3000},
 {kind:'expense',section:'mandatory',category:'rent',plan:1000,paid:1000},
 {kind:'expense',section:'mandatory',category:'supermarket',plan:485,paid:62.98},
 {kind:'expense',section:'cards',category:'card',plan:110,paid:60},
 {kind:'expense',section:'debts',category:'financed',plan:41.10,paid:41.10,monthly:41.10,count:3,paidCount:2,startDate:'2026-11-15',tin:null,tae:null},
 {kind:'balance',section:'balance',category:'account-balance',plan:0,paid:1251.61},
];
export default async function MoneyPage({searchParams}:{searchParams:Promise<{month?:string}>}){
 const sp=await searchParams; const month=/^\d{4}-\d{2}$/.test(sp.month??'')?sp.month!:new Date().toISOString().slice(0,7);
 const shift=(n:number)=>{const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7);};
 const t=await getTranslate(); let rows:Row[]=[]; let sample=false; let closed=false; let carry:number|undefined;
 const {data:summary}=await getBudgetSummaryAction().catch(()=>({data:null}));
 try{
  const {supabase,familyGroupId}=await openFamilyPantry();
  const {data}=await supabase.from('household_money_entries').select('kind,category,plan_cents,paid_cents').eq('family_group_id',familyGroupId).eq('month',month+'-01').order('created_at');
  const all=data??[]; const mark=all.find((r:any)=>r.category==='month--closed'); closed=!!mark; carry=mark?mark.paid_cents/100:undefined; rows=all.filter((r:any)=>r.category!=='month--closed').map((r:any)=>{const [section,...rest]=String(r.category).split('--');return {kind:r.kind,section:rest.length?section:undefined,category:rest.length?rest.join('--'):r.category,plan:r.plan_cents/100,paid:r.paid_cents/100}});
  const {data:inst}=await supabase.from('household_money_installments').select('*').eq('family_group_id',familyGroupId).order('slot');
  let di=0; rows=rows.map(r=>r.section!=='debts'?r:(()=>{const x=(inst??[])[di++];if(!x)return {...r,monthly:r.plan,count:1,paidCount:r.paid>0?1:0,startDate:month+'-01',tin:null,tae:null};const start=String(x.start_month).slice(0,8)+String(x.due_day??1).padStart(2,'0');return {...r,monthly:x.monthly_cents/100,count:x.installment_count,paidCount:x.paid_count,startDate:start,tin:x.tin_bps==null?null:x.tin_bps/100,tae:x.tae_bps==null?null:x.tae_bps/100};})());
 }catch{ rows=[]; }
 if(!rows.length&&month===new Date().toISOString().slice(0,7)){rows=SAMPLE;sample=true;}
 return <main className="min-w-0 overflow-x-clip pb-24">
  <h2 className="text-2xl font-extrabold">{t("Dinero de casa")}</h2>
  <p className="mt-1 text-sm opacity-70">{t("Entradas y salidas del hogar, sin nombres ni cuentas: solo categorías genéricas.")}</p>
  <nav className="mt-4 flex items-center gap-2">
   <Link aria-label="←" className="rounded-full bg-white px-3 py-2 font-bold text-slate-900" href={`/money?month=${shift(-1)}`}>←</Link>
   <form method="get" className="flex flex-1 gap-2"><input type="month" name="month" defaultValue={month} className="min-w-0 flex-1 rounded-lg border bg-transparent p-2"/><button className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-slate-900">{t('Ir')}</button></form>
   <Link aria-label="→" className="rounded-full bg-white px-3 py-2 font-bold text-slate-900" href={`/money?month=${shift(1)}`}>→</Link>
  </nav>
  <MoneyEditor key={month} initial={rows} sample={sample} month={month} closed={closed} carry={carry}/>
  <section id="supermercado" className="mt-10 scroll-mt-24">
   <div className="mb-3 flex items-center justify-between gap-3">
    <div><h3 className="text-xl font-extrabold">{t("Presupuesto")}</h3>
    <p className="text-sm opacity-70">{t("Seguí tus gastos de supermercado")}</p></div>
    <Link href="/budget/settings" className="shrink-0 rounded-lg border border-[var(--color-brand)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand)]">{t("Editar presupuesto")}</Link>
   </div>
   {summary ? <>
     <BudgetWidget summary={summary} showDetailButton={false}/>
     <div className="mt-4"><BudgetClientWrapper transactions={summary.transactions} currency={summary.currency}/></div>
   </> : <p className="text-sm opacity-70">{t("No tenés ningún presupuesto activo.")}</p>}
  </section>
 </main>;
}
