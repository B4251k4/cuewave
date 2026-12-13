// Az alkalmazás nyelvei. A magyar a forrásnyelv, az angol a mérvadó fordítás és a tartalék;
// a többi nyelv szótára az angol szövegből készül (public/lang/<kód>.js).
// A szerver (server.mjs, profiles.mjs) és a C#-kód ugyanezt a kódlistát használja; a teszt ezt ellenőrzi.
export const LANGUAGES=[
 {code:'hu',name:'Magyar',locale:'hu-HU'},
 {code:'en',name:'English',locale:'en-GB'},
 {code:'de',name:'Deutsch',locale:'de-DE'},
 {code:'es',name:'Español',locale:'es-ES'},
 {code:'pt',name:'Português (Brasil)',locale:'pt-BR'},
 {code:'fr',name:'Français',locale:'fr-FR'}
];
export const LANGUAGE_CODES=LANGUAGES.map(l=>l.code);
export const normalizeLanguage=value=>LANGUAGE_CODES.includes(value)?value:'hu';
export const localeOf=code=>(LANGUAGES.find(l=>l.code===code)||LANGUAGES[0]).locale;
