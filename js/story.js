// Příběh a úkoly. Každý úkol je jen popis; pravidla typů jsou v game.js.
// who: 'z' = Zajíček sám, 'v' = Veveruška sama, 'both' = musí hrát spolu, 'any' = stačí jeden
// say: [kdo, text] – krátké repliky po splnění úkolu. Nahrávky hlasů: hlasy/<id>.mp3 (viz hlasy/seznam.json)
import {Z,scatter,ROOM} from './terrain.js';
import {rng} from './util.js';
const near=(zn,dx=0,dz=0)=>[Z[zn].x+dx,Z[zn].z+dz];
const sc=(id,x,z,r0,r1,n,g=5)=>()=>scatter(id,x,z,r0,r1,n,g);
export const NAMES={z:'Zajíček',v:'Veveruška'};
export const ACC={z:'Zajíčka',v:'Veverušku'};
const HOME=[[-13.2,-47.4],[-4.8,-47.4],[-14.4,-50.6],[-3.4,-44.6],[-11.8,-45.4],[-6.2,-45]];
export const LAKE=[[-4,28],[4,28],[-8.6,25.8],[8.6,25.8],[-14,29.5],[14,29.5]];
const BELLS=(x,z,r=3.2)=>[0,1,2,3].map(i=>{const a=i*1.571+.785;return[x+Math.cos(a)*r,z+Math.sin(a)*r]});
export const CHAPTERS=[
 {id:'k1',title:'Osudové setkání',who:'z',mood:'dusk',view:'heart',spawn:null,
  text:['V jednom starém lese bloudily dvě duše. Já byl jen zelený duch s dlouhýma ušima, který si zvykl, že ho nikdo nevidí.','Ten večer se mezi stromy mihlo něco rezavého. A já poprvé po dlouhé době zapomněl, že jsem sám.'],
  memory:'Dvě duše bloudily stejným lesem. Potkaly se u velkého čtyřlístku a povídaly si až do tmy.',
  quests:[
   {id:'k1a',who:'z',type:'collect',item:'firefly',n:6,title:'Světlo na cestu',hint:'Posbírej světlušky. Stačí k nim doběhnout.',at:sc('k1a',-29,16,3,17,6,6.5)},
   {id:'k1b',who:'v',type:'collect',item:'nut',n:6,title:'Oříšky do kapsy',hint:'Posbírej oříšky. Stačí k nim doběhnout.',at:sc('k1b',29,15,3,17,6,6.5)},
   {id:'k1c',who:'z',type:'do',prop:'lantern',col:0x74ec92,verb:'Rozsvítit',n:4,title:'Lucerny podél stezky',hint:'Rozsvěť staré lucerny, ať někdo najde cestu.',at:()=>[[-27.5,20],[-20,10],[-14,10.5],[-8,3]]},
   {id:'k1d',who:'v',type:'do',prop:'feeder',verb:'Nasypat zrní',n:4,title:'Hladoví ptáčci',hint:'Nasyp ptáčkům do budek.',at:()=>[[28,19.5],[20,9.5],[14,10.5],[8,3]]},
   {id:'k1e',who:'both',type:'meet',title:'Setkání u čtyřlístku',hint:'Přijďte oba k velkému čtyřlístku uprostřed lesa.',pos:[0,3.8],r:3.4,done:'Našli jste se',say:[['z','Ahoj. Ty mě… ty mě vidíš?'],['v','Jasně že tě vidím. Svítíš jak lampička.'],['z','A nebojíš se?'],['v','Tebe? S takovýma ušima?']]},
   {id:'k1f',who:'both',type:'sit',title:'Povídání do tmy',hint:'Sedněte si vedle sebe u čtyřlístku.',pos:[0,4.6],r:3.6,time:6,done:'Ani jeden z vás nechtěl jít domů',say:[['v','Přijdeš zítra zase?'],['z','Já už odsud nikam nejdu.']]}]},
 {id:'k2',title:'Dvě srdce, jedna duše',who:'v',mood:'sunset',view:'lake',spawn:[0,7],
  text:['Další den přišel. A další taky. Naučil mě poslouchat jezero a já jeho naučila smát se nahlas.','Nevím, kdy přesně se to stalo. Najednou jsem si bez něj neuměla představit ani obyčejné úterý.'],
  memory:'Chodili spolu k jezeru, až si jednoho dne neuměli představit, že by tam šli každý sám.',
  quests:[
   {id:'k2a',who:'z',type:'collect',item:'flower',n:9,title:'Kytice pro Veverušku',hint:'Natrhej květiny na loukách kolem cesty.',at:sc('k2a',-16,17,3,25,9,6.5)},
   {id:'k2b',who:'v',type:'collect',item:'clover',n:9,title:'Čtyřlístky pro štěstí',hint:'Najdi v trávě čtyřlístky pro Zajíčka.',at:sc('k2b',17,16,3,25,9,6.5)},
   {id:'k2c',who:'both',type:'relay',prop:'lantern',cols:[0x74ec92,0xff9a4d],verbs:['Rozsvítit','Rozsvítit'],n:6,title:'Lucerničky u jezera',hint:'Rozsvěcejte je střídavě: zelenou Zajíček, oranžovou Veveruška.',at:()=>LAKE,done:'Jezero svítí jen pro vás dva'},
   {id:'k2x',who:'both',type:'dance',n:8,title:'Tanec v trávě',hint:'Zkuste si spolu zatančit. Klepněte na srdce, když je plné a zlaté.',pos:[-9,19],r:4.4,done:'Skoro si nešlapali na nohy'},
   {id:'k2d',who:'both',type:'bells',n:6,title:'Tajná melodie',hint:'Každý vidí jen to, na který zvonek má zazvonit ten druhý. Naviguj ho.',at:()=>BELLS(-9,18),done:'Tuhle písničku zná jen vaše dvojice',say:[['z','Jak jsi věděla, který?'],['v','Nevěděla. Koukala jsem na tebe.']]},
   {id:'k2e',who:'both',type:'hug',title:'Objetí na konci mola',hint:'Dojděte spolu na konec mola a obejměte se.',pos:[0,38.2],r:2.6,done:'Dvě srdce, jedna duše',say:[['v','Slyšíš? Bijou stejně.'],['z','Já myslel, že duchové srdce nemají.'],['v','Ty ho máš. Já ho slyším.']]}]},
 {id:'k3',title:'Náš strom',who:'z',mood:'gold',view:'home',spawn:[0,-6],
  text:['Na severu lesa rostl strom starší než všechny ostatní. V kmeni měl dutinu akorát pro dva.','Řekla jen: tady. A já pochopil, že nehledáme střechu nad hlavou. Že hledáme domov.'],
  memory:'V nejstarším stromě lesa si postavili domeček. Tu noc poprvé usínali vedle sebe.',
  quests:[
   {id:'k3a',who:'both',type:'meet',title:'Nejstarší strom v lese',hint:'Běžte spolu na sever a najděte obrovský strom.',pos:near('home',0,1.5),r:4,done:'Tady to bude',say:[['v','Podívej na tu dutinu. Vejdeme se tam oba.'],['z','Se mnou i s ušima?'],['v','S ušima hlavně.']]},
   {id:'k3b',who:'z',type:'collect',item:'wood',n:9,title:'Dřevo na domeček',hint:'Nanos dřevo. S každým kouskem domeček roste.',at:sc('k3b',-19,-36,3,23,9,6.5)},
   {id:'k3c',who:'v',type:'collect',item:'stone',n:9,title:'Kameny do základů',hint:'Najdi pěkné kameny. S každým domeček roste.',at:sc('k3c',3,-33,3,23,9,6.5)},
   {id:'k3d',who:'z',type:'do',prop:'work',verb:'Přibít prkno',n:4,title:'Přibít prkna',hint:'Obejdi strom a přibij prkna.',at:()=>[HOME[0],HOME[2],HOME[4],[-15.2,-46]]},
   {id:'k3e',who:'v',type:'do',prop:'garland',verb:'Pověsit světýlka',n:4,title:'Pověsit světýlka',hint:'Rozvěs světýlka kolem domečku.',at:()=>[HOME[1],HOME[3],HOME[5],[-1.6,-41.6]]},
   {id:'k3f',who:'both',type:'carry',obj:'bed',title:'Postel pro dva',hint:'Postel stojí v trávě kousek od domečku. Dojděte k ní, oba ji chyťte a doneste ke dveřím.',from:[-26,-36],to:[-9,-46.3],done:'Vešla se. Jen tak tak'},
   {id:'k3x',who:'both',type:'relay',prop:'lantern',cols:[0x74ec92,0xff9a4d],verbs:['Rozsvítit','Rozsvítit'],n:8,mood:'dusk',title:'Cesta domů',hint:'Rozsviťte si spolu cestu od čtyřlístku až domů. Střídejte se.',at:()=>[[-3,-9],[-7,-14],[-3.5,-19],[-8,-24],[-5,-29],[-9.5,-33.5],[-6,-38],[-11,-42]],done:'Teď už cestu domů vždycky najdete'},
   {id:'k3g',who:'both',type:'sleep',mood:'night',title:'První noc',hint:'Jděte dovnitř a lehněte si do postele.',done:'První společné ráno',say:[['v','Dobré ráno, zelenáčku.'],['z','Zdálo se mi, že jsem byl zase sám.'],['v','Tak to se ti jenom zdálo.']]}]},
 {id:'k4',title:'Obyčejné krásné dny',who:'v',mood:'day',view:'home',spawn:[-9,-43],
  text:['Nejhezčí dny nemají v kronice datum. Snídaně, hlína za nehty a jeho uši, co všude vlezou první.','Jednou ráno nám u dveří sedělo něco černého a chlupatého. Koukalo to, jako by tu bydlelo odjakživa.'],
  memory:'Zahrádka, snídaně v trávě a černý pes s bílou bradkou, který si je vybral sám. Jmenuje se Tom.',
  quests:[
   {id:'k4a',who:'both',type:'relay',prop:'sprout',verbs:['Zasadit','Zalít'],same:true,n:8,title:'Naše zahrádka',hint:'Zajíček sází a Veveruška po něm zalévá. Pěkně jeden po druhém.',at:()=>[[-4,-43],[-3,-41],[-4.6,-39.4],[-2.4,-38.8]],done:'Něco z toho určitě vyroste'},
   {id:'k4b',who:'z',type:'collect',item:'berry',n:9,title:'Borůvky k snídani',hint:'Nasbírej v lese borůvky.',at:sc('k4b',-26,-32,3,24,9,6.5)},
   {id:'k4c',who:'v',type:'collect',item:'shroom',n:9,title:'Houby do omáčky',hint:'Najdi jedlé houby. Ty hnědé.',at:sc('k4c',8,-32,3,24,9,6.5)},
   {id:'k4d',who:'both',type:'sit',title:'Snídaně v trávě',hint:'Sedněte si spolu před domeček.',pos:[-9,-40],r:3.6,time:5,done:'Zbyla jedna borůvka',tom:'come',say:[['z','Tu poslední si dej ty.'],['v','Ne, ty.'],['z','Počkej… kdo je tohle?']]},
   {id:'k4e',who:'any',type:'fetch',n:3,title:'Host s míčkem',hint:'Tom přinesl míček. Hoď mu ho třikrát.',done:'Tom zůstává',say:[['v','Má bradku jak stařeček.'],['z','Tome? Jo, slyší na to. Tak vítej doma.']]},
   {id:'k4x',who:'any',type:'photo',title:'Rodinná fotka',hint:'Stoupněte si k sobě a vyfoťte se. Tom se vejde taky.',done:'Bude viset doma na zdi'},
   {id:'k4y',who:'both',type:'bells',n:6,title:'Zvonkohra u domu',hint:'Pověsili jste si zvonky. Naviguj toho druhého, na který má zazvonit.',at:()=>BELLS(-17,-37,3),done:'Zní to až k jezeru'},
   {id:'k4f',who:'both',type:'lead',title:'Tom něco našel',hint:'Běžte oba za Tomem. Počká na vás.',to:[19.2,-18.4],done:'Starý most je stržený',say:[['v','Za řekou je hvězdný vrch. Tam jsem nikdy nebyla.'],['z','Tak tam jednou půjdeme. Slibuju.']]}]},
 {id:'k5',title:'Otázka pod hvězdami',who:'z',mood:'sunset',view:'bridge',spawn:[15,-13],
  text:['Měl jsem v kapse prstýnek a v hlavě prázdno. Tři dny jsem si nacvičoval jednu větu.','Chtěl jsem se zeptat na nejhezčím místě v lese. Jenže k němu nevedl most. Tak jsme ho postavili.'],
  memory:'Opravili most na hvězdný vrch. Nahoře se jí zeptal a ona řekla ano dřív, než to dořekl.',
  quests:[
   {id:'k5a',who:'z',type:'collect',item:'branch',n:9,title:'Pevné větve',hint:'Posbírej větve na zábradlí mostu.',at:sc('k5a',10,-19,2,23,9,6.5)},
   {id:'k5b',who:'v',type:'collect',item:'herb',n:9,title:'Liány na svázání',hint:'Najdi pružné liány.',at:sc('k5b',17,0,2,23,9,6.5)},
   {id:'k5c',who:'both',type:'carry',obj:'log',title:'Kláda na most',hint:'Kláda leží na louce u čtyřlístku. Dojděte k ní, oba ji chyťte a doneste ke stržené části mostu.',from:[5,-8],to:[20.2,-19.6],bridge:true,done:'Most drží'},
   {id:'k5x',who:'both',type:'relay',prop:'lantern',cols:[0x74ec92,0xff9a4d],verbs:['Rozsvítit','Rozsvítit'],n:6,mood:'dusk',title:'Světla na vrch',hint:'Rozsviťte spolu cestu přes most až nahoru.',at:()=>[[29,-32],[33.5,-31.5],[35,-37],[39.5,-36.5],[40,-42.5],[45.5,-40]],done:'Vrch svítí'},
   {id:'k5d',who:'z',type:'lead',solo:true,title:'Ztracený prstýnek',hint:'Prstýnek vypadl z kapsy! Tom ho čmuchá, běž za ním.',to:[36,-32],done:'Tom ho našel',say:[['z','Tome, ty jsi poklad. A ani slovo Veverušce.']]},
   {id:'k5e',who:'v',type:'collect',item:'star',n:6,mood:'dusk',title:'Spadlé hvězdičky',hint:'Na vrchu spadly hvězdičky. Posbírej je.',at:sc('k5e',43,-42,4,17,6,3.5)},
   {id:'k5f',who:'both',type:'plates',time:5,mood:'night',title:'Otázka',hint:'Stoupněte si naproti sobě mezi staré kameny.',pos:near('hill'),gap:2.2,done:'Řekla ano!',say:[['z','Veveruško, já… Chceš se mnou zestárnout? Teda, duchové nestárnou, ale…'],['v','Ano.'],['z','Já to ještě nedořekl.'],['v','Ano, ano a ano.']]}]},
 {id:'k6',title:'Navždy spolu',who:'z',mood:'gold',view:'wedding',spawn:[-31,-17],
  text:['Třicátého října. Celý les se učesal, i jezevec. A já stál pod obloukem a zapomněl, jak se dýchá.','Pak vyšla mezi lavičkami a já věděl jediné: tuhle chvíli si budu pamatovat navždycky.'],
  memory:'30. října si před celým lesem slíbili věrnost, nekonečnou lásku a společnou budoucnost.',
  quests:[
   {id:'k6a',who:'z',type:'invite',animals:['liska','jezek','myska'],title:'Pozvat hosty',hint:'Najdi lišku, ježka a myšku a pozvi je na svatbu.'},
   {id:'k6b',who:'v',type:'invite',animals:['srnka','jezevec','sova'],title:'Pozvat hosty',hint:'Najdi srnku, jezevce a sovu a pozvi je na svatbu.'},
   {id:'k6c',who:'z',type:'do',prop:'lantern',col:0xffd98a,verb:'Rozsvítit',n:4,title:'Svíce kolem louky',hint:'Rozsvěť svíce kolem svatební louky.',at:()=>[[-49.5,-24],[-49,-16.5],[-35.5,-24.5],[-35,-17.5]]},
   {id:'k6d',who:'v',type:'collect',item:'blossom',n:9,title:'Květy do vlasů',hint:'Nasbírej květy na svatební věneček.',at:sc('k6d',-34,-14,3,24,9,6.5)},
   {id:'k6e',who:'both',type:'plates',time:7,wedding:true,rings:true,title:'Slib pod obloukem',hint:'Postavte se pod oblouk naproti sobě a chvíli počkejte. Tom nese prstýnky.',pos:near('wedding',0,-2.7),gap:1.7,done:'Navždy',say:[['z','Slibuju, že ti budu svítit na cestu. I když zrovna nebudu vědět kam.'],['v','A já slibuju, že tě nenechám zmizet. Ani na chvilku.'],['z','Tak jo. Teď už se mě nezbavíš.']]},
   {id:'k6f',who:'both',type:'dance',n:10,party:true,title:'První tanec',hint:'Klepněte na srdce, když je plné a zlaté.',pos:near('wedding',0,9.5),r:4.4,done:'První tanec manželů'},
   {id:'k6g',who:'any',type:'photo',party:true,title:'Svatební fotka',hint:'Stoupněte si k sobě a vyfoťte se tlačítkem s foťákem.',done:'Tahle patří do rámečku',say:[['v','Měl jsi zavřené oči.'],['z','Neměl. Jenom jsem si to schovával dovnitř.']]},
   {id:'k6x',who:'both',type:'sleep',mood:'night',title:'Domů, spolu',hint:'Svatba končí. Jděte domů a lehněte si.',done:'První ráno jako manželé'}]},
 {id:'k7',title:'V dobrém i ve zlém',who:'v',mood:'storm',view:'home',spawn:[-9,-42],
  text:['Pak přišla bouře. Vzala nám půlku střechy a jemu na chvíli i světlo.','Tenkrát jsem pochopila, co jsme si vlastně slíbili. Když nesvítí on, svítím já.'],
  memory:'Bouře jim poničila domov. Jeden bez druhého by neprošli ani na konec stezky, spolu došli domů.',
  quests:[
   {id:'k7a',who:'both',type:'calm',at:[-20,-13.2],title:'Kde je Tom?',hint:'Tom se bojí hromů. Najděte ho a pohlaďte ho oba.',done:'Už se neklepe',say:[['v','Neboj, Tome. Jsme tady všichni.'],['z','Taky se bojím. Jenom to neříkej psovi.']]},
   {id:'k7b',who:'z',type:'collect',item:'branch',n:9,title:'Polámané větve',hint:'Ukliď z cest větve, které polámala bouře.',at:sc('k7b',-14,-28,3,23,9,6.5)},
   {id:'k7c',who:'v',type:'collect',item:'herb',n:9,title:'Hojivé bylinky',hint:'Najdi bylinky, které pomůžou, když je zle.',at:sc('k7c',5,-20,3,23,9,6.5)},
   {id:'k7x',who:'z',type:'do',prop:'lantern',col:0xffd98a,verb:'Rozsvítit',n:4,title:'Světla proti bouři',hint:'Vítr zhasl lucerny. Rozsvěť je znovu.',at:()=>[[-18,-26],[-1,-24],[5,-8],[12,-6]]},
   {id:'k7y',who:'v',type:'do',prop:'feeder',verb:'Schovat ptáčky',n:4,title:'Ptáčci v bouři',hint:'Schovej promoklé ptáčky do budek.',at:()=>[[-14,-20],[2,-30],[8,-16],[16,-6]]},
   {id:'k7d',who:'both',type:'together',title:'Spolu skrz bouři',hint:'Projděte bouří od světla ke světlu. Jeden bez druhého neprojde.',pts:[[14,-10],[2,-4],[-5,-20],[-7,-33],[-9,-43]],r:3.6,done:'Došli jste domů'},
   {id:'k7e',who:'both',type:'relay',prop:'work',verbs:['Podržet prkno','Přibít prkno'],same:true,n:8,title:'Opravit střechu',hint:'Zajíček drží, Veveruška přibíjí. Střídejte se.',at:()=>[HOME[4],HOME[5],HOME[0],HOME[1]]},
   {id:'k7f',who:'both',type:'hug',mood:'gold',title:'Po bouři',hint:'Obejměte se přede dveřmi.',pos:near('home',0,1.8),r:3,done:'V dobrém i ve zlém',say:[['z','Promiň, že jsem zhasnul.'],['v','Stačí, že ses vrátil. Zbytek dosvítím já.']]}]},
 {id:'k8',title:'Malý zázrak',who:'z',mood:'dawn',view:'hill',belly:true,spawn:[-9,-42],
  text:['Jednou ráno mi položila ruku na bříško a já ucítil druhé světýlko. Úplně maličké.','Devátého prosince. Zapsal jsem si to do kroniky a pak to šel říct každému stromu zvlášť.'],
  memory:'Na 9. prosince čekali malý zázrak. Chlapečka se zaječíma ušima a veverčím ocáskem.',
  quests:[
   {id:'k8a',who:'z',type:'collect',item:'wood',n:9,title:'Dřevo na kolébku',hint:'Vyber to nejhezčí dřevo v lese.',at:sc('k8a',-24,-6,3,25,9,6.5)},
   {id:'k8b',who:'v',type:'collect',item:'feather',n:9,title:'Peříčka do kolébky',hint:'Najdi měkká peříčka, ať má v čem spinkat.',at:sc('k8b',10,-9,3,24,9,6.5)},
   {id:'k8c',who:'z',type:'do',prop:'work',verb:'Vyřezávat',n:3,title:'Tatínkova dílna',hint:'Vyřež kolébku u domečku.',at:()=>[HOME[0],HOME[2],HOME[4]]},
   {id:'k8d',who:'v',type:'do',prop:'garland',verb:'Pověsit hvězdičky',n:3,title:'Hvězdičky nad postýlku',hint:'Pověs hvězdičky, ať má na co koukat.',at:()=>[HOME[1],HOME[3],HOME[5]]},
   {id:'k8e',who:'both',type:'bells',n:7,mood:'dusk',title:'Ukolébavka',hint:'Zahrajte mu první písničku. Naviguj toho druhého ke správnému zvonku.',at:()=>BELLS(37,-37,3),done:'Kopnul do rytmu',say:[['v','Dej sem ruku. Cítíš?'],['z','Má to po tobě. Taky neposedí.']]},
   {id:'k8x',who:'both',type:'sit',mood:'dusk',title:'Čekání na hvězdy',hint:'Sedněte si spolu na vrchu a počkejte, až vyjdou hvězdy.',pos:[43,-41],r:3.6,time:6,done:'Vyšla jedna navíc'},
   {id:'k8f',who:'both',type:'plates',time:7,mood:'night',baby:true,title:'Společné přání',hint:'Stoupněte si mezi kameny na svá místa a přejte si to oba.',pos:near('hill'),gap:3,done:'Vítej na světě, chlapečku',say:[['z','Má moje uši.'],['v','A můj ocásek.'],['z','Ahoj, ty malé světýlko.']]}]},
 {id:'k9',title:'Náš domov',who:'v',mood:'dawn',view:'home',spawn:[33,-33],
  text:['Domeček byl najednou větší, i když jsme nepřidali ani prkno. To dělají malé botičky u dveří.','Pochopila jsem, že domov není strom ani střecha. Domov jsou ti dva, co chrápou vedle mě.'],
  memory:'Z domečku pro dva je domov pro tři. A pro jednoho psa.',
  quests:[
   {id:'k9a',who:'both',type:'carry',obj:'cradle',title:'Kolébka domů',hint:'Kolébka stojí na cestě kousek od domečku. Dojděte k ní, oba ji chyťte a opatrně ji doneste ke dveřím.',from:[-6,-26],to:[-9,-46.3],done:'Přesně vedle krbu'},
   {id:'k9b',who:'z',type:'collect',item:'berry',n:9,title:'Borůvky pro všechny',hint:'Tentokrát jich musí být víc. Pro tři.',at:sc('k9b',-28,-30,3,24,9,6.5)},
   {id:'k9c',who:'v',type:'collect',item:'flower',n:9,title:'Květiny na oslavu',hint:'Natrhej květiny na stůl.',at:sc('k9c',9,-33,3,24,9,6.5)},
   {id:'k9x',who:'both',type:'relay',prop:'sprout',verbs:['Zasadit','Zalít'],same:true,n:6,title:'Záhonek pro tři',hint:'Zajíček sází, Veveruška zalévá. Za každého člena rodiny jeden.',at:()=>[[-15.5,-42],[-16.5,-40],[-15,-38.4]],done:'Tři kytky vedle sebe'},
   {id:'k9d',who:'any',type:'find',title:'První schovávaná',hint:'Chlapeček se schoval kousek od domečku. Najděte ho podle smíchu.',at:sc('k9d',-9,-36,7,13,1),done:'Tady jsi!',say:[['v','Schovává se jako tatínek. Kouká mu ocásek.']]},
   {id:'k9e',who:'both',type:'sit',party:true,title:'Piknik s celým lesem',hint:'Sedněte si spolu před domeček. Přišli všichni.',pos:[-9,-39],r:3.8,time:7,done:'Tohle si budeme pamatovat',say:[['z','Kdyby mi tenkrát někdo řekl, že tohle všechno…'],['v','Tak bys svítil ještě víc.']]},
   {id:'k9y',who:'both',type:'dance',n:8,party:true,title:'Tanec s celým lesem',hint:'Klepněte na srdce, když je plné a zlaté.',pos:[-9,-37],r:4.4,done:'I jezevec se vrtěl'},
   {id:'k9f',who:'both',type:'sleep',mood:'night',title:'Dobrou noc ve třech',hint:'Jděte dovnitř a uložte se ke spánku.',done:'Nejhezčí ráno',say:[['v','Dobrou noc, vy moji dva.'],['z','Dobrou noc, lásko.']]}]},
 {id:'k10',title:'Nekonečný příběh',who:'v',mood:'cycle',view:'heart',spawn:[-9,-41],
  text:['Tady končí to, co bylo napsané předem. Zbytek stránek je prázdný a já jsem za to ráda.','Každý další den si napíšeme sami. Doma, na dálku, kdykoli. Stačí přijít.'],
  memory:'Předem napsaný příběh končí. Další stránky píšou už jen oni.',quests:[]}
];
export const LAST=CHAPTERS.length-1;
export const DEDIC=['Pro mou milovanou Veverušku. Vytvořil jsem pro nás svět, ve kterém můžeme být navždy spolu.\nS láskou, tvůj Zajíček.','❤️ Jedno tělo\n❤️ Jedna duše\n❤️ Dvě srdce\n🍀 Jeden nekonečný příběh'];
// Zlaté čtyřlístky ukryté po celém lese (najít je můžete kdykoli)
export const GOLD=()=>scatter('zlate-ctyrlistky',0,0,14,64,20,9,true);
// Nekonečné vzpomínky po konci příběhu: stejné pořadí na obou telefonech
const SPOTS=[['u čtyřlístku',0,7],['u jezera',7,25],['na svatební louce',-36,-13],['na hvězdném vrchu',38,-38],['u domečku',-9,-38],['na západní stezce',-26,15],['na východní stezce',26,15]];
const KINDS=['picnic','hide','tom','stars','gift','bells','dance','lights','breakfast','garden','tomwalk'];
export function wish(n){const q=rng('prani'+n),k=KINDS[n%KINDS.length],s=SPOTS[(n*3+(q()*3|0))%SPOTS.length],id='m'+n;
  const its=['flower','clover','blossom','nut','star','berry'],i1=its[q()*its.length|0],spot=()=>scatter(id+'s',s[1],s[2],0,4,1)[0]||[s[1],s[2]];
  const col=(x,who,item,m,title,hint,r=14)=>({id:id+'.'+x,who,type:'collect',item,n:m,title,hint,at:sc(id+x,s[1],s[2],2,r,m,4)});
  if(k==='picnic')return{title:'Piknik '+s[0],quests:[col('a','z','flower',4,'Květiny na deku','Natrhej květiny '+s[0]+'.'),col('b','v','nut',4,'Něco dobrého','Najdi oříšky '+s[0]+'.'),{id:id+'.c',who:'both',type:'sit',title:'Posezení ve třech',hint:'Sedněte si vedle sebe a chvíli jen buďte.',pos:spot(),r:3.6,time:5,done:'Tohle si budeme pamatovat'}]};
  if(k==='hide')return{title:'Schovávaná',quests:[{id:id+'.a',who:'any',type:'find',title:'Kde se schoval?',hint:'Chlapeček se schoval '+s[0]+'. Najděte ho podle smíchu.',at:sc(id+'h',s[1],s[2],5,14,1),done:'Tady jsi!'}]};
  if(k==='tom')return{title:'Tom chce ven',quests:[{id:id+'.a',who:'any',type:'fetch',n:5,title:'Míček pro Toma',hint:'Hoď Tomovi pětkrát míček.',done:'Tom je spokojený'}]};
  if(k==='tomwalk')return{title:'Procházka s Tomem',quests:[{id:id+'.a',who:'both',type:'lead',title:'Tom vás vede',hint:'Běžte oba za Tomem '+s[0]+'.',to:spot(),done:'Hodný pes'},col('b','z',i1,4,'Tomův nález','Tom tu něco vyčmuchal. Posbírej to.',10)]};
  if(k==='stars')return{title:'Přání pod hvězdami',quests:[{id:id+'.a',who:'both',type:'plates',time:5,mood:'night',title:'Dvě přání',hint:'Vyjděte spolu na hvězdný vrch a stoupněte si na svá místa.',pos:near('hill'),gap:3,done:'Přání letí ke hvězdám'}]};
  if(k==='bells')return{title:'Nová melodie',quests:[{id:id+'.a',who:'both',type:'bells',n:8,title:'Nová písnička',hint:'Každý vidí jen zvonek toho druhého. Navigujte se.',at:()=>{const p=spot();return BELLS(p[0],p[1])},done:'Tuhle ještě nikdo neslyšel'}]};
  if(k==='dance')return{title:'Tanec jen tak',quests:[{id:id+'.a',who:'both',type:'dance',n:10,title:'Zatancujte si',hint:'Klepněte na srdce, když je plné a zlaté.',pos:near('heart',0,5.6),r:4.4,done:'Pořád vám to spolu jde'}]};
  if(k==='lights')return{title:'Lucerničky pro štěstí',quests:[{id:id+'.a',who:'both',type:'relay',prop:'lantern',cols:[0x74ec92,0xff9a4d],verbs:['Rozsvítit','Rozsvítit'],n:6,mood:'dusk',title:'Rozsviťte jezero',hint:'Střídavě: zelenou Zajíček, oranžovou Veveruška.',at:()=>LAKE,done:'Jezero zase svítí'}]};
  if(k==='breakfast')return{title:'Snídaně do postele',quests:[col('a','z','berry',5,'Borůvky','Nasbírej borůvky '+s[0]+'.'),col('b','v','shroom',5,'Houby','Najdi houby '+s[0]+'.'),{id:id+'.c',who:'both',type:'meet',title:'Zpátky domů',hint:'Sejděte se před domečkem.',pos:near('home',0,3),r:3.6,done:'Voní to celým lesem'}]};
  if(k==='garden')return{title:'Nové záhonky',quests:[{id:id+'.a',who:'both',type:'relay',prop:'sprout',verbs:['Zasadit','Zalít'],same:true,n:8,title:'Zasadit a zalít',hint:'Zajíček sází, Veveruška zalévá.',at:()=>[[-14.5,-43],[-15.5,-41],[-14,-39.4],[-16,-38.6]],done:'Zahrádka se rozrůstá'}]};
  return{title:'Dárek pro chlapečka',quests:[col('a','z',i1,5,'Kousek od táty','Posbírej, co potřebuješ, '+s[0]+'.'),col('b','v','feather',5,'Kousek od mámy','Najdi peříčka '+s[0]+'.'),{id:id+'.c',who:'both',type:'meet',title:'Předání dárku',hint:'Sejděte se u domečku.',pos:near('home',0,3),r:3.6,done:'Má obrovskou radost!'}]}}
export const need=q=>q.type==='dance'?q.n*2:q.type==='together'?q.pts.length:q.type==='calm'?2:q.type==='invite'?q.animals.length:q.n||1;
// všechny mluvené věty: id, kdo, text
export function voiceLines(){const l=[];for(const c of CHAPTERS){c.text.forEach((t,i)=>l.push([c.id+'-'+(i+1),c.who,t]));for(const q of c.quests)(q.say||[]).forEach(([r,t],i)=>l.push([q.id+'-'+(i+1),r,t]))}l.push(['venovani','z',DEDIC[0].replace('\n',' ')]);return l}
