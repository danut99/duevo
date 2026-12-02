import {createContext,useContext} from 'react';
import {locale} from './i18n';
import type {BusinessProfile,Client,RecordEvent,RecordItem,Vehicle} from './business-logic';

export type BusinessStore={
 userId:string;profile:BusinessProfile;clients:Client[];vehicles:Vehicle[];records:RecordItem[];events:RecordEvent[];today:string;
 clientById:Map<string,Client>;vehicleById:Map<string,Vehicle>;busy:boolean;
 run:<T>(task:()=>Promise<T>,success?:string)=>Promise<T|undefined>;
 setProfile:(profile:BusinessProfile)=>void;upsertClient:(client:Client)=>void;removeClient:(id:string)=>void;
 upsertVehicle:(vehicle:Vehicle)=>void;removeVehicle:(id:string)=>void;upsertRecord:(record:RecordItem)=>void;removeRecord:(id:string)=>void;
 refresh:()=>Promise<void>;go:(path:string)=>void;
};
export const BusinessContext=createContext<BusinessStore|null>(null);
export function useBusiness(){const store=useContext(BusinessContext);if(!store)throw Error('BusinessContext missing');return store}
export const formatDate=(iso:string,options:Intl.DateTimeFormatOptions={day:'numeric',month:'short',year:'numeric'})=>new Date(iso+'T12:00:00').toLocaleDateString(locale(),options);
export const formatMoney=(amount:number,currency:string)=>`${amount.toLocaleString(locale(),{maximumFractionDigits:2})} ${currency}`;
export const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]||'').join('').toLocaleUpperCase(locale())||'?';
