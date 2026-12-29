# Nerozluční 🍀

3D hra pro dva v prohlížeči. Příběh zeleného ducha Zajíčka a rezavé Veverušky.
Běží jako obyčejné statické stránky (GitHub Pages), nic se neinstaluje ani nesestavuje.

## Jak se hraje

- **Založit náš svět** vytvoří kód a odkaz. Druhý hráč odkaz otevře a potvrdí postavu.
- **Hrát na jednom zařízení**: druhá postava chodí s tebou a tlačítkem se mezi nimi přepíná. Hodí se i na vyzkoušení.
- Mobil: levá strana obrazovky je joystick, tahem po pravé se otáčí pohled, dvěma prsty se přibližuje.
- Počítač: WASD nebo šipky, mezerník skok, E akce, myš otáčí pohled.

## Úkoly

Každá kapitola má úkol jen pro Zajíčka, úkol jen pro Veverušku a úkoly, které jdou splnit pouze ve dvou
(nošení klády, střídavé rozsvěcení lucerniček, slib pod obloukem, tanec, cesta bouří...).
Sólo úkoly jde plnit, i když druhý není online. Po šesté kapitole přicházejí stále nové společné vzpomínky,
chlapeček s nimi roste a u domečku se dá stavět.

## Soubory

| Soubor | Co v něm je |
| --- | --- |
| `js/story.js` | **texty příběhu a seznam úkolů**, tady se nejsnáz něco mění |
| `js/game.js` | pravidla úkolů, pohyb, kamera, rozhraní |
| `js/world.js` | krajina, obloha, stromy, voda, domeček, nálady světla |
| `js/terrain.js` | tvar krajiny, cesty, kolize |
| `js/characters.js` | postavy a jejich animace |
| `js/net.js` | spojení dvou hráčů |
| `js/store.js` | ukládání a slučování postupu |
| `js/audio.js` | hudba a zvuky, vznikají přímo v prohlížeči |
| `lib/` | Three.js a písma uložené přímo v repozitáři |
| `archiv-2d/` | původní 2D prototypy a návrh Firebase |

## Online spojení

Telefony si posílají zprávy přes tři veřejné MQTT servery (EMQX, HiveMQ a Eclipse) najednou, stačí když jede jeden.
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
