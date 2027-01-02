# FootSteps oyun kuralları ve maç motoru

Yeni kariyer maçları maç günü veya ilk 11 ekranından doğrudan ortak maç motoruyla açılır. Diğer lig karşılaşmalarını mevcut lig simülasyonu hesaplar. Kayıtlı bir maç başladığı motorla tamamlanır.

3D sahada Menajer takımı taktiklerle yönetir. Oyuncu seçeneği joystick ve top durumuna göre değişen tuşları açar. Maç tam ekran açılır; duraklatma menüsündeki Maçı sonuna geç, kalanı hemen oynatıp sonucu gösterir. Başarılı pasta kumanda alıcı topu kontrol ettiğinde geçer. Top kaybında kendi takımından bir savunmacı seçilir. Rakip ve diğer futbolcular kendi taktiklerini izler. El kumandasını yalnız Menajer tuşu bırakır. Maç ekranı küçülünce tuşlar karta sığacak kadar küçülür. Başka bir sekmeye ya da 2D görünüme bakarken oyuncunu bilgisayar oynatır; 3D sahaya dönünce kumanda yine sendedir. Skor, saat ve konumlar aynı kalır.

Oyun durunca (duraklatma, gol tekrarı, devre arası) ekrandaki parmağını kaldırman gerekmez: maç devam edince yön, parmağın o anki yerinden sürer. Yön dairesinin hemen dışına basmak da geçerlidir.

Maç içi Taktik ve kadro panelinde 4-2-3-1 veya 4-4-2 seçilerek mevcut takım düzeni değiştirilebilir. Oyuncular koşarak yeni hedeflere yerleşir; maçın durumu, kariyer ilk 11 planı ve bireysel talimatlar korunur. Devre arasında da uygulanabilir. Menajer, Oyuncu ve 2D ortak motoru kullanır.

Bu belge, oyunu başka bir motorda (Godot: GDScript/C#) yeniden yazacak birinin neyi aynen koruması gerektiğini anlatır. JS kodu taşınmaz; taşınan şey veri (`src/data/*.json`), bu kurallar ve testlerdir. Kaynak her bölümde yazılı; sayıların kesin hali kodda ve `data/balance.jsonon`'da.

**Doğruluk ölçütü**: aynı tohumla aynı olay günlüğü. `tests/golden/matches.json` 34 fikstürün her biri için olay günlüğünün hash'ini, skoru, istatistikleri ve maç özetini tutar; `seasons.json` üç sezonluk kariyeri. Hash: anahtarları sıralanmış JSON'un SHA-256'sının ilk 24 onaltılık karakteri (`tests/support/golden.cjs`). Yeni motor bu kayıtları üretebiliyorsa kuralları doğru taşımıştır. Bunun için rastgele sayıların **aynı sırayla** çekilmesi gerekir: aşağıdaki "dakika" sırası bu yüzden önemlidir.

### Gol anı

Golden sonra maç saati durur; gösteri bitince santra hazırdır. Gösteri maçın gidişini değiştirmez. 2× hızda ve Maçı sonuna geç'te çıkmaz.

1. Top fileye girer (0,7 saniye). Çizgiden yavaş geçen topta görüntü fileye değene kadar bekler.
2. Golcü sevinir. Oyuncu modunda, golü takımın attıysa 1,5 saniyen var: sağdaki tuşlardan birini kaydır, seçtiğin sevinç hemen başlar. Seçmezsen oyun seçer. Menajer modunda ve yenilen golde hep oyun seçer.
3. Kısa bir tribün görüntüsü (yalnız bizim golde), sonra üç planlı tekrar: hazırlık, vuruş, top filede. Altında golün en çok üç adımı ayak izi olarak belirir.

| Tuş | ↑ | → | ↓ | ← |
| --- | --- | --- | --- | --- |
| Şut | Kollar havada | Yumruklar | Dizüstü kayma | Armaya dokunma |
| Depar | Sıçrama | Açık kollar | Haydi santraya | Çak bir beşlik |
| Ara Pası | Tribünü coştur | Tribüne alkış | Kafaya dokunma | - |

Klavyede aynı tuşlar geçerlidir: D, E veya W basılıyken X, Space, C, Sol Shift.

Pas (ekranda Atla) önce sevinci, sonra tekrarı geçer. Golden önce basılmış ya da basılı kalmış Pas sayılmaz.

Oyunun seçimi: gerideyken kaleye yakınsa golcü topu fileden alıp döner; son dakikalarda öne geçiren gol, son dakikalarda beraberlik, kafa golü, vole, röveşata ve frikik ile farklı skor kendi sevinçlerinden birini getirir. Seçim maçın tohumuna bağlıdır ve aynı sevinç art arda gelmez.

### Kariyer 3D’de bilgisayar tuşları

Oyuncu modunda yön oklarıyla hareket edilir. İki oku birlikte tutarak çapraz gidilebilir. Hücumda W yerden ara pası, A rakip ceza sahasına orta, S takım arkadaşına pas, D şut verir. S ve D basılıyken güç dolar. Sağ analog tuşuna dokunulduğunda seçilen hareket, S veya D bırakıldığında bir kez uygulanır. Oklar nişanı değiştirmeye devam eder.

| Basılı tuş | X ↑ | Space → | C ↓ | Sol Shift ← |
| --- | --- | --- | --- | --- |
| S | Havadan pas | Yerden ara pası | Ayak içi plase pas | Verkaç |
| D | Aşırtma | Sert şut | Plase şut | Şut çalımı |
| E | Gökkuşağı | Topu öne açıp depar | Makas (step-over) | Dönüş (roulette) |

Top havadan size gelirken tuşların anlamı topun yerinden gelir; bkz. [Oyuncunun hava topu](#oyuncunun-hava-topu).

**Koşarken çalım.** Kariyer Oyuncu modunda dört çalım ve topu açıp depar koşarken de yapılır, oyuncu durmaz. Zamanı sen seçersin: rakip 1-2,5 metre önündeyken yaparsan ters ayakta kalır ve ekranda "Ters ayak!" yazar; üstüne geldikten sonra yaparsan topu alır; çok erken yaparsan çalımı okur. Joystick koşudan sapıyorsa rakibin o yanından geçersin, sapmıyorsa oyuncu boş yanı seçer. Aynı adama aynı çalımı tekrarlarsan daha yakınına gelmen gerekir. Rakip yoksa hareket boşa gitmez, koşuna devam edersin.

**Yakın sürüş ve depar.** Depar yokken top ayağında kalır; ani yön değiştirmek kolaydır. Deparda top öne açılır: daha hızlısın, ama top bir an kimsenin değildir ve rakip araya girebilir. Hızlıyken dönmek uzun sürer; çevik ve dinç oyuncu daha çabuk döner. Pas gelirken joystick bir yönü gösteriyorsa ilk dokunuş topu o yöne alır.

Kariyer Oyuncu modundaki E + üst (mobil Koşu butonunu yukarı kaydırma) gerçek gökkuşağı hareketini ister. Oyuncu yavaşken top üç ayrı ayak temasıyla arkadan havalandırılır; koşarken topukla, tek harekette. Rakip her aşamada topu kazanabilir. Yüksek teknikli otonom oyuncular uygun konumda iki ayrı havalandırma temasından oluşan sektirme veya mevcut sombrero hareketini de seçebilir. Ayrı derbi demosunun eski sombrero kontrolü değiştirilmemiştir.

E basılı tutulunca koşulur. Hücumda ilk 140 ms çalım seçimine ayrılır. E ile seçilen hareket hemen istenir ve E bırakılana kadar tekrarlanmaz. Rakibe karşı yapılan çalımlarda mevcut yakınlık ve top kontrolü koşulları geçerlidir. Kısa depar 760 ms sürer, bu sırada tekrar basmak süreyi uzatmaz. Ok verilmezse oyuncu baktığı yöne açar.

Savunmada S basılıyken oyuncu topa baskıya gider, kendi kendine ayakla müdahale etmez. D’ye bir kez basmak yakın mesafeden ayakta müdahale, A’ya bir kez basmak kayarak müdahale, Q oyuncu değişimi, E basılıyken depar verir. W savunmada aksiyon başlatmaz. Telefonda Şut düğmesi savunmada Müdahale olur; kaymak için ayrı Topa Kay düğmesi çıkar. Müdahale menzil dışındaysa kaymaya dönüşmez. Top kaybedilir veya kazanılırken anlamı değişen basılı tuşlar iptal edilir; yeni komut için tuşu bırakıp yeniden basmak gerekir. Duran toplarda ekrandaki etkin komutlar kullanılır. S pas veya taç atışı, D izin verilen vuruşlarda şuttur. Sağ analog tuşları tek başına bir hareket başlatmaz.

Temasın şiddeti sonucu belirler: hafif darbede oyuncu birkaç adım sendeler, orta sertlikte tek dizi yere değer, sert darbede düşer. Bu sürede topla oynayamaz; dizi ya da gövdesi yerdeyken topu olduğu yerde kalır. Çevik oyuncu çabuk toparlanır.

3D Kariyer Oyuncu modunda D / Müdahale tuşu yürürken ayakta müdahale, yeterli koşu hızında ise aynı yöne koşulan yakın rakibe omuz mücadelesi başlatır. Koşarken önden, arkadan veya uzaktan komut ayak müdahalesine dönüşmez. İkisi birkaç adım omuz omuza koşar; güçler ne kadar yakınsa mücadele o kadar uzar. Kazanan topa öne geçer, kaybeden sendeler. Topla yana dönersen mücadeleden çıkarsın. S / Baskı, A / Topa Kay ve hücumdaki Şut değişmez.

Topu olmayan takım birlikte savunur. Dörtlü çizgi topla birlikte çıkar ve iner; topçu baskı altındaysa bir adım öne çıkar, başını kaldırmış ve boşsa geri çekilir. Bir kişi topa gider, bir kişi arkasını kapatır, ceza sahasındaki rakipler paylaşılır, kalanlar pas yolunda durur. Yandan orta beklenirken yakın direk, uzak direk ve penaltı noktası tutulur. Top kaybedilince yüksek pres yapan takım hemen topun üstüne gider, geride bekleyen ya da kontra oynayan koşarak geri döner. Oyuncu modunda sen baskıya gidince arkanı bir arkadaşın kapatır; Değiştir, topçunun önünü ilk kesebilecek adamı verir. Topu bekleyen forvet arkadaşı başını kaldırınca çizginin arkasına koşar; geç kalan pasta ofsayta düşer.



Kimsenin yönetmediği savunmacı topa ancak onu önünde açık görüp emin olunca uzanır; top çıkmak üzereyse ya da ayağı yetişmeyecekse karşısında durur ve yolu kapatır. Rakibin bacağı pas için savrulunca alıcıya doğru koşar, ilk dokunuşta yanında olmaya çalışır ve topa alıcının ayağından açıldığı anda gider. Biri topçuya giderken bir orta saha en tehlikeli kısa pasın yoluna girer. Kayma son çaredir: yalnız bacağı topa kesin yetişecekse, kaleye yakın tehlikede biraz daha kolay. Müdahalesi, yer tutması ve soğukkanlılığı iyi olan daha az uzanır, daha çok kazanır; zayıf olan açık olmayan topa da dalar. Sarı kartı olan ve kendi ceza sahasında olan daha temkinlidir.Topu olan bilgisayar takımı da birlikte oynar; iki takım ve iki mod aynı kuralı kullanır, oyuncunun kendi pası, şutu ve sürüşü değişmez. Üstüne adam gelen topçu kısa pas, duvar pası, geriye çıkış ve boş kanada çevirme arasından seçer; önü açıksa sürer. Arkadaşları ona açı verir: biri ayağa gelir, biri arkaya koşar. Top kapılınca ve rakip henüz yerleşmemişken üç kişi hemen çıkar. Kale önünde açıkça daha iyi yerde ve ofsaytta olmayan arkadaşına verir, önü boşsa biraz daha yaklaşır, zayıf şansı pası varsa bırakır. İyi vuran, önü açıkken 18-28 metreden bazen dener. Kaleciyle baş başa kalan 15 metreye kadar yaklaşıp köşeye plase vurur; kaleci erken çıktıysa yanından geçer ya da üstünden aşırır, soğukkanlı olan direğe daha yakın ve daha isabetli vurur. Zihniyet, tempo ve pas stili bu seçimleri değiştirir: cesur takım ileri oynar ve daha az boşlukla yetinir, düşük tempo topu tutar, kısa stil havadan oynamaz, direkt stil ileriyi ve uzunu arar. Değerler `data/match-sim-attack.json`, açıklamaları `data/README.md`.

**Oyuncu modunda savunma.** Top ayağına açılınca, açılacağı kestirilebiliyorsa 0,1-0,2 saniye önceden, çevresinde küçük, ince yeşil bir halka belirir, müdahale tuşu yeşile döner ve telefon destekliyorsa kısacık titrer (Ayarlar'dan kapatılır); başka hiçbir şey çizilmez. Halka yeşilken müdahale edince (Depar ve Baskı'ya kısa dokunuş) ayak topa gider, topu temiz alırsın. Parmağın biraz erken ya da geç kalabilir: en çok 0,3 saniye erken basarsan oyuncun anı bekler, an geçtikten sonra 0,25 saniye içinde basarsan top hâlâ yetişilebilir yerdeyse sayılır, rakip onu bacağının arkasına aldıysa sayılmaz ve oyuncun ayağını çeker. Joystick'i topa doğru itiyorsan (12 dereceye kadar şaşman sayılmaz) oyuncun topun 0,2 saniye sonra olacağı yere koşar. Rakip, senin yönettiğin adam üstüne gelince topu bilgisayarın adamına karşı olduğundan daha uzun korur; halkayı görüp basmaya vaktin olur. Yanlış anda basarsan top yine alınabilir ama çoğunlukla boşa gider ve dengeni kaybedersin ya da faul olur; boşa giden basıştan sonra 1,2 saniye yeniden basılamaz. Tuşa durmadan basarsan (1,4 saniye içinde üç kez) ayak hiç gitmez, halka yanmaz ve oyuncun her basışta yeniden sendeler; bir saniye bırakınca düzelir. Topa Kay riskli ama işe yarar: sahipsiz topun ve yoldaki pasın önüne ayağını koyar; arkadan dalmak çoğunlukla fauldür.

Değiştir yalnız oyuncu değiştirir. İkinci Adam bir basışta açılır ve tuş yanık kalır, ikinci basışta kapanır. Açıkken en uygun arkadaşın topa basar, bir başkası en yakın pasın yolunu kapatır; rakip paslaşsa da açık kalır, sıradaki en uygun arkadaşın devralır. Top size geçince ya da oyun durunca kendiliğinden kapanır. Bedeli vardır: çizgin öne çıkar, basanın arkasını kimse kapatmaz ve basanlar çok çabuk yorulur. Rakip pas atınca seçim topu en iyi karşılayacak oyuncuya kendiliğinden geçer; başparmağın eski yönü sürüyorsa yeni oyuncu önce doğru yere koşar, yönü değiştirdiğin an sana uyar. Sen topa basarken ya da yeni seçmişken değişmez. Topu taşıyan rakibe yaklaşınca, depara basmadığın sürece oyuncun kendiliğinden yan döner, dizlerini kırar ve küçük adımlarla ona eşlik eder; yönü yine joystick verir ve rakibi arkadan itmez. Uzaklaşınca ya da depara basınca duruş biter. Joystick boşken topa en yakın adamın sensen oyuncun kendiliğinden savunur: rakibin içinden değil yanından dolaşarak topla kale arasına girer, iki metre önünde yan durur, top yarım saniye açık kalırsa ayağını uzatır, yanından geçen pası keser, ama kaymaz ve riskli müdahale yapmaz. Sen başka birini yönetirken en yakın adam bir arkadaşınsa aynısını o yapar. Joystick'le yönettiğin adamın müdahalesi yalnız senin tuşundadır. Topu kazanınca tuşlar aynı anda hücuma döner.

**Boştaki top.** Joystick topa doğruysa (20 dereceye ya da topun gideceği yola 1,2 metreye kadar şaşman sayılmaz) oyuncun topun şimdi olduğu yere değil, buluşacağınız yere koşar ve son adımda yavaşlayıp topu alır. Joystick açıkça başka yöne bakıyorsa karışılmaz. Topa senden önce varan rakip onu yine alır.

Temiz kazandığın her top yazıyla söylenir: "Temiz aldın!", "Kayarak aldın!", "Pası kestin!"; arada boşa giden müdahale ya da faul yoksa "2 temiz top üst üste!" diye sayılır.

Gövdeler birbirinin içinden geçmez. Temasta ağır ve güçlü olan yerini korur, zayıf olan yana açılır ya da sendeler. Topu saklayan sırtıyla dayanır, rakip etrafından dolanır; Oyuncu modunda topla durursan ve rakip yakındaysa oyuncun kendiliğinden topu saklar. Top rakibin ayağı değince el değiştirir, tuşlar da o anda değişir. Topla durup beklersen iki savunmacı gelir: biri topun açık yanına dolanır, öbürü diğer yanı kapatır. Hiçbir şey yapmazsan topu çoğunlukla 3-6 saniyede kaybedersin ya da faul kazanırsın; süre senin gücüne ve rakibin savunmasına bağlıdır. Müdahaleyi kaçıran savunmacı kısa süre dengesini kaybeder: o an geçip gitme fırsatıdır. Arkadan itmek ve geç müdahale fauldür, omuz omuza temas serbesttir. Ayrıntı: [vücut teması](match-sim.md#vücut-teması).

## 1. Rastgelelik (`core/random.js`)

- Tek üretici: mulberry32. `R(seed)` bir fonksiyon döner; her çağrı `[0,1)` bir sayı verir:
  ```
  x = (x + 0x6D2B79F5) | 0
  t = x; t = imul(t ^ (t >>> 15), t | 1); t ^= t + imul(t ^ (t >>> 7), t | 61)
  sonuç = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  ```
  (`imul` 32 bit işaretli çarpma; `>>>` işaretsiz kaydırma.) Üretecin konumu `x`'tir (`random.state`); `R(state)` kaldığı yerden sürer.
- Metinden tohum: FNV-1a 32 bit (`hashProfileSeed`, `core/players/player-profiles.js`): `h = 2166136261`, her karakter için (kod noktası) `h ^= c; h = imul(h, 16777619)`, sonuç `h >>> 0`.
- Oyunda başka rastgelelik kaynağı yoktur (`Math.random` kullanılmaz; test denetler). Cihazdan gelen tek entropi `newMatchSalt()`: yeni kariyerin tuzu, her başlama vuruşunun tuzu, tohumsuz kariyer çekilişleri için oturum üreteci.

| Ne | Tohum |
|---|---|
| Maç | `matchSeed() = 8800 + S.fixture * 97 + S.matchSalt`; eski motorun başlama vuruşunda `S.matchSalt` yenilenir, deneysel motor mevcut maç tohumunu korur. Maç `M.rand = R(...)` ile çeker; maç ortası kayıtta `rngState` saklanır. |
| Diğer kulüplerin maçları | `R(41000 + tur * 211 + maç sırası * 17 + sezon kaydırması)` |
| Sezon sonu kuralları | `R(hash("<etiket>|<sezon sırası>|<matchSalt>"))` (`seasonRnd`) |
| Oyuncu profili, akademi, harika çocuk, rakip kadro | her biri kendi metin tohumuyla (`academy|…`, `wonder|…`, `rival|…`) |

## 2. Maç (`core/engine/`)

Aşağıdaki dakika/olasılık kuralları anahtar kapalıyken eski motor içindir. Deneysel motor 0,1 sn fizik adımıyla, `core/match/` adaptörü üzerinden aynı kariyer çıktılarını üretir; kurallar/eşlemeler `docs/match-sim.md` içindedir.

### Saat
- Maç 90 dakika = 5400 maç saniyesi (`M.matchElapsedSeconds`). Gerçek zaman maç saniyesine `live-match.js`'te çevrilir; motor her maç dakikasında bir kez `tick()` çalıştırır. Simülasyon kare sayısından türemez; hız (0,5× / 1× / 2×) sadece gösterim hızıdır, sonucu değiştirmez. Tuşların gerçek hızı 1,0 / 1,25 / 1,75'tir.
- 45'te devre arası (maç durur), 90'da son düdük (`finalizeMatch`). İkinci yarıda takımlar yön değiştirir.

### Bir dakika (`tick`, `core/engine/match-minute.js`) — çekiliş sırası
1. Sahadaki oyuncularımızın kondisyonu düşer (`matchFatigueDrain`; pres, arkaya koşu ve bindirme talimatı ×1,35); her biri bir dakika oynamış sayılır. Rakiplerin kondisyonu da düşer.
2. **Top kimde**: `M.rand() < u / (u + opp)`. `u` = takım gücümüz (`strength`), `opp` = rakibin (hücum + orta saha + savunma) / 3 × (sahadaki rakip sayısı / 11).
3. **Dakikanın aksiyonları** (`actionMinute`, `pitch-v73.js`): oyuncular yerlerine kayar; serbest top çözülür; topu tutan taraf istenen taraf değilse en yakın savunmacı (pres mesafesi içinde) müdahale eder (`tackleChance`); sonra 1 ya da 2 aksiyon (tempo, sabır ve geçişe göre). Her aksiyon ağırlıklı seçimdir: **pas** (pas seçenekleri: mesafe, ilerleme, baskı, ofsayt), **sürme**, **topu saklama**, **şut** (şut değeri `shotValueAt`). Orta, ofsayt, faul, duran toplar, serbest top, kafa vuruşu bu aksiyonların içinden doğar.
4. İlk maçına çıkan oyuncu için olay.
5. Bu dakika şut olmadıysa ve topa sahip biri varsa: `M.rand() < clamp(0.34 × sıklık, 0.17, 0.5)` ise **fırsat** (`playChance`).
6. Top kuralları zorlanır (topu iki kişi tutamaz, oyun dışı oyuncu topa sahip olamaz…).
7. `M.rand() < 0.42` ise bir ikili mücadele: faul olabilir (`recordMatchFoul`, kart dahil).
8. 90'dan önce `M.rand() < 0.0015` ise kaleci olmayan bir oyuncumuz sakatlanır: kim olduğu ikinci bir `M.rand()` ile sahadaki kaleci olmayanlar arasından seçilir (`floor(rand × sayı)`); maç durur, değişiklik istenir.
9. Diziliş toparlanır; 90'da son atak; 45 ve 90'da oyun durulur; 45'te devre, 90'da bitiş.

### Takım gücü (`strength`)
Sahadaki her oyuncu için `(pas + çalım + bitiricilik + hız) / 4 × (0,55 + kondisyon/200) × (moral/85) × talimat bonusu × mevki uyumu`; ortalama × taktik kontrol etkisi × (sahadaki oyuncu / 11). Mevki uyumu (`positionPenalty`): kendi mevkii 1; yakın mevki 0,72; uzak 0,45; kaleci olmayan kalede 0,12, kaleci sahada 0,22.

### Özellik modeli (`pitch-v731.js`, başı)
`taban özellik → mevki uyumsuzluğu → kondisyon → yaş = etkin özellik`. Oyuncunun kaydına hiçbiri yazılmaz. Kondisyonun etkisi özellik türüne göre (fiziksel > teknik > zihinsel; `BALANCE.engine.attributeKind`, `fitnessSensitivity`); mevki dışı ceza rol grubuna göre (`misfitWeight`). İkili olasılıklar yumuşak lojistik: `1 / (1 + e^(-(a-b)/ölçek))`, asla 0 ya da 1 değil. Özellik 35 → 0, 100 → 1 olarak normalleşir.

### Taktikler (`tacticalEffects`, `match-support.js`; `data/tactics.json`)
- Maç Planı'ndaki gelecek talimat, canlı maçta dakikası gelince bir kez duraklatır. Planı Uygula, 5 Dakika Ertele, Atla veya Maça Dön seçilebilir. Maçı Atla akışı kendiliğinden durmaz.
- “Presi artır/düşür”, “Tempoyu artır/düşür”, “Temkinli oyna” ve “Daha cesur oyna”, maç içi Taktik paneliyle aynı komut yolunu kullanır. “Can girsin” uygun bir mevkiyi seçer; “Can girsin / Serkan çıksın” giden oyuncuyu belirler. V2 değişikliği ilk uygun oyun duruşuna alır. Tanınmayan metin uygulandı sayılmaz.

Mentalite, pres, tempo, savunma hattı, hücum yönü, pas stili ve genişlik; her biri kontrol, hücum, savunma, yorgunluk, atak sıklığı, pas başarısı ve pas mesafesine küçük çarpanlar ekler. Oyuncu talimatları (arkaya koş, topu sakla, içe kat et…) aksiyon ağırlıklarını ve gücü değiştirir.

V2 kariyerinde tempo, gerçek hareket yorgunluğunu ve otonom pasın aciliyetini/baskı altındaki hata riskini değiştirir. Yüksek tempo daha yorucudur; düşük tempo enerji tasarrufu sağlar. Kaleci, hareketsiz oyuncu ve manuel pas komutunun doğrudan icrası ayrı korunur. Ayrıntı: [motor sözleşmesi](match-sim.md).

### Olay günlüğü
- Motorun tek çıktısı `M.events`: her olay `{type, minute, second, text, …}` ve gerekirse oyuncu, taraf, konum (`fromPos`, `toPos`), xG. Türler: başlama vuruşu, pas, orta, top kapma, pres, müdahale, çalım, top sürme, koşu, şut, kurtarış, blok, direk, aut, gol, taç, kale vuruşu, korner, serbest vuruş, penaltı, faul, kart, ofsayt, sakatlık, değişiklik, devre, bitiş… (`PITCH_ACTIONS`).
- Sunum (2D, 3D, yorum) sadece bu günlüğü okur ve simülasyonu ilerletmez. Yeni motorun 3D'si de aynı günlüğü oynatmalı.
- Maç sonu istatistik ve özet günlükten çıkar (`matchSummary`). Asist: golcüye aynı atakta atılan son başarılı pas ya da orta (kendi pası, dönen top, duran top, penaltı hariç).

## 3. Oyuncular (`core/players/`, `data/players.json`)
- Bir oyuncu = mevkinin şekli + oyun tipi (Golcü, Bindiren bek…) + kişisel gürültü; mevkinin ana özelliklerinin ortalaması oyuncunun gücüne (OVR) oturtulur. Her profil kendi tohumundan üretilir (`assignPlayerProfile`).
- Gelişim profili yeni güçte yeniden türetir: çalımcı daha iyi çalımcı olur, özel hareketler özelliklere göre kendiliğinden açılır (`skillMoves`; 19 saha hareketi + kaleci hareketleri, `data/moves.json`). Antrenman odağı en fazla `BALANCE.training.cap` ekler.
- Yetenek yıldızı (1–5) özel hareketlerden; kalecide OVR'den: 1, 67+ → 2, 74+ → 3, 80+ → 4, 85+ → 5 (`data/moves.json` `starShow.keeperStars`).

## 4. Lig (`core/league/`, `data/clubs.json`)
- 18 kulüp, çift devreli 34 tur. Fikstür çember yöntemiyle: ilk kulüp sabit, diğerleri her tur bir kayar; ev/deplasman `(tur + maç) % 2` ile çevrilir; ikinci yarı ilk yarının ev/deplasman tersi (`makeLeagueSchedule`).
- Galibiyet 3, beraberlik 1. Sıralama: puan, sonra averaj, sonra atılan gol (sezon özeti ve lig ekranı; "Dünya" ekranı ve basın sorularının bağlamı atılan gole bakmıyor, tam eşitlikte sıraları farklı olabilir).
- Bizim dışımızdaki maçlar: her takımın beklenen golü hücum/orta saha/savunma ve son 5 maçın formundan (`simAIGame`), skor Poisson çekilişi (en fazla 6).
- Rakip kulüpler liste seviyesinin `BALANCE.league.lift` üstünde oynar (zorluk).

## 5. Sezon sonu (`core/season/season.js`, `modes/manager/season-end.js`)
Adımlar sırayla: özet, yaşlanma ve sezon arası gelişim, emeklilik, kiralıkların dönüşü, rapor, sözleşmeler, altyapı, rakipler, transfer havuzu, toparlama, yeni sezon. Kurallar ve tablo (gelişim, potansiyel, emeklilik ihtimali, sözleşme süreleri, maaş talebi, lig ödülü): `docs/season-transition.md`; sayılar `data/balance.json` (`development`, `retirement`, `contracts`).
- Oyuncu kimlikleri hiç tekrar kullanılmaz (`nextPlayerId`). Forma numaraları korunur; ayrılanınki boşa çıkar.
- Rakip kulüp seviyesinden 1,5 puandan fazla saparsa en fazla 3 hamleyle geri çekilir.

## 6. Kariyer (teknik direktör modu)
Haftalık döngü, transfer dönemleri (1–6. ve 18–21. hafta), maaş alanı, akademi, harika çocuklar (her sezon bir tane; yaklaşık üçte bir bizde), basın, oyuncu görüşmeleri, yönetim. Kurallar `modes/manager/` ve `data/story.json`, `data/balance.jsonon`'da. Bunlar moda özgüdür; başka bir mod (oyuncu kariyeri) çekirdeği (bölüm 1–5) aynen kullanır.
- Maaş (`modes/manager/wages.js`, `BALANCE.contracts`): yeni sözleşme `OVR² × wage.perOverallSquared` (900); altyapıdan gelen `wage.academy` (480.000); yenilemede talep (`docs/season-transition.md`).
- Maaş alanı: `round(seviye² × 900 × wageBudget.squadSlots / wageBudget.roundTo) × roundTo`, yani kulübün kendi seviyesinde 22 oyuncuya ödeyebileceği maaş. Seviye `data/clubs.json`'dan (rakipte `team.level`, başlangıç kulübünde `level`, 70 → 97M). Kayıtta durmaz. Transferde oyuncunun maaşı kalan alana sığmazsa anlaşma olmaz; sözleşme ekranı kararları alanla karşılaştırır.
- Forma numarası (`core/players/shirt-numbers.js`, `BALANCE.shirtNumbers` 1–99): kulüpteki herkesin benzersiz numarası var. Yeni gelen (transfer, altyapı, sezon sonu takviyesi) en küçük boş numarayı alır; yıldız transfer sahnesindeki oyuncu önce `starScene.shirtWish`'ten boş olanı ister, sonra boş numaralardan seçer.

## 7. Kayıt
Düz JSON, sürümlü biçim ve tek taşıma zinciri: `docs/save-format.md`. Yeni motor aynı kaydı okuyabilmeli (en azından içe aktarma ile).

## Taşırken
1. Veriyi olduğu gibi al (`src/data/*.json`; açıklamaları `src/data/README.md`).
2. Üreteci ve hash'i birebir yaz; ilk birkaç değeri JS ile karşılaştır.
3. Motoru dakika sırasına sadık yaz; `tests/golden/matches.json`'daki olay günlüğü hash'lerini (anahtarları sıralanmış JSON üzerinden) üret ve karşılaştır.
4. Lig, sezon sonu ve kariyeri `seasons.json` ile doğrula.

## Deneysel maçta süre (V7.16.0)

Yeni kullanıcı maçları Ayarlar'daki toplam 3/5/7/10 dakikayı kullanır (varsayılan 7); bu süre 0,5× tuşunda geçerlidir, 1×'te maç beşte bir, 2×'te yüzde 43 daha kısa sürer. Fizik 0,5× tuşunda gerçek hızda, maç saati 90 dakikaya orantılı ilerler. Menü/devre bekleyişi dahil değildir. Aktif maç kendi süresini saklar; eski yarım maçın modeli ve eski motor/3D değiştirilmez. Dakika 90 üzerinden, gerçek olay ve mesafe adetleri çoğaltılmadan kaydedilir. Kondisyon, kayıt ve sonraki 3D sözleşmesi `match-sim.md` ve `match-sim-duration-report.md` içindedir.

## Galatasaray – Fenerbahçe derbisi

Ayrı derbi maçında Galatasaray yönetilir. Süre yedi dakikalık motor ayarındadır. Oyuncu modunda sarı işaret kumandayı, beyaz işaret olası pas hedefini gösterir. Kontrol takım arkadaşının topu almasıyla geçer. Rakip topu alınca yakın savunmacı seçilir. Değiştir ile başka bir savunmacı seçilebilir. Verkaç, pası verenin ileri hareketini başlatır. Dönüş pası için tekrar PAS gerekir.

Açık oyunda üst sırada Ara Pası ve Şut, alt sırada Pas ve Depar bulunur. Pas’ı sağa kaydırmak da yerden ara pası verir. Savunmada aynı konumlarda Baskı, Topa Kay, Değiştir ve Depar görünür. Baskı basılıyken seçili oyuncu topa yaklaşır ve menzile girince ayakta müdahale dener. Yerleşik savunmada Topa Kay dokunulduğu anda istek verir. Kayma başlatma mesafesi 3,1 metredir. Temas anında oyuncunun güncel konumundan baktığı yöne doğru en fazla 1,41 metrelik ayak hareketi sınanır. Iskalama faul sayılmaz. Menzil, hazırlık ve toparlanma süresi geçerlidir. Takım topu kontrol edince oyuncunun bekleyen müdahalesi iptal olur. Temiz kaymada top serbest kalır. Topu kaybeden oyuncu kendi tepki süresinden sonra yeniden temas edebilir. Başka bir oyuncu bu sırada topu alabilir. Önce rakibe temas ve tehlikeli devam hareketi mevcut faul kurallarına tabidir.

Depar, kontrollü futbolcunun tam ivmesini kullanır. Normal koşu daha yumuşak başlar. Arkadan yetişen savunmacı, topu süren oyuncu hızlandığında yüzü rakibe dönük yan adımlardan koşuya geçer. Top açıkta mı diye her fizik adımında bakar.

Pas yoldayken bırakılan Şut komutu pasın olay kaydına bağlı olarak en çok 1,2 saniye bekler. Pası kontrol eden takım arkadaşı ilk uygun temasta bir kez şut çeker. Pas başarısız olursa, oyun durursa veya mod değişirse komut silinir. Manuel uzak şutlarda 28 metreden itibaren güç, uçuş açısı ve yön hatası birlikte etkilidir. Kaleci uçuş sırasında çizgisine yaklaşabilir.

Kaleciden veya savunmadan dönen şutta ikinci Şut isteği en çok 1,2 saniye saklanır. Takım topu kontrol ederse ilk uygun temasta bir kez uygulanır. Rakip kontrolü, oyun duruşu ve mod değişimi isteği iptal eder. Şut sonrası rakip topu aldığında aynı tuşta basılı kalan parmak ve ilk 300 ms içinde başlayan yeni dokunuş kayma başlatmaz.

**Duran toplar beklemez.** Top, vuracak ya da atacak oyuncu yerini aldığı ve kurallar izin verdiği anda oynanır; uzaktakilerin yerleşmesi beklenmez. Korunan kurallar: rakip en az 9,15 m uzakta (taçta 2 m), penaltıda ceza sahası boş ve kaleci çizgisinde, kaleye yakın serbest vuruşta baraj yerinde, ortada alıcı yerine yakın, düdükten önce vuruş yok. Hakem sıradan faulde 0,6 saniye, kart ve penaltıda 2 saniye bekletir. Kale vuruşunda ceza sahasından henüz çıkamamış rakip vuruşu durdurmaz. İki takım ve iki mod aynı kuralla oynar.

Taçta topa en yakın uygun saha oyuncusu koşarak gelir, topu eline alır ve bekletmeden atar. İki arkadaşı yaklaşıp top ister. Oyuncu modunda kime atılacağı oyuncunun önündeki yayla görünür, joystick'le seçilir: yeşil yay boş, sarı yay dar, kesik kırmızı yay kapalı adamı gösterir. At'a basınca top yarım saniyede oyundadır. Atıcı çizgiye giderken basılan At saklanır ve top eline geçer geçmez atılır.

Oyuncu modunda kendi takımının duran topunda komut senindir. Tuşa önceden basarsan hazır olur olmaz oynanır; serbest vuruş ve auta giden topta Pas'a hazır olmadan basmak hızlı kullanmaktır: oyuncu koşup durmadan yakındaki arkadaşına oynar. Hiçbir şeye basmazsan takım arkadaşların yerlerine yürümeyi sürdürür, herkes yerini alınca maç seni bekler; istediğin anda oynayabilirsin. Kaleye yakın serbest vuruşta erken basılan Şut kullanılmaz: önce topun arkasına geçilir, nişan alınır. Joystick yönü, basılı tutma süresi gücü belirler. Santra, aut, korner ve endirekt vuruşta PAS, taçta AT, penaltıda ŞUT, doğrudan serbest vuruşta PAS veya ŞUT kullanılır. Yönsüz santrada yakındaki takım arkadaşı hedeflenir. Rakibin kararları ve Menajer modundaki vuruşlar motora aittir.

V2 kariyerinde otomatik korner ortasında motor ceza alanına yakın bir hedef oyuncu seçerken hava topu ve bitiricilik becerilerini de hesaba katar. Bu avantaj sınırlıdır; uzaktaki oyuncu yalnızca becerisi yüksek diye öne geçmez. Elle kullanılan korner, kısa korner ve serbest vuruş hedefleme davranışı korunur.

### Gol sonrası dönüş ve elle savunma

- Süresi seçilen maçlarda gol sevinci ve tekrar, maç saatinden süre yemez. Sunum bitince oyuncular santra düzeninde hazırdır; saha boyunca koşmaları beklenmez. Yerleşim göründükten sonra santra vuruşundan önce maç saati durarak bir saniye beklenir. Referans laboratuvar maçları eski akışı korur.
- Kariyerin 3D Oyuncu modunda yön tuşu veya joystick basılıyken savunmacı otomatik değişmez. Değiştir komutu önceliklidir; manuel koşunun yönü, gövdenin dönüş animasyonunu beklemez. Saha sınırı ve hızlanma kuralları değişmez.
- Dokunmatikte savunmacının koşu yönü, joystick açısının oyuncunun bulunduğu noktada sahaya yansıtılmasıyla bulunur. Yön değiştirirken oyuncu frenleyerek bir yay çizer. Hız arttıkça aynı açıyı dönmek daha uzun sürer. Baskı, müdahale ve klavye komutları kendi davranışlarını korur.
- Dikey yayın kamerası, top yakın taç çizgisine yaklaştığında açık oyunda da kadrajı sahaya çeker; saha dışındaki boş zemini kadrajın önüne almaz.

### Hava topu (kariyer)
- Havadaki her topa (orta, korner, uzun pas, kaleci vuruşu, serbest vuruş, uzaklaştırma, taç) her takımdan topla ilk buluşabilecek oyuncu gider. Orta ise, rakip yakınsa ya da kendi kalesinin önündeyse sıçrar; yalnızsa topun inmesini bekleyip kontrol eder.
- Alnın çıktığı yükseklik boy, güç ve koşudan gelir: 1,81 m'lik oyuncu yerinde yaklaşık 2,1 m'ye, koşarak 2,25 m'ye ulaşır. Havadayken yönünü değiştiremez.
- Oyuncu yetişemeyeceği topa sıçramaz. Top yoldayken koşusunu ve kalkacağı yeri her adımda düzeltir; yine de yetişmeyecekse topun düşeceği yere koşar. Mücadeleyi kazanan, kalkış yerini rakibine bırakmaz. Top oyuncuya çekilmez, oyuncu havada kaydırılmaz.
- İki rakip aynı topa çıkarsa kafa yeteneği, yer, zamanlama ve yükseklik kazananı belirler. Rakibinin sırtına çıkan iterse fauldür. Havada yenen omuz oyuncunun kafayı vurmasını engellemez.
- Kafa vuruşunun türü yere göre seçilir: kaleye, sıyırma, yere çakma, arkadaşına indirme, ileri aktarma, uzaklaştırma. Topun çıkış yönü ve hızı gelen topa, alnın yönüne ve vuruşun ne kadar temiz olduğuna bağlıdır.
- Kornerde üç oyuncu ön direğe, penaltı noktasına ve arka direğe koşar; top bunlardan birine gider. Savunma koşanları kale tarafından tutar, iki oyuncu direklerde kalır. Her takımdan bir oyuncu, dışarı çıkan top için ceza sahasının dışında bekler. Kaleci yetişebildiği topa çıkar, kalabalıksa yumruklar. Çıkmaya karar verdikten sonra, rakip belirgin biçimde önce yetişmedikçe dönmez. Oyun içindeki ortaya kaleden en çok 12,5 m çıkar; o çıkarken kendi savunmacıları aynı topa sıçramaz.
- Röveşata, uçarak kafa ve yan makas voleyi yalnız tekniği 74 ve üstü (ya da röveşata yeteneği olan) oyuncu dener. Iskalayabilir, yere düşer ve 1,2-1,4 sn geç kalkar. Ayağı bir rakibin başına yakın gelirse faul olabilir. Bilgisayarın oyuncusu röveşatayı uygun anda arar: sırtı kaleye dönükken ya da kafanın işe yaramayacağı kadar uzaktayken; depardayken, rakip topa daha önce yetişecekken ve kale önünde yüzü kaleye dönükken denemez.

### Oyuncunun pası

Değerler `data/player-passes.json`, açıklamaları `data/README.md`. Kapalı yola verilen pas kesilebilir; hata yetenek, baskı ve seçimden gelir.

- **Kime:** önce yön. Joystick ekranda kimi gösteriyorsa pas ona gider (`pass-receiver.js`); dokunmatikte yön, kameranın gözünden okunur. Neredeyse aynı çizgide iki arkadaş varsa (1,5 derece) yolu açık olana gider.
- **Joystick boşta:** en iyi boş arkadaşa gider; yolu açık, topa rakipten önce yetişen ve takımı ileri taşıyan öne geçer.
- **Yay:** pas düğmesi basılıyken ve top yoldayken alıcının ayağının önünde bir yay durur. Yeşil: yol açık. Sarı: dar. Kesik pembe: kapalı ya da alıcı ofsaytta. Alıcı ekranda değilse yay kenarda bekler.
- **Hız** mesafeye göredir: top alıcıya kısa basışta yaklaşık 7, dolu çubukta 11 m/sn hızla varır. Koşan arkadaşın önüne atılır. Alıcı topu görür görmez karşılamaya gelir.
- **Tek pas:** pas gelirken Pas’a basılırsa oyuncu topu durdurmadan çevirir. Hedef vücudunun arkasında kalıyorsa ya da top yüksekse önce alır, sonra atar.
- **Ara pası:** arkadaşın 7, 12 ya da 18 metre önüne, savunmanın arkası tercih edilir. Yerden ya da savunmanın üstünden gider; koşan arkadaş durup beklemesin diye topla aynı anda varacağı yer seçilir. Ofsaytta duran arkadaşa atılmaz.
- **Orta:** ceza sahasında, ofsaytta olmayan ve topa rakipten önce yetişen arkadaşa gider.

### Tribünün paslara cevabı

Takım dört pası üst üste yaparsa tribün canlanmaya başlar ve her pasta biraz daha yükselir. Oyuncu modunda 5, 8, 12, 16 ve 20. pasta ekranda “5 pas üst üste” gibi kısa bir yazı çıkar. Oyunun gidişini değiştirmez.

### Vuruş hazırlığı

Oyuncu modunda dururken Pas, Ara Pası veya Şut tuşuna basınca oyuncu dönmeye ve bacağını geri çekmeye başlar; bırakınca vurur. Koşarken basınca iki ayağıyla koşmayı ve topu sürmeyi sürdürür; bırakınca vuruşu son adımına sığdırır: bir ayak topun yanına basar, öbürü o sırada gerilip iner. Şut bırakıldıktan en çok 0,25, pas en çok 0,07 saniye sonra çıkar. Güç çubuğu dolunca (yaklaşık 0,6 saniye) bırakmasa da vurur. Kısa dokunuş kısa bir salınım yapar. Top ayak topa değdiği anda çıkar. Yana paslarda oyuncu tam dönmez, ayak içini veya dışını kullanır; arkaya kısa pasta topuk kullanır, uzaksa önce döner. Hazırlık sırasında top kaybedilirse vuruş iptal olur ve kalkık ayak hemen iner. Menajer modu ve rakip takım aynı kurallarla vurur.

Bir basış bir vuruştur. Vuruştan veya top kaybından sonra parmak hâlâ basılıysa ya da sonradan kalkarsa yeni vuruş, müdahale veya oyuncu değişimi başlamaz; tuşa yeniden basmak gerekir. Çubuk dolmaya yaklaşınca kırmızıya döner. Top henüz ayağa gelmeden basılı tutulan tuş, top gelince vurur. Koşarken yön çubuğu bırakılırsa oyuncu ne frenler ne hızlanır, koşusunu vuruşa taşır.

Takımın kendi pasında oyuncu bacağını, pas yolu temas anında da açık kalacaksa kaldırır. Yol bu sırada kapanırsa aynı salınımla başka bir arkadaşını bulur; bulamazsa topu saklar veya sürer.

Santrada vuruşu yapan topun gerisinde bekler ve düdükten sonra vurur. Kaleci topu elle atmadan önce alıcısına döner.

Top rakipteyken kaleci hep topa bakar: yan adım ve geri adımla yer değiştirir, yalnız uzak bir yere dönüp koşar. Şut hazırlanırken ayaklarını yere basar; yürürken yakalanırsa tepkisi gecikir, ters yöne yürüyorsa daha çok gecikir. Aynı oyuncu üst üste iki kez aynı köşeye vurduysa kaleci orayı bekler: yine oraya gelirse 0,05 saniye erken, başka yere gelirse 0,05 saniye geç davranır. Çok yakından vurulan topa yalnız gövdesi ve o ana kadar açılabilen kolu bacağı değer.

Kaleci topla kale ortasının arasında durur. Çizgisini iki şey için bırakır: kendisinin önce yetişeceği boş top ve arada savunmacı olmadan gelen adam. Tek başına gelen adama karşı şuttan önce çıkar, durur ve açıyı kapatır; top yaklaştıkça çizgisine daha yakın durur. Önünden geçen adamla birlikte yana kayar. Top ayaktan açılırsa ya da yanından geçirilirse üstüne yatar; o anda topu öbür yana alan adamın önü boş kalır. Ortada, rakipten önce elinin yetişeceği topa çıkar: rahatsa tutar, sert gelirse ya da kalabalıksa yumruklar, yetişemeyeceğine çıkmaz.

Kaleci kusursuz okumaz. Falsolu topu, önündeki adamların arkasından gelen şutu ve uzaktan vurulan topun köşesini biraz geç görür, tepkisi her seferinde az da olsa değişir. Çok yakından vurulan topta bazen görmeden atlar: doğru tahmin ederse erken varır, yanlış tahmin ederse öteki köşede kalır. Birine çarpıp yön değiştiren şut hâlâ şuttur; kaleci atlamışsa dönemez. Penaltıda bunların hiçbiri geçerli değildir. Kaleci çıkmışsa en yakın savunmacı çizgiye koşar ve topu oradan çıkarabilir.

Kaleci topu tutunca, önünde boş bir arkadaşı varsa ve rakibin en az beş oyuncusu geride kalmışsa hemen elle atar. Yoksa beş saniye bekleyip oyunu sakinleştirir ve yolunda kimse durmayan birine verir. Top elindeyken rakipler ondan uzaklaşır. Kaleciyi sen yönetiyorsan ne zaman atacağına sen karar verirsin.

Kurtarışı topun geldiği yer ve kalan süre belirler: tutar, yumruklar, çeler, ayağıyla keser ya da uzanıp parmak ucuyla çevirir. Açık oyunda parmak ucuna gelen top dışarı döner; penaltıda kaleci çizgiden erken çıkamadığı için aynı dokunuş topu içeri kaçırabilir.

Topu olmayan bütün oyuncular topa ya da topla adamının arasına yarı dönük durur; adamı arkasına koşunca döner ve koşar. Senin yönettiğin oyuncu çubuğa göre döner.

Kaleci, takım arkadaşının sürdüğü topu iki dokunuş arasında almaz. Topa ancak arkadaşı yere düşerse ya da top onun en uzun dokunuşundan (2,7 metre) daha uzağa giderse dokunur. Kural iki modda ve iki takımda aynıdır.

### Oyuncunun şut nişanı

- **Yön:** şut, topun durduğu yerden joystickin gösterdiği doğrultuda kale çizgisine gider (`manual-shot-aim.js`). Direklerin arasını gösterirsen oraya, en çok köşeye kadar; kalenin yanını gösterirsen o taraftaki köşenin içine. Köşe, bitiricilik ve teknik ne kadar iyiyse direğe o kadar yakındır, yapay zekânın kullandığı pay ile aynıdır.
- **Ekran:** dokunmatikte yön, ekranda görünen kaleye göre okunur: kamera kaleyi yatırır, ekranda köşeye giden yön sahadaki yönden farklıdır (`shot-aim.js`, kameranın izdüşümü). Koşu yönü eskisi gibi kalır. Klavyede yön saha yönüdür.
- **Joystick boşta ya da kalenin tersinde:** köşeyi oyuncu kendi seçer, yapay zekânın seçtiği gibi.
- **Nişan düğmeyi bırakınca sabitlenir.** Ayak topa değene kadar koşu sürer ama hedef kaymaz.
- **Basma süresi** hızı ve yüksekliği verir: kısa basış yerden (15 cm) ve isabetli, dolu çubuk 2,3 metreye nişan alır, sapması büyür ve üstten gidebilir. Değerler `santra.json`, `playerShot.press`.
- **Iskalama** yetenek, soğukkanlılık, baskı, denge ve basma süresinden gelir (`shotSpread`); yapay zekânın şutuyla aynı formül.
- **Hız oyuncunun ayağından gelir.** Kaleci öne çıkınca yapay zekâ aşırtmayı düşünür ve yavaş vurur; oyuncunun düz şutu bundan etkilenmez, aşırtmayı kendisi ister.
- **38 metreden uzakta** kaleyi göstermiyorsa vuruş, gösterdiği yöne uzaklaştırmadır.
- **Halka:** Şut basılıyken, ayak topa değene kadar kalede topun gideceği yeri gösterir. Büyüklüğü topun ne kadar sapabileceğidir; top üst direği aşabilecekse kızarır.
- Penaltı ve serbest vuruş kendi nişanlarını kullanır, değişmedi.

### Devre arası ve ekran boyu

Devre arası ekranı geçici olarak tam ekranı kapatır ve basılı dokunma/klavye komutlarını temizler. İki modda da ikinci yarı, ilk yarı nasıl bittiyse öyle başlar: tam ekransa tam, küçükse küçük. Sakatlık değişikliğinden ve duraklatma menüsündeki panellerden dönerken de böyledir. Menajer moduna kendiliğinden geçilmez; 2D seçimi ve yeni maçın başlangıç modu değişmez. Bu tercih yalnızca açık maç oturumuna aittir ve kariyer kayıt biçimini değiştirmez; kayıttan açılan maç da tam ekran gelir.

### Kariyer duran top uzmanları

V2, iki takım için penaltılarda bitiricilik (%60) ve soğukkanlılığa (%40), şut mesafesindeki doğrudan frikiklerde bitiricilik ve tekniğe (eşit ağırlık) göre sahadaki uygun oyuncuyu seçer. Kırmızı kartlı, yerdeki ve kaleci rolündeki oyuncular uzman havuzuna girmez. Eşit puanlarda kadro sırası kullanılır; rastgele sayı tüketilmez. Uzak ve endirekt frikiklerde mevcut yakın oyuncu seçimi korunur. Vuruş sırasında oyuncu değişirse çıkan uzmanın yerine otomatik olarak yedek değil, kalan uygun uzman seçilir. 2D, 3D Menajer ve Oyuncu aynı kararı kullanır; manuel nişan ve vuruş komutları değişmez. Free-kick kararı oyuncunun düdük anındaki uzak konumundan değil, duran topun gerçek noktasından değerlendirilir.

### Oyuncunun hava topu

Yeni tuş yoktur. Top ayaktayken Şut, Pas ve Ara Pası her zamanki işini yapar, ikinci dokunuş hiçbir şey yapmaz. Top havada oyuncuya gelirken:

- **Şut'a tek dokunuş:** yüksekliğe göre kafa ya da vole. Joystick köşeyi seçer. Parmağı yukarı kaydırmak kaleciyi aşan, sağa kaydırmak sert vuruş, aşağı kaydırmak yere çakmadır.
- **Şut'a çift dokunuş** (arada en çok 0,35 sn): akrobatik vuruş. İlk dokunuş beklemeden kafayı hazırlar, ikincisi onu çevirir. Sırtı kaleye dönükse röveşata, top yandan bel hizasında geliyorsa yan makas vole, alçak ve önündeyse uçarak kafa. O duruşta ya da o oyuncuyla olmuyorsa en iyi normal vuruş yapılır. Üçüncü dokunuş, ayaklar yerden kesilmeden, akrobatik vuruşu geri alır. İkinci dokunuşun topun gelmesinden en az yarım saniye önce olması gerekir; ayaklar kesildikten 0,1 sn sonrasına kadar da kabul edilir.
- **Pas:** gösterdiği arkadaşına indirir. **Ara Pası:** koşan arkadaşının önüne aktarır.
- **Savunmada müdahale tuşu:** zıplayıp joystick yönüne uzaklaştırır. Top adamına havadan gelirken tuşta "Uzaklaştır" yazar.
- **Hiçbir şeye basılmazsa** oyuncu yine topa çıkar: hücumda şut çekmez, arkadaşına indirir; savunmada uzaklaştırır. Kendi takımının yalnız ona gelen uzun pasını kafayla oynamaz, kontrol eder.
- **Zamanlama** (`press-timing.js`): en iyi an, temastan 0,35 sn önce. 0,3 sn erken ve 0,25 sn geç basış affedilir. Doğru anda basan daha sert ve daha isabetli vurur, kafa mücadelesini de daha sık kazanır.
- **Koşu yardımı** (`under-the-ball.js`): joystick boştaysa ya da kabaca topun ineceği yeri gösteriyorsa oyuncu oraya kendisi gider. Joystick açıkça başka yeri gösteriyorsa karışılmaz. Top zaten durduğu yere bel hizasında iniyorsa ve rakip daha önce yetişmiyorsa yerinde bekler.
- **Seçili oyuncu:** ortada ya da rakibin de çıktığı topta, topa ilk yetişecek oyuncu kendiliğinden seçilir. Basış, topa sıçramış arkadaş varsa onun içindir.
- **Korner:** joystick ön direği, ortayı, arka direği ya da kısa korneri seçer; seçilen yer sahada işaretlenir ve ipucunda yazar. Kamera topun arkasındayken joystick ekrana göredir: yukarı arka direk, kaleye doğru ön direk, öbür yana orta, aşağı kısa korner.

Kurallar (yükseklik, mücadele, faul, ıskalama) iki modda ve rakipte aynıdır; oyuncunun farkı yalnız ne istediği, nereye nişan aldığı ve ne zaman bastığıdır.

### 3D kariyerde elle kullanılan duran toplar

Oyuncu modunda takımın penaltı kazanırsa kamera vuruşu kullanacak oyuncunun arkasına geçer. Joystick veya yön tuşlarında sağ ve sol ekrana göredir; yön verilmezse hedef kalenin ortasıdır. Tam sağ ve tam sol direğin dışına nişan almaya izin verir. Vuruştan sonra kamera topu izleyerek 1,3 saniyede seçili kameraya döner.

Korneri kullanan oyuncu sahanın hemen dışında, topun 1,4 m gerisinde bekler ve bayrağın yanından topa gelir.

Kendi kornerinde kamera, hangi kamera seçili olursa olsun topun ve vuranın arkasına geçer, ceza sahasını gösterir; vuruştan sonra topu izleyerek 1,5 saniyede seçili kameraya döner. Bu görünüşlerde ipucu ekranın üst kenarına çıkar, harita ve isim saklanır.

"5 pas üst üste" gibi övgü yazıları top vurulurken bekler; her yazı topu ve oyuncuyu kapatmayan yere, sahnenin üstüne ya da altına konur.

Serbest vuruşta çok yakındaki takım arkadaşları topun ilk birkaç metresini kapatmaz. Havadan pasın mesafesini tuşa basma süresi belirler; aynı kuvvet vuruşun mesafesine ikinci kez uygulanmaz. Pası rakip ya da takım arkadaşı normal temas kurallarıyla kesebilir.

### Kariyer 3D oyuncu kontrolünde pas ve saha dışına çıkış

Paslar: [Oyuncunun pası](#oyuncunun-pası). Havadan pas ve orta, bütün toplar gibi yere değince seker ve çim yatay hızının bir kısmını alır; bunun için ayrı bir kural yoktur (`docs/match-sim.md`, "Fizik ve kontrol").

Taç veya kale vuruşu kararı çizgide verilir. 3D sunum, oyun yeniden başlamadan önce topun saha dışına doğru kısa hareketini ve uygun açıdaki reklam panosu temasını gösterir. Hareket sadece görseldir: yeniden başlama yeri ve anı değişmez, topu alan taççı gizlenmez.

### Kaleye giden şutta takım arkadaşları

Oyuncu modunda kaleye giden temiz şutta yapay zekâ takım arkadaşları topa doğru koşmak yerine şut yolunu boşaltır. Ayağını uzatarak topu alma menzili devre dışıdır; gerçekten vücuda çarpan şut ise temas sayılır ve ofsayt kuralları aynı kalır. Kaleciden veya direkten dönen top, dışarı giden şut ve elle kontrol edilen oyuncu normal davranır.

### 3D dokunmatik tuş dizilimi

Hücumda dört tuş ve yön kaydırmaları aynıdır: Ara Pası, Şut, Pas ve Depar. Mobil savunmada sol üstte İkinci Adam, sağ üstte Topa Kay, sol altta Değiştir ve sağ altta Depar ve Baskı kullanılır. Depar ve Baskı'ya kısa dokunuş yalnız rakip yakındaysa ayakta müdahale dener. Basılı tutunca joystick nötrse baskı yapar; yön varsa o yöne depar atar. Basılı tutup bırakınca, dokunma iptalinde veya top diğer tarafa geçince müdahale tetiklenmez. Masaüstünde S baskı, D müdahale, A kayma, Q oyuncu değişimi, W ikinci adam, E depardır. Duran top tuşları ve ayrı Santra gösterimi değişmez.

V2 doğal saatli maçlarda uygun yıldızlı çalımcı, durağan ve geniş ayak duruşundaki rakibe karşı gerçek Flair bacak arasını deneyebilir. Yarım dönüş, gerideki gerçek topa topuk, rakibin ayak boşluğundan sekmeden geçiş, açık taraftan koşu ve topu yeniden kazanma ayrı fizik adımlarıdır; rakip müdahaleyle kazanabilir. Başarı, topu yeniden almadan yazılmaz.

### Kariyerde kale vuruşu çeşitliliği

Menajer modunda ve rakip takımlarda kale vuruşunun kısa, orta veya uzun kullanılması takımın pas tarzı ve kaleci talimatına bağlıdır. Kısa ve orta vuruş yerden, uzun vuruş havadan yapılır; oyuncular gerçek pası almak veya kesmek için normal hareket eder. Oyuncu modunda kendi kale vuruşunun yönü, gücü ve türü kullanıcıya aittir. Kalecinin topu elinden dağıtması ayrı bir eylemdir.

### Maçtan önce ilk 11 ve bireysel talimat

Saha & Diziliş ekranında yedek, yerine geçeceği oyuncunun üstüne sürüklenir (ya da ikisine sırayla dokunulur) ve hemen ilk 11'e girer; çıkan oyuncu yedeklere geçer. Değişiklik aynı yolla geri alınır. Kendi mevkisinin dışında oynayan oyuncunun mevkisi ⚠ ile gösterilir. İlk 11'den biri satılır ya da kiraya gönderilirse yeri boş kalır; oraya bir yedek sürüklenmeden maç başlamaz.

Sahadaki oyuncuya dokununca oynadığı mevkinin talimatları açılır; liste maçtakiyle aynıdır, kaleci de dahildir. Yeni yerinde geçerli olmayan talimat uygulanmaz: oyuncu orada dengeli oynar.

### Maçta oyuncu değişikliği

Oyuncu Değişikliği ekranı Saha & Diziliş gibi kullanılır. Değişiklik ilk yasal futbol duruşunda, oyun zaten duruyorsa hemen yapılır. Duruşu bekleyen değişiklik, iki oyuncudan birine dokunup geri alınabilir. Ekran değişiklikten sonra açık kalır; art arda birkaç değişiklik istenebilir. Mevkisine uymayan yedek için önce onay sorulur. Sakatlanan oyuncu varken yalnız onun yerine yedek girer.

Sahadaki oyuncuya dokununca talimatları aynı ekranda açılır ve verilen talimat hemen geçerli olur.

### Oyuncu değişikliğinde bireysel talimat

Yedekten giren futbolcu, maç öncesi kendisine verilen uygun bireysel talimatla oyuna girer. Çıkan oyuncunun talimatını devralmaz; talimatı yoksa dengeli davranır. Oyuna girdikten sonra maç içi talimatı değiştirmek mümkündür.

### Canlı yardımcı antrenör

Yardımcı antrenör, canlı kariyer maçının her beş dakikalık bölümünde gerçek saha konumlarını, kondisyonu, son müdahaleleri, ortaları ve istatistikleri değerlendirir. Aynı uyarı en az 12 maç dakikası arayla gelir. Hazırlık, duran top, duraklama veya maç atlama sırasında yeni öneri verilmez. Uyarılar maç ekranında ve 3D tam ekranda kısa süreli bilgi olarak görünür; maç durdurulmaz, kullanıcı onaylamadan hiçbir taktik uygulanmaz.

### Gerçek maç istatistikleri

V2 kariyer maçında korner, orta, ofsayt, topsuz koşu, kilit pas ve ilerletici pas hem tam istatistik tablosunda hem duraklatma menüsünde görülür. Kilit pas şut hazırlayan başarılı pas, ilerletici pas ise hücum yönünde en az 21 metre tamamlanmış pas olup aynı anlamda kullanılmaz. Topsuz koşu, topun sahibi olmayan futbolcunun gerçek hücum koşusudur. Şutun gol olmaması kilit pası silmez; asist ekstra kilit pas oluşturmaz.

### Kırmızı kart sonrası acil kaleci

Bir kaleci oyundan atılırsa V2 kariyer maçında aynı takımın kendi kalesine en yakın, ayakta ve sahada olan oyuncusu kaleye geçer. Kimse ayakta değilse en gerideki aktif oyuncu görevi alır. Takım eksik kalır; kaleci değişimi fazladan oyuncu sokmaz. Mevki uyumu ve acil kaleci beceri katsayısı yeni kaleciye uygulanır. Bu rol duran top yerleşimine, maçın iki kontrol biçimine ve kayda yansır.

### Tekrarlanan fauller

Güncel V2 kariyer maçında aynı oyuncunun son kartından sonraki üçüncü hafif
faulünde hakem sözlü uyarı verir; dördüncüde sarı kart gösterir. Şiddete
dayalı mevcut sarı/kırmızı kart kararı önceliklidir. Birikim oyuncuya
aittir, devre arası veya kayıt yükleme ile kaybolmaz, sarı karttan sonra
yeniden başlar. Faulün konumu ve penaltı kararı değişmez. Menajer ve Oyuncu
modu aynı hakem kuralını kullanır.

### Bireysel talimat ve otomatik karar

Geniş oyna ve içe kat et, topsuz konumun yanında güvenli bir top sürme
seçeneğini de teşvik eder. Geride kal, oyuncunun gereksiz sürüş riskini
azaltır. Presi artır ve öne çık, uygun oyuncuya baskıcı seçiminde küçük
öncelik verir; sahada ek baskıcı oluşturmaz. Defans hattının uzağa
savrulması ve elle yönetilen oyuncunun kontrolünün değişmesi engellenir.

### Takım emirleri ve pas tercihi

Hızlı çık talimatı, top yeniden kazanıldıktan hemen sonra güvenli ileri
paslara ek öncelik verir. Sabırlı oyna, top takımdayken daha yakın ve
güvenli pas bağlantısını tercih eder. Her ikisi de mevcut tempo/stil ve
topsuz yerleşim etkilerine eklenir; pas rotası güvenli, görünür ve
ulaşılabilir olmalıdır. Elle seçilen pas, duran top, fizik ve tarihî
referans etkilenmez.
