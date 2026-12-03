import {LanguageButton} from './LanguagePicker';
import ThemeSwitch from './ThemeSwitch';
import {tr} from './i18n';

export default function SiteHeader({theme,onToggle,signedIn}:{theme:string;onToggle:()=>void;signedIn:boolean}){
 return <header className="rivse-header"><a className="rivse-header-brand" href="/" aria-label="Rivse"><img className="rivse-full-logo" src="/rivse-wordmark-original-r.png" alt="Rivse"/></a><div className="rivse-header-actions"><LanguageButton/><ThemeSwitch theme={theme as 'obsidian'|'carbon'} onToggle={onToggle}/><a className="rivse-header-login" href={signedIn?'/documents':'/login'}>{signedIn?tr('Actele mele'):tr('Intră în cont')}</a></div></header>;
}
