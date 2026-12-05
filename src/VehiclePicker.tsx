import {tr} from './i18n.ts';
import {useState} from 'react';
import type {Vehicle} from './supabase';
export function VehicleCreator({onCreate,onDone,initial}:{initial?:Vehicle;onCreate:(plate:string,name:string,vin?:string)=>Promise<Vehicle>;onDone:(vehicle:Vehicle)=>void}){
 const [plate,setPlate]=useState(initial?.plate||''),[name,setName]=useState(initial?.name||''),[vin,setVin]=useState(initial?.vin||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(){setBusy(true);setError('');try{onDone(await onCreate(plate,name,vin));setPlate('');setName('');setVin('')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <div className="ep-vehicle-create" onKeyDown={event=>{
  if(event.key!=='Enter'||!(event.target instanceof HTMLInputElement))return;
  event.preventDefault();
  if(!busy&&plate.trim())void save();
 }}>
  <label>{tr("Număr de înmatriculare")}<input value={plate} onChange={e=>setPlate(e.target.value.toUpperCase())} maxLength={30} placeholder={tr("B 123 ABC")} autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={busy}/></label>
  <details className="ep-form-disclosure" open={initial?true:undefined}>
   <summary>{tr('Detalii opționale')}</summary>
   <div className="ep-form-disclosure-content">
    <label>{tr("Nume mașină (opțional)")}<input value={name} onChange={e=>setName(e.target.value)} maxLength={60} placeholder={tr("Dacia familiei")} disabled={busy}/></label>
    <label>{tr("Serie de șasiu (VIN, opțional)")}<input value={vin} onChange={e=>setVin(e.target.value.toUpperCase())} maxLength={17} placeholder={tr("17 caractere, fără I, O sau Q")} autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={busy}/></label>
   </div>
  </details>
  {error&&<p role="alert" className="ep-error">{error}</p>}
  <button type="button" className="ep-primary" disabled={busy||!plate.trim()} onClick={()=>void save()}>{busy?tr("Se salvează…"):tr("Salvează mașina")}</button>
 </div>
}
export default function VehiclePicker({vehicles,value,onChange,onCreate,optional=false}:{vehicles:Vehicle[];value:string;onChange:(vehicle?:Vehicle)=>void;onCreate:(plate:string,name:string,vin?:string)=>Promise<Vehicle>;optional?:boolean}){
 const [creating,setCreating]=useState(false);
 return <div className="ep-vehicle-picker">
  <label htmlFor="vehicle-choice">{tr(optional?"Mașină (opțional)":"Mașina")}</label>
  <div className="ep-vehicle-choice">
   <select id="vehicle-choice" value={value} onChange={e=>onChange(vehicles.find(v=>v.id===e.target.value))}>
    <option value="">{tr("Fără mașină")}</option>
    {vehicles.map(v=><option key={v.id} value={v.id}>{v.plate}{v.name?' · '+v.name:''}</option>)}
   </select>
   <button type="button" className="ep-secondary" aria-expanded={creating} onClick={()=>setCreating(!creating)}>{creating?tr("Anulează"):tr(optional?"Asociază o mașină":"Adaugă o mașină")}</button>
  </div>
  {creating&&<VehicleCreator onCreate={onCreate} onDone={v=>{onChange(v);setCreating(false)}}/>}
 </div>
}
