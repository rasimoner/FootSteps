# V1 testlerinin güncel V2 karşılıkları

V1'i kaldırma öncesinde tarihî testlerin niyeti korunur; eski motorun 2B koordinatı, olasılık dağılımları, gol sayısı eşikleri ve saniye başına eski olay sayıları yeni fizik için doğrudan hedef değildir. Aşağıdaki harita dosya/grup seviyesinde kaynak incelemesidir; her bir eski iddianın birebir yeni karşılığı olduğu iddiası değildir.

| V1 test grubu | Güncel V2 mevcut kapsamı / ek kapsam |
| --- | --- |
| phase1: pasın takım izolasyonu, kimlik, yön, sahiplik, ikinci top, bitiş | `match-sim-passing`, `match-sim-ball`, `match-sim-shooting`, `career-control`, `career-final-whistle`; yeni `career-engine-invariants` tam maç kontrolü |
| phase1: pres, boş alan, takım şekli | `match-sim` eski senaryoları; `career-team-tactics`, `career-offball-positioning-parity`, `career-manager-tactical-parity` güncel taktik ve koşu davranışları |
| phase2: yaş, mevki, kondisyon, hız, teknik, kaleci kimliği | `career-attribute-realism`, `career-position-suitability`, `career-emergency-keeper`, `career-parity-integration`; `match-sim-shooting`, `match-sim-duels`, `match-sim-passing` fizik testleri |
| phase3: pres, tempo, savunma çizgisi, genişlik, pas, talimatlar | `career-team-tactics`, `career-tempo`, `career-manager-tactics-movement`, `career-manager-tactical-parity`, `career-v2-individual-instructions`, `career-live-assistant`, `career-pass-intelligence`; kalan pres/mentalite/orta etkileri aşağıda |
| phase3-restarts: santra, kale vuruşu, taç, korner, penaltı, direk ve devam, oyuncu değişikliği | `career-match-flow-fixes`, `career-goal-kick-variety`, `career-corner-target`, `career-penalty-freekick`, `career-substitute-instructions`, `career-shared-v1-extraction`, `match-sim-restart-layout`, `match-sim-shooting`, `match-sim-throw-in-hands` |
| match-clock / fixture / characterization | `match-sim-duration-career`, `match-sim-duration-playback`, `career-control`, `career-render-save-isolation`, `career-parity-integration`, `career-engine-entry`; eski kayıt ve altın dosyalar tarihî referans kalır |
| stress: uç özellikler, bozuk sahiplik, NaN, maç bitişi, yön değişimi | Yeni `career-engine-invariants`: güncel kariyer girişi, 12 kısa tam maç, iki ev sahibi yönü, farklı diziliş/taktik ve uç özelliklerle her adımda kontrol. V1'in eski minimum oyuncu aralığını veya gol aralığını V2'ye körlemesine zorlamaz. |
| tarihî radar laboratuvarı | `match-sim-current-lab`: aynı girdiyle gerçek kariyer motoru durumuyla birebir karşılaştırma, farklı çizim hızları, duraklama, taktik izolasyonu, tamamlanma ve kondisyon; eski fikstürler de çalışmaya devam eder. |

## Henüz kapanmayan davranışlar (0.34.0 incelemesi)

1. Mentalitenin topsuz hatlara ve otonom pas riskine etkisi (eski phase3 beklentisi). Şut tercihi etkisi var; hareket ve pas riskinde kontrollü durumda fark bulunmadı.
2. Yüksek presin gerçekten yapılan pres koşusuna bağlı ek kondisyon maliyeti. Koordine pres var; maliyet farkı yeterince belirgin değil.
3. Kanat/Merkez yaklaşımının uygun açık oyun ortası seçimine etkisi. Genişlik ve hedef koridoru var; açık oyun orta tercihi yeterince ayrışmıyor.
4. Gerçek ilk kontrol, topla ilerleme ve sahipsiz top olaylarının seçici maç anlatımına yansıması. Ham olaylar var; kariyer anlatımına her önemli olay henüz taşınmıyor.

Bu dört madde ayrı değişiklik/test/denge doğrulaması ister; bu belge veya laboratuvar güncellemesi bunların onarıldığı anlamına gelmez. V1 uyumluluk paketi kaldırılmadı.

## Birleşik adayın doğrulaması

Dört değişiklik ayrı 0.34.0 çalışma dallarında test edildi, daha sonra tek adayda birleştirildi. Mentalite için iki farklı kuvvet, düşük/yüksek pres için iki farklı maliyet ve kanat/merkez için iki farklı tercih katsayısı ölçüldü. Eski davranışı birebir kopyalamak yerine güncel fizik ve güvenli pas şartları korundu. Canlı sürüm veya V1 dosyaları değiştirilmemiştir.

- Mentalite: kontrollü durumda savunma çizgisi değişmeden orta saha/hücum hedefleri 1,25 m ileri/geri; gerçek güvenli pas seçimi değişir, elle istenen pas değişmez.
- Pres: 24 eşleştirilmiş maçta düşük/yüksek kondisyon kaybı 16,60/17,48; 0.34.0'da 16,30/16,49. İki 12-maç grubunda da yüksek presin maliyeti daha yüksek.
- Kanatlar/Merkez: 24 eşleştirilmiş maçta açık oyun ortası 0,46/0,29; iki bağımsız grupta da Kanatlar daha sık. Toplam gol 1,63/1,63.
- Anlatım: 12 eşleştirilmiş tam kariyer maçında ham motor durum/olay özetleri ve istatistikler birebir aynı. Kayıt dönüşü ve taktik tavsiyesi penceresi korunur.
- Birleşik denge: üç bağımsız tohum grubunda 72 eşleştirilmiş maçın (her adayda 72, toplam 144) tamamı bitmiştir. İlk grupta düşüş görüldüğü için iki ayrı grup daha ölçülmüştür. Toplam gol ortalaması 1,68 → 1,67; toplam şut yaklaşık 9,31 → 8,92. Kendi takımımızın gol ortalaması 0,61 → 0,65. Örneklem denge eşitliğinin matematiksel kanıtı değildir; sonuç, ilk gruptaki düşüşün diğer gruplarda tekrarlanmadığını gösterir. Üçüncü grup bağımsız doğrulama: 24 maç, gol 1,42 → 1,75, şut 8,17 → 9,00, kondisyon kaybı 16,77 → 17,56.

## Son denetim: tekrarlanan fauller

Tarihî motor üçüncü faulden itibaren sarı kart olasılığını artırıyordu;
V2 yalnız müdahalenin şiddetine bakıyordu. Aynı oyuncunun altı hafif
faulü, her iki kumanda modu ve her iki takım/ev sahibi düzeninde hiç kart
üretmiyordu. Eski olasılık modelini veya faul/penaltı sıklığını kopyalamak
yerine güncel kariyer kuralında üçüncü kart görmemiş faulde hakem uyarısı,
dördüncüde sarı kart uygulanır. Bunlar oyunun denge tercihleridir; gerçek
futbol kuralında sabit faul sayısı yoktur. Ağır müdahaleler önceki şiddet
kararlarıyla değerlendirilir. Sarı kart bir sonraki birikimi sıfırlar.
Mevcut maç olay geçmişi oyuncu kimliğiyle kullanılır, ek rastgelelik ve
yeni kayıt alanı yoktur. Tarihî V2 referansı ve V1 değişmez.

Node 22.24.0 ile 10 yeni testte iç/dış saha, iki kumanda modu, iki takım,
farklı oyuncu, ikinci sarı, yeniden yükleme, penaltı ve şiddet kartı
doğrulandı. Komşu toplam 62 test, lint ve derleme geçti.
24 eşleştirilmiş gerçek kariyer kadrosu (7 dk, motorun doğal saati,
fikstür i % 17, tohum 301 + 43*i): her iki adayda 42 gol, 257 şut,
163 faul, 32 penaltıya yol açan faul ve 2 kırmızı kart; sarı kart
9 → 10, 4 uyarı, 1 tekrarlama kartı. Fiziksel cihaz testi yapılmadı.

Genel hızlı pakette 1.362 işlevsel test geçti, 1 mevcut telefon kaydı testi
atlandı. İlk süre koşusundaki iki dalgalı ölçüm (2.299/2.095 ms) ardından
eski aday ve yeni aday ayrı seri koşularda yeniden ölçüldü; ikisi de 5/5
performans kontrolünü geçti. Yeni aday şut/kaleci 1.679/1.308/1.162 ms,
kondisyon 1.792/1.842/1.706 ms. Eşikler ve tarihî referansın sayısal çıktısı
değişmedi.

## Bireysel talimatların son karar farkları

Tarihî motor `wide` / `inside` talimatında top sürme isteğini artırıyor,
`stay` talimatında düşürüyordu. V2'de bu üç talimatın topsuz hedefleri
vardı ancak top sahibinin karar puanı eşitti. Ayrıca `press` / `step`
emirlerinin V1'deki baskıya çıkma isteği, V2'de doğrudan baskıcı
seçimine yansımıyordu. Güncel V2 kariyerinde artık:

- Geniş oyna / içe kat et, güvenli mevcut sürüş seçeneğinin puanına +1;
  geride kal -3. Sürüş rotası, fizik, pas/şut hesabı ve elle kumanda
  değiştirilmez; tehlikeli rota teşvik edilmez.
- Bireysel pres ve öne çık, uygun orta saha/hücum oyuncusunun baskı
  menzilini en fazla 0,5 m genişletir; mevcut birincil baskıcı sınırını
  artırmaz. Öncelik farkı 0,75/0,9 m'lik seçim puanıdır. Savunmacının
  menzili genişletilmez; yalnız topa yakınsa (7 m içinde) seçim önceliği
  etkilenebilir. Manuel seçili oyuncuya yeni otomatik öncelik verilmez;
  eldeki top, duran top ve tarihî motor değişmez.

Üç kuvvet denendi. İlk güçlü adayda talimatlı 24 maçta gol 51 → 33;
ikinci daha düşük adayda 51 → 44 ve bağımsız 24 maçta 45 → 37.
Menzili yarım metreye indiren son aday, aynı iki grupta 51 → 48
ve 45 → 45 sonucunu verdi. 48 eşleştirilmiş 7 dakikalık maçta (gerçek
kariyer kadroları, her iki takıma RB stay, RW wide, LW inside, LCM press,
LCB step; fikstür i % 17, maç tohumu 781 + 37*i ve 2001 + 53*i)
toplam gol 96 → 93, şut 474 → 511, penaltıya yol açan faul 59 → 56,
faul 339 → 300, bireysel pres anlatım olayları 320 → 407 oldu. Geride
kal talimatlı oyuncuların sürme olayları 93 → 79; kanat talimatlıların
toplamı 613 → 599. Kanat teşviğinin etkisi kontrollü eşik senaryosunda
gerçek pas → sürme kararıyla doğrulanmıştır; bütün maç örneklerinde
kanat sürüş sayısının artması garanti değildir. Talimatsız 12 eşleştirilmiş
maçın ham motor özet hash'i birebir aynı. Denge eşitliği iddiası yoktur;
özellikle talimatlı maçlar doğal olarak farklı oynanır.

Eski uyumluluk stres sürücüsü #79'un düzeltme commit'inde ayrıldı ve
yerelde 100 maçlık mevcut stres testi aynen geçti. V1 kaynakları ve
kayıt biçimi korunur.

Node 22.24.0 genel hızlı koşu: 1.394 işlevsel test başarılı, sıfır hata;
iki atlamadan biri sığ Git geçmişi nedeniyleydi. Gerekli geçmiş
getirildikten sonra lint daraltma testlerinin tamamı 5/5 geçti (geriye
yalnız gerçek telefon kaydı bulunmayan mevcut atlama kalır). İlk
performans koşusundaki iki süre dalgalanmasından sonra değişmemiş taban
ve aday ayrı seri ölçümlerde 5/5 geçti. Aday şut/kaleci 1.708/1.253/1.280
ms, kondisyon 1.572/1.598/1.393 ms. Eşikler ve referans sonuçları değişmedi.
Lint ve derleme başarılı; fiziksel iPhone testi yapılmadı.

## Takım emri: top sahibinin pas tercihi

V1'de `quick` top yeniden kazanılınca ileri pası ayrıca ağırlıklandırıyor,
`patience` kısa/güvenli pası tercih ediyordu. V2'nin tempo, pas stili
ve topsuz destek etkileri vardı; aynı tempo ve stil değerlerinde
emrin top sahibinin gerçek pas seçimine ek etkisi yoktu. İki saha
yönünde bu durum yeniden üretildi. Güncel kariyerin otonom
pas sıralaması artık ortak takım emri üzerinden şu ek puanları alır:
Hızlı çık, kazanma fazında ileri ilerlemenin 20 metreye kadar olan
kısmına 0,07 puan/metre; Sabırlı oyna, yakınlığın 24 metreye kadar
olan farkına 0,03 puan/metre ve 1,5 saniyeye kadar rota güvenliğine
0,12 puan/saniye. Güvenli/görünür/ulaşılabilir olmayan pas teşvik
edilmez. Duran top, manuel istek, fizik ve tarihî referans değişmez.
Mevcut kayıtlı emir listesi kullanıldığı için yeni kayıt alanı yoktur.

İlk aday (Sabırlı oyna 0,06/0,25 katsayıları) ve daha ölçülü aday
aynı 60 fikstür/tohumla karşılaştırıldı: 20 Hızlı çık, 20 Sabırlı
oyna, 20 emirsiz; 7 dakika, fikstür i%17, tohum 917+53*i,
i=0..59. Taban ve A ilk 24 Node 24.24.0, kalan 36 Node 22.24.0;
B'nin 20 sabırlı maçı Node 22.24.0. Hızlı çık ve emirsiz grup
B'de değişmediğinden A'nın ölçümleri korunmuştur.

| Grup | Taban gol/şut | A gol/şut | Seçilen B gol/şut |
| --- | ---: | ---: | ---: |
| Hızlı çık (20) | 29/164 | 32/171 | 32/171 |
| Sabırlı oyna (20) | 36/208 | 40/238 | 35/223 |
| Emirsiz (20) | 36/186 | 36/186 | 36/186 |
| Toplam | 101/558 | 108/595 | 103/580 |

B adayında toplam faul 405→401, penaltıya yol açan faul 57→61,
yönetilen takımın pasları 2189→2153. Sabırlı oyna ile kısa pas
oranı %65,0→%65,5; Hızlı çık komutuyla bütün maçın ileri pas
toplamı 241→234 (komut yalnız kısa kazanma fazını etkiler).
Kontrollü eşik senaryosunda iki emir de gerçek uygun pas tercihini
değiştirir; maç toplamlarında belli bir sonuç garanti edilmez. 20
emirsiz eşleştirmenin ham motor SHA özetleri birebir aynı.
Denge matematiksel eşitlik iddiası yoktur; penaltı sıklığı ayrı
denge takibinde kalır.

Node 22.24.0: son B adayında 1.406 işlevsel test geçti, 1 mevcut
gerçek telefon kaydı testi atlandı; lint ve derleme başarılı.
Performans duvar süresi ilk genel koşuda 3/5, seri taban/aday
koşusunda ikisi de 4/5; taban ilk şut/kaleci ölçümü 2.127 ms,
aday 2.352/2.041/1.554 ms. Son seri B tekrarında şut/kaleci
1.809/1.354/1.290 ms başarılı, kondisyon 1.945/2.416/1.707 ms
nedeniyle toplam 4/5. Fiziksel sonuç/deterministik referans
testleri geçti; süre eşikleri değiştirilmedi. GitHub zorunlu
kontrolleri henüz çalıştırılmadığı için birleştirme/yayın için
hazır kabul edilmez. Fiziksel iPhone Safari testi yapılmadı.
