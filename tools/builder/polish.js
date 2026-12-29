// The languages of the Moki-Builder. The English text itself is the key. What is missing here is looked up in the game's own list (js/i18n.js): names of types and attacks, Power, Uses…
// tests/texts.test.mjs checks that nothing is missing.
import { t, getLang } from '../../js/i18n.js';

/** Translates a text; {0}, {1} are filled in. */
export const say = (text, ...fill) => (getLang() === 'pl' && Object.hasOwn(PL, text) ? PL[text].replace(/\{(\d)\}/g, (_, i) => fill[i]) : t(text, ...fill));
/** Translates a message of the build program line by line. Technical lines stay as they are. */
export const sayLines = text => text.split('\n').map(line => { const m = /^The project is on branch "(.*)"\. The builder only works on main\.$/.exec(line); return m ? say('The project is on branch "{0}". The builder only works on main.', m[1]) : line && say(line); }).join('\n');

export const PL = {
  // Page
  'Build': 'Zbuduj', 'Building…': 'Buduję…', 'Ready to build.': 'Gotowe do zbudowania.', 'Load a Mok': 'Wczytaj Moka', 'the Mok': 'Mok', 'See it move': 'Zobacz, jak się rusza',
  'Checking the rules and playing thousands of test battles…': 'Sprawdzam zasady i rozgrywam tysiące próbnych walk…',
  'Change the name, type, attacks, size or colours, then press Build.': 'Zmień imię, typ, ataki, wielkość albo kolory, a potem naciśnij Zbuduj.',
  'Size': 'Wielkość', 'Original size': 'Pierwotna wielkość', 'How big {0} is in battles and in the Mokopedia. In the games for two all Moki stay equally big.': 'Tak duży jest {0} w walkach i w Mokopedii. W grach dla dwojga wszystkie Moki są tej samej wielkości.',
  'Colours': 'Kolory', 'Original colours': 'Pierwotne kolory', 'Original colour': 'Pierwotny kolor', 'Original colour: {0}': 'Pierwotny kolor: {0}',
  'Tap a part of {0} or choose it here. Drag to turn it round.': '{0}: dotknij części na modelu albo wybierz ją tutaj. Przeciągnij, żeby obrócić.',
  'Name': 'Imię', 'Type': 'Typ', 'Second type': 'Drugi typ', 'None': 'Brak', 'Attack borrowed from another type': 'Atak pożyczony z innego typu', 'Undo my changes': 'Cofnij moje zmiany',
  '{0} too many': 'o {0} za dużo', 'Up to {0} attacks for {1} to {2} points. Each upgrade costs {3}.': 'Najwyżej {0} ataki za {1} do {2} punktów. Każde ulepszenie kosztuje {3}.',
  'Leave {0} without building your changes?': '{0}: wyjść bez budowania zmian?',
  '{0} is built and saved ({1}). It wins {2}% of test battles.': '{0}: zbudowano i zapisano ({1}). Wygrywa {2}% próbnych walk.',
  'That is strong: consider weaker attacks.': 'To dużo: rozważ słabsze ataki.', 'That is weak: consider stronger attacks.': 'To mało: rozważ silniejsze ataki.', 'Nicely balanced.': 'Siły są dobrze wyrównane.', 'Reload the game to see it.': 'Odśwież grę, żeby to zobaczyć.',
  // Messages
  'That did not work.': 'To się nie udało.', 'The Moki-Builder script is not running. Start it again and press Build.': 'Program Moki-Builder nie działa. Uruchom go ponownie i naciśnij Zbuduj.',
  'An old copy of the Moki-Builder is still running. Close its black window, start Moki-Builder.bat again and reload this page.': 'Wciąż działa stara kopia Moki-Buildera. Zamknij jej czarne okno, uruchom ponownie Moki-Builder.bat i odśwież tę stronę.',
  'The project is on branch "{0}". The builder only works on main.': 'Projekt jest na gałęzi „{0}”. Builder działa tylko na gałęzi main.',
  'js/moki.js has changes that are not committed yet. Commit or undo them first.': 'Plik js/moki.js ma zmiany, których jeszcze nie zapisano w historii projektu. Najpierw je zapisz albo cofnij.',
  'Nothing has changed.': 'Nic się nie zmieniło.', 'The game tests did not pass:': 'Testy gry nie przeszły:', 'The change could not be saved in git:': 'Nie udało się zapisać zmiany w historii projektu:', 'Everything was put back as it was.': 'Wszystko wróciło do poprzedniego stanu.',
  'The Moki-Builder could not start its program.': 'Moki-Builder nie mógł uruchomić swojego programu.', 'The build program stopped:': 'Program budujący się zatrzymał:', 'Another build is still running.': 'Trwa jeszcze inne budowanie.',
  'This Mok does not exist.': 'Taki Mok nie istnieje.', 'The name needs 3 to 12 letters, starting with a capital: no spaces, digits or signs.': 'Imię musi mieć od 3 do 12 liter i zaczynać się wielką literą: bez spacji, cyfr i znaków.',
  'Another Mok is already called {0}.': 'Inny Mok ma już na imię {0}.', 'One of the colours does not fit this Mok.': 'Jeden z kolorów nie pasuje do tego Moka.', 'The size must be between {0}% and {1}%.': 'Wielkość musi być między {0}% a {1}%.',
  'Choose a type.': 'Wybierz typ.', 'The second type must be a different type, or none.': 'Drugi typ musi być inny niż pierwszy albo „Brak”.', 'The borrowed attack must come from another type.': 'Pożyczony atak musi pochodzić z innego typu.',
  'Choose 1 to {0} attacks.': 'Wybierz od 1 do {0} ataków.', 'An attack': 'Atak', '{0} does not fit this type.': '{0}: ten atak nie pasuje do tego typu.', '{0} is chosen twice.': '{0}: ten atak jest wybrany dwa razy.', '{0} has an upgrade that is not allowed.': '{0}: ten atak ma niedozwolone ulepszenie.',
  'The attacks cost {0} points. The limit is {1}.': 'Koszt ataków to {0} pkt. Limit to {1}.', 'The attacks cost only {0} points. Use at least {1}.': 'Ataki kosztują tylko {0} pkt. Wykorzystaj co najmniej {1}.',
  // Parts of the Moki
  'Fleece': 'Runo', 'Body and legs': 'Tułów i nogi', 'Glowing curls': 'Żarzące się loki', 'Face, ears and hooves': 'Pysk, uszy i kopyta', 'Snout': 'Pyszczek', 'Nose': 'Nos', 'Horns': 'Rogi', 'Eyes': 'Oczy', 'Whites of the eyes': 'Białka oczu',
  'Bowl, feet and teeth': 'Misa, stopy i zęby', 'Eyebrows, arms and legs': 'Brwi, ręce i nogi', 'Bronze rings': 'Brązowe obręcze', 'Coal': 'Węgiel', 'Embers and mouth': 'Żar i paszcza', 'Body and head': 'Tułów i głowa', 'Legs, ears and eyebrows': 'Nogi, uszy i brwi', 'Belly, chin and feet': 'Brzuch, broda i stopy',
  'Tusks': 'Kły', 'Stones': 'Kamienie', 'Pond': 'Staw', 'Water plants': 'Rośliny wodne', 'Reed tips': 'Końcówki trzciny', 'Flower': 'Kwiat', 'Head and dark rings': 'Głowa i ciemne pierścienie', 'Snout and light rings': 'Pyszczek i jasne pierścienie', 'Belly': 'Brzuch', 'Fins': 'Płetwy',
  'Bark': 'Kora', 'Dark bark and legs': 'Ciemna kora i nogi', 'Cut wood and teeth': 'Ścięte drewno i zęby', 'Year rings': 'Słoje', 'Moss': 'Mech', 'Sprout': 'Kiełek', 'Mushroom caps': 'Kapelusze grzybów', 'Mushroom stems': 'Nóżki grzybów', 'Mouth': 'Paszcza',
  'Fur': 'Sierść', 'Ears, back leaves and tail': 'Uszy, liście na grzbiecie i ogon', 'Snout, belly and paws': 'Pyszczek, brzuch i łapy', 'Dark petals': 'Ciemne płatki', 'Light petals': 'Jasne płatki', 'Patches': 'Łaty', 'Inside of the ears': 'Wnętrze uszu', 'Eyes, mouth and whiskers': 'Oczy, pyszczek i wąsy',
  'Skin': 'Skóra', 'Back plates': 'Płytki na grzbiecie', 'Lips': 'Usta', 'Wing fans': 'Wachlarze skrzydeł', 'Wing skin': 'Błona skrzydeł', 'Tail fin': 'Płetwa ogonowa', 'Fluffy feet': 'Puchate stopy', 'Chin spikes': 'Kolce na brodzie',
  'Skin and hands': 'Skóra i dłonie', 'Smile': 'Uśmiech', 'Hat': 'Czapka', 'Hat stripes': 'Paski na czapce', 'Top': 'Bluzka', 'Violet stripes': 'Fioletowe paski', 'Blue stripes': 'Niebieskie paski', 'Shoes': 'Buty', 'Arms, hat band and eye outlines': 'Ręce, opaska czapki i obwódki oczu',
  'Face and neck': 'Twarz i szyja', 'Beak': 'Dziób', 'Comb': 'Grzebień', 'Wattle': 'Korale pod dziobem', 'T-shirt': 'Koszulka', 'T-shirt edges': 'Brzegi koszulki', 'Scarf': 'Szalik', 'Arms and fists': 'Ręce i pięści', 'Legs': 'Nogi', 'Body': 'Tułów', 'Fluff on the wings': 'Puch na skrzydłach',
  'Violet feathers': 'Fioletowe pióra', 'Pink feathers': 'Różowe pióra', 'Red feathers': 'Czerwone pióra', 'Gold feathers': 'Złote pióra', 'Blue feathers': 'Niebieskie pióra', 'Tongue': 'Język', 'Eye outlines': 'Obwódki oczu', 'Moustache': 'Wąsy', 'Arms and hands': 'Ręce i dłonie', 'Legs and feet': 'Nogi i stopy',
  'Plunger': 'Przepychaczka', 'Plunger handle': 'Rączka przepychaczki', 'Star': 'Gwiazdka', 'Upper half': 'Górna połowa', 'Lower half': 'Dolna połowa', 'Eyebrows': 'Brwi', 'Hands': 'Dłonie', 'Arms': 'Ręce', 'Feet': 'Stopy', 'Tail': 'Ogon', 'Smile and toes': 'Uśmiech i palce',
  'Green edges and tail': 'Zielone brzegi i ogon', 'Head': 'Głowa', 'Collar': 'Kołnierz', 'Inner wings': 'Wnętrze skrzydeł', 'Outer wings': 'Zewnętrzna część skrzydeł', 'Wing edges': 'Brzegi skrzydeł', 'Smile, feelers and hair': 'Uśmiech, czułki i włosy', 'Wavy lines': 'Faliste linie',
  'Mane': 'Grzywa', 'Hooves': 'Kopyta', 'Green hill': 'Zielona górka', 'Blue arch': 'Niebieski łuk', 'Ball': 'Kulka', 'Manes': 'Grzywy', 'Crowns': 'Korony', 'Hearts': 'Serduszka', 'Swords on the crowns': 'Miecze na koronach', 'Saddle': 'Siodło', 'Red arches': 'Czerwone łuki', 'Green arches': 'Zielone łuki', 'Tower': 'Wieża', 'Shield edges': 'Brzegi tarcz', 'Gem': 'Klejnot',
  'Bricks': 'Cegły', 'Battlements': 'Blanki', 'Arms and legs': 'Ręce i nogi', 'Tips': 'Końcówki',
};
