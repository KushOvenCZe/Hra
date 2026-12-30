# Nerozluční 🍀

3D hra pro dva v prohlížeči. Příběh zeleného ducha Zajíčka a rezavé Veverušky.
Běží jako obyčejné statické stránky (GitHub Pages), nic se neinstaluje ani nesestavuje.

## Jak se hraje

- **Založit náš svět** vytvoří kód a odkaz. Druhý hráč odkaz otevře a potvrdí postavu.
- **Hrát na jednom zařízení**: druhá postava chodí s tebou a tlačítkem se mezi nimi přepíná. Hodí se i na vyzkoušení.
- Mobil: levá strana obrazovky je joystick, tahem po pravé se otáčí pohled, dvěma prsty se přibližuje.
- Ťuknutím na zem tam postava dojde sama. Zelená šipka u úkolu ji dovede k cíli. Ťuknutím na úkol se rozbalí popis.
- Počítač: WASD nebo šipky, mezerník skok, E akce, myš otáčí pohled.

## Příběh a úkoly

Devět kapitol: setkání, zamilování, domeček ve stromě a první společná noc, všední dny a pes Tom, žádost pod hvězdami,
svatba 30. října se zvířecími hosty, bouře, narození chlapečka a společný domov. Pak přijde nekonečný příběh.

V kapitolách má každý svoje úkoly a k nim jsou úkoly, které jdou jen ve dvou. Sólo úkoly jde plnit, i když druhý není online.
Po konci příběhu zbývají stále nové společné vzpomínky, spaní a nové dny, zlaté čtyřlístky, album zvířátek a zařizování domečku.

## Soubory

| Soubor | Co v něm je |
| --- | --- |
| `js/story.js` | **texty příběhu a seznam úkolů**, tady se nejsnáz něco mění |
| `js/game.js` | pravidla úkolů, pohyb, kamera, rozhraní |
| `js/world.js` | krajina, obloha, stromy, voda, domeček, nálady světla |
| `js/terrain.js` | tvar krajiny, cesty, kolize |
| `js/room.js` | pokojíček uvnitř domečku |
| `js/characters.js` | Zajíček, Veveruška, chlapeček a jejich animace |
| `js/critters.js` | pes Tom, zvířátka, ptáci a motýli |
| `js/nav.js` | hledání cesty kolem překážek |
| `js/voice.js`, `hlasy/` | vypravěč a nahrávky. Soubor `hlasy/k1-1.mp3` patří k první větě 1. kapitoly, seznam vět je v `js/story.js` |
| `js/net.js` | spojení dvou hráčů |
| `js/store.js` | ukládání a slučování postupu |
| `js/audio.js` | hudba a zvuky, vznikají přímo v prohlížeči |
| `lib/` | Three.js a písma uložené přímo v repozitáři |
| `archiv-2d/` | původní 2D prototypy a návrh Firebase |

Při větší změně zvyšte v `index.html` číslo `?v=4`, jinak telefony chvíli ukazují starou verzi.

Hlasy byly vytvořené v ElevenLabs.

## Online spojení

Telefony si posílají zprávy přes čtyři veřejné MQTT servery (EMQX, HiveMQ, Eclipse a Mosquitto) najednou, stačí když mají oba společný jeden. Server se počítá, až když se od něj vrátí vlastní zpráva.

Kód světa má deset znaků bez těch, co se pletou (0 a O, 1 a I, 5 a S…), poslední je kontrolní, takže překlep hra pozná. Starší dvanáctimístné kódy platí dál. Kdo je v lese 4 s sám, tomu hra zkusí najít protějšek i v ostatních světech, které telefon založil nebo navštívil. Tím se spojí i dvojice, která si kódy prohodila. Po 12 s se ukáže okno s kódem k porovnání.
Obsah je zašifrovaný klíčem odvozeným z kódu světa, takže server vidí jen nečitelná data.
Kdo má kód, ten se do světa dostane, proto ho neposílejte nikomu dalšímu.
Postup je uložený v obou zařízeních a při každém setkání se sloučí. Veřejné servery nic nezaručují,
takže společný svět drží hlavně tahle dvě zařízení. Fotky zůstávají jen v zařízení, kde vznikly.

Když se hra nemůže spojit, otevřete `spojeni.html`. Ukáže, který server z vaší sítě jede.

## Spuštění u sebe

```
python3 -m http.server 8000
```

a otevřít `http://localhost:8000`.
