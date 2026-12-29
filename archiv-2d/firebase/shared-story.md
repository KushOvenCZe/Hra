# Společný příběh
Autoritativní stav světa: chapter (0–6), revision, members (dvě UID s neměnnými rolemi). Lokální zkušební postup se nikdy automaticky nepřenáší do společného světa.
## Dokončení kapitoly
Důvěryhodný backend ověří přihlášení, členství, aktuální kapitolu a platnost připravenosti obou hráčů. Každý hráč potvrdí vlastní připravenost pro stejnou revision; potvrzení vyprší po 30 sekundách. Oba musí mít čerstvý heartbeat. Backend v transakci zvýší chapter a revision právě jednou a zruší potvrzení. Opakované požadavky nesmí zvýšit kapitolu podruhé. Offline potvrzení se neukládá do fronty.
## Hybridní režim
Lokální pozice a nastavení mohou být uloženy bez sítě. Společný postup je pouze cache autoritativního stavu; při připojení vyhrává server. Budoucí inventář vyžaduje idempotentní operace a kontrolu vlastnictví. Hosté nesmějí potvrzovat kapitoly. Pro skutečné offline spuštění je nutná cache aplikace a enginu.
## Stav
Pouze návrh protokolu, nikoli nasazený backend. Firebase projekt a autentizace dosud nejsou nakonfigurovány.
