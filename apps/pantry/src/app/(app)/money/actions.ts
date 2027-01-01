'use server';
import { revalidatePath } from 'next/cache';
import { openFamilyPantry } from '@/lib/pantry/session';
import type { Row } from './MoneyEditor';
export async function saveMoneyAction(rows:Row[],inst:{monthly:number;count:number;paid:number}){
 try{
  const {supabase,familyGroupId}=await openFamilyPantry();
  const month=new Date(); month.setDate(1); const m=month.toISOString().slice(0,10);
  const entries=rows.map((r,i)=>({family_group_id:familyGroupId,month:m,kind:r.kind,category:r.category,plan_cents:Math.round(r.plan*100),paid_cents:Math.round(r.paid*100),fingerprint:`${m.slice(0,7)}|${r.category}|${i}`,includes_pantry_spend:r.category==='supermarket'}));
  const {error}=await supabase.from('household_money_entries').upsert(entries,{onConflict:'family_group_id,fingerprint'});
  if(error) return {error:error.message};
  await supabase.from('household_money_installments').upsert({family_group_id:familyGroupId,slot:'financed-1',category:'financed',total_cents:Math.round(inst.monthly*inst.count*100),installment_count:inst.count,paid_count:inst.paid,monthly_cents:Math.round(inst.monthly*100),start_month:m},{onConflict:'family_group_id,slot'});
  revalidatePath('/money'); return {};
 }catch(e){return {error:e instanceof Error?e.message:'error'};}
}
