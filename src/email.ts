import {tr} from './i18n.ts';
import {supabase} from './supabase';
export const emailSpamInstructions='Verifică Inbox și Spam. Dacă găsești mesajul Rivse în Spam, marchează-l ca „Nu este spam”.';
export type EmailConfig={configured:boolean;email:string|null;verified:boolean;preferences:{enabled:boolean;hour:number;timezone:string}|null;lastRun:string|null;testRetryAt:string|null};
export async function getEmailConfig():Promise<EmailConfig>{
 if(!supabase)throw Error(tr("Intră din nou în cont."));
 const {data,error}=await supabase.functions.invoke('email',{body:{action:"config"}});
 if(error||!data)throw Error(tr("Emailurile nu sunt disponibile momentan."));return data;
}
export async function saveEmail(enabled:boolean,hour:number){
 if(!supabase)throw Error(tr("Intră din nou în cont."));
 const {error}=await supabase.rpc('save_email_preferences',{want_enabled:enabled,preferred_hour:hour,preferred_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Bucharest'});
 if(error)throw Error(tr("Nu am putut salva. Verifică dacă adresa contului este confirmată."));
}
export async function testEmail(onRetryAt:(retryAt:string)=>void){
 if(!supabase)throw Error(tr("Intră din nou în cont."));
 const {data,error}=await supabase.functions.invoke('email',{body:{action:"test"}});
 let result=data;
 if(error?.context instanceof Response){try{result=await error.context.json()}catch{}}
 if(typeof result?.retryAt==='string')onRetryAt(result.retryAt);
 if(error||!result?.accepted)throw Error(tr(result?.error||'Emailul de test nu a putut fi trimis.'));
}
