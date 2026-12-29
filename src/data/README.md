# Oyun verisi

## match-duration.json (`MATCH_DURATION_DATA`)

Tam maç seçenekleri 3/5/7/10 dakika, varsayılan 7; saniye dönüşümü, doğal gösterimin 1× oranı ve referans/doğal saat modeli adları. Fizik adımı ve futbol değerleri `match-sim.json` içinde kalır.

## match-sim-career.json (`CAREER_SIM_DATA`)

Kariyer ile saniyelik motor arasındaki eşleme: serbest/4-2-3-1/4-4-2 dizilişleri, yuvalar ve uyumlu roller, mevcut oyuncu alanlarından özellik okuma sırası, eksik alan varsayılanı, normalize çapa sınırı, takım talimatları ve henüz etkisiz seçeneklerin açık listesi. `rating` olay ağırlıkları (6,5 taban, gol/asist/şut/pas/müdahale/hata/kurtarış/yenilen gol/kart, 1–10 sınırı), büyük fırsat xG eşiği ve temel izleme saati. Kulüp renkleri bu dosyaya kopyalanmaz; kulüp kimliğinden gelir.

`continuous` yalnız V7.15.0'dan kalan referans modelde kullanılır. Yeni doğal maçta yalnız manuel hız uygulanır. Referansta 1× seçiliyken sakin/ yaklaşım/ tehdit/ kritik/ yeniden başlama gösterim hızları 32/12/3/1/8; geometrik eşikler, 1 sn yön kestirimi, 0,18 sn yavaşlama ve 0,8 sn hızlanma zaman sabitleri. Hedef 6–10 dk; bu değerler oyuncu fiziğini veya olay sıklığını değiştirmez. `playback` yalnız kare işi bütçesi, adım sınırı ve çizim/sayaç yenileme oranlarını tutar; önden hesaplama/halka tampon katsayıları kaldırıldı.

`match-sim.json` kariyer komutları: `tactics.widthScale` takım genişliği; `workload` süre/mesafe/sprint/temas tüketimi ve stamina çarpanı; `injuries` periyodik yorgunluk/sert temas riskleri; `instructions` her bireysel talimatın gerçekten etkili olup olmadığı ve karar/kaleci çıkış katsayıları. Tüketim kariyer girdisinde açılır; Denge 1 laboratuvar karşılaştırması sabit kalır.

Oyunun verisi koddan ayrı, düz JSON dosyalarında (refactor B, V7.9.13; E4, V7.13.0’dan beri `.json`). Kod onları adıyla alır: `import CLUB_DATA from "../../data/clubs.json"`. Bir dosyayı her yerde aynı adla alın; testlerin erişim noktası (`tests/support/game.cjs`) dosyayı bu adla verir (`g.api.CLUB_DATA`). Başka bir motor (Godot) aynı dosyaları okuyabilir.

`tests/data.test.cjs`: her dosya geçerli JSON, her dosyayı oyun kullanıyor ve oyun dosyadaki değerleri okuyor.

## balance.json (`BALANCE`)

Balance: the numbers that tune the game, in one place. fitnessShown: from which fitness a player looks fresh or merely tired on the line-up pitches (below: spent). league.lift: every league club plays this much above its listed level (difficulty; measured over 136 matches, our points per match 1.20). starScene: the skill stars that make a signing a star-transfer scene, and the shirt numbers a star asks for first. highlights: the career highlight archive keeps each player's best perPlayer moments; best is the type's rank (typeRank: a big signing's show, a keeper's save, a special move in a match, a newly learnt move), then his stars, a move not in his archive yet before another of one that is, then the newest. training.cap: the most a training focus adds to an attribute. season: the first season's year, the size of the transfer market and the smallest squad a club keeps. development (summer, on top of weekly growth): the young close in on their potential, the peak years hold, then a decline; keepers peak and decline later (gains and declines: [base, random span]). retirement: the chance by age (keepers count as this many years younger), certain from certainAt; stars retire less often, weak players more. contracts: the longest renewal by age, the wage demand, a new contract's wage (overall² × perOverallSquared; academy for a promoted youngster) and the wage room (the club's level priced like a player of that level, times wageBudget.squadSlots, rounded to wageBudget.roundTo). shirtNumbers: the numbers a shirt can carry. wonderkid: the week he appears and the chance he is ours. market.positions: the cycle of positions the market is filled with. engine: match tuning — the pass success base, which kind each attribute is and how much tiredness weighs on each kind, and how much each skill suffers out of position, by role group.

## clubs.json (`CLUB_DATA`)

The league's clubs, in league order. colors: primary and secondary; pattern: how the crest and flags split (v vertical, h horizontal, d diagonal). team: the strength profile of a club the game plays against (level and the 0–100 attack, midfield, defence, keeper, pressing and physical ratings), and its style of play. colorNames: how the colours are said on the club card. startingClub: the club a new career manages. level (the starting club, which has no team block): its stature, which sets the wage room.

## moves.json (`MOVE_DATA`)

Special moves: the 19 outfield moves and the keeper's own, in the order a player's list shows them. rating: a player's skill stars (1–5) come from a weighted flair of his attributes, against the thresholds. requires: a move is his when any one of its alternatives holds. In an alternative, a number is a minimum (stars or an attribute), role: his position is one of these, notRole: it is none of these, roleContains: his position's code contains this letter, move: he already has that move (moves are checked in order). keeper: a keeper has one star and one move, Higuita's scorpion, from this overall. starShow: in the star-transfer scene he shows the first of his moves in this order (the most spectacular); without one, the fallback; a keeper shows the scorpion or a volley from his hands. Keepers' scene stars come from their overall (keeperStars: the overall for 2, 3, 4, 5 stars). keeperSaves: the star moments of a match that are a keeper's (an archived keeper save). highlightStage: the scene a recorded moment is staged with when it is not the move's own (our keeper's penalty save and star save). highlightNames: the names of the archive's moments that are not moves of the list (a keeper's volley, his saves).

## names.json (`NAME_DATA`)

Names for generated players: market and academy players (market), league clubs' players (rivals).

## player-faces.json (`PLAYER_FACES`)

Whose face is like whose. names: the parts of a name that point to an origin (`face-origins.json`); any other name is of the usualOrigin. usualAge: the age of someone whose age is not known. faces: the ready-made faces as recipes (`face-recipe.json`), by number: the starting squad (`squad.json`) and careers from before format 18 name a face by its place in this list, and their portraits are in `public/assets/portraits`.

## face-recipe.json (`FACE_RECIPE`)

How a face is written down (`player.face`, `core/players/face-recipe.js`): one of 64 characters per part. parts: every part in its place in the text with its kind — signed: from minus to plus reach, 0 for the plain head; share: from 0 to 1; choice: a name from choices, or a plain number. **New parts and new choices are only ever added at the end**, or every face in every save changes. looks and since are ages counted from youngest: how old the face was made to look, and how old its owner was then. ageing (`core/players/face-look.js`): catchUpYears: after how many years a face made older or younger than its owner has caught up with him; folds: how lines come in with age, faster from a certain age on; balding, greying: between which ages what is laid down in a man comes out, and how far at most; hairline: how far back the highest young hairline lies; hidesHairline: hair that is combed over it; youth: what a boy's face still has more or less of, until he is grown; firstBeards: the most beard anybody has below an age.

## face-origins.json (`FACE_ORIGINS`)

What new faces are made from (`core/players/face-maker.js`). origins: which stocks an origin's people come from, with weights. stocks: african, asian: how much of the two shape targets they have on average (the rest is the plain head); tone: the lightest and the darkest skin; hair, eyes: the colours with their weights; beard: how readily they grow one; curls: the share with curly hair. sliders: the usual value and the spread of every part of the shape, never further out than farthest. straightHair, curlyHair, beards, browShapes, forms: what is worn how often. balding: the share of men who may lose their hair. candidates: how many faces are made up before the one least like the others is taken; difference: how much each thing counts in telling two men apart.

## face-colors.json (`FACE_COLORS`)

The colours of faces. skin: from the lightest to the darkest, each with its place between 0 and 1 (tone). hair: by name; greyStrand: what single hairs turn into; dyed: hair whose owner has beard and brows of another colour, on light and on dark skin. beardWarmth, browShade: how beard and brows differ from the hair. beardShadow, stubble: how strongly a shaved or short beard darkens the skin. eyes: the colours of the editor's buttons (the eyes themselves are pictures).

## portrait-studio.json (`PORTRAIT_STUDIO`)

The studio the game takes its portraits in (`core/presentation/portraits/portrait-studio.js`). edition: raise it when heads, light or camera change, so that devices take their stored portraits again. side: of a portrait in pixels; oversampling: how much larger it is drawn; quality: of the stored picture. camera, sun, sky, edgeLights: how it is taken; pose: how far each bone turns, yaw and pitch. cloth: the shirt while it is photographed. kept: how many portraits a device stores; patienceMs: how long its storage may take to answer. closeAfterMs: after how long without a sitter the studio gives its graphics memory back.

## player-bodies.json (`PLAYER_BODIES`)

How tall, heavy and built players are (`player.body`). positions: the usual height, its spread and the usual weight per position group, measured on 506 players of Italy's Serie A and B (PMC10299074). typeHeight: how many centimetres a playing type leans. builds: the four builds from light to heavy, what each adds to the weight and below which draw it is given; strengthPerStep: how many points of a type's own strength move that draw by one step. furthest: how far from the usual a draw may go. limits: the shortest and tallest, lightest and heaviest. youth: until which age a youngster grows, and how much a year.

## players.json (`PLAYER_DATA`)

What a player is made of: the profile attributes, a keeper's own three (keeperAttributes), each position's typical shape (offsets from overall) and the attributes it is judged by, the player types with their leanings, which types a position can have (with weights), the wonderkid type per position, training focuses and the attribute groups shown on a profile.

## player-editor.json (`PLAYER_EDITOR`)

The player editor under the settings: the lowest and highest age, overall and attribute that can be set, the longest name, the positions in the order they are offered, and the newcomer it starts from: his position, his age, how far from his club's level he is and how much more he may become. face: how many faces the editor suggests, and what it calls the hair, colours, beards, brows and eyes that can be chosen and the parts that can be moved (`face-recipe.json`).

## player-mirror.json (`PLAYER_MIRROR`)

The footballer drawn live beside the player editor's form (`core/presentation/scenes/player-mirror.js`). fieldOfView: of the camera, in degrees. views: what it looks at — height: how many metres the picture is high; middle: the height of its middle (the face follows his head bone instead, this far above it); turn: how he is turned, in radians. settlePerSecond: how fast the camera and he get there. framesPerSecond, maximumPixelRatio: what a phone has to draw. shadow: the size, softness and strength of the shadow at his feet. marks: the heights the ruler behind him shows, in metres.

## squad.json (`STARTING_SQUAD`)

The squad a new career starts with: each player's id, face (`player-faces.json`), body (`player-bodies.json`), base ratings and contract years left (everything else a player carries — fitness, morale, profile… — is given when the career is made); styleEdge: how much more often he is the one who gets the chance against a rival of that style (the quick striker against a high line, the target man against a deep block). The first eleven and bench (by id), their places on the pitch, the captain, and the opening plan (aras: the playmaker's role, the save's own name for it).

## story.json (`STORY_DATA`)

Scripted moments of the first season. transferOffer: in the first season, on the given week and day, a club bids for one of the starting players (by id); the board can take the bid, the raised bid after a counter offer, or keep him. If he goes, the replacement (by id) takes his place in the eleven when he is not in it already; voice: the dressing-room voice (by id) who talks about it. playmaker: the player (by id) the old "free 10 / closer to the centre" decisions are about (their choices may still wait in old saves).

## tactics.json (`TACTIC_DATA`)

Team tactics: the options of each setting, their labels, and the team orders.


## match-sim.json (`MATCH_SIM_DATA`)

Yeni saniyelik çekirdeğin ve ayrı laboratuvarın verisi; V7.15.0 deneysel kariyer adaptörü aynı veriyi kullanır. Eski dakika motoru kendi kurallarıyla kalır. Kural kaynağı `docs/match-sim.md`.

- `pitch`: metre cinsinden 105 × 68 saha, hedeflerin çizgiye payı, net açıklığı 7,32 × 2,44 kale (çerçeve merkezleri açıklığın dışında), direk yarıçapı, 16,5 × 40,32 ceza alanı, 5,5 × 18,32 altıpas ve orta daire ölçüleri.
- `clock`: sabit adım (saniye); `epsilon` sadece kayan noktalı birikimin adım sınırını kaçırmaması için tolerans.
- `attributes`: kabul edilen özellik aralığı. `movement`: metre/sn hız ve metre/sn² ivmenin tabanı/özellik payı, kondisyon çarpanı, radyan/sn dönüş, varış toleransı, aciliyet mesafeleri ve yürüyüş/hafif koşu/koşu/sprint hız oranları.
- `decisions`: özelliğe göre 0,3–0,6 saniyelik tepki aralığı; üst tam adıma yuvarlanır. `phases`: kazanma/karşı pres pencereleri ve karşı preste tetik mesafesi çarpanı.
- `roles`: eşzamanlı pres/örtme/markaj/destek sayıları; örtme çizgisine mesafe/oran, markajın kale tarafı mesafesi, destek açıları ve derin koşu mesafesi. `holderStandOffDistance`: eski topsuz tekrar fikstürünün 2,4 m kaba yaklaşma hedefi; canlı motor bunu `duels.jockeyDistance` ile rafine eder.
- `shape`: savunma/hücum hedef boyu ve eni, takımın ortak rol hedef zarfı; topa boyuna mesafe ve enine kayma. Bunlar mevkiye özel sabit kutular değildir. Kaleci derinliği ve enine açı payı ayrıca burada.
- `tactics`: `tactics.json`'daki pres seçeneklerinin metre tetik mesafeleri ve savunma hattı seçeneklerinin metre kaydırmaları; `passing.styles` pas stilinin mesafe/ilerleme/boşluk tercihlerini taşır. Seçeneklerin adları kopya bir seçenek listesi oluşturmaz; arayüz doğrudan `TACTIC_DATA.options` okur.
- `formations`: yalnız deneyin 4-2-3-1 ve 4-4-2 yuvaları; hat ve merkezlenmiş normalize çapa. `x` boyuna, `y` enine. Kalecinin yeri ayrı hesaplanır. Kariyerdeki `SLOT_POS`/`oppRadarPos` aynen kalır.
- `ball`: kontrol yarıçapı (1,2 m), erişim yüksekliği (1,8 m), yuvarlanma ivmesi (1,25 m/sn²), yerçekimi (9,81 m/sn²), sahiplik ofseti (0,35 m), eski girdilerde teknik alan varsayılanı ve tekrar temas bekleyişi. `firstTouch`: beceri/hız riski ve sekmenin yatay/düşey hız/yön katsayıları. Her biri `docs/match-sim.md`'de formülüyle açıklanır.
- `ball.firstTouch.thighHeight/chestHeight/headHeight` topu neyle indirdiğini söyler (topun oyuncuya vardığı yükseklik, altları ayak). `meeting`: yüksek top gövdeye kadar kendi yolunda gelir (`bodyMetres` gövdenin yanı, `besideMetres` bundan uzaktan geçecekse beklemeden gidip alır, `latestSeconds` en çok beklediği süre, `lookSeconds` hesabın adımı). `pressureRisk`: yalnız kariyer maçında, üstündeki rakibin ilk dokunuş hatasına eklediği pay; rakip `pressedMetres` uzaktayken sıfırdır ve yeteneğe göre küçülür. `shownSpread`: joystick bir yönü gösterirken ayağından kaçan top o yönün en çok bu kadar (radyan) yanına gider; joystick duruyorsa geldiği yönün `deflectionAngle` kadar yanına.
- `passing`: özellik/baskıdan tutma, pas hızı ve lob uçuş süresi, minimum otomatik mesafe, öne koşu hedefi, 0,1 sn yol değerlendirmesi, alıcı toleransı, görüş ufku, boşluk/güvenlik ağırlıkları, lob maliyeti, seed'li uygulama hatası, riskli çıkış bekleyişi ve karşılama ufku/sayısı. `styles`: yalnız `Kısa/Dengeli/Direkt` davranış katsayıları; seçenek adlarının arayüz kaynağı yine `tactics.json`.
- `lab`: başlangıç tohumu/taktik/diziliş/top, takım renkleri/kimlikleri, seed'li fiziksel örnek özellikler ve bunlardan türetilen teknik özellikler; 0,25× dahil hızlar, klavye metre adımı, hız/yol çizimi ufku, 90 dakika süresi, etiket kenar payı ve rol etiketleri. `ballSpeed/holdMinimumSeconds/holdRangeSeconds/turnoverProbability` eski topsuz tekrar fikstürü içindir; canlı laboratuvar bu betiği kullanmaz. Otomatik oyun çekirdeğin fizik/pas/sürme/mücadele adımıdır.

- `dribbling`: özelliklerden topla hız oranı/dönüş, hız/beceri/baskıdan dokunuş yolu, yeniden temas aralığı, seed'li açı/mesafe hatası, yön adayları, pasla ortak varış ufku/örnekleri ve koruma hedefi/hızı; `setsOffSpeed` hızının altından kalkarken `inHisWayMetres` kadar yanda duran topa adımında yetişir, daha açıktakini ve arkasındakini önce önüne çeker. Topu oyuncuya bağlayan görsel bir sürme değildir. `followsLineSpeed`: çizgiye doğru sürülen adamdan çizgi boyunca bu hızdan fazlası kalıyorsa gittiği yöne döner; daha azında dışarı bakıp durur.
- `dribbling.openRun`: depardaki açık koşu; yalnız kariyer maçında. Adam `fromSpeed` hızının üstünde, düz (`straightRadians`) koşarken topu her adımda değil, `seconds` kadar sonra yeniden yetişeceği kadar önüne açar. Top `catchMetres` yakınına gelene kadar ona dokunmaz; `farthestMetres` önünden veya `asideMetres` yanından uzağa kaçan topa ise gider. Bilgisayarın oyuncusu topu ancak yolu en az `clearSeconds` boşsa açar; oyuncunun adamında kararı depar tuşu verir. Parmak vuruş tuşundayken top açılmaz.
- `ball.carryLeadMetres`, `ball.closeLeadMetres`: topun ayaktan ne kadar önde gittiği, `carryLeadSpeed` hızında; ikincisi depar atmayan oyuncunun yakın sürüşü.
- `sharpTurn`: topla ani dönüş, yalnız kariyer maçında. İstenen yön `sharpRadians`'tan çok ayrılırsa adam ayağını basar: `brake` ile frenler, aynı ayakla `push` ile yeni yöne iter (m/sn²; `base` + çevikliğin payı `agility`; çeviklik yorgunlukla düşer), `turnRate` ile döner. `turnedAway`: hızına göre baktığı yer, gittiği yerden en çok ne kadar ayrılabilir; yeni yöne bakarken eskiye kaymamasını bu sağlar. `runsSpeed`: bu hızda yan itebilir, duran önce döner. `takesBallBelowSpeed`: eski yöndeki hızı bunun altına inince ayağı topu yeni yöne alır. `slidesSpeed`: yana kayması bunun altına inene kadar dönüş sürer. `leastSpeed`, `sliceSeconds`: yön okunan en düşük hız ve hesabın adımı. Topu taşıyana çıkan (`press`, `cover`) savunmacı da aynı sertlikte frenler.
- `ownerDecision`: pas/sür/koru puanlarının metre/saniye ağırlıkları, algı maliyeti, pas mesafesi ve zaman aciliyeti, pas taramasının tepki sayısı, destek bekleyişi/maliyeti; `tempos` ve `styleCarry` etiketleri ortak `tactics.json` seçeneklerini kullanır. `shieldNearGoal`: kaleye `metres` yakınken topu saklamanın ek bedeli; orada şut, pas ya da çalım aranır.
- `careerPositioning.timedRun`: en ilerideki adamın çizginin arkasına koşusu. Çizginin arkasında `roomMetres` boşluk varken ve topçu ileri bakarken (`looksForwardCosine`) çizginin `dropsOffMetres` önünde bekler; topçu topu aldıktan sonra her `everySeconds` saniyenin `startsSeconds`-`endsSeconds` arasında, çizginin `behindLineMetres` arkasına ve `towardsGoalShare` kadar içeri koşar.
- `duels.ownedBallShoulder`: koşan taşıyıcıya atılan omuzun koşulları. Kazanılan omuz topu el değiştirmez: top taşıyıcının hızının `looseSpeedShare` payıyla boşta kalır. Taşıyıcı `strideSpeed` üstünde koşuyorsa sonuç hemen çıkmaz: ikisi birbirine `leanMetres` yakınlıkta yaslanarak birkaç adım koşar. Güçleri yakınsa mücadele `longestSeconds`, fark `clearGain` olunca `shortestSeconds` sürer; sonucu bu sürenin ortalama güç farkı ve en çok `luck` kadar şans belirler. Koşudaki mücadele daha uzaktan, `seeks` sınırları içinde başlar: savunmacı en çok `closeInSpeed` ile yana sokulur, önde ya da arkada kalırsa `catchUpRate` ile hızını ayarlar (hedefi `lookSeconds` ilerisidir). Aralık `touchMetres` altına inince yaslanma sayılmaya başlar; `closeInSeconds` içinde sokulamayan vazgeçer. `stays` sınırlarının dışına çıkan (dönen, duran, uzaklaşan) mücadeleyi bitirmiş olur. Yaslanılan taşıyıcı topu saklamak için durmaz, `lookMetres` ilerisine koşar.
- `duels`: jokey mesafesi/ikinci adam katsayısı/hızı, ayakla/kayarak uzanma ve hazırlık, tackling kaynaklı zaman/yön hatası, ayak/bacak etkin temas yarıçapı, gerçek top açıklığı ve gövde erişim marjı, sarı temkini, pres çarpanı, müdahale/kalkış süreleri, omuzda güç-hızdan yavaşlama, beat karşılaşma/kaçış sınırları. Başarı yüzdesi veya faul zarı yoktur.
- `refereeing`: fiziksel şiddetin hız/arkadan/kayma/topa oynama şansı ağırlıkları, sarı/kırmızı eşikleri, mevcut konumsal DOGSO ölçütleri, avantaj süresi/ilerlemesi; **geçici** serbest vuruş yerleşimi, 9,15 m, saha içi uzaklaşma yönleri ve kısa pas. Ceza alanı içi `penaltyPending` 7. işte gerçek penaltıyla değişecektir.
- Yeni oyuncu alanları `dribbling`, `strength`, `composure`, `tackling`, `positioning` de 0–100'dür; eski girdide yoksa `ball.defaultAttribute` uygulanır. `lab` fiziksel örneklerin eski zar sırasını değiştirmeden bu alanları türetir; uzun basma, son olay sayısı ve kısa işaret süresi de buradadır. İlk dokunuş katsayılarının ve pas tercihinin bu işteki değişme gerekçesi şartnamededir.

- `shooting`: xG'nin mesafe/açı/örtülme/kaleci/baskı/vücut katsayıları; yalnız karar ve istatistik içindir. Şut/pas fırsat değeri ve ortak mentalite etiketleri (`Temkinli/Dengeli/Cesur`), uzak şut sınırı, plase/sert/aşırtma hedef/gücü, kusursuz oyuncuda da sıfır olmayan yön/güç hata tabanı; her iki hatada ayrı baskı/koşu/dönüş payları, blok ve direk sekme katsayıları. Gol ihtimali zarı içermez.
- `goalkeeper`: reflexes kaynaklı tepki ve set olmama gecikmesi, açıortayda konum, set eşiği, adım/plonjon yatay/dikey erişim ve hızı; handling ile tutma/çelme/saptırma kalitesi; birebirde çıkış ve önceden açılan gövde/kol zarfı; elde taşıma/elle atma/elden uzun vurma; son an zorluk işareti ve DOGSO'da perspektif payı.
- `match`: 2.700/5.400 saniyede devre/bitiş, gol/devre kısa bekleyişi, oyuncuları ışınlamadan santraya yerleştirme payları ve gerçek ilk pas; **geçici** kısa korner mesafesi. `ball.radius` topun tamamının kale çizgisini geçmesi ve direk temasında kullanılır.
- `finishing` ve `gk.reflexes/handling/oneOnOne` 0–100'dür. İki takım aynı şemayı kullanır; kaleci alanları oyuncunun `gk` nesnesinden veya deney girdisindeki `attributes.gk` üzerinden alınabilir. Eksikler `ball.defaultAttribute` olur; geçersiz verilen değerler reddedilir. Laboratuvar bunları eski fiziksel özelliklerin zar sırasını değiştirmeden türetir. `lab.doubleTapMilliseconds` top sahibine iki kez dokunarak şut istemenin süresidir.

Denge 1 ekleri:

- `boxDefending`: kale uzaklığıyla etkinleşen ortak blok boy/en/zarfı, kademeli geçiş mesafesi, iki markajın kale tarafı ve positioning payı, penaltı noktası çevresindeki dönen top görevi. Savunmacıyı hedefe ışınlayan sayı yoktur.
- `shooting.blockRadius`: şut kararının izdüşümü ve gerçek hızlı şut temasının tek yarıçapı; pas/serbest top kontrol yarıçapı değildir. `minimumDecisionXg`, xG eğrisi ve şutun diğer seçeneklerle puan ağırlığı, tam örtülmüş yolu beklemek yerine gerçek fırsatta vurmayı belirler. Sonuç sayacı okunmaz.
- `duels.footRadius/legRadius`: uzanan ayağın süpürme ve bacak temas zarfı. `cooldownSeconds`: ardışık müdahale bekleyişi. `recklessSlideSpeed/recklessStandingSpeed`: top sonrası **gerçek bacak kesişimi de varsa** tehlikeli devam teması eşiği; kendiliğinden faul üretmez.
- `goalkeeper.tipSpeedFactor/tipSideWeight`: fiziksel parmak ucu temasının ileri ve yana hız bileşenleri. Uzanma başarısı için kura yoktur; dokunup yine gol olan top kurtarıştan düşer.
- `reporting`: sabit 50 tohumun ilk referansları ve şut/kaleci/xG/müdahale dilim sınırları. Futbol davranışından ayrıdır; `sim:report` en az 50 maç çalıştırır. `--strength` aynı kadroları karşılaştırır; `--experiments` pahalı deneyin seçilmiş parçalarını yeniden çalıştırabilir.
- `lab.shotMap`: xG'den nokta alanına ölçek, en küçük görünür nokta ve sonuç renkleri. Şut sayısına veya fiziğe etkisi yoktur.

`reporting.controlledShots`: aynı atış konumları, set kaleci derinliği, +10 özellik artışı ve kısa uçuş süresi; finishing ve reflexes etkisini maçın sonraki RNG akışından ayıran eşlenmiş deney içindir. Normal/set kaleci ön erişimi 1,15/1,25 m, set olmama ek tepki payı 0,04 sn olarak kalibre edildi; plonjon sınırı değişmez.

Raporun `milliseconds` alanı performans ölçümüdür, deterministik sonuç değildir. CI kaydedilen maç/güç/kontrollü şut sayaçlarını yeniden üretip `tools/sim-report/compare.cjs` ile karşılaştırır; yüzdelik ve istisnalar tarihli raporda açıklanır.

`balance.json.shortMatchFlow`: yalnız doğal süreli maçta taşımanın olumlu varış güvenliği puanı tavanı (saniye), pas/taşımada kale mesafesi kazancı puanı (metre başına) ve ileri destek uzaklığı. Referans laboratuvar bu ayarı kullanmaz; top/oyuncu hızı, şut veya kaleci sonucu katsayısı değildir.

## match-sim-keeper-animation.json (`KEEPER_ANIMATION_DATA`)

Yeni kariyer 3D kalecisinin yalnız görsel hareket süreleri, dalış/iniş/destek kemik pozları ve zemin payları. Kayıtlı kalkış klibinin çömelme zamanı; gözlenmiş önceki kurtarış için kısa çizim ufku. Fiziksel erişimi, topu, gol dengesini veya maç süresini değiştirmez. `pose.readyPerSecond`: hazır duruşa inip kalkmanın hızı.

## match-sim-watching.json (`WATCHING`)

Topu olmayan oyuncu yer değiştirirken nereye bakar. Yalnız kariyer kurallarıyla oynanan maçlarda geçerlidir; topu taşıyan, ona müdahale eden ve senin yönettiğin oyuncu bunun dışındadır. Kaleci seçiliyken de kurala uyar, çünkü çubuk onu yürütmez.

- **`atHimMetres`:** top bundan yakındaysa (elinden yeni çıkmışsa) topa dönmez, baktığı yere bakmayı sürdürür.
- **`footwork`:** gözü başka yerdeyken ayakların hızı, en yüksek koşu hızının payı olarak: yana `sideShare`, geriye `backShare`. `pushShare`: bu ayaklarla bir adımda kazanabileceği hız, düz koşudaki ivmenin payı olarak.
- **`outfield`, `marker`, `keeper`:** saha oyuncusu, adam tutan ve kaleci. Hedefine `standsWithinMetres` kaldıysa durur ve topa döner. `runsFromMetres`'ten uzak hedefe dönüp koşar; zaten topa bakıyorsa (`seesDegrees`) ancak `keepsLookingMetres`'ten sonra. Yan ya da geri adımla ulaşabileceği hızın `slowEnough` katından hızlı gidiyorsa veya adamı o kadar hızlı koşuyorsa da döner. `retreatsWithinMetres`: kaleci bu kadar yakınındaki ve önündeki topa sırtını dönüp kalesine koşmaz, geri geri gider.
- **`marking`:** adam tutan oyuncu topla adamının arasına bakar: yolun `share` payı kadar, en çok `halfTurnDegrees`.
- **`crossing`:** takım arkadaşının ortasını kale önünde bekleyen oyuncu topla kalenin arasına bakar (aynı iki sayı): gövdesi kaleye açık, gözü toptadır.
- **`turning`:** koşmaya başlayan oyuncu gideceği yere bakmıyorsa (`aheadCosine`) ve o yöne `goesSpeed`'den hızlı gidiyorsa önce gövdesini çevirir.

## match-sim-team-defence.json (`DEFENCE_DATA`)

Topu olmayan takım birlikte nasıl durur. Yalnız kariyer kurallarıyla oynanan maçlarda geçerlidir; iki takım ve iki mod aynı sayıları kullanır. "Kaleye uzaklık" kendi kale çizgisinden metredir.

- **`backLine`:** dörtlü çizginin yeri. `metresByBall`: topun kaleye uzaklığına göre çizginin uzaklığı; dördü de aynı topu okuduğu için birlikte çıkar ve iner. Topun yeri olarak yoldaki pasın gittiği yer `readsPassShare` kadar sayılır. Taktik ("savunma hattı", yaklaşım) ile topçunun rahatlığı `tacticsFromMetres`'ten sonra karışmaya başlar, `tacticsFullMetres`'te tamdır: topçu baskı altında ya da sırtı dönükse çizgi `stepsUpMetres` çıkar, yüzü kaleye dönük ve boşsa `dropsOffMetres` iner (en yakın savunmacı `pressedWithinMetres` içindeyse baskıda, `freeFromMetres` ötesindeyse boş). Top `waitsWhileBallMetres`'ten uzaktayken geride kalan arkadaşını bekler: çizgi onun en çok `waitsFromMetres` önünde durur. `gaitMetres`: yerine bu kadar uzaksa tırıs, koşu, depar. `blockAheadShare`: orta saha ile hücum hattının çizgiden ne kadar ileri çekildiği.
- **`press`:** topa kim gider. `everywhereWithinMetres` içinde her zaman biri; daha uzakta takımın pres mesafesi geçerlidir. Topçunun önünü ilk kim keserse o gider: önündeki `looksAheadSeconds` saniyesine `looksEverySeconds` arayla bakılır, durulacak yer topçunun `goalSideMetres` kale tarafıdır, önüne hiç geçemeyen `neverMeetsSeconds` geç sayılır. Çizgiden çıkmak (`leavesLineMetres` ötesi) metresi `leavesLineSecondsAMetre`, en çok `leavesLineMostSeconds` geç sayılır. Basan `keepsAtItSeconds` öndedir, böylece iş her an el değiştirmez. Topa `withinReachMetres` yakın olan hemen alır. Kararını beklemeden davranan: pas vurulduğunda herkes, `seesAtOnceMetres` içinde üstüne `comesAtHimSpeed` (m/sn) ve üstüyle gelinen. Buluşma yerini `foreseesLeastShare` + `foreseesSkillShare` × yer tutma kadar önceden okur. Oyuncu modunda senin adamın topçuya `steeredWithinMetres` yakınsa ya da ona `steeredClosingSpeed` ile koşuyorsa basan sayılır, arkasını takım arkadaşı kapatır.
- **`afterLoss`:** topu kaybedince. Presi `huntingPress` olan takım topu her yerde kovalar; `waitingPress` ya da `waitingApproach` olan, yerine `sprintsFromMetres`'ten uzaksa deparla döner.
- **`cover`:** basanın `behindMetres` arkasındaki adam. Orası çizgiye `onLineWithinMetres` yakınsa çizgiden biri, değilse orta sahadan biri durur.
- **`marking`:** kaleye yakın rakiplerin paylaşımı. Çizginin `aheadOfLineMetres` önüne ve kaleye `withinMetres` uzaklığa kadar olan, yanda `besideMetres` içindeki herkese bir adam; en çok `farthestMetres` uzaktan. `keepsManMetres`: elindeki adamı bırakmamak için pay. `outOfLineCost`, `midfieldInTheLineCost`, `attackerCost`: çizgiden çıkan savunmacının, çizgiye giren orta sahanın ve forvetin metre bedeli. Savunmacı adamı için çizgiden en çok `leavesLineMetres` çıkar, arkasına `followsMetres` iner; top kaleye `letsRunFromMetres`'ten yakınsa sonuna kadar gider. `leadSeconds`: adamının biraz sonraki yerine bakar.
- **`cross`:** top kaleye `ballWithinMetres` yakın ve `ballWideMetres` yandayken orta beklenir: yakın direk (`postMetres`), penaltı noktası (`spotMetres`) ve uzak direkte (`farPostMetres`) `mannedWithinMetres` içinde biri yoksa en yakın savunmacı oraya geçer; çizginin en çok `behindLineMetres` arkasına.
- **`lanes`:** kalan orta saha ve forvetler pas yolunda durur. Topun en çok `behindBallMetres` arkasındaki sahipsiz rakiplere bakılır; `nearMetres` içindeki en yakın adam yerinden en çok `shiftMetres` çıkar ve rakibin `shadowShare` kadar top tarafında durur. `keepsOffMetres`: basan ve örten dışındaki orta saha ve forvetler topa bundan yakın durmaz.

## match-sim-keeper-saves.json (`SAVES`)

Kalecinin şutu karşılaması. Yalnız kariyer kurallarında geçerlidir; uzunluklar metre, süreler saniyedir.

- **`angle`:** yerini bulduğunda (`arrivesWithinMetres`) durur; top küçük oynamalar yaptıkça `restlessMetres` dolmadan yeniden kıpırdamaz. Top dip çizgiye yakınken direğin önünde durur ve çizgisine doğru geri çekilir, en çok `nearPostMetres` kalana kadar.
- **`caughtMoving`:** şut geldiğinde yürüyorsa tepkisi hızının her m/sn'si için `delaySecondsPerSpeed` gecikir (en çok `maximumDelaySeconds`); ters yana gidiyorsa `wrongFootedShare` katı.
- **`memory`:** aynı oyuncu üst üste `shots` kez aynı köşeye vurduysa kaleci orayı bekler: yine oraysa `soonerSeconds` erken, öbür köşeyse `laterSeconds` geç davranır. Ortadan `cornerFromMetres`'ten az açılan şut köşe sayılmaz.
- **`hands`:** topu gövdesinin `forwardMetres` önünde karşılar; penaltıda çizgi boyunca uçtuğu için `penaltyForwardMetres` önünde. Parmak ucuyla değilen penaltı bu yüzden çoğu kez yine de girer.
- **`pointBlank`:** daha tepki vermeden yanından geçen topa ancak gövdesi (`metres`) ve o ana kadar açılabilen kolu bacağı (`spreadMetresPerSecond`) değer.
- **`technique`:** kurtarış seçimi. Topun yana uzaklığına göre dümdüz (`straightMetres`), bir adım yan (`sideMetres`), tek elle uzanma (`stretchMetres`, `stretchDifficulty`); yüksekliğe göre yerden (`lowHeight`), göğüs (`chestHeight`), yandan yakalama (`sideHeight`). `foot`: yakından gelen alçak topa ayak. `keepsWithinSeconds`: buluşmaya bu kadar kala teknik değişmez. `leavesBeyondMetres`: direğin bu kadar dışına gidene atlamaz. `rootedSeconds`: buluşmaya bu kadar kala tepki verdiyse yalnız kolunu kaldırır ya da ayağını uzatır (`flinch`). `missedDifficulty`: yetişemediği topta parmakların bittiği yer.
- **`body`:** topa uzanırken kalçanın yeri: kolun erişimi (`handReachMetres`), topun yüksekliğine göre kalça (`lowestHips`, `hipsPerBallHeight`), inerken kayma (`slideSharePerMetre`, `maximumSlideMetres`) ve yerdeki kalça (`groundHips`).
- **`down`:** yerde. Top oyundayken (`live`), kucağındayken (`caught`) ve gol yedikten sonra (`beaten`) ne kadar yattığı ve ne kadar sürede kalktığı; diz üstünden kalkma (`kneelSeconds`). Yerdeyken erişimi `reachMetres` + uzanmanın `extensionShare` payı. Yanında duran topu (`gatherMetres`, `gatherHeight`, `gatherSpeed`) yuvarlanıp alır.
- **`deflection`:** tutamadığı topun nereye gittiği: yumruk, ayak ve göğüs için ileri, yana ve yukarı.

## match-sim-keeper-view.json (`KEEPER_VIEW`)

Kariyer kalecisinin çizimi. Motorun söylediği buluşmayı okur, oyunu değiştirmez.

- **`attempts`, `historySeconds`:** çizime son kaç kurtarış denemesinin, ne kadar geriye kadar verildiği.
- **`stance`:** top `readyMetres` içindeyken hazır duruş; `spreadFromMetres`-`spreadAtMetres` arasında yaklaşan rakibe karşı büyüyen duruş, vuruş hazırlığında `windUpShare` kadar. `standsBelowSpeed` altında tam, `runsAboveSpeed` üstünde hiç.
- **`gestures`:** oyun durunca: `proudFromMetres`'ten uzağa uzandığı kurtarıştan sonra yumruğunu sıkar; `ordersWithinMetres` içindeki rakip kornerinde ve frikiğinde `ordersAfterSeconds` sonra adamlarını yerleştirir.
- **`push`, `contact`, `fall`, `rise`:** sıçrayış, topa değdiği andaki gövde, düşüş ve kalkış. `recoverSeconds`: ayakta kurtarıştan sonra duruşuna dönmesi; `jump.landsAt`: havada aldığı topla bu sürenin hangi payında yere iner. `gather`: boştaki topu alırken önceden eğilmesi.
- **`throw`:** elle atış: topu iki elinden atan eline almasının süresi (`oneHandedSeconds`) ve hareketin toplam süresi (`lastsSeconds`).
- **`gloves`, `boot`:** avucun ve ayağın top üstündeki yeri, elin topu ne kadar izlediği (`followSeconds`, `followMetres`), topu göğsüne çekmesi (`pullSeconds`), bırakması (`relaxSeconds`).

## match-sim-gaze.json (`GAZE`)

Bütün oyuncularda başın ve gövdenin topu izlemesi; yalnız çizimdir. Topla oynayan, vuran, düşen ve sevinen oyuncunun başı kendi hareketine bırakılır.

- **`neck`:** boynun sınırı: yana, yukarı, aşağı; `share`: dönüşün boyuna düşen payı, kalanı baş yapar. `eyesDegrees`: son dereceleri gözler tamamlar.
- **`trunk`:** top `fromDegrees`'ten yandaysa göğüs de fazlasının `share` payı kadar, en çok `maximumDegrees` döner.
- **`pace`:** başın ne kadar çabuk ve en çok hangi hızla döndüğü.
- **`behind`:** top `fromDegrees`'ten arkadaysa ve oyuncu `runningSpeed` üstünde koşuyorsa, `periodSeconds` içinde `looksShare` payı kadar omzunun üstünden topa, kalanında önüne bakar.

## frame-pace.json

Ekranın çizim sıklığı, saniyedeki kare olarak. `picturesPerSecond`: normal sıklık (daha hızlı ekranlarda da üst sınır). `batterySaverPicturesPerSecond`: "Pil dostu" açıkken. `earlyMilliseconds`: ekranın tazelenmesi hiçbir zaman tam vaktinde gelmez; bir kare vaktinden en çok bu kadar erken çizilebilir. Motorun adımı (0,1 sn), oyun hızı ve tuşlar bunlara bağlı değildir.

## match-sim-view.json
Ortak 3D tribünün sıra ölçüleri, iki yerleşim planı, deplasman sınırı, kıyafet paleti ve ayrıntı eşikleri `crowd` alanında tutulur.

`footballer` futbolcunun yazı yerleşimi, saç, krampon ve ayrıntı eşiklerini, `footballer.figure` boyun, kilonun ve yapının gövdeyi nasıl değiştirdiğini, `footballer.face` yüz resminin nasıl boyandığını (göz ve kirpik yerleri, benler, kırışık derinliği, saç çizgisinin resimde en çok kaç piksel gerileyebileceği; son sayı değişirse katmanlar yeniden üretilir); `footballerLight` ten ve formanın ışığını; `closeGround` yakın çimi ve gölgeyi; `renderer` çözünürlük korumasını taşır. Ayrıntılar: `docs/footballer-model.md`.

Yeni motorun salt okuyan 3D görünümünün temas penceresi, çizim/kamera/radar ölçüleri ve mevcut forma renkleri. Futbol, fizik, RNG ve eski 3D hız ayarlarını değiştirmez. `pose.reachMetresPerSecond` ayağın sürülen topa uzanma hızı, `footReachFadeMetres` erişim dışına çıkan topu bırakma mesafesi, `bodyTurnRadiansPerSecond` çizilen vücudun en hızlı dönüşü, `takingHeight` rakibin topuna ayakla uzanılan en yüksek top, `slideReachSeconds` kayan oyuncunun ayağını temastan ne kadar önce topa uzatmaya başladığı, `slideAheadMetres` kayarken bacağın gövdenin en az ne kadar önünde kaldığı, `actionEntrySeconds` çalım, kafa ve müdahale pozuna son kareden geçme süresi. `carrierBody`: topla dönen oyuncunun gövdesi gittiği yönden en çok ne kadar ayrılır (`[m/sn, radyan]`): koşarken az, yavaşladıkça çok; `turnedAwayInTrick` çalım sırasında; `ballBeside`: topu arkasında kalan oyuncu, ayağı yetişecek kadar topa döner, koşarken dönmez. `restartFeet.stepSeconds` ve `stepLift`: koşusuz duran topta vuran ayağın topa adımının süresi ve yüksekliği.

`standingPoke` ayakta müdahalenin çizimi: denge ayağı `plantStart` anında ya da topa uzanınca `standSeconds` içinde yere basar, müdahaleden önce durduğu yerden en çok `farthestMetres` ayrılır, `releaseStart`-`releaseEnd` arasında bırakılır. O ayak üstündeyken gövde en çok `turnRadiansPerSecond` ile döner; böylece basan ayak kalkmaz. `falls` düşüşlerin çizimi: motorun söylediği yön oyuncunun önünden en çok `aheadRadians` saparsa öne (`fallForward`), arkasından en çok `behindRadians` saparsa geriye (`fallBack`), arada kalırsa yana düşer. `tilts` gövdenin öne ve yana eğimi, `tiltTiming` ve `restWeight` bu eğimin ve yere yatmanın düşüş süresindeki payları, `groundClearance` ve `hipsMetres` yere değen kemiklerin çimden yüksekliği.

`atmosphere.passing`: takım topu ayaktan ayağa çevirirken kendi tribününün yükselmesi: kaçıncı pasta başlar (`firstPasses`), pas başına ne kadar (`moodPerPass`), en çok ne kadar (`mostMood`) ve sayının ekranda söylendiği paslar (`saidAt`). `atmosphere.dribbling`: aynı atakta geçilen her adamın tribünü ne kadar yükselttiği (`moodPerMan`; üst sınır `mostMood`) ve sayının kaçıncı adamdan başlayarak söylendiği (`saidFrom`).

## match-sim-bodies.json (`BODY_DATA`)

Oyuncuların birbirine değmesi ve rakibin topunu almak. Yalnız kariyer kurallarıyla oynanan maçlarda geçerlidir.

- **`contact`:** iki gövdenin merkezleri en çok `coreMetres` yaklaşır; yaklaşma son `settleSeconds` içinde yumuşakça durur (`passes`: kalabalıkta kaç kez hesaplandığı, `lookMetres`: bundan uzaktakilere bakılmaz). İç içe başlayanlar en çok `separationSpeed` ile ayrılır. Kaybedilen hızın `slip` kadarı (en az `minimumSlip` payı) yana kayar, böylece kimse kimseye takılmaz. `minimumPush` altındaki itiş kaydedilmez.
- **`hold`:** yerini koruma gücü = kilo (`defaultWeight`: kilosu bilinmeyen) × (`strengthFloor` + `strengthRange` × güç/100) × duruş. İtene yüzü dönükse `facing` kadar artar; topu saklayan sırtıyla `shielding` kat dayanır.
- **`shield`:** topu saklayan oyuncu (senin yönettiğin de, takımınki de): `threatMetres` yakınında rakip varken ve `standsBelowSpeed` altına yavaşlayınca yan döner (gövde topla `sideOnRadians` açı yapar, en çok `bodyRadiansPerSecond` ile; pas verebileceği arkadaşı böyle `behindHimRadians`'tan arkada kalıyorsa öbür yana döner) ve topu ayağından `ballMetres` uzakta, rakiplerin arasındaki en geniş boşluğun ortasına yuvarlar (en çok `rollSpeed` ile yaklaşır veya uzaklaşır). Topu çevirme hızı: rakip `pressedMetres` yakınında değilken `freeRadiansPerSecond`, bir ayak topa uzanırken `pullRadiansPerSecond` × beceri, bunun dışında `turnRadiansPerSecond`; bu sonuncusu baskı sürdükçe `tiresSeconds` + `tiresSkillSeconds` × beceri içinde `tiredShare` payına iner. Beceri, güç ile topla sürmenin ortalamasıdır. `turnGain`: yön değiştirmenin çabukluğu; `keepsGapShare`: genişlikleri yakın iki boşluktan topun bulunduğunu yeğleme payı.
- **`standing`:** topla duran rakibe baskı. `standsBelowSpeed` altında `patienceSeconds` duranın üstüne `joinMetres` içindeki en yakın iki savunmacı gelir; `pushedSeconds` kısa bir itilme durmayı bozmaz. Yeni müdahale etmiş olan `waitsMetres` daha uzaktaymış gibi sayılır, topu yeni kaptıran `robbedSeconds` katılmaz. Yakındaki `leaderMetres` uzaklıkta topun açık yanına dolanır (`strideRadians` + `strideSkillRadians` × beceri adımlarla; güçlü oyuncu onu `heldOff` üssüyle yavaşlatır), ikincisi `helperMetres` uzaklıkta öbür yanı `otherSideRadians` geriden kapatır. `hurriesFromMetres` uzaktan koşar, `nearMetres` içinde kısa adım atar. Top adamın arkasındaysa (`eitherWayRadians`) tek savunmacı `feintSeconds` + rastgele `feintVariesSeconds` arayla yan değiştirip onu ters yana döndürmeye çalışır. Ayağını uzatması için top `pokeMetres` içinde ve adamın bacağından `legsMetres` + `carefulMetres` × (1 − beceri) açıkta olmalıdır; anını görmesi `looksSeconds` + `looksCarefulSeconds` × (1 − beceri) + `looksHeldOffSeconds` × güç farkı sürer. Ayak topu en çok `pastBallMetres` geçer, bacağa dalmaz.
- **`path`:** hedefe giderken yoldaki oyuncunun etrafından dolaşma: rakibe `clearanceMetres`, takım arkadaşına `teamMateClearanceMetres` pay bırakılır; en çok `lookSeconds` (ve `lookMetres`) ilerisine bakılır, en çok `maximumTurn` radyan dönülür. Yolu topu taşıyana `carrierBallSide` metreden yakın geçecek olan top tarafından dolanır. `setOffSpeed`: duran oyuncu bu hızla yola çıkmış sayılır (m/sn).
- **`taking`:** rakip takımın topu ancak ayak değince alınır: top `strideMetres` yakınına gelince, daha uzaktan geçiyorsa en çok `stretchMetres` uzatılan bacakla; saklanan top ancak `feetMetres` yakınına, ayağının dibine gelince. Pas yeni çıktıysa (`reflexSeconds`) ayağını uzatacak zamanı yoktur: topu ancak bacağına (`legsMetres`) çarparsa keser. Topa giden hedefini topun `throughMetres` ötesine koyar, yani yolda yavaşlamaz. Müdahale eden ayak topu `lungeMetres` içindeyse kazanır, daha uzaktaysa ancak ucuyla dürter ve top boşta kalır. Topa giden `patienceSeconds` içinde varamazsa vazgeçer; saklayan oyuncunun `shieldMetres` yakınından geçerek ya da topu ayağının dibinde (`closeMetres`) tutandan uzanılmaz; açtığı top ise sahipsizdir, savunmacı müdahale etmez, topu alır. Dokunuş çizime en çok `foreseenSeconds` önceden haber verilir.
- **`push`:** art arda gelen itişler `memorySeconds` içinde toplanır; toplam `staggerSpeed` (m/sn) olunca oyuncu sendeler. Topla oynayanı ya da `goingForMetres` içindeki boş topa gideni arkadan `foulSpeed` ve üstü bir hızla itmek fauldür: iten arkasındadır (`behindCosine`), itiş koştuğu yönedir (`alongCosine`, `foulRunningSpeed` üstünde koşarken). Yandan, omuz omuza temas serbesttir.
- **`balance`:** denge kaybı. `outmuscled` omuz mücadelesini kaybeden, `wrongFooted` çalıma kanıp ağırlığı ters ayağında kalan, `lunge` boşa müdahale eden, `knee` tek dizi yere değen, `fall` düşen oyuncu. `longestSeconds` eksi `skillSeconds` × çeviklik sürer, bu sırada hızının `speedRatio` payıyla koşar; `grounded` olanlar bu sürede oynayamaz. `pushSpeed`: bu hızda itilen, `tackleSpeed`: bu hızda bacağına girilen bu duruma düşer.
- **`legs`:** kayarak müdahalede bacağa çarpış `slideAddsSpeed` kadar sert sayılır. Koşarken bacağına girilen koştuğu yöne düşer; ayağın süpürme yönü `sweepSpeed` (m/sn) kadar ağırlık taşır.

## match-sim-bodies-view.json (`BODY_VIEW`)

Temasın çizimi; motorun kaydettiği itişi okur, oyunu değiştirmez. Uzunluklar metre ve oyuncunun boyuna göredir.

- **`touch`:** tepki, iki oyuncu `farMetres` yakınına gelince başlar, `nearMetres`'te tamdır. Son itişten `lastSeconds` sonra biter. `comesSeconds` ve `goesSeconds`: gelişinin ve gidişinin yumuşaklığı.
- **`torso`:** itilen (`shoved…`) ve yerini koruyup yaslanan (`brace…`) oyuncunun gövde eğimi ve dönüşü; `headShare`: başın dik kalmak için geri aldığı pay.
- **`arms`:** `between` iki gövde arasında bükülen kol, `balance` denge için öbür yana açılan kol, `guard` top saklayanın rakibe uzattığı kol (`farMetres` yakınındaki rakip için; önündeki rakibe uzanmaz: `frontCosine`; el rakibin ortasına `bodyMetres` kala durur, yani gövdesine dayanır). `share`: kolun oraya ne kadar gittiği.
- **`room`:** `nearMetres` yakınındaki oyuncunun boynuna baş `headMetres` yaklaşırsa sırt en çok `straightensRadians` dikleşir.
- **`step`:** itildiği yana attığı denge adımının boyu ve bu sırada ayakların ne kadar çabuklaştığı.
- **`staggers`:** dengesini kaybedenin sendelemesi ne kadar belli olur: omuz mücadelesini kaybedende `outmuscled`, çalıma kananda `wrongFooted`, boşa müdahale edende `lunge`. Sürenin son `fadesShare` kadarında yavaş yavaş biter.

## player-passes.json (`PASS_DATA`)

Oyuncunun kendi pasları (Pas, Ara pası, Orta): kime, nereye, ne hızla. Yapay zekânın pasları buradan okunmaz.

- **`usualPower`:** gücü söylenmeyen pasın gücü (0-1).
- **`choice`:** kime. Parmağa ekranda en yakın duran arkadaş; ondan en çok `sameWayDegrees` ayrı duranlardan yolu açık olan. `minimumMetres`'ten yakındaki sayılmaz; `farMetres`'ten uzaktaki metre başına `degreesPerFarMetre`, kendi kalecisi `keeperDegrees` geride başlar. Kimse parmağa `shownDegrees` kadar yakın değilse o yöndekilerin en iyisi.
- **`openness`:** yol ne kadar açık. Topla ona en çok yaklaşan rakip arasında kalan boşluk; `enoughMetres`'ten fazlası daha iyi sayılmaz. Alıcının yetişemeyeceği pas `unreachableCost` kaybeder.
- **`useful`:** joystick boşken açık yola eklenen ağırlıklar: ileri gidilen metre, alıcının çevresindeki boşluk, alışılmış mesafeden (`usualMetres`) uzaklık.
- **`arrival`:** topun alıcıya varış hızı (m/sn): kısa basış `tapSpeed`, tam basış `fullSpeed`.
- **`lead`:** koşan arkadaşın önüne. Buluşma noktası `guesses` kez yeniden hesaplanır; `shares` koşusunun ne kadarının verileceğidir (içe pasta `toFeetShares`), koşusunu bozmayan `worthSeconds` kadar iyidir. `marginMetres`: çizgiden uzaklık.
- **`oneTouch`:** top gelirken basılan pas kontrol edilmeden oynanır. Top `highestMetres`'ten yüksekse ya da hedef hiçbir ayak tekniğinin `turnDegrees` yakınında değilse önce kontrol eder. Vuruş hatası `errorFactor` katıdır. Pas çıktıktan sonraki `impatientSeconds` içinde ikinci basış aynı pasın sabırsız tekrarı sayılır.
- **`meeting`:** pası bekleyen, topun yolunda koşusuyla yetişeceği ilk yerde buluşur: oraya `atHisFeetMetres` kadar yaklaşabiliyorsa yetişmiş sayılır.
- **`outlook`:** Pas basılıyken işaretin rengi: yolda en yakın rakibin uzanabileceği yerle top arasında `openMetres` varsa açık, `tightMetres` varsa dar, daha azsa kapalı.
- **`mark`:** alıcının ayaklarının önündeki yay: yarıçapı, köşe sayısı, açıklığı (`arcDegrees`) ve kenara ne kadar yaklaşabildiği (`screenEdge`). Adamın `bodyHeights` yüksekliklerinden (metre) hiçbiri görüntüde değilse yay yerine o kenarda, topla adam arasındaki doğrunun üstünde, aynı renkte küçük bir ok durur.
- **`through`:** arkadaşın `aheadMetres` kadar önündeki yerler, dümdüz ya da kaleye doğru (`towardsGoal`). Her yer için üç vuruş denenir: orada ölen ve daha sert yer pası (`arrivalSpeeds`, varış hızı m/sn) ile savunmanın üstünden aşırtma (`chip`; `cost` kadar geride başlar). Alıcı, top `rollOnMetres` daha yuvarlanmadan orada olabilmelidir, yoksa `unreachableCost`. Basış `tapMetres`-`fullMetres` arası bir uzaklık ister, ondan sapmak `awayFromWishedCost`. Rakibin önünde varmak en çok `raceSeconds`, geçilen her rakip `pastManWorth`, savunmanın arkası `behindWorth` kazandırır; koşucudan sonra gelen top her saniye için `lateBallCost` kaybeder, yoksa koşucu durup beklerdi; `farMetres`'ten uzakta duran arkadaş metre başına `farMetreCost` kaybeder, yoksa boştaki joystickle yarım saha öteye atılırdı; geriye giden `backwardsCost`, ofsaytta duran `offsideCost` kaybeder.
- **`cross`:** kalenin önündeki alan (`area`), koşan adamın oraya ne kadar kayacağı (`shares`), rakipten önce varmak, kaleye yakınlık (`goalMetreCost`), ortanın kısalığı (`hangingMetreCost`: uzun orta havada kalır, herkes yetişir), havadan iyi olmak (`aerialWorth`), yetişemeyen `unreachableCost`, ofsaytta duran `offsideCost`.

## match-sim-restarts.json (`RESTART_DATA`)

Doğrudan frikik mesafe/açı/beceri kararı, koşu mesafesi ve gerçek temas yarıçapı; frikik çıkış hızı ve barajın tepki/sıçrama zarfı. Sonuç zarı yoktur. Aynı ortak top uçuşu ve oyuncu hareket sınırlarını kullanır. `aerial.halfVolley`: yerden yeni sekmiş ortaya yarım vole için topun en fazla yüksekliği ve en az yükselme hızı. `aerial.foreseen`: durdurmadan vurulacak topun önceden görülmesi: kaç saniye ileri (`latestSeconds`) ve hangi aralıkla (`lookSeconds`) bakıldığı, top kaç metre yakındayken (`nearMetres`), bekleyenin en yüksek hızı (`standsBelowSpeed`), topa vücudun ne kadar önünde vurulduğu (`aheadMetres`) ve en uzak erişim (`reachMetres`).

`match-sim-restarts.json`: frikikte kapalı açıklığın beceri maliyeti, gerçek penaltı erken yönelim/Panenka koşulları ve ofsaytın noktasal mücadele/görüş/kasti oyun ölçüleri. Hareket ve sonuç mevcut fiziktedir. `match-sim-view.json.replay`: 360 kare sınırı (ekranın gösterdiği sıklıkta, yaklaşık 6 sn), 0,35× görsel tekrar ve eski yıldız kadraj ölçüleri; `offside`: eski sarı çizgi ve görünür olay kadrajı.

## ball-physics.json (`BALL_DATA`)

Topun fiziği: uçuş, sekme, kayma, yuvarlanma ve çarpma. Hepsini `core/sim/ball-path.js` ve `ball-impact.js` okur; oyunda topun nereye gideceğini soran herkes aynı hesabı kullanır. Yarıçap, yerçekimi ve yuvarlanma yavaşlaması `match-sim.json.ball` içindedir. Sayılar denge ayarı değildir, gerçek toptan ölçülmüş değerlerdir; kaynakları [top fiziği raporunda](../../docs/ball-physics-report.md).

- **`massKilograms`, `slipCoupling`:** topun kütlesi; içi boş topun dönüşe direncinden çıkan, kaymanın ne kadarının dönüşe gittiğini söyleyen katsayı.
- **`air`:** havanın yoğunluğu, direnç (`drag`: yavaş topta `slow`, hızlı topta `fast`; geçiş `crisisSpeed` m/sn çevresinde `crisisWidth` genişliğinde), dönen topu yana iten kuvvet (`lift`: en çok `most`, `spinScale` ne kadar dönüşte ona yaklaştığı), dönüşün havada sönme süresi (`spinFadeSeconds`) ve uçuşun hesaplandığı parça (`stretchSeconds`).
- **`turf`:** çimden sekmede geri kalan dik hız payı (`restitution`), sekerken (`friction`) ve kayarken (`slidingFriction`) sürtünme, bu hızın altında artık sekmediği eşik (`settlesBelow`, m/sn), kendi etrafında dönen topun yerde yavaşlaması (`swivelDeceleration`).
- **`frame`, `body`, `net`, `boards`:** direk, gövde ve eldiven, ağ, reklam panosu: aynı iki değer. `body.tilt`: gövdeden dönen topun ne kadar yukarı kalktığı. `net`: ağın derinliği, arkasının yüksekliği ve gol sonrası topun izlendiği süre.
- **`launch`:** ayaktan çıkış hızını bulan aramanın deneme sayısı, düzeltme payı ve yeterli yakınlığı (metre). `knownLobs`: pası düşünen oyuncunun baktığı, önceden hesaplanmış havadan toplar; kaç metrede bir (`gridMetres`), ayağın topa değdiği yer kaç metrede bir (`gridContactMetres`) ve yol kaç parçaya bölünüyor (`samples`). Aradaki uzunluklar iki komşusundan alınır.

## match-sim-strikes.json (`STRIKE_DATA`)

Pas ve şutun ayaktan çıkışı. `pass`/`shot`: tuşla vurulan topta en kısa hazırlık (`windupSeconds`), bırakınca bacağın inişi (`downswingSeconds`), koşarken şutun sığdığı son adım (`shot.lastStepSeconds`), nişan diğer tarafa geçince öbür bacağı getirme süresi (`legChangeSeconds`), takımın kendi vuruşunda hazırlık (`plannedWindupSeconds`). `maximumHoldSeconds` ayağın geride kalabileceği en uzun süre: tuş hâlâ basılıysa vuruş kendiliğinden çıkar, takımın kendi vuruşunda yeni hedef aranıyorsa ayak iner. `pressedSpareSeconds`: sırtında rakip olan oyuncu ayağını ancak pas yolu bu kadar payla açıksa kaldırır. `runningSpeed`: bu hızın üstündeki oyuncu tuş basılıyken bacağını germez, koşar. `chosenHeel`: topukla vuruşun, anını kendi seçen (takımın kararıyla pas veren) oyuncudaki açısı ve bedeli; dönecek zamanı olan topuğa başvurmaz, düğmeye basan oyuncu için `techniques` geçerlidir. `techniques`: her ayak tekniğinin kapsadığı açı (vücudun baktığı yöne göre, ayağın iç tarafına doğru derece), zorluğu ve en uzun mesafesi. `choice`: dönme, zayıf ayak, topun durduğu taraf ve kararı değiştirmeme ağırlıkları. `ballSpot`: hazırlıkta topun ayağın önünde yuvarlandığı nokta. Sonuç zarı veya isabet yardımı içermez.

`contacts`: her vuruşta ayağın topa değdiği yer, topun ortasından metre olarak; `across` ayağın iç tarafına, `above` yukarıya. Topun dönüşü yalnız buradan çıkar: içten değen top kıvrılır, üstten değen dalar, alttan değen havada kalır. `choice.curlCost`: plasede kaleciden uzağa kıvırmayan ayağın bedeli. `curl.least`: tekniği en düşük oyuncunun verebildiği falso payı; `curl.freeKickAcross`: serbest vuruşta falso sonuna kadar çekilince değilen yer. `freeKick` oyuncunun, `plannedFreeKick` takımın kendi kararıyla vurduğu frikik: alttan değer, top düz gider ve barajı zıplayan adamın yetişeceği yükseklikte geçer.

## match-sim-strike-view.json (`STRIKE_VIEW`)

Vuruşun 3D görünümü. Motorun hazırlık, karar ve temas anlarını okur, oyunu değiştirmez. `support`: denge ayağının adımı ve duruşu. `pushOff`: koşan oyuncunun vuran ayağının çimden kalkışı. Vuruştan sonra ayağı `match-sim-footing.json` devralır. Koşunun vuruşa hazırlığı `match-sim-view.json.pose` içindedir: `strideTiming` bacak döngüsünü topa ve vuruşa denk getirir, `shortSteps` pas tuşu basılıyken adımları kısaltır.

- **Bacağın saati:** `drawSeconds` geri çekilme, `downswingSeconds`/`longestDownswingSeconds` inişin en kısa ve en uzun süresi, `bootSpeed` inişte ayağın ortalama hızı (m/sn), `acceleration` topa yaklaşırken en çok ne kadar hızlandığı, `loweringSeconds` iptal edilen salınımın inişi, `groundingSeconds` bu inişte tabanın çime değdiği an. `heldShare`/`heldRunShare`: tuş basılıyken bacağın durduğu yer, duran ve `heldRunSpeed` hızında koşan oyuncuda.
- **Klip:** `backswing`, `extension`, `extensionSeconds`, `drawnWeight`, `followSeconds`: kaydedilmiş salınımın hangi parçasının ne kadar çizildiği.
- **`entry`:** vuruş kayma veya omuz mücadelesi gibi başka bir pozun ortasında başlarsa aradaki farkın eridiği süre.
- **`boot`:** topun yolundaki geri çekilme ve takip (`drawMetres`, `drawHeight`, `followMetres`, `followHeight`, `followSeconds`), koşan adımın geride bırakabileceği en uzun mesafe (`strideMetres`, `strideShare`), kısa dokunuşta küçük geri çekilme (`shortDrawMetres`, `shortDrawHeight`), temas noktası ve ayağın dönüşü (`turnsAhead`, `yawSeconds`: ayağın salınım boyunca yavaş yavaş dönmesi). `drawSpeed` (m/sn) ve `turnRadiansPerSecond` ayağın iki kare arasında gidebileceği en uzun yolu sınırlar.
- **`support`:** destek ayağının topun yanındaki yeri, adım süresi ve hızı, vücudun topa çökme payı.

## match-sim-footing.json (`FOOTING`)

Oyuncunun yere basışı; yalnız çizim, hız ve oyun kuralı değildir. Kaleciler de aynı ayarları kullanır.

- **`stepsPerSecond`:** gerçek hıza göre (m/sn) saniyedeki adım sayısı. Adım uzunluğu hız ÷ adım sayısından çıkar.
- **`gait`:** duruş, yürüyüş, koşu ve depar kliplerinin hangi hızda birbirine karıştığı (`standingSpeed`, `runSpeed`, `sprintSpeed`), geri geri koşu (`backwards`), klibin bacağı en çok ne kadar açabileceği (`longestShare`, `contactReachMetres`), frende adımların sıklaşması (`brakingRate`), yan koşuda bacakların çaprazlanmaması (`sidewaysShorter`, `sidewaysSpread`) ve kalçanın inip kalkmasının ne kadarının kaldığı (`hipBounce`; ortalama yükseklik `hipFollowSeconds` süresinde izlenir) ve koşarken kalçanın ne kadar alçak durduğu (`hipDropMetres`; arkadaki ayak böylece yerde daha uzun kalır).
- **`balance`:** çizimin gerçek hızı ne kadar arkadan izlediği (`followSeconds`), en sert sayılan fren (`hardestBrake`, m/sn²), gövdenin ivmeye karşı yatması (`leanShare`, `steepestDegrees`), dizlerin esnemesi (`sinkMetres`, `sinkAcceleration`, `forwardSinkShare`) ve ayağın itiş yönünün tersine basması (`footShare`, `farthestFootMetres`).
- **`footing`:** basan ayağın ne zaman kalkacağı (`liftHeight`, `strayMetres`, `strayRadians`, `easyStrain`: kalça açısının rahat sayılan payı), adımın süresi ve yüksekliği (`stepSeconds`, `secondsPerSpeed`, `secondsPerTurn`, `liftMetres`, `liftShare`, `highestMetres`, `clearMetres`), ayağın iki kare arasında gidebileceği en uzun yol (`swingSpeed`, `reachSpeed`, `climbSpeed`, `bootTurnSpeed`; topa uzanırken `touchSpeed`), çime inişi (`landHeight`, `dropHeight`, `settleSpeed`, `touchdownSpeed`, `settleSeconds`) ve kalçanın basan ayağa inmesi (`sinkMetres`, `sinkSpeed`, `sinkSeconds`, `sinkAcceleration`, `legShare`). `followSeconds`: temastan sonra vuran ayağın topa bırakıldığı süre. `elsewhereMetres`: oyuncu bundan uzağa taşınırsa (santra, duran top) ayaklar yeniden konur, peşinden sürünmez. `offFeet`: ayakta olmadığı pozlar; bunlarda ayak kilidi yoktur. `fallSeconds`: kaymaya veya düşmeye son duruşundan ne kadar sürede geçtiği; `leaveSeconds` dalışta ve röveşatada yalnız bacaklar için aynı süre. `kneeSeconds`: yerden kalkarken dizin ayak ucunun yönüne dönme süresi. `supportSeconds`, `supportMetres`: bastığı ayak topa giderse öbür ayağın kalçanın altına attığı küçük adım. `draggedMetres`: kalça veya bilek sınırı basan ayağı bundan fazla çekerse ayak kayacağına kalkar.

## match-sim-leg-joints.json (`LEG_JOINTS`)

Bir insanın kalçası, dizi ve bileği ne kadar gider; yalnız çizimdir. Çizilen her bacak (iki takım, kaleciler, çalımlar, ağır çekim, "İzle" sahneleri) bu sınırlardan geçer. Açılar derecedir, ilk sayı bir yön, ikincisi öbür yöndür.

- **`hip`:** uyluğun içe ve dışa açılması (`outward`), geriye ve öne kalkması (`forward`; en uç değer röveşata ve sektirme içindir), içe ve dışa dönmesi (`turnedOut`).
- **`knee`:** `follows`: dizin baktığı yön ayak ucundan en çok ne kadar ayrılır. `bent`: dizin en çok katlanması.
- **`ankle`:** ayağın aşağı ve yukarı bükülmesi (`up`), içe ve dışa dönmesi (`turnedOut`), yana yatması (`tilted`). `degreesPerSecond`: havadaki ayağın bileği en çok bu hızla döner.
- **`soleEdges`:** tabanın köşeleri (parmak ekleminden, metre); bilek yetmeyip ayak döndüğünde taban çime batmasın diye bakılır.
- **`tries`, `settledDegrees`, `looseDegrees`:** çözümün kaç kez yinelendiği ve ne kadar yakınsa bittiği.

## match-sim-dribble-view.json (`DRIBBLE_VIEW`)

Top sürmenin çizimi; motor bunu okumaz, topun yeri, hız ve denge değişmez. Ölçüler metre, saniye ve oyuncunun boyuna göredir.

- **`leg`:** topun içine girmemesi gereken bacağın biçimi: ayakkabı için dört yuvarlatılmış blok (parmak ekleminden ölçülür, ilki parmaklarla bükülür), kaval kemiği ve arkasındaki baldır için yuvarlak birer çubuk (`shin`, `calf`). Telefonda çizilen modele göre ölçülmüştür; model değişirse yeniden ölçülmelidir.
- **`clearance`:** bacağın topun etrafından dolanması: hangi uzaklıktan ve hangi yükseklikten aşağıda bakıldığı, topla arasında bırakılan boşluk, bir karede kaç kez düzeltildiği. `rounds`: birden çok ayağın sıkıştırdığı top bir karede en çok kaç kez aralarından kaydırılır.
- **`touch`:** bir dokunuş. `leadSeconds`: ayağın yola çıktığı an. `stepSeconds`, `hurryCost`, `standingCost`, `airborneCost`, `closeCost`, `stepBonus`, `styleCost`, `stretchCost`: hangi ayağın, ne zaman, ayağın üstüyle mi tabanıyla mı dokunacağını seçen ağırlıklar (`closeCost`: düz koşan oyuncunun topu altına alana kadar beklememesi için). `frontPhase`: adımın topa denk gelen anı. `lungeMetres`, `leanMetres`: uzaktaki topa uzanırken kalçanın inip yana kayması. `holdSeconds`, `dragSeconds`, `slipMetres`: tabanın topu ne kadar süre çektiği. `turnSeconds`: dönüşte topun bir sonraki dokunuşa kadar en az ne kadar yuvarlandığı. `earlySeconds`: topa erken varan ayağın beklemeden dokunabileceği süre. `againSeconds`: yere basmamış bir ayağın topa yeniden dokunması için geçen en kısa süre; kısa olursa oyuncu uzun süre tek ayakta kalır. `rollsOut`: çimdeki ayağın durduramadığı top hızı; `astrayCost`: topu istenen yerden uzağa gönderecek dokunuşun ağırlığı. `takingSeconds`: rakibin topunu alacak ayağın yola çıktığı an; `takingLateSeconds`: ayak geç kaldıysa topu bekleyeceği en uzun süre.
- **`reach`:** hangi dokunuşun rahat olduğu; öbürleri hiç seçilmez. `farthest`: ayağın içiyle/dışıyla (`low`), tabanla (`sole`) ve topla dönüp çıkarken tabanla (`stretched`) kalçadan uzaklık. `across`: öbür tarafa geçebileceği pay. `sole`: tabanın dokunabileceği topun önündeki en yakın ve en uzak yer, çıkışta uzanabileceği pay (`stretched`, `across`), yanındaki topa basabildiği yer (`beside`, `behind`) ve topu ileri yuvarlayabileceği en yüksek hız. `heel`: topuğun topu en az ne kadar geriye göndermesi gerektiği. `trailing`: koşarken arkada kalan bacağın topu yanına alabileceği uzaklık. `pushRadians`: ayağın topu en çok ne kadar yana ve geriye gönderdiği. `sideRadians`, `turnsRadians`: yana giden topta ayağın içini veya dışını topa çevirmesi. `crossMetres`, `besideMetres`: topun yanından öbür yana geçmemesi. `begunSlack`: başlamış bir dokunuşun payı.
- **`carry`:** topun oyuncunun önünde durduğu yer (`leads`: hıza göre mesafe; açık koşuda `openLeadMetres`), hangi aralıkta kendi hâline bırakıldığı (`aheadMetres`, `steadyAheadMetres`, `openAheadMetres`, `acrossMetres`), bir dokunuşun topu kaç yarım adım sonrasına bıraktığı (`closeSteps`, `openSteps`), duran oyuncuda ayağın yanındaki yeri (`restNear`, `restFar`), oyuncunun yolunun ne kadar önceden görüldüğü (`foreseenSeconds`) ve hangi değişimin düz koşu sayıldığı (`steadyTurn`, `steadyPush`), vücudun (`bodyMetres`) ve basan ayağın (topuğundan burnuna `bootMetres` noktaları, her birinden `bootClearMetres`) etrafından geçirilmesi: en çok ne kadar yana açılacağı (`farthestAside`) ve iki yan yakın uzunluktaysa hangisinin seçileceği (`evenRadians`).
- **`moves`:** koşarken yapılan çalımların çizimi (`scene-running-moves.js`). `lastsSeconds`: en uzun çalım; `arrivesShare`: ayağın yolunun ilk ne kadarında topa vardığı. `lean`: gövdenin aldatmak için yattığı yan ve zamanı. `leaves`: hangi aralıkta ayağın topa değmediği. `stepover`: ayağın topun üstünden ve çevresinden geçtiği yol (`ahead`, `aside`, `height`; topa göre). `cruyff`: şuta çekilen bacağın zamanı. `rainbow`: topuğun topu arkadan kaldırdığı yol. `roulette`: tam dönüşün başı ve sonu.
- **`settle`:** çizilen topun motorun topuna geri dönmesi. `lostMetres`: bacağın yetişemediği uzaklık. `apartMetres`: top oyuncudan bu kadar uzaksa, `passedMetres`: oyuncu topu bu kadar geçtiyse ve top onunla gelmiyorsa (`comesAlong`: hızının en az bu kadarı) çizilen top motorunkinin yerinde kalır. `leftBehindMetres`: gitmek istediği yönün gerisinde kalan top bu uzaklıkta geri gelmeye başlar ve ona hangi ayağın dokunacağı belli olana kadar `leftBehindPush` (m/sn²) ile hızlanır, başka toplar `homingPush` ile. `aheadRadians`: oyuncunun önünde yuvarlanan top, bacağın yetişemediği uzaklıkta da kendi hâline bırakılır; ondan kaçıyorsa (`meetsSeconds` sonra daha uzaksa) ancak açık koşuda. `tamedSpeed`: ayakta durdurulabilecek en hızlı pas; daha hızlısını motor zaten almıştır; çizilen top o zaman yuvarlanmaya devam eder, ona `takenMetres` kadar yaklaşınca ayak uzanır ve son `closesMetres` kapanınca topu alır. Bundan uzakta ve ondan kaçarken kazandığı topu da ayağını uzatıp durdurur. `bendSpeed` (radyan/sn): kimsenin değmediği topun yolunu en çok ne kadar bükebileceği.

## match-sim-skills.json

Physical ground-skill eligibility, timing, individual contact directions and distances, foot choices, recovery, field limits and the observation-based defender response. The same core ball and player integrator execute every touch; the legacy director is not called. `flairPass.maximumAimDrift` (radians) is how far the chosen pass may turn away from the one a back-heel, rabona or stepover pass was prepared for; beyond it the player prepares anew.

- **`feint`:** rakip çalıma ne zaman kanar. Her çalımın `fools` alanı karar anını (`at`, saniye) ve o anda rakibin topa olan uzaklığını (`nearest`-`farthest`, metre) verir. Aralıktaysa ters ayağında kalır (`match-sim-bodies.json` `balance.wrongFooted`) ve gönderildiği yana `sentMetres` ötesine gider. Daha yakındaysa ayağını koyup topu alır; çalımı yapan `lateSeconds` topa dokunamaz. Daha uzaktaysa çalımı okur ve topu yolunda keser; duran çalımda top oynanınca `goesForMetres` içindeyse topa gider. `craftMetres`: çalımcının becerisi ile rakibin okuması arasındaki fark uzak sınırı ne kadar kaydırır. `seenMetres`: aynı rakip aynı çalımı aynı oyuncudan her görüşünde uzak sınır bu kadar kısalır.
- **`running`:** koşarken yapılan çalımlar. `fromSpeed` altında duran çalım yapılır. Çalım en çok `noticeMetres` uzaktaki ve koşu yönünün `aheadRadians` içindeki rakibe yapılır. Yön çubuğu koşudan `sideRadians` saparsa yanı o seçer; sapmıyorsa rakibin `foreseenSeconds` sonra olmayacağı yan. Koşu yönünden `pushesOffRadians` fazla sapan oyuncu ayağını basıp iter. `leastPace`: yavaş koşanın topu en az bu hızla oynadığı kabul edilir. `moves` her çalımın süresi, dokunuş anları (`at`), topun açısı (`angle`) ve oyuncudan ne kadar hızlı gittiği (`gains`, m/sn); `dash` topu rakibin `besideMetres` yanından `beyondMetres` arkasına, en çok `widestRadians` açıyla vurur. `bootHeight`: gökkuşağında kendi attığı topu ancak bu yüksekliğe inince, ayağıyla alır.

## santra.json (`SANTRA_DATA`)

Ortak yayın kamerası, yön çubuğu, pas hedefleme, şut ve savunma ayarları. `derby.minimumCharge`/`chargeMs` güç çubuğunun başladığı pay ve dolma hızı, `almostFullCharge` renginin değiştiği pay. `derby.liftTogetherMs`: iki başparmak birlikte kalkarken, joystick’i bırakan parmağın gösterdiği arkadaş bu süre boyunca pas için geçerli kalır. Fizik adımı ve topun hareket kuralları ortak maç motorunda kalır.

`playerShot`: oyuncunun açık oyundaki şutu. `press` basışın verdiği yükseklik (`lowestMetres`-`highestMetres`, `rise` ne kadar geç yükseldiği) ve kısa/dolu basışta sapmanın katı (`angleErrors`, `heightErrors`; 1 yapay zekânın sapması). `clearanceAidDegrees` kaleden menzil dışındayken yardımın kapsadığı açı, `minimumDepth` nişanın hesaplandığı en az mesafe. `placed` plase: direğe ne kadar yakın nişan alınabildiği (`caution`, sert şutun payına göre), ayağın içiyle vurmanın sapmadan bıraktığı pay (`errorShare`) ve halkadaki kıvrılan yolun nokta sayısı (`wayPoints`). `halfVolley` sekip kalkan topa durdurmadan vuruş: sapmanın katı (`errorShare`) ve vücudun kaleden en fazla dönüklüğü (`mostTurn`, 1 yarım tur). `ring` kaledeki halka: en küçük yarıçap, çokgenin köşe sayısı, kale ekranda yokken durduğu kenar payı.

## santra-demo.json (`SANTRA_DEMO`)

Yalnız bağımsız denemelerin başlangıç düzenleri, forma renkleri, örnek oyuncuları, süreleri ve taktikleri. Kariyer maçının kullandığı oyuncular ve takımlar aktif kayıttan gelir.

## transfer-signing-audio.json

İmza kâğıdı ve yıldız töreni deklanşörlerinin sentetik ses dokusu, kısa zamanlaması ve ses düzeyi. Maç ve tribün seslerinden bağımsızdır.

## match-sim-scorpion.json (`SCORPION`)

Akrep vuruşu için nadir uygunluk, gerçek düşen top temas penceresi, kaleci hız/yön sınırları, poz ve iyileşme süresi, fiziksel top çıkışı. Normal kaleci kurallarının yerine zorunlu kurtarış kararı üretmez.

## star-recording.json (`STAR_RECORDING_DATA`)

Gerçek yıldız anı motor kaydının biçimi, ön/arka kareler, örnekleme ölçeği, oyuncu ve koordinat sınırları, klip sayısı ve toplam saklama bütçesi.
