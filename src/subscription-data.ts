import {useEffect,useState} from 'react';
import {daysUntil} from './PocketUI';
import {supabase} from './supabase';
import type {ReminderItem} from './next-reminder';

export type BillingChannel='direct'|'apple'|'google'|'other';
export type Subscription={
 id:string;
 name:string;
 amount:number;
 currency:string;
 interval_months:number;
 next_date:string;
 cancelled_at?:string|null;
 trial_ends_on?:string|null;
 cancel_by?:string|null;
 billing_channel?:BillingChannel;
 management_url?:string|null;
 reminder_days?:number[];
};

export type SubscriptionData={
 items:Subscription[];
 loading:boolean;
 failed:boolean;
 update:(change:(items:Subscription[])=>Subscription[])=>void;
};

const empty:Subscription[]=[];

export function useSubscriptions(profileId:string):SubscriptionData{
 const [state,setState]=useState<{profileId:string;items:Subscription[];failed:boolean}|null>(null);
 const available=!!profileId&&profileId!=='legacy'&&!!supabase;
 useEffect(()=>{
  if(!available||!supabase)return;
  let live=true;
  void supabase.from('subscriptions').select('*').eq('profile_id',profileId).order('next_date')
   .then(({data,error})=>{
    if(live)setState({profileId,items:data||empty,failed:!!error});
   });
  return()=>{live=false;};
 },[available,profileId]);
 const current=state?.profileId===profileId?state:null;
 return {
  items:current?.items||empty,
  loading:available&&!current,
  failed:!!current?.failed,
  update:change=>setState(previous=>previous?.profileId===profileId
   ?{...previous,items:change(previous.items),failed:false}
   :previous),
 };
}

export type TrialDeadline={
 id:string;
 name:string;
 date:string;
 hasCancellationDeadline:boolean;
 reminder:ReminderItem|null;
};

export function subscriptionReminder(item:Subscription):ReminderItem|null{
 const days=item.reminder_days||[];
 if(item.cancelled_at||!days.length)return null;
 return {name:item.name,expires:item.cancel_by||item.trial_ends_on||item.next_date,days:Math.max(...days),reminderDays:days};
}

export function trialsNeedingAttention(items:Subscription[]):TrialDeadline[]{
 return items.flatMap(item=>{
  if(!item.trial_ends_on||item.cancelled_at)return [];
  const date=item.cancel_by||item.trial_ends_on;
  if(daysUntil(date)>7)return [];
  return [{id:item.id,name:item.name,date,hasCancellationDeadline:!!item.cancel_by,reminder:subscriptionReminder(item)}];
 }).sort((a,b)=>a.date.localeCompare(b.date));
}

export const subscriptionPath=(id:string)=>'/documents?category=Subscriptions&subscription='+encodeURIComponent(id);
