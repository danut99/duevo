import {supabase} from './supabase';
import {tr} from './i18n';
import {normalizePlate} from './business-logic';
import type {BusinessProfile,Channel,Client,ImportRow,Kind,RecordEvent,RecordItem,Status,Vehicle} from './business-logic';

const PROFILE='user_id,name,activity,phone,email,city,message_template,digest_enabled,digest_hour,digest_timezone,lead_days';
const CLIENT='id,name,phone,email,notes,created_at';
const VEHICLE='id,client_id,plate,model,vin';
const RECORD='id,client_id,vehicle_id,kind,label,due_date,amount,currency,status,status_at,notes,created_at';
const EVENT='id,record_id,action,channel,note,previous_due,next_due,amount,created_at';
function db(){if(!supabase)throw Error(tr('Conexiunea la baza de date nu este configurată.'));return supabase}
const record=(row:Record<string,unknown>)=>({...row,amount:row.amount===null||row.amount===undefined?null:Number(row.amount)}) as RecordItem;
const missingSchema=(code?:string)=>['42703','42P01','PGRST204','PGRST205','PGRST200'].includes(code||'');

export type Workspace={profile:BusinessProfile|null;clients:Client[];vehicles:Vehicle[];records:RecordItem[];events:RecordEvent[]};
export class UpgradeRequired extends Error{}
export async function loadWorkspace(userId:string):Promise<Workspace>{
 const client=db();
 const [p,c,v,r,e]=await Promise.all([
  client.from('business_profiles').select(PROFILE).eq('user_id',userId).maybeSingle(),
  client.from('business_clients').select(CLIENT).order('name'),
  client.from('business_vehicles').select(VEHICLE).order('plate'),
  client.from('business_records').select(RECORD).order('due_date'),
  client.from('business_record_events').select(EVENT).order('created_at',{ascending:false}).limit(300)
 ]);
 const failed=[p,c,v,r,e].find(x=>x.error);
 if(failed?.error){if(missingSchema(failed.error.code))throw new UpgradeRequired();throw Error(tr('Nu am putut încărca Rivse Business. Verifică conexiunea și actualizarea bazei de date.'))}
 return {profile:p.data as BusinessProfile|null,clients:(c.data||[]) as Client[],vehicles:(v.data||[]) as Vehicle[],records:(r.data||[]).map(record),events:(e.data||[]).map(x=>({...x,amount:x.amount===null?null:Number(x.amount)})) as RecordEvent[]};
}
export async function saveProfile(userId:string,values:Partial<BusinessProfile>){
 const {data,error}=await db().from('business_profiles').upsert({...values,user_id:userId}).select(PROFILE).single();
 if(error)throw Error(tr('Nu am putut salva profilul. Încearcă din nou.'));return data as BusinessProfile;
}
export type ClientInput={name:string;phone:string;email:string;notes:string};
export async function saveClient(userId:string,values:ClientInput,id?:string){
 const clean={name:values.name.trim(),phone:values.phone.trim(),email:values.email.trim(),notes:values.notes.trim()};
 const query=id?db().from('business_clients').update(clean).eq('id',id):db().from('business_clients').insert({...clean,user_id:userId});
 const {data,error}=await query.select(CLIENT).single();if(error)throw Error(tr('Nu am putut salva clientul. Încearcă din nou.'));return data as Client;
}
export async function deleteClient(id:string){const {error}=await db().from('business_clients').delete().eq('id',id);if(error)throw Error(tr('Nu am putut șterge clientul.'))}
export type VehicleInput={client_id:string;plate:string;model:string;vin:string};
export async function saveVehicle(userId:string,values:VehicleInput,id?:string){
 const vin=values.vin.trim().toUpperCase();
 if(vin&&!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin))throw Error(tr('Seria de șasiu trebuie să aibă 17 caractere, fără I, O sau Q.'));
 const clean={client_id:values.client_id,plate:normalizePlate(values.plate),model:values.model.trim(),vin};
 const query=id?db().from('business_vehicles').update(clean).eq('id',id):db().from('business_vehicles').insert({...clean,user_id:userId});
 const {data,error}=await query.select(VEHICLE).single();
 if(error)throw Error(error.code==='23505'?tr('Numărul auto există deja în evidența ta.'):tr('Nu am putut salva vehiculul. Încearcă din nou.'));return data as Vehicle;
}
export async function deleteVehicle(id:string){const {error}=await db().from('business_vehicles').delete().eq('id',id);if(error)throw Error(tr('Nu am putut șterge vehiculul.'))}
export type RecordInput={client_id:string;vehicle_id:string|null;kind:Kind;label:string;due_date:string;amount:number|null;currency:'RON'|'EUR';notes:string};
export async function saveRecord(userId:string,values:RecordInput,id?:string){
 const query=id?db().from('business_records').update(values).eq('id',id):db().from('business_records').insert({...values,user_id:userId});
 const {data,error}=await query.select(RECORD).single();if(error)throw Error(tr('Nu am putut salva termenul. Încearcă din nou.'));return record(data);
}
export async function deleteRecord(id:string){const {error}=await db().from('business_records').delete().eq('id',id);if(error)throw Error(tr('Nu am putut șterge termenul.'))}
export async function recordAction(id:string,status:Status,channel:Channel|null=null,note=''){
 const {data,error}=await db().rpc('business_record_action',{target:id,next_status:status,contact_channel:channel,event_note:note});
 if(error)throw Error(tr('Nu am putut actualiza starea. Încearcă din nou.'));return record(data);
}
export async function renewRecord(item:RecordItem,newDue:string,amount:number|null,note=''){
 const {data,error}=await db().rpc('business_renew_record',{target:item.id,expected_due:item.due_date,new_due:newDue,new_amount:amount,event_note:note});
 if(error)throw Error(tr('Termenul nu a putut fi actualizat. Reîncarcă și încearcă din nou.'));return record(data);
}
export async function latestDigest(){
 const {data,error}=await db().from('business_digest_deliveries').select('local_date,status').order('local_date',{ascending:false}).limit(1).maybeSingle();
 return error?null:data as {local_date:string;status:string}|null;
}

// Reuses existing clients (same name and phone) and vehicles (same plate) so a repeated import does not duplicate them.
export async function importRecords(userId:string,rows:ImportRow[],clients:Client[],vehicles:Vehicle[],onProgress:(done:number)=>void){
 const key=(name:string,phone:string)=>name.trim().toLocaleLowerCase()+'|'+phone.trim();
 const clientIds=new Map(clients.map(c=>[key(c.name,c.phone),c.id])),vehicleByPlate=new Map(vehicles.map(v=>[normalizePlate(v.plate),v]));
 const newClients=[...new Map(rows.filter(r=>!clientIds.has(key(r.client,r.phone))).map(r=>[key(r.client,r.phone),{user_id:userId,name:r.client.trim(),phone:r.phone.trim(),email:r.email.trim()}])).values()];
 const client=db();
 for(let i=0;i<newClients.length;i+=200){const {data,error}=await client.from('business_clients').insert(newClients.slice(i,i+200)).select(CLIENT);if(error)throw Error(tr('Importul s-a oprit la clienți. Rândurile salvate deja rămân în evidență.'));for(const c of data as Client[])clientIds.set(key(c.name,c.phone),c.id)}
 const newVehicles=[...new Map(rows.filter(r=>r.plate&&!vehicleByPlate.has(r.plate)).map(r=>[r.plate,{user_id:userId,client_id:clientIds.get(key(r.client,r.phone))!,plate:r.plate,model:r.model}])).values()];
 for(let i=0;i<newVehicles.length;i+=200){const {data,error}=await client.from('business_vehicles').insert(newVehicles.slice(i,i+200)).select(VEHICLE);if(error)throw Error(tr('Importul s-a oprit la vehicule. Rândurile salvate deja rămân în evidență.'));for(const v of data as Vehicle[])vehicleByPlate.set(normalizePlate(v.plate),v)}
 let done=0;
 for(let i=0;i<rows.length;i+=200){
  const batch=rows.slice(i,i+200).map(r=>{const clientId=clientIds.get(key(r.client,r.phone))!,vehicle=r.plate?vehicleByPlate.get(r.plate):undefined;return {user_id:userId,client_id:clientId,vehicle_id:vehicle&&vehicle.client_id===clientId?vehicle.id:null,kind:r.kind,label:r.label,due_date:r.due_date,amount:r.amount,currency:r.currency,notes:r.notes}});
  const {error}=await client.from('business_records').insert(batch);if(error)throw Error(tr('Importul s-a oprit după {0} rânduri. Rândurile salvate deja rămân în evidență.',done));
  done+=batch.length;onProgress(done);
 }
 return done;
}
