# CueWave 1.5.0-rc.1

*[English README](README.md)*

Ingyenes, nyílt forrású (MIT) program. Letöltés: [GitHub-kiadások](https://github.com/B4251k4/cuewave/releases). Telepítés után a program magától jelzi és – jóváhagyással – telepíti az új verziókat. A tartós adatmappák és futtatható fájlok nevei változatlanok, így a frissítés megőrzi a meglévő beállításokat. Hibát a [GitHub Issues](https://github.com/B4251k4/cuewave/issues) oldalon jelenthetsz.

Helyben futó, hatnyelvű (magyar, angol, német, spanyol, brazil portugál, francia) „most szól” widget OBS Browser Source-hoz, Spotify API-val és Windows-médiafigyelővel. A szerver futhat az egyik gépen, az OBS egy másikon ugyanazon a LAN-on. Az alkalmazás az aktuális zenét, borítót, eltelt időt és folyamatjelzőt mutatja.

## Nyelv és beépített Súgó / Language and Help

A fejléc nyelvválasztója (magyar, English, Deutsch, Español, Português (Brasil), Français) a webes felület, a Súgó, az alapértelmezett widgetfeliratok és a tálcamenü nyelvét állítja. A választás újraindítás után is megmarad. A telepítőben külön nyelvválasztó van. A saját dalcímek, profil- és jelenetnevek, valamint egyéni üresállapot-szövegek változatlanok maradnak. A Súgó 15 témája minden nyelven elérhető. A magyar és angol szöveg a mérvadó; a többi fordítás forrása az `i18n/` mappa, beépítése: `node scripts/import-translations.mjs i18n`.

**English:** The header language picker (Hungarian, English, German, Spanish, Brazilian Portuguese, French) sets the language of the dashboard, Help, default widget labels and tray menu. The preference survives restarts. The Windows installer also has a language selector. All 15 Help topics are available in every language. Translation sources live in `i18n/`; rebuild the generated files with `node scripts/import-translations.mjs i18n`. Corrections from native speakers are welcome.

## Windows-telepítő és tálcaikon

A kész Windows x64 kiadáshoz nem kell külön Node.js. Futtasd a `CueWave-Setup-1.5.0-rc.1.exe` telepítőt. Felhasználónként, rendszergazdai jog nélkül települ a `%LOCALAPPDATA%\Programs\CueWave` mappába. Windows 10/11 x64 és a rendszer .NET Framework 4.x összetevője szükséges. A csomag helyben készült, digitálisan nincs aláírva.

Frissítéskor a CueWave-adatmappában tárolt profilok, Spotify-kapcsolat, OBS-beállítások és overlay-kulcs megmaradnak. A telepítő egy másik helyen futó azonos kiadás beállításait is átveheti, ha a cél adatmappa üres. Az eltávolító megtartja a személyes adatokat.

A tálcaikon menüjéből megnyitható a kezelőfelület, indítható, leállítható és újraindítható a szerver. A **Kilépés és szerver leállítása** mindkettőt bezárja. A webes leállítás a tálcaikont futva hagyja, így onnan ismét elindítható a szerver. A második alkalmazásindítás a meglévő példányt nyitja meg.

A portable ZIP-et teljesen csomagold ki, majd indítsd a `CueWave.exe` fájlt. Ez is a `%USERPROFILE%\.cuewave` adatmappát használja. Forrásból indításkor is ez az állandó adatmappa az alapértelmezés; a `CUEWAVE_DATA` változóval külön mappa választható. A csomagok nem tartalmaznak személyes Spotify-tokeneket, OBS-jelszót vagy OBS-kulcsot.

## Futtatás forrásból

1. Telepíts Node.js 24 vagy újabb verziót a https://nodejs.org/ oldalról.
2. Csomagold ki az egész mappát a szervergépre. Ne közvetlenül a ZIP-ből futtasd.
3. Indítsd el a `start.cmd` fájlt. Hagyd nyitva a szerver konzolablakát.
4. A szervergépen nyisd meg: **http://127.0.0.1:3080**.

Nincs `npm install`, nincs külső Node-csomag és nincs felhős hosting. Leállítás: a szerverablakban Ctrl+C. A konzolablak bezárása is leállítja a szervert. A szervergépnek bekapcsolva kell maradnia.

## Leállítás a webes felületről

A kezelőfelület jobb felső sarkában kattints a **⏻ Leállítás** gombra (keskeny nézetben csak a ⏻ ikon látszik), majd a megerősítő ablakban a **Szerver leállítása** gombra. A **Mégse** gombbal vagy Escape-pel visszaléphetsz.

A felület megvárja a függő beállításmentést, majd a szerver bezárja a hálózati portot és kilép. Leállítás után „A szerver leállt” képernyő jelenik meg. A Spotify-tokenek, a megjelenés és az OBS-link kulcsa megmaradnak. A művelet a helyi kezelőfelületről, a szervergépen érhető el.

Újraindításhoz használd a tálcaikon **Szerver indítása** menüpontját, vagy forrásból futtatásnál a **start.cmd** fájlt, majd az oldalon az **Újracsatlakozás** gombot. Egy már leállt szervert ez a webes gomb önmagában nem tud elindítani.

Terminálból: `node server.mjs`. Más port PowerShellben: `$env:PORT=3090`, majd `node server.mjs`. A Spotify Redirect URI portját ilyenkor is frissíteni kell. A `HOST` környezeti változóval korlátozható a figyelő cím; alapértelmezésben minden IPv4 interfészen figyel.

## Azonnali próba

A kezelőfelület előnézeténél kapcsold be a **Demómód** kapcsolót. Ez kizárólag kitalált daladatokat mutat; nem a Spotify-fiókod aktuális zenéjét. Próbáld ki a Következő szám és a Szünet / folytatás gombokat. A stílusok, a színek és a láthatósági szabályok ebben a módban is működnek. Új szerverindításkor mindig élő mód indul, hogy demóadatok ne kerüljenek véletlenül adásba.

## Spotify csatlakoztatása

1. A szervergép böngészőjében nyisd meg a https://developer.spotify.com/dashboard oldalt, és hozz létre egy Web API alkalmazást.
2. Redirect URI: **http://127.0.0.1:3080/callback**. Pontosan ezt használd, a `localhost` cím vagy a LAN IP nem helyettesíti.
3. Másold a **Client ID** értéket a kezelőfelület Spotify-kapcsolat részébe.
4. Kattints a Spotify csatlakoztatása gombra. A Spotify oldalán jelentkezz be és engedélyezd az aktuális lejátszás olvasását.
5. Indíts zenét a csatlakoztatott Spotify-fiókkal. Kapcsold ki a demómódot, ha még be van kapcsolva.

Client Secret nem kell. Az alkalmazás Authorization Code + PKCE folyamatot használ, csak `user-read-currently-playing` jogosultsággal. Nem kér lejátszásvezérlési vagy playlist-írási jogosultságot. A Spotify Development Mode az app tulajdonosánál aktív Premium-előfizetést igényel. Ha másik fiókot csatlakoztatsz, azt a Developer app felhasználóihoz is hozzá kell adni.

A zenének nem feltétlenül a szervergépen kell szólnia: a lekérdezés a bejelentkezett fiók aktuális lejátszását követi. Internetkapcsolat kell a Spotify API-hoz és a borítókhoz. Privát munkamenet, hirdetés vagy a Spotify által nem visszaadott elem esetén nem garantált a daladat.

## Több lejátszó

A **Zenei forrás** résznél három mód közül választhatsz:

- **Spotify Web API:** a csatlakoztatott fiók lejátszása, akár másik eszközről is.
- **Windows-médiafigyelő:** a szervergépen, azonos felhasználói munkamenetben futó alkalmazások rendszernek átadott médiaadatai. Nem kér Spotify Developer alkalmazást. Az aktív lejátszó automatikusan követhető, vagy konkrét alkalmazás választható.
- **Automatikus:** aktív Spotify API-lejátszás, majd aktív Windows-lejátszás; ha minden szünetel, a rendelkezésre álló szüneteltetett forrás.

Az élő ellenőrzésben a Spotify asztali alkalmazás és a Chrome médiamunkamenete megjelent. Más lejátszók, például VLC, Apple Music vagy böngészős zeneoldalak támogatása attól függ, hogy az adott alkalmazás átadja-e a Windowsnak a metaadatokat. Minden szolgáltatóhoz külön API-integrációt ez a kiadás nem tartalmaz. Hiányzó teljes időnél `—:—` jelenik meg. A segédprogram nem rögzít hangot, és nem vezérli a lejátszást.

## Menthető és megosztható profilok

A profil a megjelenést, láthatósági szabályokat és forrásválasztást tárolja. A módosítások automatikusan mentődnek. Az **Új profil a jelenlegiből** másolatot készít; név adható meg, a profil átnevezhető, választható és törölhető. Legfeljebb 50 profil lehet, az utolsó nem törölhető.

Az exportált JSON-fájl elküldhető más streamereknek, majd a **Profil importálása** gombbal betölthető. Az export nem tartalmaz Spotify-tokeneket, Client ID-t, OBS-jelszót vagy overlay-kulcsot. Az üres állapot képe mindig a beépített CueWave-logó. A forrás alkalmazásazonosítóját a másik gépen szükség szerint állítsd át. A régi beállítások automatikusan **Alapprofil** néven migrálódnak.

## OBS-jelenetenkénti profilváltás

1. OBS → Eszközök → WebSocket-kiszolgáló beállításai: engedélyezd az OBS WebSocket 5 kiszolgálót, és használj jelszót.
2. A CueWave **OBS-jelenetenkénti profil** részén add meg a címet és jelszót. Azonos gépen általában `ws://127.0.0.1:4455/`, másik gépen annak LAN IP-je szükséges.
3. Kapcsold be az automatikus profilváltást, majd mentsd a kapcsolatot. Frissítsd a jelenetlistát.
4. A **Jelenetek és profilok** táblázat automatikusan felsorolja az összes OBS-jelenetet. Minden sorban válassz profilt, **Widget elrejtése** vagy **Alapprofil használata** opciót, majd kattints a **Szabályok mentése** gombra. Az aktív jelenet külön jelölést kap. Az alapprofil opció törli az adott jelenet egyedi hozzárendelését. Az OBS-ből hiányzó, de mentett hozzárendelések figyelmeztetéssel megmaradnak és így szintén visszaállíthatók.
5. Az előnézetnél az **Élő OBS-kimenet** megmutatja az aktuális eredményt. A **Szerkesztett profil** nézetben az adott profilt szerkesztheted, a jelenetszabálytól függetlenül.

A műsorban aktív Program-jelenetet követi; Studio Mode-ban a Preview-jelenet nem váltja a widgetet. Szabály nélküli jelenetnél és megszakadt OBS-kapcsolatnál a kézzel kiválasztott profil a tartalék. Ugyanaz az OBS Browser Source URL használható minden jelenetben. A program kizárólag jelenetadatokat olvas, nem indít adást és nem vált OBS-jelenetet. Az OBS-jelszó a helyi `obs.json` fájlban tárolódik. Másik géphez a WebSocket portját is engedélyezni kell annak privát tűzfalán.

## OBS egy másik gépen

1. A kezelőfelület **Vidd be az OBS-be** részében válaszd a szervergép megfelelő **LAN** címét. Több hálózati adapter esetén a másik gépről elérhető címet válaszd.
2. Másold ki a teljes OBS-linket a `?key=…` résszel együtt.
3. OBS → Források → + → Böngésző. Illeszd be az URL-t.
4. Ajánlott forrásméret: a kezelőfelület mért widgetméretből számolt értéke, FPS: **60**. Több jelenetprofilhoz a legnagyobb ajánlást használd. A widget középen van; OBS-ben méretezhető, mozgatható és vágható.
5. A forrás háttere átlátszó. A rács csak a kezelőfelületi előnézet része.

A szerveren a Windows tűzfalnak engednie kell a Node.js bejövő TCP-kapcsolatát a 3080-as porton a privát hálózaton. Ezt az alkalmazás nem állítja át magától. A két gép legyen azonos LAN-on, Wi-Fi kliensizoláció nélkül. Router porttovábbítás nem szükséges. Célszerű DHCP-címfoglalást használni, hogy a szerver IP-je ne változzon.

## Megjelenés

- Tizenegy saját elrendezés: Compact, Boxy, Gallery, Minimal, Desktop Window, Shell, Chat Card, valamint az új **Broadcast**, **Neon**, **Vinyl Stage** és **Cassette**. A Boxy hárompaneles, a Vinyl Stage forgó hanglemezt, a Cassette mozgó szalagorsókat használ.
- Négyzetes borító, forgó vinyl vagy borító nélküli mód; ragyogás és elmosott háttér.
- Sötét/világos panelek, kiemelőszín, automatikus borítószín, négy rendszer-betűcsalád, lekerekítés és panel-fedettség.
- 12 be- és kilépő animáció. Dalváltáskor az előző kimegy, az új bejön.
- Szüneteltetéskor elrejtés késleltetéssel; megjelenítés csak dalváltás után, választott időre.
- Egyéni üresállapot-szöveg és fix CueWave-logó; egyéni üresállapot-kép nem állítható be.
- Hosszú címek automatikus görgetése; folyamatos idő- és progresszjelzés.

A szélesség az adott stílus maximális szélessége: Gallery, Desktop Window, Shell és Chat Card saját méretkorlátot is használ. Az operációs rendszer csökkentett mozgás beállítását a widget tiszteletben tartja.


## Mentés és hozzáférés

A `%USERPROFILE%\.cuewave` állandó adatmappa automatikusan létrejön; pontos helyét a Súgó kijelzi. Tartalma:

- `settings.json`: megjelenési beállítások és üresállapot-szövegek.
- `ui.json`: alkalmazásnyelv (hu/en), nem része a megosztott profilnak.
- `profiles.json`: mentett profilok, forrásválasztások és a kiválasztott profil.
- `obs.json`: OBS-kapcsolat és jelenetszabályok, a jelszóval együtt. Ne oszd meg.
- `windows-media.json`: a Windows-segédprogram átmeneti médiaadatai.
- `spotify.json`: OAuth-tokenek és Client ID. A tokenek helyi fájlban vannak, nem titkosított tárolóban. A mappát ne oszd meg és ne tedd Gitbe.
- `overlay-key.json`: az OBS-link stabil, véletlen kulcsa.

A kezelőfelület és a módosító végpontok csak a szervergép loopback címéről használhatók; a LAN-on csak az overlay és a kulccsal védett megjelenítési adatok érhetők el. Az OBS-link birtokosa láthatja a megjelenített zenét, ezért ne publikáld. HTTP-n működik, megbízható otthoni/stúdió LAN-ra készült; közvetlen internetes kitettségre nem.

A Spotify leválasztás gomb törli a helyben tárolt tokeneket. A Spotify-fiókban adott engedélyt külön a Spotify alkalmazás-hozzáférési beállításai között vonhatod vissza. Az overlay-key.json és .bak másolatát őrizd meg: ezek tartják változatlanul az OBS-linket. Hiányzó kulcs és meglévő profilok esetén a program helyreállítást kér; nem gyárt csendben új hivatkozást. A teljes adatmappáról készíts biztonsági mentést, és ne oszd meg másokkal.

## Frissítés és hibák

A szerver 3 másodpercenként ellenőrzi a Spotify állapotát, az overlay másodpercenként kap állapotot; az eltelt idő helyben, folyamatosan animálódik. Dalváltáskor jellemzően 0–4 másodperc plusz animáció az átfutás, nem garantált késleltetésmentes. A tokenfrissítés automatikus. Spotify 429 esetén betartja a `Retry-After` időt. API-hibánál a kezelőfelület kiírja az okot, a korábbi dal progresszét megállítja. Elérhetetlen szervernél az overlay 10 másodperc után megállítja a progresszt és újracsatlakozik.

- **Invalid redirect URI:** a Developer appban pontosan a kezelőfelületen kiírt loopback-címet add meg.
- **403 Spotify:** ellenőrizd az app jogosult felhasználóit, az app tulajdonosának Premium-előfizetését és az API-hozzáférést.
- **Nincs zene:** demó kikapcsolva, megfelelő fiók csatlakoztatva, aktív dal lejátszva.
- **Másik gépről nem tölt be:** LAN IP, tűzfal, szerver konzolablak, helyes port és teljes OBS-kulcs ellenőrzése.
- **Foglalt port:** már fut a szerver. Használd a meglévő példányt, vagy válassz másik portot.

## Ellenőrzés

Futtatás a projektmappában: `node --test tests/server.test.mjs tests/release.test.mjs tests/language.test.mjs`.

A tesztek elkülönített ideiglenes adatkönyvtárral és 13080/13084-es loopback-porttal futnak. Az OBS-protokollhoz helyi tesztkiszolgálót használnak. A részletesen ellenőrzött és nem ellenőrzött eseteket a `VERIFICATION.md` sorolja fel. Windows-csomag újraépítése: `scripts/build-windows.ps1`, a hivatalos Node LICENSE fájl megadásával.

## Hivatkozások

- Spotify PKCE: https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
- Redirect URI szabályok: https://developer.spotify.com/documentation/web-api/concepts/redirect_uri
- Aktuális lejátszás API: https://developer.spotify.com/documentation/web-api/reference/get-the-users-currently-playing-track
- Spotify Development Mode: https://developer.spotify.com/documentation/web-api/concepts/quota-modes

## Chrome/Edge Tab Link Beta

A mellékelt extension mappát Chrome/Edge Fejlesztői mód → Kicsomagolt bővítmény betöltése paranccsal telepítsd. A beépített Súgó új Böngészőkiegészítő fejezete lépésenként leírja a párosítást és a zenés lap kiválasztását. Böngésző és CueWave ugyanazon a gépen fusson.

The extension is an unpacked beta, not a Web Store package. See Help → Browser extension for installation, permissions, pairing and limitations. Actual Chrome/Edge installation and live site compatibility require field testing.

## Tab Link gyors-előkészítő

A külön CueWave-Tab-Link-Setup-1.5.0-rc.1.exe a bővítmény hét futtatási fájlját egy állandó, felhasználói mappába telepíti vagy frissíti. A Chrome/Edge Fejlesztői mód és Load unpacked betöltése továbbra is kézi lépés; a segéd nem módosít böngészőprofilt vagy házirendet. Magyar–angol lépésenkénti felületet és másolható útvonalakat ad. Forrása: native/TabLinkSetup.cs; készítés: scripts/build-tab-link-setup.ps1, új BuildRoot és ReleaseRoot argumentummal. A --extract-test kapcsoló elkülönített kibontási próbára, a --preview-test a felület ablak nélküli renderelésére szolgál.


## Licenc / License

MIT – lásd a [LICENSE](LICENSE) fájlt. A Windows-kiadás a Node.js futtatókörnyezetet is tartalmazza, annak saját licencével (`runtime/LICENSE-Node.txt`).

MIT – see [LICENSE](LICENSE). The Windows release bundles the Node.js runtime under its own license (`runtime/LICENSE-Node.txt`).

## Témacsomag / Themed collection
Night Drive, Apex, Neon District, Vice Radio és Matchday: mindegyik külön látványos és Compact változatban. Összesen 24 kinézet. A műszer és a labda a dal előrehaladását követi; a pályarajz, város és rádiógrafika saját CueWave-vektorgrafika. A ritmusjelző dekoráció.
