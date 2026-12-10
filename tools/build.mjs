#!/usr/bin/env node
// Builds the static pages of the Dobranoc, zwierzątka teaser site: `node tools/build.mjs` (no dependencies).
// Edit the texts here, never the generated HTML. pl is the default language (/), en lives in /en/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://tobob.github.io/dobranoc-site/';
const UPDATED = { pl: '10 grudnia 2026', en: 'December 10, 2026' };

// ---------- shared art (the channel's sleepy moon, Pan Sowa, clouds, icons) ----------
const MOON_BODY = 'M45.8 18 A34 34 0 1 0 76.5 61.9 A27 27 0 0 1 45.8 18 Z';
const moon = (id) => `<svg viewBox="-30 -30 160 160" aria-hidden="true" focusable="false"><defs>
<radialGradient id="${id}h" cx="44" cy="52" r="80" gradientUnits="userSpaceOnUse"><stop offset=".3" stop-color="#FEF6D8" stop-opacity=".5"/><stop offset=".5" stop-color="#FEF6D8" stop-opacity=".16"/><stop offset="1" stop-color="#F0E8F8" stop-opacity="0"/></radialGradient></defs>
<circle class="halo" cx="44" cy="52" r="80" fill="url(#${id}h)"/>
<path d="${MOON_BODY}" fill="#FBE59E"/><path d="${MOON_BODY}" fill="none" stroke="#4B4453" stroke-opacity=".4" stroke-width="3" stroke-linejoin="round"/>
<path d="M22 50 Q26 54 30 50" fill="none" stroke="#4B4453" stroke-opacity=".7" stroke-width="2.6" stroke-linecap="round"/>
<circle cx="25" cy="60" r="3" fill="#F29BB8" opacity=".75"/></svg>`;
const brandMoon = `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect width="100" height="100" rx="26" fill="#4F3E66"/><g transform="translate(8 6) scale(.9)"><path d="${MOON_BODY}" fill="#FBE59E"/><path d="M22 50 Q26 54 30 50" fill="none" stroke="#4B4453" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/><circle cx="25" cy="60" r="3.2" fill="#F29BB8"/></g><circle cx="78" cy="24" r="3" fill="#FFFCF6"/><circle cx="70" cy="78" r="2" fill="#FFFCF6" opacity=".7"/></svg>`;

// Pan Sowa: the library drawing `owl` v4 (Pastelki, MIT), regrouped so the eyes can blink and the wings wave
const S = 'stroke="#4B4453" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"';
const owl = `<svg class="owl" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
<path d="M22 14 L36 24 C44 22 56 22 64 24 L78 14 C82 28 84 40 84 54 C84 76 70 92 50 92 C30 92 16 76 16 54 C16 40 18 28 22 14 Z" fill="#9A6B4A" ${S}/>
<ellipse cx="50" cy="72" rx="20" ry="17" fill="#CDB5A5"/>
<path d="M24 40 C26 32 30 27 35 24" fill="none" stroke="#BD9F89" stroke-width="4" stroke-linecap="round"/>
<path d="M42 66 Q45 69 48 66 M52 66 Q55 69 58 66 M46 76 Q49 79 52 76 M40 76 Q42 78 44 76 M56 76 Q58 78 60 76" stroke="#A47A5C" stroke-width="2.5" stroke-linecap="round" fill="none"/>
<g class="wing-l"><path d="M14 66 C9 74 13 82 23 84 C26 78 26 72 23 66 Z" fill="#875E41" ${S}/><path d="M15 74 C17 78 19 80 22 81" fill="none" stroke="#6F4D35" stroke-width="2.5" stroke-linecap="round"/><path d="M21 48 C11 54 9 64 12 72 C17 75 23 70 24 63 C25 57 24 51 21 48 Z" fill="#875E41" ${S}/></g>
<g class="wing-r"><path d="M86 66 C91 74 87 82 77 84 C74 78 74 72 77 66 Z" fill="#875E41" ${S}/><path d="M85 74 C83 78 81 80 78 81" fill="none" stroke="#6F4D35" stroke-width="2.5" stroke-linecap="round"/><path d="M79 48 C89 54 91 64 88 72 C83 75 77 70 76 63 C75 57 76 51 79 48 Z" fill="#875E41" ${S}/></g>
<g class="eyes"><circle cx="37" cy="42" r="12" fill="#FAF7F0" ${S}/><circle cx="63" cy="42" r="12" fill="#FAF7F0" ${S}/><circle cx="38" cy="43" r="6.5" fill="#4B4453"/><circle cx="62" cy="43" r="6.5" fill="#4B4453"/><circle cx="40.5" cy="40.5" r="2.2" fill="#FFFFFF"/><circle cx="64.5" cy="40.5" r="2.2" fill="#FFFFFF"/></g>
<ellipse cx="28" cy="58" rx="3.6" ry="2.52" fill="#F4A3B4" opacity="0.7"/><ellipse cx="72" cy="58" rx="3.6" ry="2.52" fill="#F4A3B4" opacity="0.7"/>
<path d="M52.5 56 L50 60 L47.5 56 Z" fill="#F28C38" stroke="#4B4453" stroke-width="3" stroke-linejoin="round"/>
<path d="M47.5 56 L45 52 L55 52 L52.5 56 Z" fill="#F28C38" stroke="#4B4453" stroke-width="3" stroke-linejoin="round"/>
<path d="M40 92 V96 M60 92 V96" stroke="#F28C38" stroke-width="5" stroke-linecap="round"/></svg>`;

// seeded puffs (never Math.random: the same clouds on every build)
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function puffs(seed, n, w, top, rMin, rMax) {
  const r = rnd(seed); let out = '';
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (w / n) + (r() - 0.5) * (w / n) * 0.8;
    const rr = rMin + r() * (rMax - rMin);
    out += `<circle cx="${x.toFixed(0)}" cy="${(top + rr * 0.9 + r() * 18).toFixed(0)}" r="${rr.toFixed(0)}"/>`;
  }
  return out;
}
const clouds = (id, seed) => `<svg viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs>
<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9B3E2"/><stop offset="1" stop-color="#8E73B0"/></linearGradient>
<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3E9F7"/><stop offset=".5" stop-color="#D9C6EC"/><stop offset="1" stop-color="#A88CC8"/></linearGradient>
<filter id="${id}f" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="8"/></filter></defs>
<g fill="url(#${id}a)" opacity=".6" filter="url(#${id}f)">${puffs(seed, 16, 1440, 95, 50, 95)}<rect x="-40" y="180" width="1520" height="160"/></g>
<g fill="url(#${id}b)" opacity=".92" filter="url(#${id}f)">${puffs(seed + 7, 13, 1440, 150, 55, 100)}<rect x="-40" y="235" width="1520" height="100"/></g>
<g fill="#FFFCF6" opacity=".25" filter="url(#${id}f)">${puffs(seed + 3, 9, 1440, 170, 26, 52)}</g></svg>`;
// the little cloud Pan Sowa sits on
const owlCloud = `<svg class="puff" viewBox="0 0 300 140" aria-hidden="true" focusable="false"><defs>
<linearGradient id="oc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBF5FB"/><stop offset=".55" stop-color="#E2D2F0"/><stop offset="1" stop-color="#B49AD2"/></linearGradient>
<filter id="ocf" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="3"/></filter>
<radialGradient id="ocg" cx="150" cy="80" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#F8CADA" stop-opacity=".35"/><stop offset="1" stop-color="#F8CADA" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="150" cy="82" rx="150" ry="60" fill="url(#ocg)"/>
<g fill="url(#oc)" filter="url(#ocf)"><circle cx="62" cy="84" r="34"/><circle cx="108" cy="66" r="44"/><circle cx="162" cy="58" r="50"/><circle cx="214" cy="70" r="40"/><circle cx="250" cy="88" r="28"/><ellipse cx="155" cy="98" rx="120" ry="24"/></g></svg>`;

const sparkle = `<svg viewBox="-12 -12 24 24" aria-hidden="true" focusable="false"><path d="M0 -11 Q1.4 -1.4 11 0 Q1.4 1.4 0 11 Q-1.4 1.4 -11 0 Q-1.4 -1.4 0 -11Z" fill="#FEF6D8"/></svg>`;
const line = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const ICON = {
  heart: line('<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>'),
  offline: line('<path d="M2.5 8.8a15 15 0 0 1 4-2.5M21.5 8.8A15 15 0 0 0 10.6 5.1M5.3 12.5a10 10 0 0 1 4.6-2.4M18.7 12.5a10 10 0 0 0-1.9-1.3M8.6 16a5 5 0 0 1 6.8 0M12 19.6h.01M3.5 3.5l17 17"/>'),
  shield: line('<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>'),
  lock: line('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  moon: line('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  music: line('<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  down: line('<path d="M6 9l6 6 6-6"/>'),
  right: line('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  play: line('<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none"/>'),
  star: line('<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7-5.1-2.8-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"/>'),
};

// ---------- texts ----------
const T = {
  pl: {
    lang: 'pl', locale: 'pl_PL', other: 'en',
    title: 'Dobranoc, zwierzątka · spokojny wieczór z Pastelkami',
    desc: 'Spokojny rytuał przed snem dla dzieci od 2 do 6 lat. Pan Sowa prosi o pomoc w usypianiu zwierzątek. Nowa aplikacja Pastelek, w przygotowaniu.',
    skip: 'Przejdź do treści', home: 'Strona główna',
    kicker: 'Pastelki · w przygotowaniu',
    h1a: 'Dobranoc,', h1b: 'zwierzątka',
    lead: 'Spokojny wieczór dla dzieci od 2 do 6 lat. Pan Sowa prosi o pomoc: trzeba położyć zwierzątka spać. Na koniec nad łąką otwiera się magiczne niebo i gra kołysanka.',
    cta1: 'Jak mija wieczór', cta2: 'Nowości na pastelki.club',
    bubble: 'Pomożesz mi położyć zwierzątka spać?',
    cue: 'Przewijaj powoli. Robi się ciemniej.',
    eveK: 'Wieczór', eveH: 'Kilka spokojnych minut przed snem',
    eveP: 'Wieczór trwa około 6–10 minut. Rodzic wybiera, czy krótszy, czy dłuższy. Ma początek, środek i koniec, jak dobra bajka na dobranoc.',
    steps: [
      ['Zachód słońca', 'Pan Sowa budzi się w dziupli', 'Słońce chowa się za wzgórze. Sowa przeciąga skrzydła i prosi dziecko o pomoc.'],
      ['Zmierzch', 'Zwierzątka idą spać', 'Owca Edyta wybiera kocyk, kotek szuka swojego miejsca, miś zapala gwiazdki. Każde zwierzątko mówi, jak śpi naprawdę.'],
      ['Wieczór', 'Owieczki przez płotek', 'Liczymy razem z Edytą. Każda owieczka skacze trochę wolniej, a my liczymy coraz ciszej.'],
      ['Noc', 'Niebo pełne gwiazd', 'Nad łąką otwiera się niebo: mgławice, zorza, spadające gwiazdy i śpiący księżyc. Każdej nocy trochę inne. Gra cicha kołysanka.'],
      ['Dobranoc', 'Wszyscy już śpią', 'Aplikacja też zasypia. Nie pyta „jeszcze raz?”. Wieczór po prostu się kończy.'],
    ],
    gamesK: 'Zabawy', gamesH: 'Łagodne zabawy, bez pośpiechu',
    gamesP: 'Wszystko da się zrobić jednym palcem i bez czytania. Nie ma punktów, liczników czasu ani złych odpowiedzi.', swipe: 'Przesuń w bok, żeby zobaczyć więcej',
    games: [
      ['2-kocyk', 'Otulanie kocykiem', 'Różowy, niebieski czy żółty? Edyta nazywa kolor i zasypia pod kocykiem.', 'Owca Edyta i różowy kocyk'],
      ['sheep-fence', 'Liczenie owieczek', 'Owieczki przeskakują płotek jedna po drugiej. Coraz wolniej.', 'Owieczki skaczą przez płotek na wieczornej łące'],
      ['mechanic-hide', 'Kto się schował?', 'Spod kocyka wystają uszka. Czyje to uszka?', 'Kotek i zagadka: kto schował się pod kocykiem'],
      ['mechanic-sequence', 'Co było najpierw?', 'Jajko, pisklę, kurka. Małe zagadki o tym, jak żyją i śpią zwierzęta.', 'Kurka i zagadka o kolejności: jajko, pisklę'],
      ['goodnight-sky', 'Magiczne niebo', 'Na koniec wieczoru: mgławice, gwiazdy i śpiący księżyc nad chmurami.', 'Nocne niebo z mgławicą i śpiącym księżycem'],
    ],
    shots: 'Zrzuty z wersji w przygotowaniu (po polsku). Wygląd może się jeszcze zmienić.',
    learnK: 'Nauka po cichu', learnH: 'Czego dziecko się dowie',
    learnP: 'To nie jest quiz. Nauka dzieje się przy okazji, w rytmie wieczoru.',
    learn: [
      ['Kolory i liczenie', 'Kocyki w różnych kolorach, owieczki i gwiazdki do policzenia.'],
      ['Jak śpią zwierzęta', 'Prawdziwe fakty prostymi słowami: owce śpią blisko siebie, bo tak jest cieplej. Niedźwiedzie przesypiają zimę w gawrze.'],
      ['Dzień, noc i pory roku', 'Sowy w nocy czuwają, a jeże śpią aż do wiosny.'],
      ['Pamięć i spostrzegawczość', 'Kto się schował? Co było najpierw? Krótkie zagadki bez pośpiechu.'],
      ['Stały rytuał', 'Ten sam spokojny rytm co wieczór pomaga wyciszyć się przed snem.'],
    ],
    quote: 'Owce śpią blisko siebie. Tak jest im cieplej.',
    quoteWho: 'Pan Sowa, jeden z faktów na dobranoc',
    parK: 'Dla rodziców', parH: 'Spokojnie i uczciwie',
    parP: 'Robimy tę aplikację tak, jak sami chcielibyśmy ją dać własnym dzieciom.',
    feats: [
      ['heart', 'Będzie darmowa', 'Aplikacja będzie darmowa: bez reklam i bez zakupów w aplikacji.'],
      ['offline', 'Działa offline', 'Do wieczoru nie potrzeba internetu. Nie ma kont ani logowania.'],
      ['shield', 'Nic nie zbiera', 'Bez analityki i śledzenia. Ustawienia zostają na urządzeniu.'],
      ['lock', 'Bramka rodzica', 'Ustawienia są za bramką: przytrzymaj przycisk i odpowiedz na pytanie. Aplikacja nie ma linków prowadzących na zewnątrz.'],
      ['moon', 'Spokojny koniec', 'Wieczór kończy się sam. Bez serii, nagród, „wróć jutro” i „jeszcze jednej rundy”.'],
      ['music', 'Ciche światło i dźwięk', 'Pastelowe kolory, przygaszone niebo, cicha muzyka. Nic nie miga.'],
    ],
    parNote: 'Na razie Pan Sowa i zwierzątka mówią w dymkach z tekstem: najlepiej czytać je dziecku na głos. Przy tworzeniu pomaga AI, a każdą rzecz sprawdza i zatwierdza człowiek. Kod aplikacji jest otwarty (licencja MIT):',
    stK: 'Status', stH: 'W przygotowaniu',
    stP: 'Pan Sowa jeszcze ćwiczy kołysanki. Nie podajemy daty premiery. Gdy aplikacja będzie gotowa, napiszemy o tym na pastelki.club.',
    stNews: 'Śledź nowości na pastelki.club', stYt: 'Kanał @pastelki-maluchy', stApps: 'Inne aplikacje Pastelek',
    stSmall: 'Nie zbieramy adresów e-mail. Ta strona niczego nie zapisuje.',
    night: 'Dobranoc.', nightSub: 'Kolorowych snów.',
    footer: '© 2026 tobob · Pastelki', privacy: 'Prywatność', code: 'Kod aplikacji', siteCode: 'Kod strony',
    news: 'https://pastelki.club/pl/nowosci', apps: 'https://pastelki.club/pl/apps', club: 'https://pastelki.club/pl',
    langName: 'Polski',
    pTitle: 'Polityka prywatności', pDesc: 'Aplikacja Dobranoc, zwierzątka nie zbiera, nie wysyła i nie udostępnia żadnych danych. Działa całkowicie offline. Ta strona też niczego nie zbiera.',
    pUpdated: 'Ostatnia aktualizacja',
    pApp: 'Aplikacja Dobranoc, zwierzątka',
    privacyApp: [
      [null, 'Dobranoc, zwierzątka to spokojna aplikacja na dobranoc dla małych dzieci, którą tworzy tobob („my”). Ta polityka opisuje, jak aplikacja obchodzi się z informacjami.'],
      [null, '<strong>W skrócie:</strong> aplikacja nie zbiera, nie wysyła i nie udostępnia żadnych danych osobowych. Działa całkowicie offline.'],
      ['Co zbieramy', 'Nic. Aplikacja nie ma kont ani logowania, reklam, analityki, śledzenia, raportowania awarii ani zewnętrznych bibliotek, które zbierają dane. Nie łączy się z internetem, więc nigdy nie dostajemy żadnych informacji o Tobie, Twoim dziecku ani Twoim urządzeniu.'],
      ['Co zostaje na urządzeniu', 'Żeby wieczory były urozmaicone, aplikacja zapisuje niewiele danych <strong>tylko na Twoim urządzeniu</strong>: ustawienia ze strefy dorosłych (długość wieczoru, język, muzyka i odgłosy, ruch przy przechylaniu, oszczędny tryb), które zwierzątka dziecko już spotkało, ostatnią krainę i ostatnie zakończenie oraz fakty z dzisiejszego wieczoru (do „Czego dziś się dowiedzieliśmy”). Nie mamy do nich dostępu. „Zacznij od nowa” w strefie dorosłych kasuje spotkane zwierzątka i dzisiejsze fakty, a usunięcie aplikacji kasuje wszystko. Jeśli korzystasz z kopii zapasowej urządzenia (np. iCloud albo Google), tą kopią zarządza Apple albo Google na Twoim koncie, według swoich zasad prywatności.'],
      ['Czujnik ruchu', 'Ustawienie „Ruch przy przechylaniu” lekko przesuwa niebo, gdy przechylasz urządzenie. Aplikacja czyta wtedy czujnik ruchu na bieżąco, tylko gdy jest otwarta, i niczego z niego nie zapisuje. To ustawienie można wyłączyć; przy systemowym „Ogranicz ruch” jest zawsze wyłączone.'],
      ['Uprawnienia', 'Aplikacja nie prosi o dostęp do mikrofonu, aparatu, zdjęć, kontaktów ani lokalizacji i nie wysyła powiadomień. Dźwięk wycisza przełącznik wyciszenia i nie gra w tle.'],
      ['Dzieci', 'Aplikacja jest przeznaczona dla dzieci w wieku 2–6 lat. Ponieważ nie zbiera żadnych danych osobowych, nie potrzebuje i nie prosi o dane dziecka ani rodzica. Ustawienia i wszystkie informacje dla dorosłych są za bramką rodzicielską. Aplikacja nie ma żadnych linków prowadzących poza nią. Stosujemy się do wymagań COPPA, RODO (także art. 8) i brytyjskiego Age Appropriate Design Code.'],
      ['Firmy trzecie', 'Nie udostępniamy danych nikomu, bo ich nie mamy. Aplikację pobiera się z App Store albo Google Play; informacjami o pobraniu zarządzają Apple i Google według swoich zasad. Obrazki pochodzą z biblioteki Pastelki (pastelki.club) i są wbudowane w aplikację, więc podczas zabawy nic nie jest stamtąd pobierane.'],
      ['Twoje prawa i usuwanie danych', 'Nie przechowujemy żadnych danych o Tobie, więc po naszej stronie nie ma czego udostępnić, poprawić ani usunąć. Dane zapisane na urządzeniu usuniesz przyciskiem „Zacznij od nowa” albo usuwając aplikację.'],
      ['Zmiany', 'Jeśli aplikacja kiedyś zmieni sposób obchodzenia się z informacjami, zaktualizujemy tę stronę i datę powyżej przed wydaniem takiej wersji.'],
      ['Kontakt', 'tobob: <a href="https://github.com/tobob/dobranoc/issues">github.com/tobob/dobranoc/issues</a>.'],
    ],
    pSite: 'Ta strona',
    privacyBody: [
      [null, 'Ta strona przedstawia aplikację Dobranoc, zwierzątka. W skrócie: strona niczego nie zbiera.'],
      ['Co zbieramy', 'Nic. Strona nie używa ciasteczek, analityki, śledzenia, formularzy ani zapisu w przeglądarce. Nie zbieramy adresów e-mail. Wszystkie pliki, także czcionka Nunito, leżą na tej stronie, więc przeglądarka nie łączy się z innymi serwisami.'],
      ['Hosting', 'Stronę udostępnia GitHub Pages. GitHub może technicznie zapisywać adres IP odwiedzających w logach serwera, według <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement">polityki prywatności GitHub</a>. My tych logów nie dostajemy.'],
      ['Linki', 'Linki do pastelki.club i do kanału YouTube @pastelki-maluchy otwierają inne strony. Obowiązują tam ich własne zasady prywatności.'],
      ['Kontakt', 'Pytania i uwagi: <a href="https://github.com/tobob/dobranoc-site/issues">github.com/tobob/dobranoc-site/issues</a>.'],
    ],
    back: 'Wróć do strony głównej',
  },
  en: {
    lang: 'en', locale: 'en_US', other: 'pl',
    title: 'Dobranoc, zwierzątka (Goodnight, little animals) · a calm evening with Pastelki',
    desc: 'A calm bedtime ritual for children aged 2 to 6. Mr Owl asks for help putting the animals to sleep. A new Pastelki app, in development.',
    skip: 'Skip to content', home: 'Home',
    kicker: 'Pastelki · in development',
    h1a: 'Goodnight,', h1b: 'little animals',
    lead: 'A calm evening for children aged 2 to 6. Mr Owl needs a hand: the animals have to go to sleep. At the end a magical night sky opens over the meadow and a lullaby plays.',
    cta1: 'How the evening goes', cta2: 'News on pastelki.club',
    bubble: 'Will you help me put the animals to sleep?',
    cue: 'Scroll slowly. It is getting dark.',
    eveK: 'The evening', eveH: 'A few calm minutes before sleep',
    eveP: 'An evening takes about 6–10 minutes. A grown-up picks a shorter or a longer one. It has a beginning, a middle and an end, like a good bedtime story.',
    steps: [
      ['Sunset', 'Mr Owl wakes up in his tree', 'The sun slips behind the hill. Mr Owl stretches his wings and asks the child for help.'],
      ['Dusk', 'The animals get ready for bed', 'Edyta the sheep picks a blanket, the kitten finds its spot, the bear lights up the stars. Each animal tells how it really sleeps.'],
      ['Evening', 'Sheep over the fence', 'We count with Edyta. Each sheep jumps a little slower, and we count more and more quietly.'],
      ['Night', 'A sky full of stars', 'A sky opens over the meadow: nebulae, an aurora, falling stars and the sleepy moon. A little different every night. A soft lullaby plays.'],
      ['Goodnight', 'Everyone is asleep', 'The app falls asleep too. It never asks “one more?”. The evening simply ends.'],
    ],
    gamesK: 'Games', gamesH: 'Gentle games, no hurry',
    gamesP: 'Everything works with one finger and without reading. No points, no timers, no wrong answers.', swipe: 'Swipe sideways to see more',
    games: [
      ['2-kocyk', 'Tucking in', 'Pink, blue or yellow? Edyta names the colour and falls asleep under her blanket.', 'Edyta the sheep and a pink blanket'],
      ['sheep-fence', 'Counting sheep', 'The sheep jump over the fence one by one. Slower and slower.', 'Sheep jumping over a fence on an evening meadow'],
      ['mechanic-hide', 'Who is hiding?', 'Two little ears peek out from under a blanket. Whose ears are they?', 'A kitten and a riddle: who is hiding under the blanket'],
      ['mechanic-sequence', 'What came first?', 'Egg, chick, hen. Little puzzles about how animals live and sleep.', 'A hen and an order puzzle: egg, chick'],
      ['goodnight-sky', 'The magical sky', 'At the end of the evening: nebulae, stars and the sleepy moon above the clouds.', 'Night sky with a nebula and the sleepy moon'],
    ],
    shots: 'Screenshots from the version in development (in Polish). The look may still change.',
    learnK: 'Quiet learning', learnH: 'What your child picks up',
    learnP: 'It is not a quiz. Learning happens along the way, at the pace of the evening.',
    learn: [
      ['Colours and counting', 'Blankets in different colours, sheep and stars to count.'],
      ['How animals sleep', 'True facts in simple words: sheep sleep close together because it is warmer. Bears sleep through the winter in a den.'],
      ['Day, night and seasons', 'Owls stay awake at night, and hedgehogs sleep until spring.'],
      ['Memory and attention', 'Who is hiding? What came first? Short riddles, no rush.'],
      ['A steady ritual', 'The same calm rhythm every evening helps to wind down before sleep.'],
    ],
    quote: 'Sheep sleep close together. It keeps them warm.',
    quoteWho: 'Mr Owl, one of the bedtime facts',
    parK: 'For grown-ups', parH: 'Calm and honest',
    parP: 'We are making this app the way we would want it for our own children.',
    feats: [
      ['heart', 'It will be free', 'The app will be free: no ads and no in-app purchases.'],
      ['offline', 'Works offline', 'The evening needs no internet. There are no accounts and no sign-in.'],
      ['shield', 'Collects nothing', 'No analytics and no tracking. Settings stay on the device.'],
      ['lock', 'Parental gate', 'Settings sit behind a gate: hold a button and answer a question. The app has no links that lead out of it.'],
      ['moon', 'A calm ending', 'The evening ends by itself. No streaks, no rewards, no “come back tomorrow” and no “one more round”.'],
      ['music', 'Soft light and sound', 'Pastel colours, a dimmed sky, quiet music. Nothing flashes.'],
    ],
    parNote: 'For now Mr Owl and the animals speak in speech bubbles: they are best read aloud to your child. AI helps us make things, and a person checks and approves every piece. The app’s code is open source (MIT licence):',
    stK: 'Status', stH: 'In development',
    stP: 'Mr Owl is still practising his lullabies. We are not giving a release date. When the app is ready, we will say so on pastelki.club.',
    stNews: 'Follow the news on pastelki.club', stYt: 'YouTube: @pastelki-maluchy', stApps: 'Other Pastelki apps',
    stSmall: 'We do not collect email addresses. This site stores nothing.',
    night: 'Goodnight.', nightSub: 'Sweet, colourful dreams.',
    footer: '© 2026 tobob · Pastelki', privacy: 'Privacy', code: 'App source code', siteCode: 'Site source code',
    news: 'https://pastelki.club/en/nowosci', apps: 'https://pastelki.club/en/apps', club: 'https://pastelki.club/en',
    langName: 'English',
    pTitle: 'Privacy policy', pDesc: 'The Dobranoc, zwierzątka app does not collect, send or share any data. It works completely offline. This site collects nothing either.',
    pUpdated: 'Last updated',
    pApp: 'The Dobranoc, zwierzątka app',
    privacyApp: [
      [null, 'Dobranoc, zwierzątka (Goodnight, little animals) is a calm bedtime app for young children, made by tobob (“we”). This policy explains how the app handles information.'],
      [null, '<strong>Short version:</strong> the app does not collect, send or share any personal data. It works completely offline.'],
      ['What we collect', 'Nothing. The app has no accounts or sign-in, no advertising, no analytics, no tracking, no crash reporting and no third-party libraries that collect data. It makes no internet connections, so we never receive any information about you, your child or your device.'],
      ['What stays on the device', 'To keep the evenings varied, the app saves a small amount of data <strong>only on your device</strong>: the settings from the grown-ups’ area (evening length, language, music and sound effects, move with tilt, low-power mode), which animals your child has met, the last land and the last ending, and tonight’s facts (for “What we learned tonight”). We can’t access it. “Start over” in the grown-ups’ area clears the animals met and tonight’s facts, and deleting the app deletes everything. If you use your device’s own backup (for example iCloud or Google backup), that copy is managed by Apple or Google under your account and their privacy policies.'],
      ['Motion sensor', 'The “Move with tilt” setting shifts the sky slightly when you tilt the device. While the app is open, it reads the motion sensor in real time and stores nothing from it. You can switch it off, and it is always off with the system’s Reduce Motion setting.'],
      ['Permissions', 'The app doesn’t ask for access to your microphone, camera, photos, contacts or location, and doesn’t send notifications. Its sound follows the silent switch and never plays in the background.'],
      ['Children', 'The app is designed for children aged 2–6. Because it collects no personal information, it doesn’t need, and doesn’t ask for, a child’s or parent’s personal details. The settings and all information for adults are behind a parental gate. The app has no links that lead out of it. We follow the requirements of the Children’s Online Privacy Protection Act (COPPA), the GDPR (including Article 8) and the UK Age Appropriate Design Code.'],
      ['Third parties', 'We don’t share data with anyone, because we don’t have any. The app is downloaded through the App Store or Google Play; Apple and Google handle download information under their own privacy policies. The pictures come from the Pastelki library (pastelki.club) and are built into the app, so nothing is downloaded from there while your child plays.'],
      ['Your rights and deletion', 'As we hold no data about you, there is nothing to access, correct or delete on our side. To remove the data stored on your device, use “Start over” or delete the app.'],
      ['Changes', 'If the app ever changes how it handles information, we’ll update this page and the date above before releasing that version.'],
      ['Contact', 'tobob: <a href="https://github.com/tobob/dobranoc/issues">github.com/tobob/dobranoc/issues</a>.'],
    ],
    pSite: 'This site',
    privacyBody: [
      [null, 'This site presents the Dobranoc, zwierzątka (Goodnight, little animals) app. In short: this site collects nothing.'],
      ['What we collect', 'Nothing. The site uses no cookies, analytics, tracking, forms or browser storage. We do not collect email addresses. Every file, including the Nunito font, is served from this site, so your browser does not contact other services.'],
      ['Hosting', 'The site is hosted on GitHub Pages. GitHub may technically log visitors’ IP addresses in server logs, under the <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement">GitHub Privacy Statement</a>. We do not receive those logs.'],
      ['Links', 'Links to pastelki.club and to the YouTube channel @pastelki-maluchy open other sites. Their own privacy rules apply there.'],
      ['Contact', 'Questions and feedback: <a href="https://github.com/tobob/dobranoc-site/issues">github.com/tobob/dobranoc-site/issues</a>.'],
    ],
    back: 'Back to the home page',
  },
};

const YT = 'https://www.youtube.com/@pastelki-maluchy';
const APP_REPO = 'https://github.com/tobob/dobranoc';
const SITE_REPO = 'https://github.com/tobob/dobranoc-site';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// page paths: pl at /, en at /en/
const url = (lang, page) => SITE + (lang === 'en' ? 'en/' : '') + (page === 'privacy' ? 'privacy/' : '');
const rel = (lang, page) => (lang === 'en' ? '../' : '') + (page === 'privacy' ? '../' : '') || './';

function head(c, page, base) {
  const title = page === 'privacy' ? `${c.pTitle} · Dobranoc, zwierzątka` : c.title;
  const desc = page === 'privacy' ? c.pDesc : c.desc;
  return `<!doctype html>
<html lang="${c.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#4F3E66">
<meta name="color-scheme" content="dark">
<link rel="canonical" href="${url(c.lang, page)}">
<link rel="alternate" hreflang="pl" href="${url('pl', page)}">
<link rel="alternate" hreflang="en" href="${url('en', page)}">
<link rel="alternate" hreflang="x-default" href="${url('pl', page)}">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${base}favicon.png" sizes="48x48" type="image/png">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Pastelki">
<meta property="og:locale" content="${c.locale}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url(c.lang, page)}">
<meta property="og:image" content="${SITE}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="${base}assets/fonts/nunito-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/site.css">
</head>`;
}

function topbar(c, page, base) {
  const other = c.other;
  const link = (l) => (l === c.lang ? `${base}${l === 'en' ? 'en/' : ''}${page === 'privacy' ? 'privacy/' : ''}` : `${base}${l === 'en' ? 'en/' : ''}${page === 'privacy' ? 'privacy/' : ''}`);
  const name = 'Dobranoc, zwierzątka';
  return `<header class="top"><div class="wrap">
<a class="brand" href="${base}${c.lang === 'en' ? 'en/' : ''}" aria-label="${esc(name)}: ${c.home}">${brandMoon}<span>${name}<small>Pastelki</small></span></a>
<nav class="lang" aria-label="${c.lang === 'pl' ? 'Język' : 'Language'}">${['pl', 'en'].map((l) => `<a href="${link(l)}" hreflang="${l}" lang="${l}"${l === c.lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('')}</nav>
</div></header>`;
}

function footer(c, base) {
  return `<footer><div class="wrap"><span>${c.footer}</span><a href="${base}${c.lang === 'en' ? 'en/' : ''}privacy/">${c.privacy}</a><a href="${c.club}">pastelki.club</a><a href="${YT}">YouTube</a><a href="${APP_REPO}">${c.code}</a><a href="${SITE_REPO}">${c.siteCode}</a></div></footer>`;
}

function phone(base, g) {
  const [slug, , , alt] = g;
  if (slug === 'sheep-fence') {
    return `<div class="phone"><video data-auto muted loop playsinline preload="none" poster="${base}assets/img/ending-sheep.webp" width="400" height="800" aria-label="${esc(alt)}"><source src="${base}assets/img/sheep-fence.mp4" type="video/mp4"></video></div>`;
  }
  return `<div class="phone"><picture><source srcset="${base}assets/img/${slug}.webp" type="image/webp"><img src="${base}assets/img/${slug}.jpg" alt="${esc(alt)}" width="480" height="880" loading="lazy" decoding="async"></picture></div>`;
}

function home(c) {
  const base = rel(c.lang, 'home');
  const steps = c.steps.map(([time, h, p]) => `<li class="step"><span class="node">${sparkle}</span><div class="card panel"><span class="time">${time}</span><h3>${h}</h3><p>${p}</p></div></li>`).join('\n');
  const games = c.games.map((g) => `<li class="rv">${phone(base, g)}<div class="cap"><h3>${g[1]}</h3><p>${g[2]}</p></div></li>`).join('\n');
  const learn = c.learn.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('');
  const feats = c.feats.map(([ic, h, p]) => `<div class="feat panel rv"><div class="ic">${ICON[ic]}</div><h3>${h}</h3><p>${p}</p></div>`).join('\n');
  return `${head(c, 'home', base)}
<body>
<a class="skip" href="#main">${c.skip}</a>
<canvas id="sky" aria-hidden="true"></canvas>
<div class="stars-css" aria-hidden="true"></div>
<div class="moon" aria-hidden="true">${moon('m')}</div>
<div class="page">
${topbar(c, 'home', base)}
<main id="main">
<section class="hero">
  <div class="wrap hero-in">
    <div>
      <p class="kicker"><span class="pill"><span class="dot"></span>${c.kicker}</span></p>
      <h1>${c.h1a} <span class="soft">${c.h1b}</span></h1>
      <p class="lead">${c.lead}</p>
      <div class="ctas">
        <a class="btn btn-main" href="#wieczor">${c.cta1} ${ICON.down}</a>
        <a class="btn btn-ghost" href="${c.news}">${c.cta2} ${ICON.right}</a>
      </div>
    </div>
    <div class="owl-spot" aria-hidden="true">
      <p class="bubble">${c.bubble}</p>
      ${owl}
      ${owlCloud}
    </div>
  </div>
  <div class="clouds" aria-hidden="true">${clouds('h', 3)}</div>
  <a class="cue" href="#wieczor">${c.cue}${ICON.down}</a>
</section>

<section class="band" id="wieczor" aria-labelledby="eve-h">
  <div class="wrap">
    <div class="head rv"><p class="kicker">${c.eveK}</p><h2 id="eve-h">${c.eveH}</h2><p>${c.eveP}</p></div>
    <ol class="steps">
${steps}
    </ol>
  </div>
</section>

<section class="band" id="zabawy" aria-labelledby="games-h">
  <div class="wrap">
    <div class="head rv"><p class="kicker">${c.gamesK}</p><h2 id="games-h">${c.gamesH}</h2><p>${c.gamesP}</p></div>
    <p class="swipe" aria-hidden="true">${c.swipe} ${ICON.right}</p>
    <ul class="phones">
${games}
    </ul>
    <p class="note scrim">${c.shots}</p>
  </div>
</section>

<section class="band" id="nauka" aria-labelledby="learn-h">
  <div class="wrap">
    <div class="head rv"><p class="kicker">${c.learnK}</p><h2 id="learn-h">${c.learnH}</h2><p>${c.learnP}</p></div>
    <div class="learn">
      <ul class="panel rv">${learn}</ul>
      <figure class="panel quote rv" style="margin:0"><blockquote style="margin:0"><p>„${c.quote}”</p></blockquote><figcaption class="who"><svg viewBox="0 0 100 100" aria-hidden="true">${owl.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>${c.quoteWho}</figcaption></figure>
    </div>
  </div>
</section>

<section class="band" id="rodzice" aria-labelledby="par-h">
  <div class="wrap">
    <div class="head rv"><p class="kicker">${c.parK}</p><h2 id="par-h">${c.parH}</h2><p>${c.parP}</p></div>
    <div class="grid">
${feats}
    </div>
    <p class="note">${c.parNote} <a href="${APP_REPO}">github.com/tobob/dobranoc</a>.</p>
  </div>
</section>

<section class="band" id="status" aria-labelledby="st-h">
  <div class="wrap">
    <div class="panel status rv">
      <p class="kicker"><span class="pill"><span class="dot"></span>${c.stK}</span></p>
      <h2 id="st-h">${c.stH}</h2>
      <p>${c.stP}</p>
      <div class="ctas">
        <a class="btn btn-main" href="${c.news}">${c.stNews} ${ICON.right}</a>
        <a class="btn btn-ghost" href="${YT}">${ICON.play} ${c.stYt}</a>
        <a class="btn btn-ghost" href="${c.apps}">${c.stApps}</a>
      </div>
      <p class="small">${c.stSmall}</p>
    </div>
  </div>
  <div class="goodnight" aria-hidden="true">
    <div class="gmoon">${moon('g')}</div>
    <p class="word">${c.night}</p>
    <p class="sub">${c.nightSub}</p>
    <div class="clouds">${clouds('g', 29)}</div>
  </div>
</section>
</main>
${footer(c, base)}
</div>
<script src="${base}assets/site.js" defer></script>
<script src="${base}assets/sky.js" defer></script>
</body>
</html>
`;
}

function privacy(c) {
  const base = rel(c.lang, 'privacy');
  const list = (rows) => rows.map(([h, p]) => (h ? `<h3>${h}</h3>` : '') + `<p>${p}</p>`).join('\n');
  // the app's policy first (the App Store / Google Play privacy policy URL points here), then this site's
  const body = `<h2 id="app">${c.pApp}</h2>\n${list(c.privacyApp)}\n</div>\n<div class="panel">\n<h2 id="site">${c.pSite}</h2>\n${list(c.privacyBody)}`;
  return `${head(c, 'privacy', base)}
<body>
<a class="skip" href="#main">${c.skip}</a>
<canvas id="sky" aria-hidden="true"></canvas>
<div class="stars-css" aria-hidden="true"></div>
<div class="page">
${topbar(c, 'privacy', base)}
<main id="main" class="doc"><div class="wrap">
<h1>${c.pTitle}</h1>
<p class="updated">${c.pUpdated}: ${UPDATED[c.lang]}</p>
<div class="panel">
${body}
</div>
<p class="note"><a href="${base}${c.lang === 'en' ? 'en/' : ''}">${c.back}</a></p>
</div></main>
${footer(c, base)}
</div>
<script src="${base}assets/sky.js" defer></script>
</body>
</html>
`;
}

function out(path, html) {
  const p = join(ROOT, path);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, html);
  console.log('wrote', path);
}
out('index.html', home(T.pl));
out('en/index.html', home(T.en));
out('privacy/index.html', privacy(T.pl));
out('en/privacy/index.html', privacy(T.en));
out('favicon.svg', brandMoon.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
out('404.html', `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dobranoc, zwierzątka</title><meta http-equiv="refresh" content="0;url=/dobranoc-site/"><link rel="canonical" href="${SITE}"></head><body><p><a href="${SITE}">Dobranoc, zwierzątka</a></p></body></html>\n`);
