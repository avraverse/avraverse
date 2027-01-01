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
 {kind:'expense',section:'debts',category:'financed',plan:41.10,paid:41.10,monthly:41.10,count:3,paidCount:2},
 {kind:'balance',section:'balance',category:'account-balance',plan:0,paid:1251.61},
];
export default async function MoneyPage(){
 const t=await getTranslate(); let rows:Row[]=[]; let sample=false;
 const {data:summary}=await getBudgetSummaryAction().catch(()=>({data:null}));
 try{
  const {supabase,familyGroupId}=await openFamilyPantry();
  const {data}=await supabase.from('household_money_entries').select('kind,category,plan_cents,paid_cents').eq('family_group_id',familyGroupId).order('created_at');
  rows=(data??[]).map((r:any)=>{const [section,...rest]=String(r.category).split('--');return {kind:r.kind,section:rest.length?section:undefined,category:rest.length?rest.join('--'):r.category,plan:r.plan_cents/100,paid:r.paid_cents/100}});
 }catch{ rows=[]; }
 if(!rows.length){rows=SAMPLE;sample=true;}
 return <main className="min-w-0 overflow-x-clip pb-24">
  <h2 className="text-2xl font-extrabold">{t("Dinero de casa")}</h2>
  <p className="mt-1 text-sm opacity-70">{t("Entradas y salidas del hogar, sin nombres ni cuentas: solo categorías genéricas.")}</p>
  <MoneyEditor initial={rows} sample={sample}/>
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
