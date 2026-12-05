import Contact from './Contact';
import AppPreloader from './AppPreloader';
import {LanguageButton,useLocalePreference} from './LanguagePicker';
import {getLanguage,getCountry,hasChosenLanguage,hasChosenCountry,setLanguage,setCountry} from './i18n.ts';
import {tr,locale} from './i18n.ts';
import PasswordRecovery from './PasswordRecovery';
import BrandMark from './BrandMark';
import SiteFooter from './SiteFooter';
import {lazy,Suspense,useEffect,useState} from 'react';
import {isCreatorAccount} from './creator-access';
import type {Session} from '@supabase/supabase-js';
import {Eye,EyeOff,LoaderCircle,Palette} from 'lucide-react';
import {supabase,getAuthSettings} from './supabase';
import Landing from './PocketWelcome';
import {isEnglishGuide,isRomanianGuide,landingLanguage,publicContentPage,publicPageLanguage} from './public-language';
import publicContent from './public-landing-content.json';
import useSeo from './useSeo';
import {disablePush,restorePush,suspendPush} from './push';
import './auth.css';
const Creator=lazy(()=>import('./Creator'));
const Dashboard=lazy(()=>import('./Dashboard'));
const BusinessApp=lazy(()=>import('./BusinessApp'));
const BusinessLanding=lazy(()=>import('./BusinessLanding'));
const accountSeo = {
  ro: { title: 'Contul Rivse', description: 'Accesează contul, documentele și reamintirile tale în Rivse.', keywords: ['Rivse', 'cont Rivse'], noIndex: true },
  en: { title: 'Rivse Account', description: 'Access your account, documents and reminders in Rivse.', keywords: ['Rivse', 'Rivse account'], noIndex: true },
};
// Only same-app paths may be used as a post-login destination.
const safeNext=(value:string|null)=>value&&(value==='/app'||value==='/overview'||value==='/reminders'||value==='/documents'||/^\/documents\?category=Subscriptions&subscription=[a-f0-9-]{36}$/i.test(value)||value==='/creator'||value==='/business/app'||value.startsWith('/business/app/')||value.startsWith('/business/app?')||value.startsWith('/documents/'))&&!value.startsWith('//')?value:null;

function GoogleIcon(){
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-1.99 3.02v2.51h3.23c1.89-1.74 2.98-4.3 2.98-7.36Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.23-2.51c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.12H3.05v2.59A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.39 13.92A6 6 0 0 1 6.08 12c0-.67.11-1.31.31-1.92V7.49H3.05A10 10 0 0 0 2 12c0 1.61.38 3.14 1.05 4.51l3.34-2.59Z"/><path fill="#EA4335" d="M12 5.96c1.47 0 2.79.51 3.82 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.95 5.49l3.34 2.59C7.18 7.72 9.39 5.96 12 5.96Z"/></svg>;
}

export default function App(){
  const localePreference=useLocalePreference();
  const [authTheme,setAuthTheme]=useState(()=>{try{return localStorage.getItem('expiry-pocket-theme')==='carbon'?'carbon':'obsidian'}catch{return 'obsidian'}});
  const [session,setSession]=useState<Session|null>(null);
  const [ready,setReady]=useState(false);
  const [recovering,setRecovering]=useState(window.location.pathname==='/reset-password');
  const signup=window.location.pathname==='/register';
  const isLanding=location.pathname==='/'||landingLanguage(location.pathname)!==null;
  const publicPage=publicContentPage(location.pathname);
  const isGuide=isEnglishGuide(location.pathname)||isRomanianGuide(location.pathname);
  const seoLanguage = publicPageLanguage(location.pathname) ?? getLanguage();
  const pageSeo = location.pathname === '/' ? publicContent.root
    : isLanding ? publicContent[seoLanguage]
    : publicPage === 'contact' || publicPage === 'business' ? publicContent.appPages[publicPage][seoLanguage]
    : accountSeo[seoLanguage];
  useSeo(pageSeo);
  useEffect(()=>{
    const {pathname,search,hash}=window.location;
    if(isGuide&&!pathname.endsWith('/'))window.location.replace(pathname+'/'+search+hash);
  },[isGuide]);
  const isAuth=signup||window.location.pathname==='/login';
  const nextPath=safeNext(new URLSearchParams(location.search).get('next'));
  const alternateAuth=(signup?'/login':'/register')+(nextPath?'?next='+encodeURIComponent(nextPath):'');
  const [busy,setBusy]=useState<'google'|'email'|null>(null);
  const [error,setError]=useState('');
  const [emailError,setEmailError]=useState('');
  const [passwordVisible,setPasswordVisible]=useState(false);
  const [creatorAccess,setCreatorAccess]=useState<{id:string;allowed:boolean}|null>(null);
  useEffect(()=>{
    if(!session){setCreatorAccess(null);return;}
    const id=session.user.id;
    if(!isCreatorAccount(session.user)){setCreatorAccess({id,allowed:false});return;}
    let current=true;
    void supabase?.auth.getUser().then(({data,error})=>{if(current)setCreatorAccess({id,allowed:!error&&data.user?.id===id&&isCreatorAccount(data.user)});}).catch(()=>{if(current)setCreatorAccess({id,allowed:false});});
    return()=>{current=false;};
  },[session?.user.id,session?.user.email,session?.user.email_confirmed_at]);
  const canCreate=!!session&&creatorAccess?.id===session.user.id&&creatorAccess.allowed;
  useEffect(()=>{
    if(!session||isLanding||publicPage||isGuide)return;
    const meta=session.user.user_metadata||{};
    // On a new device, the account's saved preferences win over browser detection.
    if(!hasChosenLanguage()&&(meta.duevo_language==='ro'||meta.duevo_language==='en')&&meta.duevo_language!==getLanguage()){setLanguage(meta.duevo_language);return;}
    if(!hasChosenCountry()&&(meta.duevo_country==='RO'||meta.duevo_country==='OTHER')&&meta.duevo_country!==getCountry()){setCountry(meta.duevo_country);return;}
    if(meta.duevo_language!==getLanguage()||meta.duevo_country!==getCountry())void supabase?.auth.updateUser({data:{duevo_language:getLanguage(),duevo_country:getCountry()}}).catch(()=>{});
  },[session?.user.id,localePreference]);

  useEffect(()=>{if(session)void restorePush().catch(()=>{});},[session?.user.id]);

  useEffect(()=>{
    if(!supabase){setReady(true);return;}
    let active=true;
    const params=new URLSearchParams(window.location.hash.slice(1));
    const query=new URLSearchParams(window.location.search);
    if(params.has('error')||query.has('error')){
      setError(tr("Conectarea cu Google nu a fost finalizată. Încearcă din nou sau folosește emailul."));
      for(const key of ['error','error_code','error_description']){params.delete(key);query.delete(key);}
      const clean=new URL(window.location.href);
      clean.hash=params.toString();clean.search=query.toString();
      window.history.replaceState(null,'',clean);
    }
    supabase.auth.getSession().then(({data,error})=>{
      if(active){setSession(data.session);setReady(true);if(error)setError(error.message);}
    }).catch(e=>{if(active){setError(e.message);setReady(true);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,value)=>{
      if(active&&_event==='PASSWORD_RECOVERY')setRecovering(true);
      if(active)setSession(value);
    });
    return()=>{active=false;subscription.unsubscribe();};
  },[]);

  async function googleSignIn(){
    if(!supabase||busy)return;
    setBusy('google');setError('');
    try{
      const settings=await getAuthSettings();
      if(!settings.external?.google)throw Error(tr("Conectarea cu Google nu este disponibilă încă. Poți folosi emailul."));
      const {error}=await supabase.auth.signInWithOAuth({
        provider:'google',
        options:{redirectTo:window.location.origin+(nextPath||(publicPage==='business'?'/business/app':'/app')),queryParams:{prompt:'select_account'}}
      });
      if(error)throw error;
    }catch(e){setError((e as Error).message);}
    finally{setBusy(null);}
  }

  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();if(!supabase||busy)return;
    setBusy('email');setError('');setEmailError('');
    const form=new FormData(e.currentTarget);
    const email=String(form.get('email')).trim(),password=String(form.get('password'));
    try{
      if(signup){
        // Do not trigger a confirmation email when the project is misconfigured.
        const settings=await getAuthSettings();
        if(!settings.mailer_autoconfirm){
          setEmailError(tr("Înregistrarea prin email este în curs de configurare. Încearcă din nou mai târziu."));
          return;
        }
        const {data,error}=await supabase.auth.signUp({email,password,options:{data:{duevo_language:getLanguage(),duevo_country:getCountry()}}});
        if(error)throw error;
        if(!data.session)setEmailError(tr("Nu te-am putut conecta automat. Încearcă să intri cu emailul și parola."));
      }else{
        const {error}=await supabase.auth.signInWithPassword({email,password});
        if(error)throw error;
      }
    }catch(e){
      switch((e as {code?:string})?.code){
        case 'invalid_credentials':
          setEmailError(tr("Verifică adresa de email și parola."));
          break;
        case 'user_already_exists':
        case 'email_exists':
          setEmailError(tr("Există deja un cont cu această adresă de email. Intră în cont."));
          break;
        case 'weak_password':
          setEmailError(tr("Alege o parolă mai puternică, cu litere, cifre și simboluri."));
          break;
        default:
          setEmailError(signup?tr("Nu am putut crea contul. Încearcă din nou."):tr("Nu am putut deschide contul. Încearcă din nou."));
      }
    }
    finally{setBusy(null);}
  }

  // The host normally serves guide HTML directly. A missing page can fall
  // through to the app shell, where it must remain public.
  if(isGuide)return <div className="pocket-app ep-auth" data-theme={authTheme}>
    <div className="auth-shell"><main className="auth-card">
      <a className="brand" href={isEnglishGuide(location.pathname)?'/en/':'/ro/'}><BrandMark size={32}/> Rivse</a>
      <h1>{tr('Ghidul nu este disponibil.')}</h1>
      <a className="text-button" href={isEnglishGuide(location.pathname)?'/en/':'/ro/'}>{tr('Înapoi la început')}</a>
    </main></div>
  </div>;
  if(!ready)return <AppPreloader theme={authTheme}/>;
  if(recovering||location.pathname==='/forgot-password')return <PasswordRecovery reset={recovering} hasSession={!!session} theme={authTheme}/>;
  if(publicPage==='contact')return <Contact signedIn={!!session}/>;
  if(isLanding)return <Landing signedIn={!!session} onGoogleSignIn={()=>void googleSignIn()} googleBusy={busy==='google'} authError={error}/>;
  if(publicPage==='business')return <Suspense fallback={<AppPreloader theme={authTheme}/>}><BusinessLanding signedIn={!!session} onGoogleSignIn={()=>void googleSignIn()} googleBusy={busy==='google'} authError={error}/></Suspense>;
  if(ready&&session&&isAuth){window.location.replace(nextPath||(signup&&getLanguage()==='en'?'/overview':'/documents'));return null;}
  if(ready&&!session&&!isAuth){window.location.replace('/login?next='+encodeURIComponent(window.location.pathname+window.location.search));return null;}

  if(session&&location.pathname.startsWith('/business/app'))return <Suspense fallback={<AppPreloader theme={authTheme}/>}><BusinessApp key={session.user.id} userId={session.user.id}/></Suspense>;
  if(session&&location.pathname==='/creator'){
    if(!creatorAccess||creatorAccess.id!==session.user.id)return <AppPreloader theme={authTheme}/>;
    if(!canCreate)return <div className="pocket-app ep-auth" data-theme={authTheme}><section className="auth-card"><h1>{tr('Pagina Creator nu este disponibilă pentru acest cont.')}</h1><a className="text-button" href="/documents">{tr('Înapoi la actele mele')}</a></section></div>;
    return <Suspense fallback={<AppPreloader theme={authTheme}/>}><Creator key={session.user.id} userId={session.user.id}/></Suspense>;
  }
  if(session)return <Suspense fallback={<AppPreloader theme={authTheme}/>}>
    <Dashboard
      key={session.user.id}
      canCreate={canCreate}
      avatarUrl={session.user.user_metadata?.avatar_url||session.user.user_metadata?.picture}
      displayName={session.user.user_metadata?.full_name||session.user.email?.split('@')[0]||'there'}
      onSignOut={()=>{void (async()=>{try{await suspendPush()}catch{await disablePush()}await supabase?.auth.signOut();window.location.assign('/')})()}}
    />
  </Suspense>;

  return <div className="pocket-app ep-auth" data-theme={authTheme}><div className="auth-shell"><main className="auth-card auth-entry">
    <header className="auth-header">
      <a className="brand" href="/"><span className="brandmark"><BrandMark size={32}/></span><span className="duevo-wordmark">Rivse</span></a>
      <div className="auth-header-actions">
        <LanguageButton/>
        <button className="ep-icon-button ep-theme-button ep-auth-theme" type="button" aria-label={tr("Schimbă tema")} title={tr("Schimbă tema")} onClick={()=>{const next=authTheme==='obsidian'?'carbon':'obsidian';setAuthTheme(next);try{localStorage.setItem('expiry-pocket-theme',next)}catch{}}}><Palette size={17}/></button>
      </div>
    </header>
    <h1>{signup?tr("Creează un cont gratuit"):tr("Intră în cont")}</h1>
    {!supabase?<div className="error" role="alert">{tr("Conectarea nu este disponibilă momentan. Încearcă mai târziu.")}</div>:<>
      <button className="google-signin" type="button" onClick={()=>{setEmailError('');void googleSignIn();}} disabled={busy!==null}>
        {busy==='google'?<LoaderCircle className="spin" size={20} aria-hidden="true"/>:<GoogleIcon/>}
        {busy==='google'?tr("Se conectează la Google…"):tr("Continuă cu Google")}
      </button>
      {error&&<div className="error" role="alert">{error}</div>}
      <div className="auth-divider">{tr("sau")}</div>
      <form onSubmit={submit} className="auth-email">
        <label htmlFor="auth-email">{tr("Adresa de email")}</label>
        <input id="auth-email" autoComplete="email" autoCapitalize="none" spellCheck={false} name="email" type="email" placeholder={tr("nume@exemplu.ro")} required/>
        <label htmlFor="auth-password">{tr("Parola")}</label>
        <div className="auth-password">
          <input id="auth-password" autoComplete={signup?'new-password':'current-password'} name="password" type={passwordVisible?'text':'password'} minLength={signup?8:undefined} aria-describedby={signup?'auth-password-hint':undefined} autoCapitalize="none" spellCheck={false} required/>
          <button type="button" className="auth-password-toggle" onClick={()=>setPasswordVisible(!passwordVisible)} aria-controls="auth-password" aria-label={passwordVisible?tr("Ascunde parola"):tr("Arată parola")}>
            {passwordVisible?<EyeOff size={19} aria-hidden="true"/>:<Eye size={19} aria-hidden="true"/>}
          </button>
        </div>
        {signup?<small id="auth-password-hint">{tr("Cel puțin 8 caractere")}</small>:<a className="text-button" href="/forgot-password">{tr("Ai uitat parola?")}</a>}
        {emailError&&<div className="error" role="alert">{emailError}</div>}
        <button className="primary email-signin" type="submit" disabled={busy!==null}>
          {busy==='email'&&<LoaderCircle className="spin" size={18} aria-hidden="true"/>}
          {busy==='email'?tr("Te rugăm să aștepți…"):signup?tr("Creează cont cu email"):tr("Intră în cont cu email")}
        </button>
      </form>
    </>}
    <p className="auth-switch">{signup?tr("Ai deja cont?"):tr("Ești nou aici?")} <a href={alternateAuth}>{signup?tr("Intră în cont"):tr("Creează cont")}</a></p>
  </main><SiteFooter/></div></div>;
}





