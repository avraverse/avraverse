'use server';
import { revalidatePath } from 'next/cache';
import { openFamilyPantry } from '@/lib/pantry/session';
import type { Row } from './MoneyEditor';
export async function saveMoneyAction(rows:Row[]){
 try{
  const {supabase,familyGroupId}=await openFamilyPantry();
  const month=new Date(); month.setDate(1); const m=month.toISOString().slice(0,10);
  const entries=rows.map((r,i)=>({family_group_id:familyGroupId,month:m,kind:r.kind,category:`${r.section??'extras'}--${r.category}`,plan_cents:Math.round(r.plan*100),paid_cents:Math.round(r.paid*100),fingerprint:`${m.slice(0,7)}|${r.section??'extras'}|${r.category}|${i}`,includes_pantry_spend:r.category==='supermarket'}));
  const {error}=await supabase.from('household_money_entries').upsert(entries,{onConflict:'family_group_id,fingerprint'});
  if(error) return {error:error.message};
  const inst=rows.filter(r=>r.section==='debts'&&(r.count??0)>0).map((r,i)=>({family_group_id:familyGroupId,slot:`financed-${i+1}`,category:r.category,total_cents:Math.round((r.monthly??0)*(r.count??0)*100),installment_count:r.count,paid_count:r.paidCount??0,monthly_cents:Math.round((r.monthly??0)*100),start_month:m}));
  if(inst.length) await supabase.from('household_money_installments').upsert(inst,{onConflict:'family_group_id,slot'});
  revalidatePath('/money'); return {};
 }catch(e){return {error:e instanceof Error?e.message:'error'};}
}
