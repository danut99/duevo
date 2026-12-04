import {getLanguage,tr} from './i18n';
import PublicAnalytics from './PublicAnalytics';

export default function SiteFooter(){
 const language = getLanguage();
 const guides = language === 'en' ? '/en/guides/' : '/ro/ghiduri/';
 const privacy = location.pathname === '/' ? '/privacy/' : `/${language}/privacy/`;
 return <footer className="rivse-footer"><div className="rivse-footer-main"><div className="rivse-footer-brand"><a href="/" className="rivse-footer-logo"><strong>Rivse<span>.</span></strong></a><p>{tr('Lucrurile importante, la timp.')}</p></div><div className="rivse-footer-links"><a href={`/${language}/business/`}>Rivse Business</a><a href={guides}>{tr('Ghiduri')}</a><a href={privacy}>{tr('Confidențialitate')}</a><a href={`/${language}/terms/`}>{tr('Termeni de utilizare')}</a><a href={`/${language}/contact/`}>{tr('Contact')}</a><PublicAnalytics/></div><div className="rivse-footer-contact"><span>{tr('Ai o întrebare?')}</span><a href="mailto:hello.rivse@gmail.com">hello.rivse@gmail.com <span aria-hidden="true">↗</span></a></div></div><div className="rivse-footer-bottom">© {new Date().getFullYear()} Rivse</div></footer>;
}
