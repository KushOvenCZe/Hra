// Příběh a úkoly. Každý úkol je jen popis; pravidla typů jsou v game.js.
// who: 'z' = Zajíček sám, 'v' = Veveruška sama, 'both' = musí hrát spolu
import {Z,scatter} from './terrain.js';
import {rng} from './util.js';
const near=(zn,dx=0,dz=0)=>[Z[zn].x+dx,Z[zn].z+dz];
export const NAMES={z:'Zajíček',v:'Veveruška'};
export const CHAPTERS=[
 {title:'Osudové setkání',who:'z',mood:'dusk',view:'heart',
  text:['V kouzelném lese bloudily dvě duše. Já byl jen zelený duch s dlouhýma ušima a netušil jsem, koho za chvíli potkám.','Jedno setkání stačilo, aby se celý můj svět změnil.'],
  memory:'V kouzelném lese se potkaly dvě duše. Ani jedna netušila, jak moc to změní jejich životy.',
  quests:[
   {id:'c1a',who:'z',type:'collect',item:'firefly',n:5,title:'Světlo na cestu',hint:'Posbírej světlušky, ať vidíš na cestu lesem.',at:()=>scatter('c1a',-26,16,2,13,5)},
   {id:'c1b',who:'v',type:'collect',item:'nut',n:5,title:'Oříšky do kapsy',hint:'Najdi v lese oříšky.',at:()=>scatter('c1b',27,15,2,13,5)},
   {id:'c1c',who:'both',type:'meet',title:'Setkání u čtyřlístku',hint:'Přijďte oba k velkému čtyřlístku uprostřed lesa.',pos:[0,3.6],r:3.4,done:'Našli jste se. 🍀'}]},
 {title:'Dvě srdce, jedna duše',who:'v',mood:'sunset',view:'lake',
  text:['Trávili jsme spolu čím dál víc času. Vytvořili jsme si vlastní svět a byli v něm šťastní.','A pak jsem zjistila, že už si bez něj život představit nedokážu.'],
  memory:'Poznávali jeden druhého a pomalu se zamilovali. Vytvořili si vlastní svět.',
  quests:[
   {id:'c2a',who:'z',type:'collect',item:'flower',n:5,title:'Kytice pro Veverušku',hint:'Natrhej květiny na cestě k jezeru.',at:()=>scatter('c2a',-12,14,2,14,5)},
   {id:'c2b',who:'v',type:'collect',item:'clover',n:4,title:'Čtyři lístky štěstí',hint:'Najdi čtyři čtyřlístky pro Zajíčka.',at:()=>scatter('c2b',12,12,2,13,4)},
   {id:'c2c',who:'both',type:'lights',n:6,title:'Lucerničky u jezera',hint:'Rozsvěcejte je střídavě: zelenou Zajíček, oranžovou Veveruška.',at:()=>[[-4,28],[4,28],[-9,27],[9,27],[-14,29.5],[14,29.5]],done:'Jezero svítí jen pro vás dva.'},
   {id:'c2d',who:'both',type:'hug',title:'Objetí na konci mola',hint:'Sejděte se na konci mola a obejměte se.',pos:[0,38.2],r:2.6,done:'Dvě srdce, jedna duše.'}]},
 {title:'Navždy spolu',who:'z',mood:'gold',view:'wedding',
  text:['Třicátého října jsme si slíbili věrnost, nekonečnou lásku a společnou budoucnost.','Svatbou náš příběh neskončil. Teprve tehdy začal ten společný.'],
  memory:'30. října si slíbili věrnost, nekonečnou lásku a společnou budoucnost.',
  quests:[
   {id:'c3a',who:'z',type:'collect',item:'ring',n:2,title:'Dva prstýnky',hint:'Prstýnky se zakutálely do trávy. Najdi je.',at:()=>scatter('c3a',-26,-18,4,13,2,9)},
   {id:'c3b',who:'v',type:'collect',item:'blossom',n:6,title:'Květy do vlasů',hint:'Nasbírej květy na svatební věneček.',at:()=>scatter('c3b',-38,-16,5,16,6)},
   {id:'c3c',who:'both',type:'plates',time:4,title:'Slib pod obloukem',hint:'Postavte se každý na své místo pod obloukem a chvíli zůstaňte.',pos:near('wedding',0,-2.3),gap:1.5,wedding:true,done:'Ano. Navždy.'},
   {id:'c3d',who:'both',type:'dance',n:8,title:'První tanec',hint:'Tancujte spolu. Klepněte na Krok, když se kruh uzavře.',pos:near('wedding',0,3.6),r:4.6,done:'První tanec manželů.'}]},
 {title:'V dobrém i ve zlém',who:'v',mood:'storm',view:'bridge',
  text:['Přišla bouře a strhla most. Některé dny byly těžké a bylo jich dost.','Naučili jsme se ale jedno: když mi došly síly, držel mě on. A když došly jemu, držela jsem ho já.'],
  memory:'Přišly těžké chvíle. Překonali je tak, že se navzájem drželi.',
  quests:[
   {id:'c4a',who:'z',type:'collect',item:'branch',n:5,title:'Polámané větve',hint:'Ukliď z cesty větve, které polámala bouře.',at:()=>scatter('c4a',8,-14,2,15,5)},
   {id:'c4b',who:'v',type:'collect',item:'herb',n:5,title:'Hojivé bylinky',hint:'Najdi bylinky, které pomůžou, když je zle.',at:()=>scatter('c4b',14,2,2,15,5)},
   {id:'c4c',who:'both',type:'carry',title:'Kláda na most',hint:'Chyťte kládu oba a společně ji doneste k mostu. Držte se u sebe.',from:[6,-7],to:[20.2,-19.6],bridge:true,done:'Most zase drží. A vy taky.'},
   {id:'c4d',who:'both',type:'together',title:'Spolu skrz bouři',hint:'Projděte bouří od světla ke světlu. Jeden bez druhého neprojde.',pts:[[25.5,-25.5],[33,-34],[41,-41.5]],r:3.6,done:'Bouře odchází. Zvládli jste to spolu.'}]},
 {title:'Malý zázrak',who:'z',mood:'night',view:'hill',
  text:['Na devátého prosince jsme čekali malý zázrak. Chlapečka, který v sobě ponese kouzlo nás obou.','Zelený duch se zaječíma ušima a veverčím ocáskem. Z nás dvou se stala rodina.'],
  memory:'9. prosince. Chlapeček se zaječíma ušima a veverčím ocáskem. Z páru se stává rodina.',
  quests:[
   {id:'c5a',who:'z',type:'collect',item:'star',n:5,title:'Spadlé hvězdičky',hint:'Posbírej hvězdičky, které spadly na vrch.',at:()=>scatter('c5a',42,-42,6,13,5,3)},
   {id:'c5b',who:'v',type:'collect',item:'feather',n:5,title:'Peříčka do kolébky',hint:'Najdi měkká peříčka, ať má v čem spinkat.',at:()=>scatter('c5b',43,-41,6,13,5,3)},
   {id:'c5c',who:'both',type:'plates',time:6,title:'Společné přání',hint:'Stoupněte si v kruhu kamenů na svá místa a přejte si to oba.',pos:near('hill'),gap:3,baby:true,done:'Vítej na světě, chlapečku. 💚'}]},
 {title:'Náš domov',who:'v',mood:'dawn',view:'home',
  text:['V nejstarším stromě lesa jsme si postavili domeček. Podle nás a pro nás tři.','Skutečný domov ale není místo. Domovem jsme jeden pro druhého.'],
  memory:'Postavili si kouzelný domeček. Skutečným domovem jsou ale jeden pro druhého.',
  quests:[
   {id:'c6a',who:'z',type:'collect',item:'wood',n:6,title:'Dřevo na domeček',hint:'Přines dřevo. S každým kouskem domeček roste.',at:()=>scatter('c6a',-17,-38,3,16,6)},
   {id:'c6b',who:'v',type:'collect',item:'stone',n:6,title:'Kameny a okna',hint:'Najdi pěkné kameny do základů.',at:()=>scatter('c6b',2,-38,3,16,6)},
   {id:'c6c',who:'both',type:'carry',title:'Stůl pro tři',hint:'Chyťte stůl oba a doneste ho ke dveřím.',from:[-22,-38],to:[-9,-46],table:true,done:'Bude u něj místo pro celou rodinu.'},
   {id:'c6d',who:'both',type:'plates',time:4,title:'Rozsviťte domov',hint:'Stoupněte si spolu přede dveře a rozsviťte první světla.',pos:near('home',0,1.6),gap:2.2,done:'Jste doma.'}]},
 {title:'Nekonečný příběh',who:'v',mood:'cycle',view:'home',
  text:['Tady končí to, co bylo napsáno předem. Dál už píšeme sami.','Každá společná chvíle přidá do kroniky novou stránku a náš chlapeček s ní kousek povyroste.'],
  memory:'Předem napsaný příběh končí. Jejich společný život pokračuje.',quests:[]}
];
// Nekonečné vzpomínky po konci příběhu: stejné pořadí na obou telefonech
const SPOTS=[['u čtyřlístku',0,6],['u jezera',7,25],['na svatební louce',-36,-14],['na hvězdném vrchu',38,-39],['u domečku',-9,-38],['na západní stezce',-26,14],['na východní stezce',26,14]];
const KINDS=['picnic','hide','stars','dance','lights','gift'];
export function wish(n){const q=rng('prani'+n),k=KINDS[n%KINDS.length],s=SPOTS[(n*3+(q()*3|0))%SPOTS.length],id='m'+n;
  const its=['flower','clover','blossom','nut','star'],i1=its[q()*5|0];
  if(k==='picnic')return{title:'Piknik '+s[0],quests:[
    {id:id+'.a',who:'z',type:'collect',item:'flower',n:3,title:'Květiny na deku',hint:'Natrhej květiny '+s[0]+'.',at:()=>scatter(id+'a',s[1],s[2],2,12,3)},
    {id:id+'.b',who:'v',type:'collect',item:'nut',n:3,title:'Něco dobrého',hint:'Najdi oříšky '+s[0]+'.',at:()=>scatter(id+'b',s[1],s[2],2,12,3)},
    {id:id+'.c',who:'both',type:'sit',title:'Posezení ve třech',hint:'Sedněte si vedle sebe a chvíli jen buďte.',pos:scatter(id+'s',s[1],s[2],0,4,1)[0]||[s[1],s[2]],r:3.2,time:4,done:'Tohle si budeme pamatovat.'}]};
  if(k==='hide')return{title:'Schovávaná',quests:[{id:id+'.a',who:'any',type:'find',title:'Kde se schoval?',hint:'Chlapeček se schoval '+s[0]+'. Najděte ho podle smíchu.',at:()=>scatter(id+'h',s[1],s[2],5,14,1),done:'Tady jsi! 💚'}]};
  if(k==='stars')return{title:'Přání pod hvězdami',quests:[{id:id+'.a',who:'both',type:'plates',time:5,title:'Dvě přání',hint:'Vyjděte spolu na hvězdný vrch a stoupněte si na svá místa.',pos:near('hill'),gap:3,done:'Přání letí ke hvězdám.'}]};
  if(k==='dance')return{title:'Tanec jen tak',quests:[{id:id+'.a',who:'both',type:'dance',n:8,title:'Zatancujte si',hint:'Klepněte na Krok, když se kruh uzavře.',pos:near('heart',0,5.6),r:4.4,done:'Pořád jim to spolu jde.'}]};
  if(k==='lights')return{title:'Lucerničky pro štěstí',quests:[{id:id+'.a',who:'both',type:'lights',n:6,title:'Rozsviťte jezero',hint:'Střídavě: zelenou Zajíček, oranžovou Veveruška.',at:()=>[[-4,28],[4,28],[-9,27],[9,27],[-14,29.5],[14,29.5]],done:'Jezero zase svítí.'}]};
  return{title:'Dárek pro chlapečka',quests:[
    {id:id+'.a',who:'z',type:'collect',item:i1,n:4,title:'Kousek dárku od táty',hint:'Posbírej, co potřebuješ, '+s[0]+'.',at:()=>scatter(id+'a',s[1],s[2],2,13,4)},
    {id:id+'.b',who:'v',type:'collect',item:'feather',n:4,title:'Kousek dárku od mámy',hint:'Najdi peříčka '+s[0]+'.',at:()=>scatter(id+'b',s[1],s[2],2,13,4)},
    {id:id+'.c',who:'both',type:'meet',title:'Předání dárku',hint:'Sejděte se u domečku.',pos:near('home',0,3),r:3.6,done:'Má obrovskou radost!'}]}}
export const need=q=>q.type==='dance'?q.n*2:q.type==='together'?q.pts.length:q.n||1;
