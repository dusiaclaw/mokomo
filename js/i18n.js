// Languages. The English text itself is the key; {0}, {1} are filled in. tests/texts.test.mjs checks that nothing is missing.
export const LANGS = { en: 'English', pl: 'Polski' };
let lang = 'en';
export const getLang = () => lang;
export function setLang(l) { lang = Object.hasOwn(LANGS, l) ? l : 'en'; if (typeof document !== 'undefined') document.documentElement.lang = lang; }
export function t(text, ...fill) {
  const s = lang === 'pl' && Object.hasOwn(PL, text) ? PL[text] : text;
  return s.replace(/\{(\d)\}/g, (_, i) => fill[i]);
}

export const PL = {
  // Menus
  'Mokopedia': 'Mokopedia', 'Library': 'Biblioteka', 'Training': 'Trening', 'Lobby': 'Lobby', 'Screens': 'Ekrany', 'Language': 'Język', 'Bench': 'Drużyna', 'Fighter': 'Zawodnik',
  '{0}: tap to see it move': '{0}: dotknij, aby się poruszył',
  'No strong or weak side against any type': 'Bez mocnej i słabej strony wobec innych typów',
  'Strong against {0} and weak against {1}': 'Silny przeciw {0}, słaby przeciw {1}',
  'The pale part is a natural gift ({0}) on top of your 100 points.': 'Jasna część to wrodzony dar ({0}), dodawany do Twoich 100 punktów.',
  'Your fighter': 'Twój zawodnik', 'Choose {0}': 'Wybierz: {0}', 'Train {0}': 'Trenuj: {0}',
  'Power': 'Moc', 'Heals': 'Leczy', 'Hits': 'Trafia', 'Left': 'Zostało', 'Uses': 'Użycia', '{0} uses': 'użycia: {0}',
  // Library
  'Creator {0}': 'Twórca {0}', 'Created by {0}': 'Autor: {0}', 'Show {0} in the Mokopedia': 'Pokaż w Mokopedii: {0}',
  'Choose': 'Wybierz', 'On the bench ✓': 'W drużynie ✓', 'Add to bench': 'Do drużyny', 'Pick Moki from any box. Your bench: {0} of {1}.': 'Wybieraj Moki z każdego pudełka. Twoja drużyna: {0} z {1}.',
  'Boxes': 'Pudełka', 'All boxes': 'Wszystkie', 'Box: {0}': 'Pudełko: {0}', 'This box is still empty. Draw a Mok to fill it!': 'To pudełko jest jeszcze puste. Narysuj Moka, aby je zapełnić!',
  // Training
  'Skills': 'Umiejętności', 'Attacks': 'Ataki', '{0} left': 'zostało {0}', '{0} points': '{0} pkt', 'Heals %': 'Leczy %', 'Hits %': 'Trafia %',
  'Less {0}': 'Mniej: {0}', 'More {0}': 'Więcej: {0}', '{0} of {1} upgrades': 'Ulepszenia: {0} z {1}', '(+{0} natural gift)': '(+{0} wrodzony dar)', 'Remove': 'Usuń',
  'Add up to {0} more. Each upgrade costs {1} points.': 'Możesz dodać jeszcze {0}. Każde ulepszenie kosztuje {1} pkt.',
  'Four moves is the limit. Remove one to swap it. Each upgrade costs {0} points.': 'Limit to cztery ataki. Usuń jeden, aby go wymienić. Każde ulepszenie kosztuje {0} pkt.',
  'Use suggested setup': 'Użyj polecanego zestawu',
  // Lobby
  'Player': 'Gracz', 'Guest': 'Gość', 'Computer': 'Komputer', 'Your room': 'Twój pokój', 'Tell the other player this code': 'Podaj ten kod drugiemu graczowi', 'Share link': 'Udostępnij link',
  'The battle starts by itself when they join. Keep this screen open.': 'Walka zacznie się sama, gdy drugi gracz dołączy. Nie zamykaj tego ekranu.',
  'Opening a room…': 'Otwieranie pokoju…', 'Close room': 'Zamknij pokój', 'Joining {0}…': 'Dołączanie do {0}…', 'This usually takes a few seconds.': 'To zwykle trwa kilka sekund.', 'Cancel': 'Anuluj',
  'Connected!': 'Połączono!', 'Entering the arena…': 'Wchodzicie na arenę…', 'Play together': 'Graj we dwoje', 'Host a game': 'Załóż grę', 'CODE': 'KOD', 'Room code': 'Kod pokoju', 'Join': 'Dołącz',
  'Play alone': 'Graj samodzielnie', 'Practise against the computer with a random Mok.': 'Poćwicz z komputerem, który wylosuje swojego Moka.', 'Start practice battle': 'Zacznij walkę treningową',
  'Arena': 'Arena', 'The host’s arena is used.': 'Obowiązuje arena gracza, który założył grę.', 'Change fighter': 'Zmień zawodnika', 'Your name': 'Twoje imię',
  'Battle me in Mokomo! Room {0}': 'Zagraj ze mną w Mokomo! Pokój {0}', 'Link copied': 'Link skopiowany', 'Tap Join to enter the room': 'Dotknij „Dołącz”, aby wejść do pokoju',
  'A room code has 4 characters.': 'Kod pokoju ma 4 znaki.',
  'The two devices have different versions of Mokomo. Reload the page on both.': 'Na urządzeniach są różne wersje Mokomo. Odświeżcie stronę na obu.',
  'That room is already full.': 'Ten pokój jest już pełny.', 'The connection was lost. Open or join a room again.': 'Połączenie zostało przerwane. Załóż pokój albo dołącz ponownie.',
  'Room not found. Check the code.': 'Nie ma takiego pokoju. Sprawdź kod.', 'Can’t reach the matchmaking server. Check your internet and try again.': 'Brak połączenia z serwerem gry. Sprawdź internet i spróbuj ponownie.',
  'This browser can’t do live connections.': 'Ta przeglądarka nie obsługuje gry online.', 'Matchmaking library missing.': 'Nie udało się wczytać modułu gry online.', 'No answer from that room. Are both phones online?': 'Pokój nie odpowiada. Czy oba telefony mają internet?',
  'The other player': 'Drugi gracz',
  // Battle
  'Battle': 'Walka', 'Sound': 'Dźwięk', 'Leave': 'Wyjdź', 'Fight!': 'Walka!', 'All moves are used up': 'Wszystkie ataki zużyte', 'Block': 'Blok', 'Power up': 'Wzmocnienie', 'Strong': 'Skuteczny', 'Weak': 'Słaby',
  'What should {0} do?': 'Co ma zrobić {0}?', 'Waiting for {0}…': 'Czekamy na gracza {0}…', '{0} uses {1}!': '{0} używa: {1}!', 'Missed!': 'Pudło!', '{0} got out of the way!': '{0} robi unik!',
  '{0} is hurt by the fire.': '{0} cierpi od ognia.', '{0} hurt itself too.': '{0} też obrywa.', 'Critical!': 'Krytyczny!', 'Blocked': 'Zablokowany', 'Strong hit': 'Mocny cios', 'Weak hit': 'Słaby cios',
  '{0} is burning!': '{0} płonie!', '{0} is slowed down!': '{0} zwalnia!', '{0} is weakened!': '{0} słabnie!', '{0} is powered up!': '{0} nabiera mocy!', '{0} braces itself!': '{0} osłania się!', '{0} is out of the fight!': '{0} odpada z walki!',
  'Burning': 'Płonie', 'Slowed': 'Spowolniony', 'Weakened': 'Osłabiony', 'Powered up': 'Wzmocniony',
  'Draw!': 'Remis!', 'You win!': 'Wygrywasz!', 'You lose': 'Przegrywasz', 'Both Moki are down.': 'Oba Moki padły.', '{0} takes the arena.': '{0} zdobywa arenę.',
  '{0} wants a rematch!': '{0} chce rewanżu!', 'Rematch': 'Rewanż', 'Back to lobby': 'Wróć do lobby', 'Leave the battle?': 'Opuścić walkę?', 'The battle ends for both players.': 'Walka skończy się dla obu graczy.', 'This battle will be lost.': 'Ta walka przepadnie.',
  'Keep fighting': 'Walcz dalej', 'Music': 'Muzyka', 'Effects': 'Efekty', 'Done': 'Gotowe', '{0} has left.': '{0} opuszcza grę.', 'Connection lost': 'Utracono połączenie', '{0} is no longer connected.': '{0}: brak połączenia.',
  // Elements and skills
  'Ember': 'Żar', 'Tide': 'Fala', 'Bloom': 'Zieleń', 'Wild': 'Dzicz', 'Fighting': 'Walka wręcz', 'Flying': 'Latający', 'Dragon': 'Smok', 'Normal': 'Normalny',
  'Health': 'Zdrowie', 'Attack': 'Atak', 'Defence': 'Obrona', 'Speed': 'Szybkość', 'Luck': 'Szczęście',
  'How much damage it can take': 'Ile obrażeń wytrzyma', 'Makes every hit stronger': 'Wzmacnia każdy cios', 'Makes every hit taken weaker': 'Osłabia każdy otrzymany cios', 'Acts first and slips past attacks': 'Rusza się pierwszy i łatwiej unika ataków', 'More critical hits and dodges': 'Więcej ciosów krytycznych i uników',
  // Moves
  'Spark Nip': 'Iskrzący Kęs', 'A quick, reliable bite.': 'Szybkie, pewne ugryzienie.',
  'Coal Rush': 'Węglowa Szarża', 'Charges in, glowing hot.': 'Naciera rozżarzony do czerwoności.',
  'Cinder Spit': 'Plucie Żużlem', 'Sets the target burning for 3 turns.': 'Podpala cel na 3 tury.',
  'Stoke Heart': 'Rozpalone Serce', 'Hits 35% harder for 3 turns.': 'Przez 3 tury bije o 35% mocniej.',
  'Kiln Blast': 'Piecowy Wybuch', 'A heavy ball of furnace fire.': 'Ciężka kula ognia prosto z pieca.',
  'Sunfall': 'Spadające Słońce', 'Pulls down a piece of the sun.': 'Ściąga z nieba kawałek słońca.',
  'Drip Dart': 'Ostra Kropla', 'A small, sharp drop.': 'Mała, ostra kropla.',
  'Undertow': 'Prąd Wsteczny', 'Halves the target’s speed for 3 turns.': 'Na 3 tury zmniejsza szybkość celu o połowę.',
  'Brineburst': 'Słony Rozbryzg', 'Target hits 25% softer for 3 turns.': 'Przez 3 tury cel bije o 25% słabiej.',
  'Mist Mend': 'Lecznicza Mgła', 'Restores a good quarter of its health.': 'Przywraca ponad ćwierć zdrowia.',
  'Geyser Jaw': 'Paszcza Gejzeru', 'A blast of boiling spring water.': 'Strumień wrzącej źródlanej wody.',
  'Abyss Crash': 'Cios Głębin', 'Drops a deep-sea wave from above.': 'Zrzuca z góry falę z morskich głębin.',
  'Thorn Flick': 'Pstryk Cierniem', 'One well-aimed thorn.': 'Jeden celny cierń.',
  'Creeper Lash': 'Bicz z Pnączy', 'Strikes with thorny creepers.': 'Smaga kolczastymi pnączami.',
  'Pollen Haze': 'Chmura Pyłku',
  'Sap Root': 'Wysysający Korzeń', 'Heals the user for half the damage.': 'Leczy o połowę zadanych obrażeń.',
  'Bark Breaker': 'Drewniany Młot', 'A crushing blow of living wood.': 'Miażdżący cios żywego drewna.',
  'Old Oak Fall': 'Upadek Dębu', 'An ancient tree comes down.': 'Z nieba spada prastare drzewo.',
  'Paw Jab': 'Szybka Łapa', 'One short, honest punch.': 'Jeden krótki, uczciwy cios.',
  'Belly Bump': 'Cios Brzuchem', 'The roundest attack there is.': 'Najokrąglejszy atak na świecie.',
  'Tail Sweep': 'Podcięcie Ogonem',
  'Big Purr': 'Wielkie Mruczenie',
  'Haymaker': 'Potężny Zamach', 'A huge swing from far behind the ear.': 'Wielki zamach aż zza ucha.',
  'Giant Paw': 'Olbrzymia Łapa', 'An enormous paw drops from the sky.': 'Z nieba spada ogromna łapa.',
  'Feather Dart': 'Ostre Pióro', 'One feather, straight as an arrow.': 'Jedno pióro, proste jak strzała.',
  'Wing Power': 'Moc Skrzydeł', 'Both wings strike with full force.': 'Oba skrzydła uderzają z całej siły.',
  'Protection': 'Ochrona', 'Fire Attack': 'Atak Ogniem', 'Healing': 'Uzdrowienie',
  'Dragon Comet': 'Smocza Kometa', 'A burning comet follows its roar.': 'Po jego ryku z nieba spada płonąca kometa.',
  'Nose Poke': 'Ukłucie Nosem', 'Long, pointy and right on target.': 'Długi, spiczasty i zawsze trafia w punkt.',
  'Heart Kisses': 'Serduszkowe Buziaki', 'Hearts everywhere! The target hits 25% softer for 3 turns.': 'Wszędzie serduszka! Przez 3 tury cel bije o 25% słabiej.',
  'Hat Whack': 'Cios Czapką', 'One big swing with whatever is on its head.': 'Jeden wielki zamach tym, co ma na głowie.',
  'First Claw': 'Pierwszy Pazur', 'Always goes before normal moves.': 'Zawsze wyprzedza zwykłe ataki.',
  'Shoulder Crash': 'Cios Barkiem', 'Full body weight, no tricks.': 'Cała masa ciała, żadnych sztuczek.',
  'Stone Stance': 'Kamienna Postawa', 'Goes first. Blocks 65% of damage this turn.': 'Działa pierwsza. W tej turze blokuje 65% obrażeń.',
  'Second Wind': 'Drugi Oddech', 'Restores a fifth of its health.': 'Przywraca jedną piątą zdrowia.',
  'War Cry': 'Okrzyk Bojowy',
  'Reckless Dive': 'Szalony Skok', 'Huge hit, but a quarter of it hurts the user.': 'Potężny cios, ale ćwierć obrażeń wraca do atakującego.',
  'Scuffle': 'Szarpanina', 'Out of moves: a clumsy tackle.': 'Brak ataków: niezdarne natarcie.',
  // Moki
  'The Coalfleece Ram': 'Baran o Węglowym Runie', 'Its fleece never stops smouldering. Shepherds of the old ruins kept one at each gate, both as a guard and to warm their hands.': 'Jego runo nigdy nie przestaje się żarzyć. Pasterze z dawnych ruin trzymali takiego przy każdej bramie: pilnował wejścia i grzał im dłonie.',
  'The Walking Brazier': 'Wędrujące Palenisko', 'A temple fire bowl that got tired of waiting for visitors. If its flame turns blue, it is thinking.': 'Świątynna misa ognia, która miała dość czekania na gości. Gdy jej płomień robi się niebieski, to znaczy, że myśli.',
  'The Pond Bearer': 'Nosiciel Stawu', 'Carries a whole pond on its back, reeds included. It walks slowly so that the frogs can sleep.': 'Nosi na grzbiecie cały staw, razem z trzcinami. Chodzi powoli, żeby żaby mogły spać.',
  'The Air Swimmer': 'Podniebny Pływak', 'It forgot long ago that the sea has a surface, and simply kept swimming upwards.': 'Dawno temu zapomniał, że morze ma powierzchnię, i po prostu płynął dalej w górę.',
  'The Stump Giant': 'Olbrzym z Pnia', 'Counts its age in rings and loses count every winter. The mushrooms on its shoulders do the talking.': 'Liczy swój wiek w słojach i co zimę gubi rachubę. Mówią za niego grzyby rosnące mu na ramionach.',
  'The Thistle Prowler': 'Ostowy Łowca', 'You will smell flowers first. By the time you wonder why, it is already behind you.': 'Najpierw poczujesz zapach kwiatów. Zanim zdążysz się zdziwić, będzie już za Tobą.',
  'The Belly Boxer': 'Brzuchaty Bokser', 'Sits still, round as a boulder, until somebody pokes its belly. Nobody has ever poked it twice.': 'Siedzi spokojnie, okrągły jak głaz, dopóki ktoś nie szturchnie go w brzuch. Nikt jeszcze nie zrobił tego dwa razy.',
  'The Fan-Winged Dragon': 'Smok o Skrzydłach jak Wachlarze', 'Its big eyes notice everything around it. It lands only when its fluffy feet get cold.': 'Jego wielkie oczy dostrzegają wszystko dookoła. Ląduje tylko wtedy, gdy zmarzną mu puchate stopy.',
  'The Long-Nosed Oddball': 'Długonosy Wesołek', 'It waves to everybody, even to trees. Its hat is so tall that it always knows first when it starts to rain.': 'Macha do wszystkich, nawet do drzew. Ma tak wysoką czapkę, że zawsze pierwszy wie, kiedy zaczyna padać.',
  // Arenas
  'Ancient Ruins': 'Starożytne Ruiny', 'Torches and glowing runes at sunset': 'Pochodnie i świecące runy o zachodzie słońca', 'Night Stadium': 'Nocny Stadion', 'Floating Island': 'Latająca Wyspa', 'Coming later': 'Pojawi się później',
};
