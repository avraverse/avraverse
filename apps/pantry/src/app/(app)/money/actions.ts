'use server';
import { revalidatePath } from 'next/cache';
import { openFamilyPantry } from '@/lib/pantry/session';
import type { Row } from './MoneyEditor';
const norm=(m?:string)=>/^\d{4}-\d{2}$/.test(m??'')?`${m}-01`:new Date().toISOString().slice(0,8)+'01';
const shift=(m:string,n:number)=>{const d=new Date(m+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10);};
export async function saveMoneyAction(rows:Row[],month?:string){
 try{
  const {supabase,familyGroupId}=await openFamilyPantry(); const m=norm(month);
  const {data:closed}=await supabase.from('household_money_entries').select('id').eq('family_group_id',familyGroupId).eq('fingerprint',`${m.slice(0,7)}|close`).maybeSingle();
  if(closed) return {error:'month-closed'};
  const entries=rows.map((r,i)=>({family_group_id:familyGroupId,month:m,kind:r.kind,category:`${r.section??'extras'}--${r.category}`,plan_cents:Math.round(r.plan*100),paid_cents:Math.round(r.paid*100),fingerprint:`${m.slice(0,7)}|${r.section??'extras'}|${r.category}|${i}`,includes_pantry_spend:r.category==='supermarket'}));
  // Full replace of the month (except the close marker): upsert-by-index
  // left stale rows behind when a row was deleted, renamed or reordered,
  // so a reload showed the old data and saving looked broken.
  const {error:delError}=await supabase.from('household_money_entries').delete().eq('family_group_id',familyGroupId).eq('month',m).neq('fingerprint',`${m.slice(0,7)}|close`);
  if(delError) return {error:delError.message};
  const {error}=await supabase.from('household_money_entries').insert(entries);
  if(error) return {error:error.message};
  // Read back: only report saved when the rows are really there.
  const {data:check,error:checkError}=await supabase.from('household_money_entries').select('id').eq('family_group_id',familyGroupId).eq('month',m).neq('fingerprint',`${m.slice(0,7)}|close`);
  if(checkError||(check??[]).length!==entries.length) return {error:'save-not-verified'};
  const inst=rows.filter(r=>r.section==='debts'&&(r.count??0)>0).map((r,i)=>{const start=/^\d{4}-\d{2}-\d{2}$/.test(r.startDate??'')?r.startDate!:m;return {family_group_id:familyGroupId,slot:`financed-${i+1}`,category:r.category,total_cents:Math.round((r.monthly??0)*(r.count??0)*100),installment_count:r.count,paid_count:Math.min(r.count??0,Math.max(0,r.paidCount??0)),monthly_cents:Math.round((r.monthly??0)*100),start_month:start.slice(0,8)+'01',due_day:+start.slice(8,10),tin_bps:r.tin==null?null:Math.round(r.tin*100),tae_bps:r.tae==null?null:Math.round(r.tae*100)};});
  if(inst.length){const {error:instError}=await supabase.from('household_money_installments').upsert(inst,{onConflict:'family_group_id,slot'});
   // Before the TAE/TIN migration is applied, save everything else instead of failing.
   if(instError) await supabase.from('household_money_installments').upsert(inst.map(({tin_bps,tae_bps,...rest})=>rest),{onConflict:'family_group_id,slot'});}
  revalidatePath('/money'); revalidatePath('/'); return {saved:entries.length};
 }catch(e){return {error:e instanceof Error?e.message:'error'};}
}
export async function closeMonthAction(month:string){
 try{
  const {supabase,familyGroupId}=await openFamilyPantry(); const m=norm(month); const next=shift(m,1);
  const {data}=await supabase.from('household_money_entries').select('kind,category,plan_cents,paid_cents,fingerprint').eq('family_group_id',familyGroupId).eq('month',m);
  const {data:nextClosed}=await supabase.from('household_money_entries').select('id').eq('family_group_id',familyGroupId).eq('fingerprint',`${next.slice(0,7)}|close`).maybeSingle();
  if(nextClosed) return {error:'next-closed'};
  const rows=(data??[]).filter((r:any)=>!r.fingerprint.endsWith('|close'));
  if(!rows.length) return {error:'save-first'};
  const still=rows.filter((r:any)=>r.kind==='expense').reduce((a:number,r:any)=>a+Math.max(0,r.plan_cents-r.paid_cents),0);
  const bal=rows.find((r:any)=>r.kind==='balance')?.paid_cents;
  const carry=bal!==undefined?bal-still:rows.filter((r:any)=>r.kind==='income').reduce((a:number,r:any)=>a+r.paid_cents,0)-rows.filter((r:any)=>r.kind==='expense').reduce((a:number,r:any)=>a+r.paid_cents,0);
  const entries=[
   {family_group_id:familyGroupId,month:m,kind:'balance',category:'month--closed',plan_cents:carry,paid_cents:carry,fingerprint:`${m.slice(0,7)}|close`,includes_pantry_spend:false},
   carry>=0
    ?{family_group_id:familyGroupId,month:next,kind:'income',category:'income--carryover',plan_cents:carry,paid_cents:carry,fingerprint:`${next.slice(0,7)}|carryover`,includes_pantry_spend:false}
    :{family_group_id:familyGroupId,month:next,kind:'expense',category:'mandatory--carryover-deficit',plan_cents:-carry,paid_cents:0,fingerprint:`${next.slice(0,7)}|carryover`,includes_pantry_spend:false}];
  // Full replace of the month (except the close marker): upsert-by-index
  // left stale rows behind when a row was deleted, renamed or reordered,
  // so a reload showed the old data and saving looked broken.
  const {error:delError}=await supabase.from('household_money_entries').delete().eq('family_group_id',familyGroupId).eq('month',m).neq('fingerprint',`${m.slice(0,7)}|close`);
  if(delError) return {error:delError.message};
  const {error}=await supabase.from('household_money_entries').insert(entries);
  if(error) return {error:error.message};
  // Read back: only report saved when the rows are really there.
  const {data:check,error:checkError}=await supabase.from('household_money_entries').select('id').eq('family_group_id',familyGroupId).eq('month',m).neq('fingerprint',`${m.slice(0,7)}|close`);
  if(checkError||(check??[]).length!==entries.length) return {error:'save-not-verified'};
  revalidatePath('/money'); revalidatePath('/'); return {carry:carry/100,next:next.slice(0,7)};
 }catch(e){return {error:e instanceof Error?e.message:'error'};}
}
export async function reopenMonthAction(month:string){
 try{
  const {supabase,familyGroupId}=await openFamilyPantry(); const m=norm(month); const next=shift(m,1);
  const {data:nextClosed}=await supabase.from('household_money_entries').select('id').eq('family_group_id',familyGroupId).eq('fingerprint',`${next.slice(0,7)}|close`).maybeSingle();
  if(nextClosed) return {error:'next-closed'};
  const {error}=await supabase.from('household_money_entries').delete().eq('family_group_id',familyGroupId).in('fingerprint',[`${m.slice(0,7)}|close`,`${next.slice(0,7)}|carryover`]);
  if(error) return {error:error.message};
  revalidatePath('/money'); return {};
 }catch(e){return {error:e instanceof Error?e.message:'error'};}
}
