# Nerozluční – Od Zajíčka pro Veverušku 🍀

Mobilní webová hra v češtině.

## Schválený koncept
- Animovaná kreslená 2D pohádka s pohledem z boku.
- Příběhové kapitoly od seznámení přes svatbu 30. října až po rodinný život; po příběhu volné hraní.
- Samostatný společný svět pro každý pár, hraní ze dvou telefonů.
- Zajíček: zelený poloprůhledný duch zajíčka, modré oči. Veveruška: rezavě hnědá veverka, dlouhé vlnité hnědé vlasy, zelené oči. Čtyřlístky, nikoli trojlístky.

## Vývoj
Každé důležité rozhodnutí předložit autorovi ve dvou variantách. Změny schváleného konceptu pouze se souhlasem autora. GitHub Pages pro klienta; multiplayer přes Firebase, anonymní přihlášení a pozvánky.

## Další schválená rozhodnutí
- Ručně kreslené postavy, kouzelný les, orientace na šířku.
- Pevný příběh, anonymní přihlášení.

- Pouze přezdívky Zajíček a Veveruška, bez skutečných jmen.
- Domeček v kouzelném stromě, herní den 30 minut aktivního hraní, žádné tresty za nepřítomnost.

## Stav 0.4
Tři prototypové kapitoly: setkání, zamilování a svatba. Sběr čtyřlístků a lokální uložení odemčené kapitoly. Dočasná grafika a lokální režim. Firebase není připojen, pravidla a hra dosud nebyly otestovány. GitHub Pages je nutné aktivovat.

Verze 0.4: prototyp stromového domova a cyklu dne a noci.

## Verze 0.5
Schválen virtuální joystick, úrovně pouta a filmový zvuk. Prototyp: horizontální analogový joystick, objetí s časovým odstupem, lokální body pouta a první odemykatelná vzpomínka, krátké originální syntetické motivy pro tři kapitoly. Plná hudba, vypravěč, finální animace a multiplayer dosud nejsou hotové. Testování na mobilu dosud neprovedeno.

## Verze 0.6
Schválen souvislý svět, postupné dospívání potomka a vlastní výroba z přírodních materiálů. Čtyřlístky nejsou měnou. Prototyp rozšiřuje mapu na 2400 jednotek, přidává posun kamery, sběr dřeva a kamenů, lokální inventář a výrobu lavičky. Dospívání potomka zatím pouze schválený plán; vyžaduje další příběhové kapitoly. Grafika, multiplayer a testy stále nedokončeny.

## Verze 0.7
Schválen potomek kombinující rysy rodičů, interaktivní výroba a návštěvy na pozvání. Návštěvníci mají mít omezená oprávnění bez změn rodinného příběhu a domova. Prototyp obsahuje čtyřkrokovou výrobu lavičky, šest kapitol a dočasnou podobu potomka. Dospívání, skutečné minihry s obratností, pozvánky, serverové ověřování oprávnění a mobilní testy zatím chybí.

## Verze 0.8
Schváleno volné zařizování domova, kouzelné počasí a samostatné hraní bez AI náhrady partnera. Prototyp umožňuje přesun postele a stolu dotykem v režimu úprav a lokální uložení jejich pozic. Počasí se střídá po 90 sekundách aktivního hraní: jasno, světélkující déšť, padající hvězdy a kouzelná záře. Samostatné hraní v multiplayeru je zatím návrh, lokální prototyp nadále obsahuje statickou Veverušku. Testy v prohlížeči dosud neprovedeny.

## Verze 0.9
Schválen věčně zelený les, Kronika života a soukromý textový chat bez hlasu. Kronika ukládá dokončené kapitoly lokálně a umožňuje jejich opakování. Ilustrace, skutečná data společných událostí a synchronizace mezi hráči zatím chybí. Textový chat bude součástí multiplayeru; zatím není připojen. Testování v prohlížeči neprovedeno.

## Verze 0.10
Schváleny trvalé role hráčů, měnitelné oblečení a nové příběhy po dokončení hlavního děje. Prototyp přidává detailnější procedurálně kreslené postavy, animaci nohou Zajíčka, jemný pohyb Veverušky a dvě barevné varianty mikiny Zajíčka s lokálním uložením. Nejde o finální ručně kreslené sprity. Trvalé multiplayerové role a nové příběhy zatím nejsou implementovány. Mobilní testy neprovedeny.

## Verze 0.11 – migrace na Phaser 3
Schválen Phaser 3 a adaptivní kvalita. Nový samostatný prototyp je v `phaser/index.html`, původní `index.html` zůstává beze změny. Phaser 3.90.0 se načítá z CDN. Nová scéna má mapu 2400 jednotek, kameru, joystick, klávesy, sběr čtyřlístků a tři režimy kvality. Automatika omezuje světlušky při opakovaném poklesu FPS; nejde zatím o plnou adaptaci rozlišení. Příběh, inventář, domov, multiplayer a ukládání postupu nejsou do nového enginu přeneseny. Prototyp nebyl spuštěn v prohlížeči.

## Verze 0.12
Schváleny spritesheetové animace a dynamická filmová kamera. Phaser prototyp obsahuje šest procedurálně generovaných textur chůze (10 snímků/s), statickou Veverušku a interakci objetí s přiblížením kamery na 135 %, srdíčkem a návratem po 2,2 s. Finální ručně kreslený spritesheet a skutečná párová animace dosud chybí. Test v prohlížeči neproveden.

## Verze 0.13
Schválen analogový pohyb s chůzí a během a samostatné filmové sekvence. Phaser prototyp přidává rychlosti 140/260 jednotek za sekundu při plném vstupu v příslušném režimu, šest textových příběhových sekvencí, sběr čtyřlístků podle kapitoly a lokální ukládání dokončeného postupu. Po šesté kapitole přechází do volného pohybu. Filmové ilustrace, hudba, vypravěč, skutečné rodinné mechaniky a multiplayer zatím chybí. Prohlížečové testy neprovedeny.

## Verze 0.14
Schváleni dva vypravěči a hlavní nabídka jako kouzelná kniha. Phaser má stylizovanou titulní stránku s věnováním, tlačítko pro zahájení či pokračování a šest střídavých replik Zajíčka a Veverušky. Volitelné čtení využívá Web Speech API s českým jazykem a odlišnou výškou hlasu; dva různé české hlasy závisí na zařízení. Nejde o profesionální nahrávky. Prohlížečové testy neprovedeny.

## Verze 0.15
Schválen společný postup a hybridní ukládání. Modul save.js ukládá kapitolu a pozici, migruje starý lokální postup a odděluje lokální zkušební režim od budoucího společného světa. Protokol potvrzení obou hráčů je popsán v firebase/shared-story.md. Cloudová synchronizace, offline načtení aplikace a skutečná kontrola přítomnosti nejsou implementovány. Prohlížečové testy neprovedeny.

## Verze 0.16
Schváleny pozvánkové odkazy a trvalý soukromý chat. Backend obsahuje callable funkce createWorld a joinWorld, transakční jednorázové pozvánky s platností 24 hodin, náhodný token s uloženým hashem a trvalé role. Pravidla Firestore povolují členům čtení a přidávání zpráv do 1000 znaků. Klientské UI, autentizace, obnovení pozvánky, mazání historie a nasazení zatím chybí. Nasazení Cloud Functions vyžaduje tarif Blaze; bezplatný provoz není zaručen. Backend ani pravidla nebyly testovány v emulátoru. Společný postup zatím není implementován.

## Verze 0.17 – Spark
Schválen Spark a chat s bublinami. Nový cloud.js obsahuje anonymní autentizaci, atomické založení světa a připojení pomocí náhodného 256bitového identifikátoru světa v URL fragmentu, odesílání a odběr posledních 50 zpráv. Pravidla omezují připojení na druhého člena a kontrolují role a účet. Pozvánka je platná přibližně 23 hodin (rezerva vůči serverovému limitu 24 h). Identifikátor je zároveň tajemstvím pozvánky; nesdílet veřejně. Staré Cloud Functions nejsou pro Spark určeny a nesmějí se nasazovat; nasazovat pouze firestore:rules. Klientský modul zatím není připojen k UI, bubliny nejsou implementovány, Firebase konfigurace chybí a pravidla nebyla ověřena emulátorem. Spark má kvóty, po jejich vyčerpání může být služba nedostupná.

## Verze 0.18
Online lobby propojuje cloud.js s hlavní nabídkou: výběr role, vytvoření světa, pozvánkový odkaz, připojení a posledních 50 zpráv. Veřejná konfigurace je v phaser/firebase-config.js, zatím null. Aktivovat Anonymous Auth a Firestore, publikovat firebase/firestore.rules, povolit doménu hostingu v Authentication. Herní scéna stále lokální, chat zatím v lobby. Neověřeno v prohlížeči ani emulátoru; před reálným používáním ověřit pravidla a připojení dvou účtů. Nasazovat pouze pravidla, nikoli Cloud Functions.
