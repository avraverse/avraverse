import { getTranslate } from "@/i18n/server";
import { openFamilyPantry } from "@/lib/pantry/session";
import MoneyEditor, { type Row } from "./MoneyEditor";
const SAMPLE: Row[] = [
 {kind:'income',category:'salary',plan:3000,paid:3000},
 {kind:'expense',category:'rent',plan:1000,paid:1000},
 {kind:'expense',category:'supermarket',plan:485,paid:62.98},
 {kind:'expense',category:'card',plan:110,paid:60},
 {kind:'balance',category:'account-balance',plan:0,paid:1251.61},
];
export default async function MoneyPage(){
 const t=await getTranslate(); let rows:Row[]=[]; let sample=false;
 try{
  const {supabase,familyGroupId}=await openFamilyPantry();
  const {data}=await supabase.from('household_money_entries').select('kind,category,plan_cents,paid_cents').eq('family_group_id',familyGroupId).order('created_at');
  rows=(data??[]).map((r:any)=>({kind:r.kind,category:r.category,plan:r.plan_cents/100,paid:r.paid_cents/100}));
 }catch{ rows=[]; }
 if(!rows.length){rows=SAMPLE;sample=true;}
 return <main className="min-w-0 overflow-x-clip pb-24">
  <h2 className="text-2xl font-extrabold">{t("Dinero de casa")}</h2>
  <p className="mt-1 text-sm opacity-70">{t("Entradas y salidas del hogar, sin nombres ni cuentas: solo categorías genéricas.")}</p>
  <MoneyEditor initial={rows} sample={sample}/>
 </main>;
}
