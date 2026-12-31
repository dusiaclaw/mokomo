// The films of the seven painters (MASTERS in rules.js), shown before the first battle against each of them: still pictures, a narrator and the painter's own voice.
// Four artists with hidden faces drew the first Moki: c1 the Hat (tall, he), c2 the Hood (small, he), c3 the Umbrella (small, she), c4 the Scarf (tall, she). Never write a real name here.
// A scene: pic: img/films/<el>-<pic>.webp; by: the artist in it (left out when that box is switched off, so no other scene may need it); paper: the Mok whose real drawing is shown first;
// lines: [who, English, Polish], who: n = narrator, p = the painter. Voices: audio/films/<en|pl>/<el>-<pic>-<number of the line from 1>.mp3. After a change of a line its voice must be made again.
export const FILMS = {
  bloom: [
    { pic: 1, lines: [
      ['n', 'Before there was a Glass Garden, there was only Oliwka and her watering can. She grew flowers, and then she painted them.', 'Zanim powstał Szklany Ogród, była tylko Oliwka i jej konewka. Sadziła kwiaty, a potem je malowała.'],
      ['p', 'But on paper they always looked wilted. I tried every green in the world. Even spinach!', 'Ale na papierze zawsze wyglądały na zwiędłe. Próbowałam każdej zieleni na świecie. Nawet szpinaku!']] },
    { pic: 2, lines: [
      ['n', 'One morning she had no water left, so she dipped her brush in the dew.', 'Pewnego ranka zabrakło jej wody, więc zanurzyła pędzel w porannej rosie.'],
      ['p', 'The green began to shine! But my flowers still did not move.', 'Zieleń zaczęła lśnić! Ale moje kwiaty nadal ani drgnęły.']] },
    { pic: 3, by: 'c3', paper: 'mip', lines: [
      ['n', 'Then someone small came through the gate, hidden under a big umbrella. She took the wet brush and drew a mouse.', 'Wtedy przez furtkę weszła mała postać, ukryta pod wielką parasolką. Wzięła mokry pędzel i narysowała mysz.'],
      ['p', 'The mouse blinked, shrank, and moved into a snail shell. That was Mip!', 'Mysz mrugnęła, skurczyła się i wprowadziła do muszli ślimaka. To był Mip!']] },
    { pic: 4, by: 'c3', paper: 'wilga', lines: [
      ['p', 'Then she drew a flower, and this one did not wilt. It looked deep into my eyes, and I fell asleep standing up.', 'Potem narysowała kwiat, i ten wcale nie zwiądł. Spojrzał mi głęboko w oczy, a ja zasnęłam na stojąco.']] },
    { pic: 5, by: 'c4', paper: 'frogopig', lines: [
      ['n', 'Another day someone tall came by, in a scarf so long that its end was still outside when she was already drawing.', 'Innego dnia przyszła wysoka postać w chuście tak długiej, że jej koniec był jeszcze za furtką, gdy ona już rysowała.'],
      ['p', 'Is it a frog or a pig, I asked. She only laughed. And the drawing said: oink!', 'Zapytałam: to żaba czy świnka? Ona tylko się roześmiała. A rysunek powiedział: chrum!']] },
    { pic: 6, by: 'c2', paper: 'algo', lines: [
      ['n', 'And a boy in an orange hood drew a caterpillar, very fast, and with a very bad temper.', 'A chłopiec w pomarańczowym kapturze błyskawicznie narysował gąsienicę. Bardzo nie w humorze.'],
      ['p', 'Algo ate my best cabbage and complained about the taste.', 'Algo zjadł moją najlepszą kapustę i narzekał, że niedobra.']] },
    { pic: 7, lines: [
      ['n', 'Nobody ever saw a face. But Oliwka built a house of glass, so that the Moki would always have sun.', 'Nikt nigdy nie zobaczył żadnej twarzy. Ale Oliwka zbudowała dom ze szkła, żeby Moki zawsze miały słońce.'],
      ['p', 'I see you have a sketchbook too. Show me what grows in it!', 'Widzę, że ty też masz szkicownik. Pokaż, co w nim rośnie!']] },
  ],
  brawl: [
    { pic: 1, lines: [
      ['n', 'Bursztyn was the strongest boxer far and wide. But in secret, he wanted to paint.', 'Bursztyn był najsilniejszym bokserem w okolicy. Ale w tajemnicy marzył o malowaniu.'],
      ['p', 'I broke forty brushes in one week. And two easels. And the table.', 'W jeden tydzień złamałem czterdzieści pędzli. I dwie sztalugi. I stół.']] },
    { pic: 2, lines: [
      ['n', 'One evening a butterfly landed on his fist. He held quite still, so as not to frighten it.', 'Pewnego wieczoru na jego pięści usiadł motyl. Bursztyn zamarł, żeby go nie spłoszyć.'],
      ['p', 'Then I understood. Really strong hands can also be gentle.', 'Wtedy zrozumiałem. Naprawdę silne ręce potrafią być też delikatne.']] },
    { pic: 3, by: 'c3', paper: 'brawlorian', lines: [
      ['n', 'The next day a small guest sat in his gym, under an umbrella, and drew a very round cat.', 'Następnego dnia w jego sali siedziała mała postać pod parasolką i rysowała bardzo okrągłego kota.'],
      ['p', 'I poked its belly, just once. I woke up on the other side of the room. Hello, Florian!', 'Szturchnąłem go w brzuch, tylko raz. Obudziłem się po drugiej stronie sali. Cześć, Florian!']] },
    { pic: 4, by: 'c2', paper: 'kelan', lines: [
      ['n', 'Then a boy in a hood ran in. He drew a horse without even sitting down.', 'Potem wbiegł chłopiec w kapturze. Narysował konia i nawet przy tym nie usiadł.'],
      ['p', 'Kelan was out of the door before the paint was dry.', 'Kelan wybiegł za drzwi, zanim wyschła farba.']] },
    { pic: 5, by: 'c1', paper: 'kogut', lines: [
      ['n', 'And before sunrise a tall man in a big hat drew a rooster with enormous arms.', 'A przed wschodem słońca wysoki pan w wielkim kapeluszu narysował koguta z ogromnymi ramionami.'],
      ['p', 'Since then I have never slept late again. Thank you very much, Kogut!', 'Od tamtej pory ani razu się nie wyspałem. Dziękuję bardzo, Kogut!']] },
    { pic: 6, by: 'c1', paper: 'petarda', lines: [
      ['n', 'He came back once more, with a pencil in his hand and his fingers already in his ears.', 'Wrócił jeszcze raz, z ołówkiem w dłoni. Na wszelki wypadek zatkał sobie uszy.'],
      ['p', 'Petarda has a very short temper, and it hits like thunder. The windows are new.', 'Petarda szybko się złości i uderza jak grom. Okna są już nowe.']] },
    { pic: 7, lines: [
      ['n', 'So the boxing hall became the House of Strong Strokes, where Moki learn to be strong and kind.', 'Tak sala bokserska stała się Domem Mocnych Pociągnięć, gdzie Moki uczą się siły i dobroci.'],
      ['p', 'Gentle with the brush, strong in the ring. Are you ready?', 'Delikatnie pędzlem, mocno na ringu. Zaczynamy?']] },
  ],
  fairy: [
    { pic: 1, lines: [
      ['n', 'Pastela lived in a tall tower and painted only in grey. Grey seemed safe to her.', 'Pastela mieszkała w wysokiej wieży i malowała tylko na szaro. Szary wydawał jej się bezpieczny.'],
      ['p', 'I was so afraid of mistakes that I used up more erasers than paint.', 'Tak bardzo bałam się pomyłek, że zużywałam więcej gumek niż farby.']] },
    { pic: 2, lines: [
      ['n', 'One night a star sneezed, and its dust fell right into her paint.', 'Pewnej nocy kichnęła gwiazda, a jej pył wpadł prosto do farby.'],
      ['p', 'Suddenly there was pink everywhere! I wanted to wipe it away.', 'Nagle wszędzie zrobiło się różowo! Chciałam to zetrzeć.']] },
    { pic: 3, by: 'c4', paper: 'dziwak', lines: [
      ['n', 'But a tall lady in an endless scarf held up her hand, and drew a nose that was much too long.', 'Ale wysoka pani w chuście bez końca podniosła dłoń i narysowała nos, o wiele za długi.'],
      ['p', 'A mistake, I cried! And the mistake waved at me. It was Dziwak.', 'Pomyłka! — zawołałam. A pomyłka mi pomachała. To był Dziwak.']] },
    { pic: 4, by: 'c1', paper: 'polmoki', lines: [
      ['n', 'Then a man in a big hat drew a flag that did not need any wind.', 'Potem pan w wielkim kapeluszu narysował flagę, która nie potrzebowała wiatru.'],
      ['p', 'Polmoki flew proudly from my tower. Until it smelled pierogi.', 'Polmoki dumnie powiewał na mojej wieży. Dopóki nie poczuł pierogów.']] },
    { pic: 5, by: 'c3', paper: 'dzdzownica', lines: [
      ['n', 'And when it rained, a small umbrella stood at the door, and under it someone was drawing legs. Very many legs.', 'A gdy padał deszcz, pod drzwiami stanęła mała parasolka, a ktoś pod nią rysował nogi. Bardzo dużo nóg.'],
      ['p', 'Eleven! Why eleven? Because twelve would be silly, she said.', 'Jedenaście! Dlaczego jedenaście? Bo dwanaście byłoby głupie, powiedziała.']] },
    { pic: 6, by: 'c3', paper: 'set', lines: [
      ['n', 'The rain stopped, but the umbrella stayed, and drew a cat. This time it was paws that she could not stop drawing.', 'Deszcz ustał, ale parasolka została i narysowała kota. Tym razem nie mogła przestać rysować łap.'],
      ['p', 'Set tripped over its own feet and landed in my lap. I have never laughed so much.', 'Set potknął się o własne łapy i wylądował mi na kolanach. Nigdy tak się nie śmiałam.']] },
    { pic: 7, lines: [
      ['n', 'Since that night, the Fairy Tower has shone in every colour there is.', 'Od tamtej nocy Wieża Wróżek świeci wszystkimi kolorami świata.'],
      ['p', 'I threw my erasers away. Mistakes are the best part! Come, let us make some together.', 'Wyrzuciłam gumki. Pomyłki są najlepsze! Chodź, zrobimy kilka razem.']] },
  ],
  sky: [
    { pic: 1, lines: [
      ['n', 'Lazur built the most beautiful kites on the island. But he never went higher than the third step of a ladder.', 'Lazur budował najpiękniejsze latawce na wyspie. Ale sam nigdy nie wszedł wyżej niż na trzeci szczebel drabiny.'],
      ['p', 'My kites saw the clouds. I only saw my kites, from below.', 'Moje latawce widziały chmury. A ja widziałem tylko latawce, i to od spodu.']] },
    { pic: 2, lines: [
      ['n', 'One day the wind took his best sheet of paper and carried it up to the top of the old windmill.', 'Pewnego dnia wiatr porwał jego najlepszą kartkę i zaniósł ją na sam szczyt starego wiatraka.'],
      ['p', 'My knees were shaking. But I climbed. One step, and one more step.', 'Trzęsły mi się kolana. Ale wchodziłem. Jeden szczebel i jeszcze jeden.']] },
    { pic: 3, by: 'c2', paper: 'goran', lines: [
      ['n', 'At the top, a boy in a hood was already sitting on his paper, drawing a blue dragon.', 'Na górze siedział już chłopiec w kapturze i na jego kartce rysował niebieskiego smoka.'],
      ['p', 'Goran opened his yellow wings, and the windmill began to turn!', 'Goran rozłożył żółte skrzydła i wiatrak zaczął się kręcić!']] },
    { pic: 4, by: 'c2', paper: 'erem', lines: [
      ['n', 'The boy was not finished yet. He drew a bird with wings so long that they did not fit on the paper.', 'Chłopiec jeszcze nie skończył. Narysował ptaka o skrzydłach tak długich, że nie zmieściły się na kartce.'],
      ['p', 'Erem dived past my nose. I screamed. Then I asked it to do that again.', 'Erem zanurkował mi tuż przed nosem. Krzyknąłem. A potem poprosiłem o jeszcze raz.']] },
    { pic: 5, by: 'c3', paper: 'koko', lines: [
      ['n', 'Then a small umbrella came sailing down from the clouds, with somebody holding on to it.', 'Potem z chmur przyfrunęła mała parasolka, a ktoś mocno się jej trzymał.'],
      ['p', 'She drew Koko, and Koko hid at once. We looked for three days!', 'Narysowała Koko, a Koko od razu się schował. Szukaliśmy trzy dni!']] },
    { pic: 6, by: 'c4', paper: 'bacimok', lines: [
      ['n', 'And a tall lady tied her long scarf to a sail, so as not to be blown away, and drew a little silver chicken.', 'A wysoka pani przywiązała długą chustę do skrzydła wiatraka, żeby jej nie zwiało, i narysowała małą srebrną kurkę.'],
      ['p', 'Bacimok can fly for three whole seconds. It is so proud of them!', 'Bacimok umie latać całe trzy sekundy. I jest z nich taki dumny!']] },
    { pic: 7, lines: [
      ['n', 'Lazur never moved down again. Today he lives in the windmill, close to the clouds.', 'Lazur już nigdy nie wrócił na dół. Dziś mieszka w wiatraku, blisko chmur.'],
      ['p', 'I am still a little afraid. I fly anyway! And you?', 'Nadal trochę się boję. I tak latam! A ty?']] },
  ],
  psychic: [
    { pic: 1, lines: [
      ['n', 'Indygo counted the stars. She measured the moon, and she wrote everything down in tables.', 'Indygo liczyła gwiazdy. Mierzyła księżyc i wszystko zapisywała w tabelkach.'],
      ['p', 'I knew how far away everything was. But I had never asked myself who might live there.', 'Wiedziałam, jak daleko jest do wszystkiego. Ale nigdy nie zapytałam, kto tam mieszka.']] },
    { pic: 2, lines: [
      ['n', 'One night clouds covered the whole sky. There was nothing left to count.', 'Pewnej nocy chmury zakryły całe niebo. Nie było już czego liczyć.'],
      ['p', 'So I closed my eyes. And I saw more stars than ever before.', 'Więc zamknęłam oczy. I zobaczyłam więcej gwiazd niż kiedykolwiek.']] },
    { pic: 3, by: 'c3', paper: 'pampuch', lines: [
      ['n', 'When she opened them again, a small umbrella stood beside her telescope, and there was jam on the paper.', 'Kiedy je otworzyła, obok teleskopu stała mała parasolka, a na kartce był dżem.'],
      ['p', 'It is a bun, I thought. Yes, thought the bun, and I like jam. It was Pampuch!', 'Pomyślałam: to bułka. Tak, pomyślała bułka, i lubię dżem. To był Pampuch!']] },
    { pic: 4, by: 'c1', paper: 'mrmok', lines: [
      ['n', 'Then a man in a big hat drew a gentleman with stars in his eyes.', 'Potem pan w wielkim kapeluszu narysował dżentelmena z gwiazdami w oczach.'],
      ['p', 'Mr. Mok looked at me, and I forgot all my numbers. It was wonderful.', 'Pan Mok spojrzał na mnie i zapomniałam wszystkie liczby. To było cudowne.']] },
    { pic: 5, by: 'c4', paper: 'breakfast', lines: [
      ['n', 'And at dawn a lady in a very long scarf drew what everybody was thinking of. Breakfast.', 'A o świcie pani w bardzo długiej chuście narysowała to, o czym wszyscy myśleli. Śniadanie.'],
      ['p', 'I only wanted some toast. The toast wanted to talk about it first.', 'Chciałam tylko zjeść tosta. A tost chciał o tym najpierw porozmawiać.']] },
    { pic: 6, by: 'c3', paper: 'donatniko', lines: [
      ['n', 'The small umbrella had stayed for breakfast. She drew a doughnut that listens.', 'Mała parasolka została na śniadaniu. Narysowała pączka, który umie słuchać.'],
      ['p', 'Donat Niko knows all my secrets. He is the only guest here who is not psychic. He simply pays attention.', 'Donat Niko zna wszystkie moje sekrety. Jako jedyny z gości nie czyta w myślach. On po prostu słucha.']] },
    { pic: 7, lines: [
      ['n', 'Now the Star Observatory looks in both directions: out to the stars, and into our dreams.', 'Teraz Gwiezdne Obserwatorium patrzy w dwie strony: na gwiazdy i w głąb naszych snów.'],
      ['p', 'I already know what you are thinking. You think that you can win. Let us see!', 'Już wiem, o czym myślisz. Myślisz, że wygrasz. Zobaczymy!']] },
  ],
  ghost: [
    { pic: 1, lines: [
      ['n', 'Grafit guarded an old, crooked house at night. He had one lamp, one pencil, and nobody to talk to.', 'Grafit pilnował nocą starego, krzywego domu. Miał jedną lampę, jeden ołówek i nikogo do rozmowy.'],
      ['p', 'A night watchman who is afraid of the dark. Please do not laugh.', 'Nocny stróż, który boi się ciemności. Proszę się nie śmiać.']] },
    { pic: 2, lines: [
      ['n', 'He drew all night to keep his courage up. Then, one stormy night, the lamp went out.', 'Rysował całą noc, żeby dodać sobie odwagi. Aż pewnej burzowej nocy lampa zgasła.'],
      ['p', 'I did not dare to move. Only my pencil went on, all by itself.', 'Bałem się poruszyć. Tylko mój ołówek rysował dalej, zupełnie sam.']] },
    { pic: 3, by: 'c1', paper: 'moskelekot', lines: [
      ['n', 'There was a second pencil in the dark. Somebody in a big hat sat at his table, and a small blue flame lit up.', 'W ciemności skrobał drugi ołówek. Przy stole siedział ktoś w wielkim kapeluszu. I nagle zapłonął niebieski płomyk.'],
      ['p', 'It was the tail of Moskelekot! He rattled, he waved, and he only wanted to play.', 'To był ogon Moskelekota! Grzechotał, machał łapą i chciał się tylko bawić.']] },
    { pic: 4, by: 'c3', paper: 'mim', lines: [
      ['n', 'Under the table, beneath an umbrella, somebody small was drawing a ghost with a candle.', 'Pod stołem, schowany pod parasolką, ktoś mały rysował ducha ze świeczką.'],
      ['p', 'Boo, said Mim, and was frightened himself. Then I knew: we are going to be friends.', 'Mim powiedział: bu! I sam się przestraszył. Wtedy wiedziałem, że będziemy przyjaciółmi.']] },
    { pic: 5, by: 'c1', paper: 'moskelekotikon', lines: [
      ['n', 'And before the hat vanished into the night, it left one more drawing: a knight with a sword of blue fire.', 'A zanim kapelusz zniknął w mroku, zostawił jeszcze jeden rysunek: rycerza z mieczem z niebieskiego ognia.'],
      ['p', 'Moskelekotikon guards the house now. He is very loud. I sleep wonderfully.', 'Teraz domu pilnuje Moskelekotikon. Jest bardzo głośny. A ja śpię znakomicie.']] },
    { pic: 6, by: 'c2', paper: 'kasioko', lines: [
      ['n', 'Then the door flew open. A boy in a hood ran in with the storm, and drew a grandmother full of lightning.', 'Wtedy drzwi otworzyły się z hukiem. Razem z burzą wbiegł chłopiec w kapturze i narysował babcię pełną błyskawic.'],
      ['p', 'Kasioko touched my lamp, and it was bright again. Then she asked if I had eaten.', 'Kasioko dotknęła mojej lampy i znów zrobiło się jasno. A potem zapytała, czy coś jadłem.']] },
    { pic: 7, lines: [
      ['n', 'Since then, a light burns in every window of the Crooked House, and somebody is always laughing.', 'Od tamtej pory w każdym oknie Krzywego Domu pali się światło i zawsze ktoś się śmieje.'],
      ['p', 'The dark is only paper that nobody has drawn on yet. Come in. Boo!', 'Ciemność to tylko kartka, na której nikt jeszcze nie rysował. Wejdź. Bu!']] },
  ],
  ember: [
    { pic: 1, lines: [
      ['n', 'Karmin was a blacksmith at the foot of the volcano. By day he worked with iron, at night he drew with glowing coals.', 'Karmin był kowalem u stóp wulkanu. W dzień kuł żelazo, a nocą rysował rozżarzonym węglem.'],
      ['p', 'And in the morning I threw every picture into the fire. None was good enough.', 'A rano wrzucałem każdy obraz do ognia. Żaden nie był dość dobry.']] },
    { pic: 2, lines: [
      ['n', 'One night he found a strange drawing in his forge. It was wobbly and funny, and he was about to burn it, too.', 'Pewnej nocy znalazł w kuźni obcy rysunek. Był krzywy i śmieszny. Karmin już chciał go spalić.'],
      ['p', 'But it was so full of joy! I reached into the flames and pulled it out.', 'Ale było w nim tyle radości! Sięgnąłem w płomienie i go wyciągnąłem.']] },
    { pic: 3, by: 'c3', paper: 'lapka', lines: [
      ['n', 'Behind the bellows a small umbrella was laughing. And across the floor ran a trail of glowing paw prints.', 'Za miechem śmiała się mała parasolka. A przez podłogę biegły rozżarzone ślady łap.'],
      ['p', 'I looked for the cat. There was no cat! Only Łapka, one single paw, and it was smiling.', 'Szukałem kota. Kota nie było! Była tylko Łapka, jedna jedyna łapa, i się uśmiechała.']] },
    { pic: 4, by: 'c1', paper: 'petarda', lines: [
      ['n', 'Then a tall man in a big hat drew something with a very short fuse.', 'Potem wysoki pan w wielkim kapeluszu narysował coś z bardzo krótkim lontem.'],
      ['p', 'One, two, three. Since Petarda, my forge has had no roof.', 'Raz, dwa, trzy. Od czasu Petardy moja kuźnia nie ma dachu.']] },
    { pic: 5, by: 'c2', paper: 'emcia', lines: [
      ['n', 'And a boy in a hood drew a flame that could dance.', 'A chłopiec w kapturze narysował płomień, który umiał tańczyć.'],
      ['p', 'Emcia danced up the mountain, and the volcano woke up, just to watch her.', 'Emcia zatańczyła aż na szczyt, a wulkan obudził się tylko po to, żeby na nią popatrzeć.']] },
    { pic: 6, by: 'c2', paper: 'ogem', lines: [
      ['n', 'Then he drew faster and faster: a crown, a mask, and eight flames.', 'Potem rysował coraz szybciej: koronę, maskę i osiem płomieni.'],
      ['p', 'Ogem bowed to me. His crown took the door with it.', 'Ogem ukłonił mi się. Jego korona zabrała ze sobą drzwi.']] },
    { pic: 7, lines: [
      ['n', 'That night they all stood on the edge of the volcano: the Hat, the Hood, the Umbrella and the Scarf. They left one last sheet of paper. It was empty.', 'Tej nocy na krawędzi wulkanu stanęli wszyscy: Kapelusz, Kaptur, Parasolka i Chusta. Zostawili ostatnią kartkę. Była pusta.'],
      ['p', 'I have kept it for many years. I think it is for you. But first, show me your fire!', 'Strzegłem jej przez wiele lat. Myślę, że jest dla ciebie. Ale najpierw pokaż mi swój ogień!']] },
  ],
};
/** The scenes of a film for the Moki in the pool: none with an artist or a drawing that is switched off. */
export const scenesOf = (el, pool) => (FILMS[el] || []).filter(s => !s.paper || pool.includes(s.paper));
export const pictureOf = (el, s) => `img/films/${el}-${s.pic}.webp`;
export const voiceOf = (el, s, i, lang) => `audio/films/${lang}/${el}-${s.pic}-${i + 1}.mp3`;
