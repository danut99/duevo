// Pure helpers for Duevo Business: no React, no network. Covered by scripts/check-business-logic.mjs.
import {tr} from './i18n';
import {calendarFile,dateOnly} from './reminder-utils';

export type Activity='broker'|'service'|'itp';
export type Kind='RCA'|'ITP'|'CAS'|'ROV'|'REV'|'OTHER';
export type Status='open'|'contacted'|'confirmed'|'lost';
export type Channel='phone'|'whatsapp'|'sms'|'email'|'visit';
export type Currency='RON'|'EUR';
export type BusinessProfile={user_id:string;name:string;activity:Activity;phone:string;email:string;city:string;message_template:string;digest_enabled:boolean;digest_hour:number;digest_timezone:string;lead_days:number[]};
export type Client={id:string;name:string;phone:string;email:string;notes:string;created_at:string};
export type Vehicle={id:string;client_id:string;plate:string;model:string;vin:string};
export type RecordItem={id:string;client_id:string;vehicle_id:string|null;kind:Kind;label:string;due_date:string;amount:number|null;currency:Currency;status:Status;status_at:string|null;notes:string;created_at:string};
export type RecordEvent={id:string;record_id:string;action:'created'|'contacted'|'confirmed'|'lost'|'reopened'|'renewed';channel:Channel|null;note:string;previous_due:string|null;next_due:string|null;amount:number|null;created_at:string};

// Each activity works only with its own due-date types: brokers sell policies, garages service cars, ITP stations inspect them.
export const activities:Record<Activity,{label:string;description:string;kinds:Kind[];defaultKind:Kind;otherLabel:string;valueLabel:string}>={
 broker:{label:'Broker asigurări',description:'RCA, CASCO și rovinietă',kinds:['RCA','CAS','ROV','OTHER'],defaultKind:'RCA',otherLabel:'Altă poliță',valueLabel:'Prime în 30 de zile'},
 service:{label:'Service auto',description:'Revizii, ITP și lucrări',kinds:['REV','ITP','OTHER'],defaultKind:'REV',otherLabel:'Altă lucrare',valueLabel:'Lucrări în 30 de zile'},
 itp:{label:'Stație ITP',description:'Inspecții tehnice periodice',kinds:['ITP','OTHER'],defaultKind:'ITP',otherLabel:'Altă verificare',valueLabel:'Inspecții în 30 de zile'}
};
// Types offered for an activity; types already on record stay visible after switching activity.
export const kindsFor=(activity:Activity,existing:Kind[]=[])=>[...activities[activity].kinds,...kindCodes.filter(k=>!activities[activity].kinds.includes(k)&&existing.includes(k))];
export const kindCodes:Kind[]=['RCA','ITP','CAS','ROV','REV','OTHER'];
const kindNames:Record<Kind,string>={RCA:'RCA',ITP:'ITP',CAS:'CASCO',ROV:'Rovinietă',REV:'Revizie',OTHER:'Alt termen'};
export const kindName=(kind:Kind,activity?:Activity)=>kind==='OTHER'&&activity?tr(activities[activity].otherLabel):tr(kindNames[kind]);
export const recordTitle=(record:Pick<RecordItem,'kind'|'label'>)=>record.kind==='OTHER'&&record.label.trim()?record.label.trim():kindName(record.kind);
export const statusCodes:Status[]=['open','contacted','confirmed','lost'];
const statusNames:Record<Status,string>={open:'De contactat',contacted:'Contactat',confirmed:'Confirmat',lost:'Pierdut'};
// Garages and ITP stations book an appointment; brokers get a renewal confirmation.
export const statusName=(status:Status,activity?:Activity)=>status==='confirmed'&&activity&&activity!=='broker'?tr('Programare confirmată'):tr(statusNames[status]);
export const renewLabel=(kind:Kind)=>kind==='REV'?tr('Revizie făcută'):kind==='ITP'?tr('Inspecție făcută'):tr('Reînnoit');
const channelNames:Record<Channel,string>={phone:'Telefon',whatsapp:'WhatsApp',sms:'SMS',email:'Email',visit:'În persoană'};
export const channelName=(channel:Channel)=>tr(channelNames[channel]);
export const DEFAULT_LEADS=[30,14,7,1];

export const todayIso=(now=new Date())=>now.toLocaleDateString('sv-SE');
export function addDays(iso:string,days:number){const value=new Date(iso+'T12:00:00Z');value.setUTCDate(value.getUTCDate()+days);return value.toISOString().slice(0,10)}
export const dayDiff=(date:string,today:string)=>Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
export type Bucket='overdue'|'week'|'month'|'later';
export function bucketOf(date:string,today:string):Bucket{const days=dayDiff(date,today);return days<0?'overdue':days<=7?'week':days<=30?'month':'later'}
export function dueLabel(days:number){
 if(days<0)return days===-1?tr('Expirat de o zi'):tr('Expirat de {0} zile',-days);
 if(days===0)return tr('Expiră astăzi');if(days===1)return tr('Expiră mâine');return tr('Expiră în {0} zile',days);
}
// Records that still need work: not lost and not already confirmed for this cycle.
export const isActionable=(record:RecordItem)=>record.status==='open'||record.status==='contacted';

export function weekBuckets(records:RecordItem[],today:string,weeks=12){
 const weekday=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7,first=addDays(today,-weekday);
 return Array.from({length:weeks},(_,index)=>{const start=addDays(first,index*7),end=addDays(start,6);const items=records.filter(r=>r.status!=='lost'&&r.due_date>=start&&r.due_date<=end);return {start,end,count:items.length,items}});
}

export function dashboardStats(records:RecordItem[],events:RecordEvent[],today:string){
 const live=records.filter(r=>r.status!=='lost'),month=today.slice(0,7),since=addDays(today,-90);
 const value:Record<string,number>={};
 for(const r of live)if(r.amount!==null&&dayDiff(r.due_date,today)>=0&&dayDiff(r.due_date,today)<=30)value[r.currency]=(value[r.currency]||0)+Number(r.amount);
 const recent=events.filter(e=>e.created_at.slice(0,10)>=since),renewed=recent.filter(e=>e.action==='renewed').length,lost=recent.filter(e=>e.action==='lost').length;
 return {
  overdue:live.filter(r=>isActionable(r)&&r.due_date<today).length,
  week:live.filter(r=>isActionable(r)&&dayDiff(r.due_date,today)>=0&&dayDiff(r.due_date,today)<=7).length,
  month:live.filter(r=>dayDiff(r.due_date,today)>=0&&dayDiff(r.due_date,today)<=30).length,
  pipeline:Object.fromEntries(statusCodes.map(s=>[s,records.filter(r=>r.status===s&&dayDiff(r.due_date,today)<=30).length])) as Record<Status,number>,
  renewedThisMonth:events.filter(e=>e.action==='renewed'&&e.created_at.slice(0,7)===month).length,
  conversion:renewed+lost?Math.round(renewed/(renewed+lost)*100):null,
  value30:value
 };
}

export const normalizePlate=(value:string)=>value.trim().replace(/\s+/g,' ').toUpperCase();
// Digits for wa.me in international form; Romanian national numbers (07…) get the 40 prefix.
export function normalizePhone(value:string){
 let digits=value.trim().replace(/[^\d+]/g,'');
 if(digits.startsWith('+'))digits=digits.slice(1);else if(digits.startsWith('00'))digits=digits.slice(2);else if(/^0[2-7]\d{8}$/.test(digits))digits='40'+digits.slice(1);
 digits=digits.replace(/\D/g,'');
 return digits.length>=8&&digits.length<=15?digits:'';
}
export const telHref=(phone:string)=>{const digits=normalizePhone(phone);return digits?'tel:+'+digits:''};
export const validEmail=(value:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const templateKeys=['client','tip','numar','data','zile','firma','telefon'] as const;
export const defaultTemplate=(activity:Activity='broker')=>activity==='service'?tr('Bună ziua, {client}! Pentru {numar} urmează {tip} pe {data}. Vă facem o programare la service? {firma} {telefon}'):activity==='itp'?tr('Bună ziua, {client}! ITP-ul pentru {numar} expiră pe {data}. Vă programăm la inspecție? {firma} {telefon}'):tr('Bună ziua, {client}! Vă reamintim că {tip} pentru {numar} expiră pe {data}. Vă putem ajuta cu reînnoirea? {firma} {telefon}');
export function fillTemplate(template:string,values:Partial<Record<typeof templateKeys[number],string>>){
 return template.replace(/\{(\w+)\}/g,(match,key:string)=>key in values?String(values[key as keyof typeof values]??''):match).replace(/[ \t]+/g,' ').replace(/ +([,.!?])/g,'$1').trim();
}
export function messageFor(record:RecordItem,client:Client|undefined,vehicle:Vehicle|undefined,profile:Pick<BusinessProfile,'name'|'phone'|'message_template'|'activity'>,today:string,format:(iso:string)=>string){
 return fillTemplate(profile.message_template.trim()||defaultTemplate(profile.activity),{client:client?.name||'',tip:recordTitle(record),numar:vehicle?.plate||'',data:format(record.due_date),zile:String(dayDiff(record.due_date,today)),firma:profile.name,telefon:profile.phone});
}
export function contactLinks(phone:string,email:string,message:string){
 const digits=normalizePhone(phone),text=encodeURIComponent(message);
 return {
  whatsapp:digits?`https://wa.me/${digits}?text=${text}`:'',
  sms:digits?`sms:+${digits}?body=${text}`:'',
  phone:digits?`tel:+${digits}`:'',
  email:validEmail(email)?`mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(tr('Reamintire scadență'))}&body=${text}`:''
 };
}

// CSV, compatible with Excel in Romanian locale (semicolon, UTF-8 BOM).
export const csvColumns=['client','telefon','email','numar_auto','model','tip','denumire','data_scadenta','suma','moneda','status','note'] as const;
export function csvCell(value:unknown){
 let text=value===null||value===undefined?'':String(value);
 // Spreadsheet formula injection guard.
 if(/^[=+\-@\t\r]/.test(text))text="'"+text;
 return /[";,\r\n\t]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
}
export const toCsv=(rows:unknown[][])=>'\uFEFF'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')+'\r\n';
export function parseCsv(input:string):string[][]{
 const text=input.replace(/^\uFEFF/,''),firstLine=text.split(/\r?\n/,1)[0]||'';
 const delimiter=[';',',','\t'].map(d=>[d,firstLine.split(d).length] as const).sort((a,b)=>b[1]-a[1])[0][0];
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(quoted){if(char==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=char;continue}
  if(char==='"'&&cell==='')quoted=true;
  else if(char===delimiter){row.push(cell);cell=''}
  else if(char==='\n'||char==='\r'){if(char==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
  else cell+=char;
 }
 if(cell!==''||row.length){row.push(cell);rows.push(row)}
 return rows.filter(r=>r.some(c=>c.trim()!==''));
}
export function parseDate(value:string){
 const text=value.trim();let match=text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),iso='';
 if(match)iso=`${match[1]}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}`;
 else if((match=text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)))iso=`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`;
 return iso&&dateOnly(iso)?iso:null;
}
const fold=(value:string)=>value.trim().toLocaleLowerCase('ro-RO').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
export function parseKind(value:string):Kind|null{
 const key=fold(value);
 const map:Record<string,Kind>={rca:'RCA',itp:'ITP',cas:'CAS',casco:'CAS',rov:'ROV',rovinieta:'ROV',rev:'REV',revizie:'REV',service:'REV',other:'OTHER',alt:'OTHER',altele:'OTHER',alt_termen:'OTHER'};
 return map[key]||null;
}
export function parseAmount(value:string){
 let text=value.trim().replace(/\s|lei|ron|eur|€/gi,'');if(!text)return null;
 const comma=text.lastIndexOf(','),dot=text.lastIndexOf('.');
 if(comma>-1&&dot>-1)text=comma>dot?text.replace(/\./g,'').replace(',','.'):text.replace(/,/g,'');
 else if(comma>-1)text=/,\d{3}$/.test(text)&&text.split(',').length>2?text.replace(/,/g,''):text.replace(',','.');
 else if(/^\d{1,3}(\.\d{3})+$/.test(text))text=text.replace(/\./g,'');
 const amount=Number(text);return Number.isFinite(amount)&&amount>=0&&amount<1e10?Math.round(amount*100)/100:NaN;
}
const aliases:Record<string,typeof csvColumns[number]>={client:'client',nume:'client',nume_client:'client',name:'client',telefon:'telefon',phone:'telefon',tel:'telefon',email:'email',e_mail:'email',numar_auto:'numar_auto',nr_auto:'numar_auto',numar:'numar_auto',plate:'numar_auto',nr_inmatriculare:'numar_auto',model:'model',masina:'model',vehicul:'model',tip:'tip',kind:'tip',type:'tip',denumire:'denumire',label:'denumire',data_scadenta:'data_scadenta',scadenta:'data_scadenta',data:'data_scadenta',due_date:'data_scadenta',expira:'data_scadenta',data_expirare:'data_scadenta',suma:'suma',valoare:'suma',amount:'suma',prima:'suma',pret:'suma',moneda:'moneda',currency:'moneda',status:'status',note:'note',notes:'note',observatii:'note',mentiuni:'note'};
export type ImportRow={line:number;client:string;phone:string;email:string;plate:string;model:string;kind:Kind;label:string;due_date:string;amount:number|null;currency:Currency;notes:string;errors:string[]};
export const MAX_IMPORT_ROWS=2000;
export function importRows(table:string[][],allowed:Kind[]=kindCodes):{rows:ImportRow[];error:string}{
 if(!table.length)return {rows:[],error:tr('Fișierul este gol.')};
 const header=table[0].map(h=>aliases[fold(h)]);
 if(!header.includes('client')||!header.includes('data_scadenta'))return {rows:[],error:tr('Lipsesc coloanele obligatorii: client și data_scadenta.')};
 if(table.length-1>MAX_IMPORT_ROWS)return {rows:[],error:tr('Poți importa cel mult {0} rânduri o dată.',MAX_IMPORT_ROWS)};
 const rows=table.slice(1).map((cells,index)=>{
  const get=(key:typeof csvColumns[number])=>{const at=header.indexOf(key);return at<0?'':(cells[at]||'').trim().replace(/^'(?=[=+\-@])/,'')};
  const errors:string[]=[],client=get('client'),due=parseDate(get('data_scadenta')),kindText=get('tip'),kind=kindText?parseKind(kindText):'RCA',amountText=get('suma'),amount=amountText?parseAmount(amountText):null,currency=get('moneda').toUpperCase()==='EUR'?'EUR':'RON',email=get('email');
  if(!client||client.length>100)errors.push(tr('Client lipsă sau prea lung'));
  if(!due)errors.push(tr('Dată invalidă'));
  if(!kind)errors.push(tr('Tip necunoscut'));else if(!allowed.includes(kind))errors.push(tr('Tip nepotrivit activității'));
  if(Number.isNaN(amount))errors.push(tr('Sumă invalidă'));
  if(email&&!validEmail(email))errors.push(tr('Email invalid'));
  const plate=normalizePlate(get('numar_auto'));if(plate.length>30)errors.push(tr('Număr auto prea lung'));
  return {line:index+2,client,phone:get('telefon').slice(0,30),email,plate,model:get('model').slice(0,80),kind:kind||'OTHER',label:get('denumire').slice(0,80),due_date:due||'',amount:Number.isNaN(amount)?null:amount,currency,notes:get('note').slice(0,2000),errors} as ImportRow;
 });
 return {rows,error:''};
}
export function exportCsv(records:RecordItem[],clients:Client[],vehicles:Vehicle[]){
 const client=new Map(clients.map(c=>[c.id,c])),vehicle=new Map(vehicles.map(v=>[v.id,v]));
 return toCsv([[...csvColumns],...[...records].sort((a,b)=>a.due_date.localeCompare(b.due_date)).map(r=>{const c=client.get(r.client_id),v=r.vehicle_id?vehicle.get(r.vehicle_id):undefined;return [c?.name||'',c?.phone||'',c?.email||'',v?.plate||'',v?.model||'',r.kind,r.label,r.due_date,r.amount??'',r.currency,r.status,r.notes]})]);
}
export function recordsCalendar(records:RecordItem[],clients:Client[],vehicles:Vehicle[],leads:number[]){
 const client=new Map(clients.map(c=>[c.id,c])),vehicle=new Map(vehicles.map(v=>[v.id,v]));
 return calendarFile(records.filter(r=>r.status!=='lost').map(r=>({id:'business-'+r.id,name:[recordTitle(r),r.vehicle_id?vehicle.get(r.vehicle_id)?.plate:'',client.get(r.client_id)?.name].filter(Boolean).join(' · '),expires:r.due_date,reminderDays:leads,days:leads[0]??7})));
}
