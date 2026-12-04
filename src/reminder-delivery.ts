import {useEffect,useState} from 'react';
import {getEmailConfig} from './email';
import {getPushConfig} from './push';
import type {ReminderSchedule} from './next-reminder';
import {supabase} from './supabase';

type ChannelStatus = 'active' | 'off' | 'unconfirmed';
export type ReminderDelivery = {
 email: ChannelStatus;
 push: ChannelStatus;
 schedules: ReminderSchedule[];
};

const unknownDelivery: ReminderDelivery = {email:'unconfirmed',push:'unconfirmed',schedules:[]};

const isRecent = (lastRun?: string | null) => !!lastRun && Date.now() - Date.parse(lastRun) < 45 * 60_000;

async function reminderDelivery(): Promise<ReminderDelivery> {
 if (!supabase) return unknownDelivery;
 const [email,push,devices] = await Promise.allSettled([
  getEmailConfig(),
  getPushConfig(),
  supabase.from('push_subscriptions').select('hour,hours,timezone').eq('enabled',true),
 ]);
 const result: ReminderDelivery = {email:'off',push:'off',schedules:[]};
 if (email.status === 'rejected') result.email = 'unconfirmed';
 else if (email.value.preferences?.enabled && email.value.verified && email.value.email) {
  if (email.value.configured && isRecent(email.value.lastRun)) {
   const {timezone,hour} = email.value.preferences;
   result.email = 'active';
   result.schedules.push({channel:'email',timezone,hours:[hour]});
  } else result.email = 'unconfirmed';
 }
 if (devices.status === 'rejected' || devices.value.error) result.push = 'unconfirmed';
 else if (devices.value.data?.length) {
  if (push.status === 'fulfilled' && push.value.configured && push.value.scheduleReady && isRecent(push.value.lastRun)) {
   result.push = 'active';
   for (const device of devices.value.data) {
    result.schedules.push({channel:'push',timezone:device.timezone,hours:device.hours?.length?device.hours:[device.hour]});
   }
  } else result.push = 'unconfirmed';
 }
 return result;
}

export function useReminderDelivery(enabled=true,refreshKey=0) {
 const [delivery,setDelivery] = useState<ReminderDelivery>();
 useEffect(()=>{
  if (!enabled) return;
  let request = 0;
  async function refresh() {
   const current = ++request;
   const result = await reminderDelivery().catch(()=>unknownDelivery);
   if (current===request) setDelivery(result);
  }
  void refresh();
  window.addEventListener('focus',refresh);
  return ()=>{
   window.removeEventListener('focus',refresh);
   request++;
  };
 },[enabled,refreshKey]);
 return delivery;
}
