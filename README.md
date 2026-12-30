# Nerozluční 🍀

3D hra pro dva v prohlížeči. Příběh zeleného ducha Zajíčka a rezavé Veverušky.
Běží jako obyčejné statické stránky (GitHub Pages), nic se neinstaluje ani nesestavuje.

## Jak se hraje

- **Hrát spolu na dvou telefonech:** oba zadají stejný čtyřmístný PIN a každý si vybere svou postavu.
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
| `js/audio.js` | zvuky hry a přehrávání hudby a hlasů, každé zvlášť |
| `hudba/` | předem spočítaná hudba po kouscích, vyrábí ji `nastroje/hudba.html` |
| `lib/` | Three.js a písma uložené přímo v repozitáři |
| `archiv-2d/` | původní 2D prototypy a návrh Firebase |

Při větší změně zvyšte číslo verze na třech místech: `?v=` a `V=` v `index.html` a číslo ve `verze.json`. Telefony si pak novou verzi načtou samy i na adrese bez `?v=`.

Hlasy byly vytvořené v ElevenLabs.

## Online spojení

Telefony si posílají zprávy přes čtyři veřejné MQTT servery (EMQX, HiveMQ, Eclipse a Mosquitto) najednou, stačí když mají oba společný jeden. Server se počítá, až když se od něj vrátí vlastní zpráva.

Svět otevírá čtyřmístný PIN, který oba zadají stejně. Je pohodlný, ale slabý: kdo ho uhodne, dostane se dovnitř a přečte i zprávy. Dvanáctimístné kódy z prvních verzí platí dál. Kdo je v lese sám, tomu se po 12 s ukáže okno s PINem k porovnání.
Obsah je zašifrovaný klíčem odvozeným z PINu, takže server vidí jen nečitelná data.
Kdo má PIN, ten se do světa dostane, proto ho neříkejte nikomu dalšímu.
Postup je uložený v obou zařízeních a při každém setkání se sloučí. Veřejné servery nic nezaručují,
takže společný svět drží hlavně tahle dvě zařízení. Fotky zůstávají jen v zařízení, kde vznikly.

Když se hra nemůže spojit, otevřete `spojeni.html`. Ukáže, který server z vaší sítě jede.

## Spuštění u sebe

```
python3 -m http.server 8000
```

a otevřít `http://localhost:8000`.

## Ukládání a hraní o samotě

Postup se ukládá v každém telefonu a zároveň zůstává jako poslední zpráva na serverech. Kdo se připojí sám se stejným PINem, může plnit své úkoly, společné počkají na oba. Při dalším setkání se oba postupy sloučí, nic se nepřepíše.

Ústa postav se hýbou podle `hlasy/usta.json` (hlasitost nahrávek patnáctkrát za vteřinu). Po výměně nahrávky je potřeba soubor přepočítat.

## Zvuky míst a hlasy

Ve `zvuky/` jsou nahrávky lesa (sova, ptáci, potok). Hra hraje jen to, co je v `zvuky/seznam.json`; připravená jsou i místa `lampa` a `jezero`. Krátké věty ke gestům jsou v `hlasy/g-*.mp3`. Hlasy a zvuky lesa vznikly v [ElevenLabs](https://elevenlabs.io).
