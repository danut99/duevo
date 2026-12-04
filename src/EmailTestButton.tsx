import {useEffect,useState} from 'react';
import {testEmail} from './email';
import {locale,tr} from './i18n.ts';

export default function EmailTestButton({disabled,retryAt,label,onSend}:{
 disabled:boolean;
 retryAt?:string|null;
 label:string;
 onSend:(send:()=>Promise<void>)=>void;
}){
 const [lastRetryAt,setLastRetryAt]=useState(0);
 const [now,setNow]=useState(Date.now);
 const availableAt=Math.max(lastRetryAt,Date.parse(retryAt||'')||0);
 const coolingDown=availableAt>Math.max(now,Date.now());

 useEffect(()=>{
  if(!coolingDown)return;
  const timer=setTimeout(()=>setNow(Date.now()),Math.max(1,availableAt-Date.now()));
  return ()=>clearTimeout(timer);
 },[availableAt,coolingDown]);

 const buttonText=coolingDown?tr('Test disponibil din {0}',new Date(Math.ceil(availableAt/60000)*60000).toLocaleString(locale(),{
  day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'
 })):tr(label);
 return <button type="button" className="ep-secondary" disabled={disabled||coolingDown} onClick={()=>onSend(()=>testEmail(value=>setLastRetryAt(Date.parse(value)||0)))}>{buttonText}</button>;
}
