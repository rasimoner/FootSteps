# V1 bağımlılıklarını kaldırmadan önce test ve araç haritası

Bu adım motoru, kayıt biçimini veya oyuncuya görünen laboratuvarı değiştirmez.
Eski test iddiası ile güncel karşılık ayrı gösterilir. V1 testleri ve tarihî
kayıtlar bu değişiklikte silinmez; doğrudan V1 çağıran karma dosyaların tamamı
henüz kaldırılabilir kabul edilmez. Kalan eski motor/yayına dönme davranışını
ayırma işlemi sonraki, ayrıca onaylanacak aşamadır.

## Dört analiz aracı

Eski komut adları korunur; yeni çağrılar artık gerçek V2 kariyer girişinden
başlar, maçın kendi saati, gerçek kadrolar, rakip teknik direktörü ve sakatlık
değişiklik akışını kullanır. Tek ortak rapor sürücüsü
`tools/current-career-report.cjs` ve alt modülleridir. JSON alanları güncel
motor olaylarıyla uyumlu olacak şekilde değişmiştir.

```sh
node --experimental-vm-modules tools/engine-audit.cjs 24 --combos --json
node --experimental-vm-modules tools/squad-report.cjs 34 0 --json
node --experimental-vm-modules tools/attribute-report.cjs 12 --json
node --experimental-vm-modules tools/tactic-report.cjs 12 --json
```

Her araçta `--minutes=3|5|7|10` kullanılabilir. Taktik ve özellik
karşılaştırmasında `--arm="press: Yüksek"` gibi tek deney seçilebilir.
Eski olasılık denklemleri veya yüzde saha koordinatları güncel fizik için
hedef değildir. Özellik raporu aynı fikstür/tohumla normal, +12 ve -12
becerileri ölçer; ayrı beceri ve temas senaryolarını mevcut odaklı V2
testleri sınar: `match-sim`, `match-sim-passing`, `match-sim-shooting`,
`match-sim-duels`, `career-attribute-realism`. Taktik raporu 7 taktik
alanını, 3 takım emrini ve takım izolasyonunu karşılaştırır; rakip hoca
yalnız açıkça sabitlenen izolasyon senaryolarında devre dışıdır. Kadro
raporunda rol, kayıtlı oyuncunun son taktik yuvasıdır. Pas mesafesi metre,
pres olayları gerçek anlatım olayları, şekil/hat örnekleri 10 fizik
saniyesi aralıklıdır. Her fizik adımının değişmezlerini
`career-engine-invariants` doğrular; rapor yalnız örneklenmiş durumları
ve maç sonu ham olay/sayaç eşitliğini kontrol eder.

`match-sim-career-report.cjs` içindeki açık V1 kondisyon karşılaştırması
tarihî bir kıyas amaçlıdır; güncel mevsim raporunun kendisi V2'dir. V1
kaldırılacağı zaman bu kıyas arşivlenmeli veya açık referans çıktısına
dönüştürülmelidir.

## Karma testlerin incelemesi

Aşağıdaki 18 güncel paket dosyasında doğrudan `startLegacyMatch()` çağrısı
bulunuyordu. Dört rapor değişikliği dışında eski çağrılar korunmuştur.
Her dosyanın korunacak niyeti / güncel doğrulama adresi:

| Dosya | V2 koruması veya tarihî ayrım |
|---|---|
| actions | Yeni V2 2D/3D sekme ve müdahale ekranlarında kayıtlı eylem testi; eski ekran kontrolleri korunur. |
| career-engine-entry | Normal giriş V2; açık eski giriş testi tarihîdir. |
| career-live-formation | Güncel V2 diziliş, yedek, devre ve kayıt testleri aynı dosyada; eski giriş reddi tarihî. |
| career-render-save-isolation | V2 duraklatma/geri yükleme iki modda; eski kayıt/çizici izolasyonu tarihî. |
| career-shared-v1-extraction | Ortak taktik tavsiyesi, sakatlık ve rakip bilgi paneli; önceki V1 kıyas senaryoları kalır. |
| characterization-career | Çok sezonlu sabit sonuç ve ekran referansı tarihîdir; üretim V2 ekranı/sonuçları `match-sim-career`, `actions` ile korunur. |
| commentary | Tarihî metin çeşitliliği; güncel gerçek olay bağlantıları `career-defensive-commentary`, `career-remaining-commentary`, `career-possession-narration`, `career-match-statistics`. |
| highlight-recorder | Eski olaydan tarif üretimi tarihî; `v2-star-archive` gerçek motor kaydı, eğitim ve transfer tarifleri ortak testlerde kalır. |
| managerstory | Genel kariyer/arayüz testleri ortak kalmalı. Fizik, saat, sakatlık, pas, duran top ve taktik için `match-sim-*` ve `career-*`; tarihî çizim kuyruklarına özel iddialar ayrılmalı. |
| match-career | Yeni `career-ledger-parity`: gerçek kariyer puanı, kart, süre, debut, bağlantısız motor ve ikinci sezon arşivi. |
| match-view-adapter | Tarihî çizici adaptörü; `match-sim-3d`, `match-sim-3d-renderer` V2 salt-okunur fizik örneği ve çizim. |
| newview-director | Tarihî olay yönetmeni; `match-sim-3d`, `match-sim-automatic-replay`, `match-sim-*-pose`, `match-sim-keeper-animation` güncel sahne/animasyon. |
| newview-halftime | Eski görüntü yeniden eşitlemesi; `match-sim-half-relocation`, `match-sim-half-clock` gerçek motor devre yerleşimi. |
| player-profiles | Ortak oyuncu ve akademi üretimi korunur; gerçek kariyer özellikleri `career-attribute-realism`, `career-position-suitability`, `match-sim-career`. |
| save-format | Ortak geçiş ve kayıt sözleşmesi korunur; eski aktif motorun davranışı ayrı tarihî fikstür. |
| saves | Doğrudan eski kayıtların tekrar oynatılması tarihî; güncel aktif kayıt `career-render-save-isolation`, `match-sim-parity-save`, `match-sim-duration-career`. |
| season-transition | Ortak sezon geçişi; yeni `career-ledger-parity` ikinci sezonda V2 maç, asist ve arşiv. |
| user-team | Ortak takım yetkisi; `match-sim-career` gerçek ilk 11/rakip kimliği. |

Ek olarak aynı tohum ve kadronun yalnız ev sahibi ataması değişen dört
tam V2 stres maçı eklendi; böylece yön, özellik ve diziliş çeşitleri
birbirine karışmadan da kontrol edilir. Eski sekiz uyumluluk dosyasının
çıkarılması, karma testler ve eski kayıt politikası kararlaştırıldıktan
sonra yapılmalıdır. Bu harita dosya seviyesindedir; eski çizim sürelerinin
birebir V2 davranışı olması gerekmez.

## Kaynak kaldırma kararının sınırları

Mevcut oyun girişinde `startMatch` V2'yi seçer ama `startLegacyMatch`,
`main.js` eski motor importları, `live-match.js` tarihî dakika sürücüsü,
`manager/app.js` eski başlangıç/devre/yedek akışı ve
`presentation/match-pitch-render.js` tarihî 2D çizici hâlâ birlikte derlenir.
Eski 3D adaptörü ve canlı çizim saati de eski pitch modüllerini import eder.
Bu dosyaları doğrudan silmek derlemeyi ve eski açık maçları bozar.
Önce güncel V2 kaydının devamı, gerçek kariyer olayları ve ortak sunum
sözleşmesi korunarak tarihî girişler ayrılmalı; açık V1 kayıtları için
ürün kararı verilmeli; daha sonra tarihî fikstürlerin ve karma testlerdeki
yalnız V1'e ait blokların kaderi belirlenmelidir. Eski motor ile V2'nin
tarihî laboratuvar referans modeli aynı şey değildir. Laboratuvarın
referans testi gereksinimleri ayrıca değerlendirilmeden silinmemelidir.

## Doğrulama

Node 22.24.0: dört komutun kısa tam maç duman testi 27 maçı tamamladı
(1 motor, 1 kadro, 3 özellik, 22 taktik). Yeni gerçek kariyer defteri
testleri (7), rapor testleri (2), V2 ekran eylemi ve aynalanan stres
senaryosu başarılı. Genel hızlı paket ve beş performans testi, lint ve
derleme tamamlandı. Oyun kaynak dosyalarının farkı yoktur ve derleme aynı
`index-C99ANLwY.js` paket adını üretti. Vite önyükleme bağımlılığı
sıralaması iki derlemede farklı olduğundan bayt eşitliği iddia edilmez.
1.373 işlevsel test ve 5 performans testi geçti; bir mevcut telefon kaydı
testi atlandı.

CI'da eski 100-maç stres testi, tarihî JSON alanlarını beklerken artık
V2 olan genel `engine-audit` komutunu çağırdığı için başarısız oldu.
Tarihî V1 stres sürücüsü `tests/support/legacy-stress-audit.cjs` altında
yalnız uyumluluk testi için ayrıldı. Aynı 100 fikstür, aynı PROBES,
eski eşikler ve tüm mevcut iddialar korunur; güncel rapor V2 olarak kalır.

## İlk kaldırma hazırlığı: tarihî dakika saati

Ortak canlı maç saatinin V1 dakika motoruna, eski saha kuyruğuna ve eski
yardımcı antrenör hesaplarına doğrudan importları `legacy-live-clock.js`
sınırına ayrıldı. V2'nin mevcut fizik saati ve kaydı değişmedi; tarihî
maçın aynı saat, rastgelelik, taktik uyarısı ve saklama akışı korunur.
`career-legacy-clock-boundary.test.cjs` doğrudan tarihî importların
geri gelmemesini ve iki motorun duraklatma/devam davranışını kontrol eder.
Bu ilk hazırlık V1'in kaynak dosyalarını silmez. Kalan sınırlar: eski
maç başlangıcı/devre/yedek akışı, olay üretimi, 2D/3D sunum ve kayıt yolu.

Aynı hazırlıkta Menajer ekranının eski santra, devre geçişi, olay skoru
ve oyuncu değiştirme hesaplarına doğrudan importları
`legacy-career-match.js` sınırına taşındı. Yeni V2 maçı, gerçek değişiklik
kuyruğu ve kayıt biçimi değiştirilmedi. Node 22.24.0 ile 42 odaklı test,
üretim derlemesi ve lint başarılı; lint tabanı yalnız daraldı. Dört farklı
fikstürde her iki motorun (8 eşleşme) 9 saniyelik gerçek ilerleme sonrası
skoru, saati, olayları, taktik notu, top sahibi, konumlar ve RNG özetleri
önceki adayla birebir aynı.

Genel hızlı paket: 1.409 işlevsel test başarılı, sıfır hata; sığ Git
geçmişi nedeniyle atlanan lint karşılaştırması gerekli geçmiş alınınca
5/5 geçti (toplam 1.410 başarılı, tek kalan atlama gerçek telefon kaydı).
Performans ilk koşuda 4/5, ayrı tekrarda 3/5; şut/kaleci 2.231,5 ve
2.315,9 ms, ikinci koşuda kondisyon 2.054,4 ms sınırı aştı.
Performans testinin Vite tarafından üretilen yerel motor JavaScript
paketi iki adayda yalnız kaynak yolunu içeren yorumlar normalize edilince
bayt düzeyinde aynıdır (SHA-256
`1fd2335d4234112c06a2a97f120e6b1dff464f1b9ee9e0dcaf0b2c66e7090562`).
Bu nedenle yeni fizik performans gerilemesi saptanmadı; yine de süre
kontrolleri yeşil olmadan yayın yapılmamalıdır. Eşikler değiştirilmedi.

## İkinci hazırlık: tarihî olay, hakem, taktik ve sunum sınırı

- Ortak maç kaydı `match-support.js` artık tarihî saha motorunu doğrudan
  çağırmaz. V1 olay kuyruğu ve metin seçimi `legacy-match-events.js`,
  olasılığa dayalı eski hakem `legacy-referee.js`, eski taktik
  çarpanları `legacy-tactical-effects.js` modüllerinde ayrıdır.
  V2 hakem, taktik ve anlatım hesapları değiştirilmedi.
- Normal sayfa eski çizim saatini ve görünüm adaptörünü başlangıçta
  çalıştırmaz. Yalnız açık V1 maç kaydı olduğunda ortak
  `legacy-entry.js` yüklenir; yükleme boyunca eski maç saati ilerlemez.
  Eski 3D çizici yalnız ilgili görünüm seçilince yüklenir. Tarihî 2D
  yolunda da eski saat korunur. Çevrimdışı uyumluluk için eski parçalar
  henüz servis çalışanının önbellek listesinde yer alır, silinmediler.
- Test alt yapısı tarihî clock/view katmanlarını açıkça isteyen
  fikstürlere yükler; mevcut V1 testleri aynen korunur. Üretim duman
  testi yeni V2 girişinin eski saat ve çiziciyi istememesini, açık
  V1 kaydının ikisini de yüklemesini talep eder.
- 4 tam V1 maçında önceki adayla olaylar, skor, puan, RNG, bütün
  konumlar ve toplam 67 faul birebir aynı; 4 V2 kariyerinin
  120 saniyelik ilerleme denemesi de birebir aynı. 33 odaklı test
  başarılı. Lint tabanı daraldı ve üretim derlemesi başarılı.
  İlk yerel Chromium kurulumu eksikti; geçici npm Chromium ile üretim
  duman testi tamamlandı: V2 3D eski saat/çiziciyi istemedi, tarihî
  V1 3D ikisini, V1 2D yalnız saati yükledi; sayfa hatası olmadı.
  Fiziksel iPhone denenmedi.

Node 22.24.0 genel hızlı paket: 1.412 işlevsel test başarılı, sıfır
hata, yalnız mevcut telefon kayıt örneği eksikliği nedeniyle 1 atlama.
Performans genel koşuda 3/5, ayrı koşuda 4/5; son şut/kaleci ölçümü
2.346,8/1.650,5/1.776,5 ms. Motorun yerel Vite paketi kaynak yolu
yorumları normalize edilince önceki adayla bayt düzeyinde aynıdır;
SHA-256 `1fd2335d4234112c06a2a97f120e6b1dff464f1b9ee9e0dcaf0b2c66e7090562`.
Süre eşikleri değişmedi. Ana üretim JS paketi 685,18 kB'den yaklaşık
624 kB'ye indi; tarihî uyumluluk parçası ayrı 63 kB pakettedir.
GitHub doğrulaması tamamlanmadan yayın yapılmamalıdır.

## Üçüncü hazırlık: V2-only üretim derlemesi

V1 motoru, canlı dakika saati, eski 2D/3D çiziciler, taktik/hakem
hesapları ve bunların girişleri artık üretim girişinin bağımlılıkları
değil. Vite hem oyun hem laboratuvar derlemesinde bu modüllerden biri
herhangi bir çıktı parçasına girerse derlemeyi reddeder.
Ana JS paketi yaklaşık 624 kB'den 541 kB'ye indi; ayrıca eski 63 kB
parçası ve eski çizici yayın listesinden kalktı. Ortak 3D model,
animasyonlar, yıldız arşivi ve V2 tarihî referans modeli korunur.

V1 kaynakları henüz silinmedi; eski test fikstürü bunları açıkça
kaydediyor. Böylece tarihî doğrulamalar ve mevcut CI test bölümleri
korunur. Üretim kayıt politikası `docs/save-format.md` belgesinde.
Normal V2 kaydı ve tamamlanmış maç geçmişi korunur; açık V1 maçı
sessizce V2'ye çevrilmez ya da silinmez. Maçın başladığı eski motor
artık üretimde çalışmaz; kullanıcıya kayıt indirme/yükleme ve onaylı
sıfırlama seçenekleri gösterilir.

Doğrulama: Node 22.24.0 ile 1.417 işlevsel test başarılı, bir mevcut
gerçek telefon kaydı atlandı, hata yok. Ayrı yedi kariyer defteri
testi V1 fikstürü olmadan geçti. Dört fikstür × iki kontrol modu
(8 eşleştirilmiş 3 dakikalık maç) #83 ile skor, simülasyon saati,
RNG, bütün olaylar, oyuncu/top durumu, istatistik ve hikâye bakımından
birebir aynı. Mobil Chromium üretim duman testi dört senaryoda
başarılı: V2 2D/3D ve açık V1 2D/3D kayıtları; ikinci iki senaryoda
kayıt depoda değişmedi ve dışa aktarılan aktif maç kaydı birebir aynı.
Fiziksel iPhone testi yapılmadı. Lint ve derleme başarılı.
İlk hızlı koşuda çevrimdışı liste testi eski çiziciyi zorunlu
tutuyordu; aynı erişim ve önbellek kapsamı V2 sahne/tekrar/ortak
model için korunarak eski parçanın yayımlanmadığı da doğrulandı.

Yerel performans 4/5, ayrı tekrar 4/5: şut/kaleci ölçümleri
2.301,3/2.023,4/1.839,7 ve 1.881,1/2.060,3/1.299,3 ms;
2 saniye sınırı korunuyor. #83 ve bu adayın native motor testi
paketi kaynak yolu bölge yorumları normalize edildiğinde bayt
düzeyinde eşittir (SHA-256
`c71558c5909453cdef54c25fd9fe96590243a459fb1d8ddd41feddcb4fcd7ed2`).
Maç motoru veya denge değişmedi; GitHub performans kapısı geçmeden
birleştirme/yayın yapılmaz.

### Üretim adayı CI düzeltmesi

İlk #84 koşusunda lint, yeni tarayıcı testinin fonksiyon uzunluğu
sınırını yakaladı. Eski genel çevrimiçi ve çevrimdışı 3D duman
senaryosu da V1 aktif maç örneğini oynatmayı bekliyordu. Aynı 30:00
kontrolü artık gerçek V2 kariyerinden üretilen kayıtla, ayrıca gerçek
simülasyon adımının ilerlediği doğrulanarak çalışıyor. Eski kayıt
örneği ve tarihî testler değişmedi; açık V1 kaydının korunması ve
dışa aktarılması ayrı mobil giriş testinde sınanıyor.
Yerel Vite, lint, Chromium genel duman 13/13 ve giriş 4/4 başarılı.
Üretim kodu, motor, kayıt biçimi ve test eşikleri değiştirilmedi.

## Son temizleme: V1 kaynak ve CI emekliliği (0.35.0)

Referans commit: `9dda7b011c557d3deab879292af266bd974cc67e` — V1
kaynakları, eski testler ve sonuç tabloları bu commit'in Git geçmişinde
erişilebilir. Üretimden zaten ayrılmış olan 14 V1 modülü ve kullanılmayan
dakika, hakem, taktik, eski saha, sunum ve fikstür girişleri kaldırıldı.
Ortak V2 3D `newview` rig, sahne, hareket ve geçmiş yıldız tarifleri
kaldırılmadı; ortak CSS korunur. Yarıda kalmış V1 kaydını koruyan veri
kontrolü hâlâ vardır ama V1 motorunu çalıştırmaz.

Yalnız V1 dakika/pozisyon ve eski çizim kuyruğunu doğrulayan 12 test
dosyası, üç eski destek dosyası ve eski stres aracı tarihçede
bırakıldı. Yeni CI ve Pages doğrulamasında `legacy-compatibility`
zorunluluğu yoktur; diğer tüm güncel kapılar ve eşikleri korunur.
Karma testlerde ortak kariyer akışı, yedek, eski kayıt yükleme/içe
aktarma, görsel varlıklar, forma, oyuncu profili, menü kayıtları ve
anlatım testleri V2 girişini kullanır. Eski skor/olay hash'i yerine
aynı eski kariyerin depodan ve içe aktarılarak V2’de tutarlı sonuca
ulaştığı kontrol edilir; eski hash'ler elle değiştirilmedi.

Eski `managerstory` motor bloklarının karşılıkları:
- Kart/puan/istatistik, son düdük, devre ve hız: `career-card-attribution`,
  `career-ledger-parity`, `career-match-statistics`, `career-final-whistle`,
  `match-sim-duration-career`, `match-sim-half-clock`,
  `match-sim-continuous` ve gerçek mobil saat doğrulaması.
- Faul, top sahipliği, mesafe, duran toplar ve temas: `match-sim-ball`,
  `match-sim-passing`, `match-sim-duels`, `match-sim-shooting`,
  `career-engine-invariants`, `career-goal-kick-variety`,
  `career-corner-target`, `career-persistent-fouls`.
- Diziliş, kondisyon, yedek ve taktik: `career-live-formation`,
  `career-position-suitability`, `career-substitute-instructions`,
  `career-shared-v1-extraction`, `career-team-tactics`,
  `career-tempo`, `career-individual-decision`, `career-team-order-decisions`.
- Kaleci, gerçek top ve hareket sunumu: `match-sim-3d-renderer`,
  `match-sim-keeper-animation`, `career-keeper-cross`,
  `match-sim-automatic-replay`, `match-sim-half-relocation`
  ve mobil gerçek 3D/replay kontrolleri.
- Kayıt, ortak mod ve yorum: `career-legacy-clock-boundary`,
  `career-render-save-isolation`, `match-sim-parity-save`,
  `commentary`, `career-possession-narration`. Anlatım çeşitliliği
  gerçek V2 maçına taşındı; eski açık maçın silinmemesi ayrı testtir.
  Kulüp fotoğraf ve renk doğrulamaları korunur.

Ayarlar kartı yeni görünümde motor adı yerine ürün sürümünü gösterir;
kayıt ve maç süresi eylemleri aynıdır. 390×844 ile 844×390 mobil
Chromium görünümü doğrulandı. Sekiz eşleştirilmiş gerçek 3 dakikalık
maçta (4 fikstür × iki kontrol modu) önceki 0.35.0 adayına göre
skorlar, saat, RNG, olay günlüğü, top/oyuncu durumu ve istatistikler
birebir aynı. V2 fizik dosyaları ve denge parametreleri değişmedi.

Yerel doğrulamada geniş işlevsel koşu 1.362 başarılı, 0 hata, iki
atlama (sığ Git geçmişi ve mevcut telefon kaydı örneğinin yokluğu).
Gerekli Git geçmişi alındı ve görsel varlık testi dahil 30 hedefli test
başarılı; lint karşılaştırması da geçti. Derleme ve 13 genel tarayıcı
senaryosu başarılı. Yerel şut/kaleci performans ölçümünde bir
dalgalanma yaşandı; motor kodu ve süre eşiği değiştirilmedi. GitHub
üzerindeki bütün güncel zorunlu kontrol sonuçları yeşil olmadan
yayınlanmaz.
Ek tarayıcı doğrulaması: V2 2D/3D ve korunmuş V1 kayıt dışa aktarımı
4/4; cam menü ve onay penceresi 320/390 px genişlikte geçti, kompakt
kariyer ve detay navigasyonu geçti. Ayarlar gerçek süre seçimini,
yedek ve onaylı sıfırlamayı korur.
