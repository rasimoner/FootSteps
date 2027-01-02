# Saniyelik maç simülasyonu — şartname

Durum: Faz 4, laboratuvar/topsuz hareket, top fiziği/pas, sürme/müdahale/faul ve şut/kaleci/gol/skor/santra/devre ve Denge 1; deneysel kariyer/2D/3D bağlantısı, ortak süre modeli ve yeni maçlarda doğal 2D uygulanmış durumda. Bu belge yeni motorun kural kaynağıdır. Uygulanan kurallar aşağıda kesin; sonraki adımlar amaç ve açık soru olarak ayrıdır. Godot'a taşınacak sözleşme kodun dosya yapısı değil bu belge, JSON veri ve kabul testleridir.

Laboratuvar: https://rasimoner.github.io/ManagerStory/lab.html. V7.15.0'da laboratuvar karşılaştırması korunarak kariyere **varsayılan kapalı deneysel anahtarla** bağlantı eklendi. V7.16.0 ile yeni maç 3/5/7/10 dakika ve doğal 2D ile izlenir; önceki yarım maç kendi referans modeliyle kalır. V7.18.0 ile aynı aktif maç 2D veya 3D izlenebilir; [3D raporu](match-sim-3d-report.md). Diğer lig maçları yine `simAIGame` ile kalır. Kapalıyken eski dakika/3D yolu korunur.

## Kariyer adaptörü (C)

V7.19.0, aynı salt okuma 3D sözleşmesinde kalecinin tam gövde uzanma, iniş, el/diz desteği ve kalkış zincirini ekler; [animasyon raporu](match-sim-keeper-animation-report.md). Bu yalnız görsel katmandır: fiziksel erişim, top, sonuç, RNG ve süre kuralları değişmez.

Saf `core/match/` kariyer modunu import etmez. Girdi kullanıcının mevcut ilk on biri, `M.matchPositions`/`M.matchRoles`, rakibin `opponentPlayer` kayıtları ve `oppRadarPos` düzenidir. `match-sim-career.json` serbest yerleşimi 4-2-3-1 yuvalarına, 4-4-2'yi kendi yuvalarına eşler; uyumlu roller ve en yakın başlangıç yuvası seçilir. Kullanıcının serbestçe taşıdığı oyuncunun çapa farkı korunur. Özellikler aynı JSON'daki alan okuma sırasıyla gelir; verilmemiş teknik alanın varsayılanı 65, değer sınırı 0–100; `gk.reflexes/handling/oneOnOne` doğrudan okunur. Tohum `matchSeed()`; deneysel maç başlangıcı kariyer salt'ını değiştirmez. Aynı kayıt/fikstür aynı maçı üretir.

| Kariyer seçeneği | Motor karşılığı |
|---|---|
| Pres, savunma hattı, mentalite, tempo, pas stili | Aynı adlı takım kararı; rakibin taktiğine yazmaz |
| Dar / Normal / Geniş | Ortak blok ve hedef zarfı genişliği |
| Serbest yerleşim / diziliş | JSON yuva/rol eşlemesi, kaydırılan çapalar; anlık ışınlanma yok |
| Alanı daralt | Genişlik Dar |
| Topu dolaştır | Tempo Düşük + pas Kısa |
| Hızlı geçiş | Tempo Yüksek + pas Direkt (birlikte seçilirse listedeki son talimat öncelikli) |
| Dengeli bireysel talimat | Varsayılan rol/karar |
| Topu sakla | Koruma puanı +6 |
| Daha fazla şut | Şut karar puanı ×1,18; gol zarı eklemez |
| Kısa kullan / Uzun kullan | Kaleci alıcı mesafesi 12/45 m; uzunda punt |
| Hücum yaklaşımı: Dengeli/Kanatlar/Merkez/Kontra | Kanat/merkez yerleşim genişliği ve pas bölgesi tercihi; kontra savunma derinliği ve top kazanıldıktan sonraki ileri koşu/pas tercihi |
| Savunma arkasına koş, Ceza sahasında kal, Presi artır (bireysel), Merkeze yaklaş, Daha riskli pas, Serbest rol, Geniş oyna, İçe kat et, Bindirme yap, Geride kal, Öne çık, Süpürücü kaleci | Gerçek konum hedefi, ileri pas seçimi veya kaleci derinliği; ortak V2 davranışı, manuel kontrolün üstüne yazılmaz |
| Bağırma ve devre arası konuşması | Kariyerde mevcut moral/konuşma etkisi; değişen moral/motivasyon V2 AI tepki aralığına sınırlı ve 10 maç dakikası süreyle uygulanır |

**Maç içi diziliş:** V2 Taktik ve kadro panelinden 4-2-3-1 ↔ 4-4-2 seçilebilir. Seçim anlık maçın komutudur, kariyer başlangıç planını değiştirmez. Defans/merkez oyuncularının yuvası korunur, LW/RW ↔ LM/RM ve CAM/ST ↔ LST/RST eşlenir; özel çapa kaydırmaları yeni varsayılan çapanın üzerinde korunur. Sahadaki gerçek konum, hız, top, skor, saat, kumanda ve RNG değişmez; topsuz oyuncular sonraki adımlarda yeni hedeflere hareket eder. Bekleyen değişiklik ile sakatlık nedeniyle boşalan yuva da eşlenir. Menajer, Oyuncu ve 2D aynı V2 komutunu kullanır. Duraklamada ve devre arasında seçim yapılabilir; rakibin dizilişi değişmez. V1 uyumluluk yoluna yeni diziliş özelliği eklenmedi.

Motor olayları `matchEvent` üzerinden Türkçe yorumla aktarılır. Gol skoru bu tek kancadan artırır; adaptör skoru ikinci kez yazmaz. İkinci sarı+sarıdan kırmızı, mevcut kariyer kart kancasının beklediği tek kırmızı olayına katlanır; böylece sezon sarısı üçe çıkmaz. Dakika `minutePlayed` kancasından, kondisyon çekirdek oyuncusundan gelir; eski dakika tüketimi çalıştırılmaz. Asist gol olayındaki aynı atakta son başarılı pas kimliğidir; sezon araması rastgele son 14 olaya dayanmaz. Geçici çizgi duruşları ayrı sayaç/etikettir; gerçek korner/penaltı şutu varmış gibi yazılmaz.

**Reyting:** taban 6,5; gol +0,85, asist +0,45; şut +0,035, isabette ek +0,04; başarılı pas +0,0015, kayıp pas −0,008; kontrollü kesme +0,03, yasal müdahale +0,045; kontrol hatası −0,04; isabetli şutta kurtarış +0,10; kalecinin sahadayken yediği gol −0,40; sarı −0,20, kırmızı −1,10. Sınır 1–10. Küçük sık aksiyonlar tabanı az değiştirir, gol/kurtarış/hata/kart daha belirgindir; iyi maç 8+, çok gol yiyen veya kırmızı gören kötü maç 5 altına inebilir. Bütün ağırlıklar JSON'dadır. Bu basit kural xG'yi sonuç yerine kullanmaz.

Eski 34 maç/ekran/kariyer altın dosyaları yenilenmez. Karşılaştırma yardımcısı yalnız format 5'teki varsayılan 7 dakika ve kapalı anahtar meta verisini format 3 görünümüne taşır; Ayarlar'a eklenen motor/süre bölümünü çıkarır. Varsayılan dışı tercih gizlenmez. Futbol olayları, skorlar, istatistikler ve diğer kariyer alanları hâlâ birebir hash'lenir; yeni anahtar ve göç ayrıca test edilir. Bu, eski altınlara deneysel skor yazılması değildir.

## Ortak süre modeli ve doğal 2D (V7.16.0)

Ayarlar → **Maç süresi**: 3, 5, 7 (varsayılan), 10 dakika, iki devrenin toplamıdır ve en yavaş tuşta, 0,5×'te geçerlidir. Daha hızlı tuşlarda maç kısalır: 7 dakikalık maç 1×'te yaklaşık 5,6, 2×'te 4 dakikadır. Duraklatma, devre arası ve taktik ekranında bekleme bu bütçeye girmez. Yeni kariyer ve eski kayıt göçü 7 dakika alır; bozuk kayıt tercihi 7'ye döner, geçersiz ayar komutu reddedilir. Her maç öncesi soru/ek onay yoktur. Süre şimdilik yalnız yeni deneysel maçlarda etkilidir. Deneysel anahtar varsayılan kapalı; V7.18.0 ile açık maçta Saha → 3D seçilebilir. Diğer lig maçları ve eski motor/3D değişmez.

Saf `createSimulation({…,durationSeconds})` genel bir süredir; kariyer, DOM ve görünüm bilmez. Pozitif, sonlu ve iki devreye eşit bölünebilen tam 0,1 sn adımları ister; örneğin 12 sn kabul edilir, `null`, metin, 0, negatif ve adım dışı süre reddedilir. Girdi verilmezse `clock.model:"reference"`, 5.400 fizik saniyesi ve laboratuvarın eski davranışı kalır. Girdi verilirse `clock.model:"natural"` olur. Seçenekler `data/match-duration.json`; futbol/fizik sabitleri değişmez.

| Seçim | Fizik saniyesi | Adım | Maç saati oranı | Devre |
|---|---:|---:|---:|---:|
| 3 dk | 180 | 1.800 | 30 | 90 sn |
| 5 dk | 300 | 3.000 | 18 | 150 sn |
| 7 dk | 420 | 4.200 | 5.400 / 420 | 210 sn |
| 10 dk | 600 | 6.000 | 9 | 300 sn |

**İki zaman:** `tick` tam fizik adımıdır; `physicsTime = time = tick × 0,1` saniye. `time` eski fizik API'sinin uyumluluk adıdır. `matchTime = min(5.400, tick × 5.400 / clock.totalTicks)` maç saniyesidir; katsayı yuvarlanıp biriktirilmez. 45:00/90:00 bu saatle belirlenir. `clock.durationSeconds/totalTicks/model` başlangıçta aktif maça kopyalanır; tercih sonradan değişse de maç ve onun geri yüklemesi aynı süreyi kullanır.

Hareket/ivme, pas/top hızı, sürme, şut uçuşu, yerçekimi, saha boyutu ve özellikler fizik zamanında kalır. Tepki/karar, avantaj, kalecinin topu tutması, faz geçişi ve kısa yeniden başlama beklemeleri de fizik adımı/saniyesidir. Bunlara maç saati oranı uygulanmaz. Referans maçlar gol ve santra hazırlığını eski hareket akışıyla yürütür. Doğal süreli maçlarda gol sunumunun fizik adımları maç saatine eklenmez; sunumdan sonra takımlar hazır santra pozisyonlarına geçer. Devrede de yeniden yerleşme süresi maç saatine işlemez. `clock.activityTicks` açık oyun (`playing`), santra/gol/devre yerleşimi (`kickoff`) ve çizgi/hakem duruşu (`restart`) paylarını, adım başındaki duruma göre ölçer; toplamı adım sayısıdır.

Yeni maçta gösterim hızı bütün pozisyonlarda aynıdır. Hız tuşlarının adı ile gerçek hızı farklıdır (0.50.2'den beri):

| Tuş | Gerçek hız | 60 saniyede oynanan | 7 dakikalık maç |
|---|---:|---:|---:|
| 0,5× | 1,00 | 60 sn | 7 dk |
| 1× | 1,25 | 75 sn | 5,6 dk |
| 2× | 1,75 | 105 sn | 4 dk |

`M.speed` tuşun değeridir, öyle saklanır ve öyle gösterilir; gerçek hız hiçbir ekranda yazmaz. Çeviri tek yerdedir: `experimental-match.js` içinde oynatmaya verilen hız (`duration-setting.js` `playbackRateOf`, değerler `match-duration.json` `playbackRates`). Motor bunu bilmez; aynı tohum üç hızda da aynı maçı verir. Gol tekrarı ve yıldız tekrarı kendi hızlarında (0,75 ve 0,35) kalır. Kamera, ses, parmak ve şut gücü gerçek saniyeyle ölçülür, maçın hızıyla değişmez. `view-tempo.js` tehlike katsayıları yalnız eski referans maçlar için kalır. Önden hesaplanmış sonuç, gizli sakin bölüm veya pozisyon atlama yoktur. `continuous-playback` görülen durumu sabit adımlarla ilerletir; kare bütçesi yetmezse fizik atlanmaz ve gösterim uzar. Büyük kare aralığı/adım bütçesi sınırlaması duvar süresinden ayrı raporlanır. Fizik kareleri arasındaki CSS geçişi yalnız çizimdir; top/oyuncu konumu çekirdeğin gerçek karesidir. Taktik görülen adıma, değişiklik ilk gerçek futbol duruşuna uygulanır; menü/duraklatma futbol duruşu değildir.

**Dakika ve kondisyon:** `player.workload.playedSeconds` fizik süresidir; kariyer dakika hesabında yalnız bir kez `5.400/durationSeconds` ile çevrilir ve mevcut dakika kancasına artan fark yazılır. Tam maç 90 dakika, 60'da giren yaklaşık 30 dakikadır. Gerçek mesafe, sprint mesafesi, temas, şut/pas/faul/kart ve xG çoğaltılmaz. Kondisyonun mevcut saniye, mesafe ve sprint enerji terimlerinin her biri bir kez aynı süre oranıyla ağırlıklanır; temas başına sabit tüketim ağırlıklanmaz. Stamina çarpanı ve ayrı kaleci/saha oyuncusu saniye katsayısı korunur. Böylece 3 fizik dakikasında maç yorgunluğu sıfıra yaklaşmaz; bu enerji normalleştirmesi mesafe istatistiği değildir. Sakatlıkta yorgunluk riski maç dakikası sınırlarında gerçekten geçen maç saniyeleri üzerinden bir kez hesaplanır; kalan kondisyon risk katsayısını etkiler. Sert gerçek temas başına risk aynı kalır. Son düdükten sonra yeni yorgunluk sakatlığı oluşturulmaz. Referans model eski kondisyon/RNG zamanlamasını korur.

**Taktik temposu (kariyer):** Düşük/Normal/Yüksek tempo, yalnız saha oyuncusunun gerçekleşen metre ve sprint enerji maliyetini 0,93/1/1,16 ile çarpar. Dururken tüketim, kaleci ve temas maliyeti değişmez. Otonom pas kararının mevcut 0,8/1/1,2 aciliyet katsayısı korunur; baskının mevcut pas hata bileşeni 0,95/1/1,08 olur. Ek bekleme katsayısı bindirilmez. Tepki alt sınırı, güvenli pas rotası ve animasyonun temas anı korunur; manuel pasın karar zamanlaması ve doğrudan hata hesabı değişmez. İki takım ve iki kontrol modu aynı kondisyon kuralını kullanır. Ayarlar balance.json içindedir, kayıt şeması değişmez. Referans motor ve tüketimsiz laboratuvar etkilenmez.

**Kayıt ve ilerideki 3D:** biçim 5 tercihi ekler. `snapshotSimulation` içindeki `clock`, iki saat, kesirli birikim, faaliyet/yorgunluk sayaçları, RNG, komutlar, fiziksel karar/kovalama durumu ve bütün olaylar kayıpsız saklanır. Cursor ve oyuncu dakika sayaçları gol/asist/kart/dakika çift yazılmasını önler. Saat modeli bulunmayan V7.15.0 checkpoint'i 5.400 fizik saniyelik referans olarak açılır; 32/12/3/1/8 yumuşak gösterimiyle tamamlanır, kısa maça çevrilmez. Eski dakika/3D yarım maç alanları değiştirilmez. “Maçı sonuna geç” aynı nesnenin `durationSeconds - time` kalan fizik adımlarını işler; sakatlıkta durur, devreyi otomatik sürdürür.

3D aynı `readSimulation` veya `captureSimulationFrame` durumunu kullanmalıdır: `tick`, `physicsTime/time`, `matchTime`, devre ve gerçek metre konumları; topun yüksekliği/sahibi ve çekirdekteki hız/heading/rol/eylem/kaleci durumu. Olaylar adım kimliği `tick`, adım içindeki gerçek `physicsTime/time`, oransal `matchTime`, oyuncu kimlikleri, konumlar, `shotId` ve gerçek sonuç taşır. Tamamlanan pasın `resolvedAt` alanı fizik, `resolvedMatchTime` alanı maç zamanıdır. Eski olaylarda eksik yeni alanların fizik `time`/referans karşılığı kullanılır. 3D yalnız bu sözleşmeyi okur; animasyon/camera sonucu veya çekirdeğin zamanını değiştirmez. Bu işte 3D yönetmenine bağlantı eklenmedi.

Süre işlevi ile futbol dengesi farklıdır: aynı 50 eşit kadro/tohumda kısa maçların %80–92'si golsüzdür, toplam şut 0,44–1,86 aralığındadır. Bütün seçenekler futbol açısından zayıftır. Sayı/süre/skor çarpanı, kota, sonuç zarı, tohum seçme veya gizli maç eklenmedi. Denge 2, kısa formatta gerçek atak üretimini ve kararları ayrıca ele almalıdır. Ölçümler ve doğrulama [süre raporunda](match-sim-duration-report.md).

## V7.17.0 — doğal süreli maçlarda hücum akışı

Yalnız doğal saat modelinde sürme ve güvenli pas, hedefin hücum kalesine gerçek mesafeyi azaltmasını aynı metre başına 1,2 puanla değerlendirir. Sürmede olumlu varış güvenliği katkısı 0,5 saniyede doyar; negatif güvenlik farkının maliyeti aynen kalır. Pasın görünürlük, alıcının yetişmesi, yolun kesilmesi ve çıkış anındaki yeniden kontrol şartları korunur. Sürme yolu, gerçek rakip varışı ve temas hesabı değişmez.

Top sahibi veya serbest sürme dokunuşunu takip eden taşıyıcı topsuz görevlerden çıkar. Ondan ayrı ileri hat oyuncusu derin koşu yapar; desteklerden biri 10 m önde, diğeri mevcut 8 m geride iki pas açısı kurar. Hedefler ortak zarfın içinde kalır; oyunculara yeni hız veya ışınlama verilmez. Katsayılar `balance.json.shortMatchFlow`; 3/5/7/10 dakika arasında aynı davranış, süreye veya skora göre kota yoktur.

Referans laboratuvar kararları ve eski motor/3D korunur. Şut, xG, kaleci, fizik, RNG ve kayıt biçimi değişmez. Aynı 20 sabit tohumda 7 dakika toplam şut 1,10→7,55, gol 0,20→0,70, xG 0,102→0,708; golsüzlük %80→%50 ve pas isabeti %77,57→%71,96. Bu, V7.16.0'ın yukarıdaki 50 maçlık başlangıç tablosunun yenilenmesi değildir. Yöntem, sınırlar ve doğrulama [kısa hücum raporunda](match-sim-short-attacks-report.md).

## V7.15.0 yarım kayıtları için korunan değişken hızlı 2D

Aşağıdaki eski D sözleşmesi yalnız referans modeliyle kalmış maçlar içindir; yeni kısa maçları tanımlamaz.

29 Ekim kapsam güncellemesi, önceki önemli-an kesmeleri ve 22 sn önden hesaplama önerisinin yerini alır. **Motor ile ekrandaki saat aynı sabit adımdadır.** Gelecek skor, konum veya olay önden oynatılmaz. Bütün 54.000 fizik adımı hesaplanır; sakin bölümde sahneyi gizleme, zaman kesmesi veya pozisyonu atlayarak yeni sahneye geçme yoktur. Görünüm oyuncuları, numaraları, topu ve top sahibini sürekli gösterir. Kareler arasındaki kısa çizim geçişi çizim içindir; motorun eriştiği zamandan ileri konum kullanılmaz.

Sunum katsayıları `match-sim-career.json.continuous`: sakin 32×; hücum kalesine 42 m yaklaşımda 12×; boyuna 28 m ve enine 50 m tehdit koridorunda 3×; şut hazırlığı/uçuşu ve önemli olaydan sonraki 2 oyun saniyesinde 1×; yeniden başlamada 8×. Bunlar futbolcu hızı/ivmesi değildir. Topun mevcut hızından 1 sn'lik doğrusal yön kestirimi yalnız yavaşlamayı zamanında başlatmak içindir; yeni fizik, başarı zarı veya gelecek olay üretmez. Düşüş 0,18 sn, hızlanma 0,8 sn zaman sabitli üstel geçiştir; bir karenin oyun süresi bu eğrinin analitik integraliyle bulunur. Aynı sabit hedefte 60/15 fps aynı süreyi üretir.

0,5× / 1× / 2× düğmeleri bütün bu izleme hızlarının çarpanıdır (0.50.2'den beri 1,0 / 1,25 / 1,75); **6–10 dakika hedefi çarpan 1 iken** geçerlidir. Böylece ortalama 9–15× oyun hızı amaçlanır; sakin bölümler 3–4× ile sınırlanmaz. Süre hedefi için maçın fiziği, olay sayısı veya gol/pas dengesi değiştirilmez. Kesintisiz ve başsız aynı maçı bitiren testte bütün fizik olayları, RNG ve skor birebir aynıdır. `Maçı sonuna geç` kalan adımları karelere bölerek hesaplar; sakatlıkta karar için durur, devreyi otomatik sürdürür.

**Komut sözleşmesi:** duraklatma anında fizik durur; taktik/talimat günlüğünün `tick` değeri kullanıcının gördüğü `M.matchElapsedSeconds/0,1` adımıdır. Oyuncu değişikliği isteği aynı anda kuyruğa girer, B gereği ilk gerçek futbol duruşunda uygulanır. Menü açmak topu oyundan çıkarmaz. Eski tampon gecikmesi kaldırıldı. Devre arası ve sakatlıkta biriken duvar zamanı dönüşte hız patlamasına çevrilmez; ikinci yarı santrasında alt-adım zamanı kaybedilip saat kilitlenmez.

Motoru mevcut `liveFrameStep` saat sürücüsü ilerletir; 2D görünüm ve sunumdaki maliyet ölçer simülasyonu ilerletmez. Adım bütçesine yalnız fiziksel ilerleme maliyeti yüklenir; sabit kariyer projeksiyonu/olay aktarımı ayrıca yürür. Büyük fırsat/geçici çizgi duruşu cursor ilerlerken bir kez sayılır, bütün geçmiş her karede taranmaz. Böylece sabit maliyetin adım başına bölünmesinden doğan kendini yavaşlatma önlenir. Kare başına iş sunumda ölçülür: başlangıç adım maliyeti 0,04 ms; 7 ms hedef, en çok 512 adım ve ölçülen maliyetle uyarlama. Bütçe yetmezse fizik adımı atlanmaz; izleme uzar ve `budgetLimitedFrames` sayılır. RNG bu bütçeyi okumaz. Arka plandan dönünce geçen gerçek süre yakalanmaz. iPhone gerçek donanım doğrulaması ayrıdır; 390×844 dokunmatik Chromium ve 4× CPU yavaşlatmada bütün 1× maçın gerçek duvar süresi/RAF dağılımı Actions'ta ölçülür. Hedef dışı süre gizlenmez; ham ölçüm yüklenir.

Kayıt çekirdekte hâlâ düz `snapshotSimulation` nesnesidir. Cihazda aktif maçın ağır alanları ve tamamlanmış deneysel maç özetleri kayıpsız LZW/varint/UTF-16 arşivinde saklanır; Unicode ve RNG değişmez. Otomatik arşiv sıkıştırması ayrı Worker'dadır; duraklatma, açık kaydetme ve dışa aktarma eşzamanlı kaydeder. Sıra numarası eski bir arka plan kaydının daha yeni kaydı veya yeni kariyeri ezmesini engeller. Normal motorun kayıt yolu bu arşivi kullanmaz.

## Neden yeni motor

Mevcut motor dakikada bir ilerler; az sayıdaki aksiyon arasını sunum doldurur. Mevki çevresindeki LEASH kutuları topsuz hareketi sınırlar. Pasın sonucu çizgideki oyunculara ulaşmadan belirlenir; bazı uzun paslarda alıcı topa yetişmek için hızlanır. Dakika sonundaki faul zarı müdahaleden bağımsızdır. Bu motor yamalanmayacak: yeni motor kısa adımlarla gerçek konum üretir, olay günlüğü bu konumların sonucudur.

## Koordinat ve girdi sözleşmesi

- Birimler metre ve saniye. Saha 105 × 68. Orijin merkez, `x` boyuna, `y` enine; sınırlar ±52,5 ve ±34. `newview/runtime.js` içindeki `toWorld` ile ölçek aynıdır: simülasyon `(x,y)` → three.js `(x,0,y)`. Yüzdeye dönüştürülüp tekrar ölçeklenmez; ileride boyuna/enine eksen açıkça eşlenir.
- `createSimulation({ teams, seed, ball, durationSeconds? })`: karşı yönlerde oynayan iki takım ve motorun başlangıç topu. Takım `{id, direction: 1|-1, formation, tactics: {press,line,passingStyle?,tempo?}, players}`. Oyuncu `{id, number, slot, attributes: {pace,acceleration,reactions,fitness,passing?,vision?,technique?,firstTouch?,dribbling?,strength?,composure?,tackling?,positioning?}, position?}`. Özellikler 0–100, kimlikler benzersiz. Diziliş yuvaları JSON'dadır; core modları bilmez.
- Başlangıç `ball: {position:{x,y}, teamId, ownerId?, velocity?:{x,y}, height?, verticalVelocity?}`. `ownerId` yoksa serbesttir; `teamId` son sahiplik takımını, `lastTouchTeamId` son teması taşır. Konum/hız/yükseklik/sahiplik bundan sonra motorundur. Özelliklerde verilmeyen teknik/mücadele alanları JSON'daki 65 değerini alır; verilmiş geçersiz değerler reddedilir.
- `stepSimulation(simulation)` tam bir adım atar. `advanceSimulation(simulation,{seconds})` kare zamanını biriktirir. `readSimulation` bağımsız düz nesne kopyası verir; `{includeEvents:false}` günlük büyüdükçe her çizimde geçmişi kopyalamamak içindir. `placeSimulationBall` doğrulanan bir **hakem müdahalesi**, `requestSimulationPass` kesilebilir bir elle pas isteğidir. Eski ikinci `ball` parametresi yalnız değişmemiş topsuz kabul testlerinin tekrarında korunur; laboratuvar bunu kullanmaz. Girdi nesnelerine, `S`, `M`, kariyer ya da kayda yazılmaz. Geçersiz takım, özellik, tohum, konum ve negatif zaman açık hata verir.

## Saat ve karar

- Sabit adım `clock.stepSeconds`: 0,1 sn. Saat kayan noktalı toplama yerine tam adım sayısı × adım süresidir. Çizim kare hızı ve 0,25×/0,5×/1×/2× yalnızca biriken zamanı değiştirir. Atlanan kareler adım atlamaz. Arka plana gidince laboratuvar durur; dönüşte geçen duvar zamanı simüle edilmez.
- Oyuncunun tepki süresi `ceil((0,6 − 0,3 × reactions/100)/0,1) × 0,1`: 0,3–0,6 sn. Her oyuncu kendi karar saatinde hedefini yeniler. Top sahipliği değişince yeni faza ilk tepki için bu süre yeniden beklenir; basan aynı anda değişmez. Süre, top değişimi ile ilk pres kararı arasında ölçülür; azami hıza ulaşma süresi değildir.
- Her karar turunda en yakın uygun saha oyuncusu adaydır. Adayın karar zamanı gelmediyse daha uzaktaki oyuncu onun yerine seçilmez. Yeni basan seçilince eski basan bırakır; aynı takımın en fazla `roles.maxPressers` oyuncusu basar.
- Topsuz karar ve hareket zar çekmez. Pas seçimi de deterministiktir. Çekirdek yalnız pas/sürme uygulamasının yön/hız sapması, ilk dokunuş/sekme ve müdahalenin zamanlama/yön hatası için `core/random.js` `R(seed)` kullanır; durum `rngState` ile görünürdür. Aynı tohum, aynı başlangıç ve aynı müdahale adımları aynı konumları ve olayları üretir. Laboratuvar özelliklerine yeni teknik alanlar eklenirken önceki fiziksel özellik zar dizisi korunur.

## Hareket

Tüm katsayılar `src/data/match-sim.json`'dadır. Hız `5,2 + 3,8 × pace/100` m/sn, ivme `2,4 + 2,6 × acceleration/100` m/sn². İkisi de `0,72 + 0,28 × fitness/100` ile çarpılır. Laboratuvar karşılaştırmasında kondisyon tüketilmez; kariyer `workload:true` ile aşağıdaki tüketimi açar.

Oyuncu hedefe hız ve ivme sınırlarıyla yaklaşır; durma mesafesine göre frenler. İvme sınırı hız vektörünün değişimine uygulanır, sadece sürat artışına değil. Yön saniyede en fazla `movement.turnRate` radyan döner. Aciliyet mesafeyle yürüyüş, hafif koşu, koşu veya sprint seçer; basan sprint ister, yakında frenler. Hedefe varınca küçük durma toleransı titreşimi önler. Saha çizgisine yaklaşırken her eksen ivmenin 1/√2 payıyla durma mesafesi ayırır; sonraki adımın yolu da hesaba katılır. Önce zorunlu sınır freni, kalan vektör ivmesiyle hedefe yönelme uygulanır. Konum kırpılmaz ve hız aniden sıfırlanmaz. Kaleci kendi kalesi ile topun açısına göre ayrı bir konum alır.

Oyuncunun mevkii bir çapadır. LEASH gibi başlangıç noktasına bağlı kalıcı bir kutu yoktur. Farklı rol hedefleri başlangıç mevkiinden uzaklaşabilir. İki oyuncunun aynı topa koştuğu omuz temasında aşağıdaki ivmeyle yavaşlama uygulanır. Genel sert gövde çarpışması ve ofsayt kısıtı bu aşamada yoktur.

## Takım fazları

| Faz | Başlangıç | Çıkış |
|---|---|---|
| Topa sahip (`possession`) | Geçiş penceresi bittikten sonra top bu takımda | Topu kaybetme |
| Savunmada (`defending`) | Karşı pres penceresinden sonra top rakipte | Topu kazanma |
| Kazanma (`winning`) | Gerçek kontrol sahipliği bu takıma geçirir | `phases.winningSeconds` sonra sahip olma |
| Karşı pres (`counterpress`) | Gerçek kontrol topu rakibe geçirir | `phases.counterpressSeconds` sonra savunma |

Kazanma fazı genişleme ve destek hedeflerini, karşı pres fazı veriyle büyütülmüş pres tetik mesafesini kullanır. Faz etiketi değişir; oyuncunun fiziksel konumu sıçramaz.

## Topsuz roller

- **Basan (B)**: kaleci dışındaki en yakın uygun oyuncu, taktiğin tetik mesafesi içindeyse ve kendi tepki süresi dolmuşsa topa sprint hedefi alır. Mesafe eşitliğinde sabit kadro sırası kazanır. Pres sınırı takım başınadır.
- **Örten (Ö)**: basanın arkasında, top ile kendi kalemize en fazla ilerleme sağlayan gerçek rakip alıcı arasındaki tehlikeli pas çizgisine yerleşir. İleri alıcı yoksa kale yönü güvenli referanstır. Hedef veri mesafesi kadar çizginin içindedir. Basanı, alıcıyı ve hedefi durum taşır; laboratuvar çizgiyi gösterebilir. Sayı `coverCount` ile sınırlıdır.
- **Markaj (M)**: baskı ve örtmeden kalan uygun oyunculardan biri, kaleye yakın tehdit alıcıyı kale tarafından gölgeler. Kalanlar blok (H) çapalarına döner.
- **Destek (D)**: topa sahip takımda uygun iki oyuncu topun arkasında iki pas açısı kurar. Destekler ayrı hedef alır.
- **Derin koşu (K)**: topa sahip takımın ileri hat oyuncusu hücum yönünde alan açar. Bu, henüz pas isteği veya ofsayt kararı değildir.
- **Kaleci (KL)**: top boyuna ilerledikçe kalesinden çıkar, enine top yönünde sınırlı kayar. Baskıya katılmaz.

Roller takımın karar anlarında güncel konumlardan yeniden planlanır; bireyin hedefi kendi karar saatinde değişir. Rol aktarımı pres sayısını aşamaz. Top taraf değiştirdiğinde önceki fazın rolleri karar süresince fiziksel olarak toparlanır.

## Blok ve taktik karşılıkları

4-2-3-1 ve 4-4-2 sadece laboratuvar verisidir. Oyundaki `SLOT_POS` ve `oppRadarPos` değiştirilmez. Savunma, orta saha ve hücum hatları merkezlenmiş normalize çapalardan üretilir.

Savunmada temel hedef boy 32 m, en 40 m; rol hedefleri için takımın ortak hareket zarfı en çok 38 × 44 m. Bunlar oyuncuya özel kafes değildir: zarf bütün takım için topa ve taktiğe göre yer değiştirir. Kaleci ölçüm dışında, **basan ve örten dahil** tüm saha oyuncuları ölçüm içindedir. Normal yerleşmiş savunmada kabul aralığı boy 25–40 m, en ≤45 m. Gerekçe: üç hattın yaklaşık 12–16 m aralıklarla bağlantılı kalması ve kanatta yardımın yetişebilmesi; bütün sahayı enlemesine kapatmak savunma boşluklarını gizler. Sahiplik değişiminden hemen sonra hız/ivme sınırı nedeniyle yerleşme süresi vardır; aralıklar her geçiş karesine anlık zorlanmaz.

Topa sahipken hedef boy 48 m, en 56 m: genişlik pas açılarını, boy derin koşuyu açar. Top kanada gittikçe blok merkezi topun tarafına kayar; saha sınırında hedefler saha içine sığar. Savunma hattı `Geride/Normal/Önde` blok merkezini geriye/öne taşır. Pres `Düşük/Normal/Yüksek` sırasıyla 12/19/27 m tetik mesafesi verir. Seçeneklerin dili tek kaynak `data/tactics.json`; yeni davranış katsayıları `match-sim.json` içindedir. Pas stili top/pas adımında uygulanır; diğer taktikler bu işte uygulanmış sayılmaz.

## Top fiziği ve pas

### Fizik ve kontrol

- Topun yatay konumu/hızı metre ve metre/sn, yüksekliği (alt noktasının çimden yüksekliği) metre, düşey hızı metre/sn, dönüşü üç eksende radyan/sn (`ball.spin`). Topun yolu tek yerde hesaplanır: `ball-path.js` onu parçalara böler (uçuş, sekme, kayma, yuvarlanma, duruş), `ball-physics.js` herkesin sorularını bu yoldan yanıtlar (nerede, ne zaman çizgide, ne zaman şu yükseklikte). Pas, şut, orta, kaleci, topa koşan ve çizim aynı yolu okur; başka hesap yoktur.
- **Havada** yerçekimi, hava direnci ve dönüşün itişi (Magnus) etki eder. Direnç katsayısı yavaş topta 0,47, sert topta 0,21; geçiş 12 m/sn dolayındadır. Dönen top önünün döndüğü yana itilir: ileri dönen dalar, geri dönen havada kalır, yana dönen kıvrılır. Hesap 0,1 saniyelik parçalarla yürür.
- **Sekme** (`ball-impact.js`): çim düşey hızın 0,6'sını geri verir (2 m → 0,72 m). Çim topun altını tutar: dik gelen top yavaşlar ve ileri dönmeye başlar, yatık ve hızlı gelen kayar, geri dönen durulur. 0,5 m/sn'den yavaş çıkan top sekmez, yuvarlanır. Direk, gövde, ağ ve reklam panosu aynı hesabı kendi sayılarıyla kullanır.
- **Yerde** top önce kayar (sürtünme 0,55), altı çimde kaymayı bırakınca yuvarlanır; yuvarlanırken `ball.rollingDeceleration = 1,25 m/sn²` ile yavaşlar. Durma anından sonra hız sıfırdır, tersine dönmez. Rüzgâr ve ıslak çim yoktur.
- **Vuruş** (`ball-launch.js`, `strike-contact.js`): ayağın topa değdiği nokta (merkezden sağa ve yukarı kaç metre) topun dönüşünü verir; ayak içi, ayak üstü, dış ayak ve topuk için `match-sim-strikes.json.contacts`. Top, hava ve dönüş hesaba katılarak istenen noktaya istenen sürede varacak hızla çıkar. Pası düşünen oyuncu her adayı baştan uçurmaz: aynı uzunluktaki havadan toplar aynı yolu izlediği için birer kez hesaplanıp saklanır (`known-lobs.js`), yerden pasta çim her topu aynı yavaşlattığı için tek koşu hepsini ölçer (`ground-run.js`). İkisi de aynı fizikten çıkar; vurulan top yine kendi yolunda gider.
- Kontrol yarıçapı **1,2 m**: ayak/gövde erişimi için küçük bir pay; oyuncuyu çekmek veya uzağı sahiplenmek için kullanılmaz. Kontrollü top sahibin yönünde **0,35 m** önündedir; saha sınırında topun bu ofseti sınır içinde kalır. Sahibin ataletle frenlemesi gerçek ivmeyle olur. Sürme kararı bu bağlı kontrolü bırakıp aşağıdaki fiziksel dokunuşu uygular.
- Ulaşılabilir yükseklik **1,8 m**: sıçrama ve kafa mücadelesi olmadan basit gövde/ayak erişim zarfı. Havadan pasın çıkışı ve inişi kesilebilir; yüksek orta bölümü kesilemez. Uçuşun alçak bölgesi adımın içinde başlarsa o kesişme zamanı da bulunur.
- Her serbest top adımında top ve oyuncunun gerçek önceki/sonraki konumları arasında bağıl süpürülmüş kontrol dairesi çözülür. Bu, hızlı topun adımlar arasında oyuncunun üstünden atlamasını önler. En erken temas kazanır; aynı zamanlı rakip/alıcı temasında savunmacı önceliklidir. Kontrol ve saha dışı aynı adımda yarışır; önce çizgi geçilmişse daha sonraki temas sahiplik vermez. Oyuncu hiçbir yerde ışınlanmaz. Sabit 0,1 sn içindeki doğrusal temas yaklaşımının yerdeki eğri hız profiline göre konum farkı milimetre düzeyindedir.

- **Yüksek topu indirme** (`first-control.js`): 0,6 m'nin üstündeki top erişime girdiği an onundur, ama kendi yolunda gövdesine kadar gelmeye devam eder; vardığı yüksekliğe göre baş, göğüs, uyluk ya da ayakla indirilir ve oradan ayağının önüne düşer. Olay kaydındaki `met`, topun ona nerede ve ne zaman değdiğidir; çizim onu gösterir. Yarım metreden uzağından geçecek topa beklemeden gider.

### Karar, uygulama ve ilk yetişen

Pas seçen sahip, tepki/teknik özellikleri ve yakındaki baskıya göre en az tepki süresi kadar tutar; taban tutma 0,85 sn, düşük özellik ilavesi en çok 0,7 sn, baskı en çok 0,4 sn kısaltır. Pas yönüne fiziksel dönüş sınırıyla döner ve frenler. Bu süre sürmenin yerine geçmez: her tepki anında pas, sürme ve koruma aşağıdaki puanlarla yarışır. Basanın eski 2,4 m kaba yaklaşma hedefi fizik adımında 1,65 m kale tarafı jokey hedefiyle yenilenir; değişmemiş topsuz tekrar fikstürü eski yaklaşımı korur. Şutun tutma/uygulama kuralı aşağıdaki "Şut ve kaleci" bölümündedir.

Her takım arkadaşı ve onun önündeki 6 m koşu alanı (hareket hızından 0,5 sn ek öngörüyle, saha içine sığdırılarak) değerlendirilir. Yerden pas, baştan yuvarlansaydı `min(25, 10 + 0,28·mesafe)` m/sn ile gidecek top kadar uzağa gider; başta kaydığı için ayaktan bundan daha hızlı çıkar (`pass-flight.js`). Yerden çizgi güvensizse havadan seçenek de denenir; onun uçuş süresi `0,9 + 0,04·mesafe` sn, ilk düşey hız `g·süre/2` olur. Topun süre hesabı bu gerçek fizikledir.

Alıcı zamanı hız vektörü, ivme, azami hız, tepki ve dönüşten hesaplanır. Rakibin alt zaman sınırında ek dönüş/tepki gecikmesi verilmez: gelişmekte olan pası zaten okuyor olabileceği için bu ihtiyatlı bir güvenlik hesabıdır. Yol, **çıkış anında, her 0,1 sn ve hedefte** kontrol edilir; yalnız hedefteki rakibe bakılmaz. Yüksek uçuş örnekleri kontrol hesabından çıkar. Azami koşuyla bile ilgili örneğe ulaşamayacak rakip pahalı hesaba girmez. İlk riskli örnekte seçenek güvensiz sayılır; sonraki örnekleri hesaplamak kararını değiştirmez.

Seçim; ilerleme, hedef çevresindeki boşluk, varış farkı ve pas stilinin tercih ettiği mesafeden oluşan JSON ağırlıklarıyla yapılır. `vision`, görülebilen mesafe ufkunu 16–76 m arasında değiştirir. `Kısa/Dengeli/Direkt` seçenek adları `tactics.json` kaynağından gelir. Alıcının ulaşamadığı seçenek otomatik seçilmez. Otomatik oyuncu güvensiz pası zaman aşımıyla zorlamaz: çıkış yoksa korur, destek bekleyişinin maliyeti artınca sürerek kurtulmayı dener. Elle pas güvenlik seçimini aşabilir. **Pas bırakılırken seçilen çizgi yeniden değerlendirilir**; önceki karardaki güvenli etiket sonucu garanti etmez.

`passing/100` eksikliği ve 6 m içindeki baskı yön sapmasını ve hız hatasını ölçekler; iki seed'li uygulama zarı çekilir. Mükemmel passing bu hatayı sıfırlar. Önceden başarı zarı veya sonucu yazılmış pas yoktur. Top yola çıkınca alıcı ve topa yakın iki oyuncu/takım, kendi tepki süresinden sonra tahmini karşılama noktasına sprint hedefi alır. Bu hedef en çok 5 sn uçuş ufkunda aranır; tepki süresi dolmuş takipçinin varış hesabına aynı tepki gecikmesi ikinci kez eklenmez; asıl kontrol için yine gerçek konuma ulaşmaları gerekir. Örten/markaj/destek/bloklar güncel top konumuna devam eder; yeni sahipte eski takip rolü kalıcı olmaz.

İlk dokunuşta başarısızlık olasılığı:

`(1 − firstTouch/100) · (0,04 + 0,28 · üçBoyutluTopHızı/25) + (1 − technique/100) · 0,05`, en çok 0,85.

Bir seed'li zar buna göre gerçek teması kontrol veya sekme yapar. Başarısızlıkta yatay hızın 0,48'i (en az 2 m/sn), seed'li ±1,1 radyan sapma ve düşey hızın 0,2'siyle top serbest kalır. Aynı oyuncu 0,3 sn yeniden dokunamaz; başka oyuncu hemen kazanabilir. Havadan kontrol de aynı kurala tabidir. Bu sayılar ilk dokunuş kaybını topun gerçek hızıyla ilişkilendirir; sonraki denge işi için JSON'da ayrı tutulur.

### Geçici saha dışı kuralı

**GEÇİCİ:** taç çizgisinde son dokunanın rakibi çizgiden kısa pasla başlar. Kale çizgisinde artık kalecinin elinden basit dağıtım / kısa korner ayrımı vardır; "Şut ve kaleci" bölümündeki kesin geçici kural uygulanır. Taker topa gerçekten gelir; oyuncu ışınlanmaz. Gerçek duran toplar 7. işte bu kuralların yerini alacaktır.

### Konumdan doğan günlük ve ölçüler

Olaylar `{type,time,fromId,toId,fromPos,toPos,success,…}`; zaman saniye, konumlar metredir. `pass` gerçek ayak çıkışında `success:null` ile yazılır. İlk temas veya saha dışı gerçekten oluşunca aynı kaydın `success`, `resolvedAt`, `actualToId`, `actualToPos`, gerçek `distance` alanları tamamlanır. Bu bir önceden sonuç belirleme değildir. `firstTouch`, `interception`, `looseBall`, `ballOut` olayları gerçek temas/çizgi zamanında eklenir. Hakem müdahalesi ayrı `referee` olayıdır; havadaki önceki pası başarısız olarak kapatır. Günlük sıralıdır; geçmişe dönük yeni olay eklenmez. Pas aşamasında eski oyun günlüğüne çeviri yoktu; V7.15.0 kariyer adaptörü bunu yapar. 3D sahneleme sonraki iştir.

Pas isabeti kontrolle tamamlanan / çözülen pas; ortalama mesafe gerçek çıkıştan ilk temasa/çizgiye kadar ölçülür. Bir sekmeden sonra aynı takımın tekrar kazanması ilk dokunuşu başarılıya çevirmez. Top kazanma sayısı kontrollü rakip kesmeleridir; kontrolsüz çelmeler olayda kalır. Topla oynama yüzdesi pas uçuşunda son sahip takımına yazılır; serbest top da yeni kontrol gelene kadar son sahipte sayılır. Çizgide yeniden başlama bekleyişi yüzdelerden çıkar. Oyuncunun ortalama tutması ve takımın kesintisiz ortalama sahiplik süresi ayrı raporlanır.

## Sürme, müdahale, faul

### Gerçek dokunuş ve hareket sınırları

Sürmede top sahibine bağlı taşınmaz. `ownerId` dokunuşta `null` olur; `ball.carry` son sürücüyü ve dokunuşu takip eder. Top aynı sürtünmeyle serbest yuvarlanır, bütün uygun oyuncular aynı süpürülmüş temas hesabına girer. Taşıma sürerken genel boş top/pas koşusu başlatılmaz: destek ve derin koşu ile basanın jokeyi ve örtenin ikinci adam hedefi korunur. Sürücü topun kontrol zarfı dışında kalırsa gerçek top noktasına yönelir; kontrolü geri almak için yine fiziksel olarak yetişmesi gerekir. Sürücünün geri kontrolü için ayrı başarı zarı yoktur; rakip önce yetişirse kontrol/ilk dokunuş normal kurallarla rakibindir. Sürücünün yön ve mesafe uygulama hatası `dribbling/technique` ile küçülür. Kontrol yarıçapı sürme sırasında genişletilmez. Doğal kariyer maçında, ilk iki metrede top ayağın erişimine yeniden girmiş ve kalan kilit oyuncuyu topun ötesine taşıyacaksa, daha dar ayak temas alanıyla yeniden kontrol mümkündür. Rakip temas önceliği değişmez. [Yeniden üretim ve denge ölçümü](v2-starting-carry-contact.md).

`u = oyuncu hızı / topsuz azami hız`, `k = (dribbling + technique)/200`, `p = 6 m içindeki baskı (0–1)`:

- Dokunuş yolu `(0,50 + 1,55·u + 0,65·(1−k)) · (1−0,55·p)` metredir. Kusursuz, baskısız sprintte yaklaşık 2,05 m; sıkışık ve yavaş oyunda daha kısadır. Düşük teknik uzun kontrolsüz dokunuşu artırır.
- Serbest yuvarlanma süresi en az 0,3 sn; yol/hızdan bulunur. Topa bu yolu aldıracak ilk hız sürtünme hesaba katılarak verilir. Sürücü bu süre bitene kadar tekrar dokunamaz; rakip beklemez. Seed'li açı hatası en çok `0,16·(1−k)` radyan, hız/mesafe uygulama payı `0,35·(1−k)` olur.
- Hedef topla hız oranı `0,68 + 0,20·k`, yani topsuz hızın %68–88'idir. Dönüş kapasitesi topsuzun %62'sidir. Yeni kontrol geldiğinde mevcut atalet ivme sınırıyla frenlenir; hız aniden kırpılmaz. Aynı hız/ivme/saha sınırları her adımda sürer.
- Sürme yönleri hücum yönü çevresindeki JSON açılarıdır. 1,6 sn'lik koşu ufkunun yarısında ve sonunda sürücü ile rakiplerin varış farkı bulunur; sürücünün hızı yukarıdaki oranla sınırlanır. Pasla aynı `player-arrival` hesabı kullanılır. Güvenli süre farkı ±3 sn ile sınırlanır; ilerleme, dönüş maliyeti ve baskı ile puanlanır. Geriye/kenara kaçış da adaydır. Saha kenarında kırpıldıktan sonra en az 3 m gerçek koşu alanı kalmayan aday elenir; yerinde durma boşluk sayılmaz.
- Korumada hedef en yakın baskıdan 0,5 m uzağa konur. Oyuncu gerçek dönüşüyle gövdesini rakip ile 0,35 m önündeki topun arasına çevirir. Hız hedefi ayrıca %28 ile azaltılır. Strength/composure korumayı tercih etmesini, strength omuz temasındaki yavaşlamayı etkiler.

`dribble` bir kesintisiz taşıma dizisidir; her küçük dokunuş ayrı taşıma sayılmaz. `touches`, gerçek alınan `distance`, başlangıç/son konum ve bitiş zamanı aynı kayıtta tutulur. Kontrol başka oyuncuya geçince, koruma/pas seçilince, faul veya çizgi çıkışında dizi biter. Taşıma sayısı ile veri sağlayıcılarının rakip geçmeye yönelik çalım denemesi aynı ölçü değildir.

### Pas / sür / koru kararı

Karar her oyuncunun 0,3–0,6 sn tepki saatindedir; karar zarı çekilmez. İlk bakışta bütün paslar değerlendirilir. Geçerli en iyi çıkış, beş tepki aralığına kadar algı planında tutulabilir; **mevcut çizgisi her tepki anında ve ayak çıkışında yeniden hesaplanır**, güvensizleşirse bütün seçenekler hemen yeniden taranır. Bu, aynı çıkışı hazırlarken tekrar tekrar bütün takım için uçuş hesaplamak yerine oyuncunun niyetini korur. Sürme/koruma her tepki anında onunla yeniden yarışır. Laboratuvarda diğer pas çizgileri son taramayı, seçilmiş çizgi güncel değerlendirmeyi gösterir.

JSON'daki başlangıç ağırlıkları (saniye/metre ölçeklerinin puana çevrimi):

| Seçenek | Puan |
|---|---|
| Pas | `15 + 0,30·mevcutPasPuanı + 16·baskı + 2·min(tutma,7)·tempo − 0,45·abs(mesafe−20)` |
| Sür | `27 + 7·güvenliSüreFarkı + 0,65·ilerleme − 1,4·dönüşAçısı − 32·baskı + pasStiliPayı` |
| Koru | `−10 + 40·baskı + 7·(strength+composure)/200 − destekBeklemeMaliyeti` |

Yüksek başlangıç sürme puanı önünde alanı olan oyuncuyu pas bekleyerek durdurmaz; baskı maliyeti yakında kısa güvenli çıkışı/korumayı öne çıkarır. Pasın 20 m tercih ve mesafe maliyeti, güvenli kısa destekleri gereksiz uzun paslara karşı korur. Vision/composure eksikliği güvenli çıkış puanına en çok 6 puan algı maliyeti ekler; iyi oyuncu mevcut güvenli çıkışı daha az kaçırır. Görüş mesafesi önceki 16–76 m kuralıdır. `Düşük/Normal/Yüksek` tempo 0,8/1/1,2 çıkış aciliyeti verir; `Kısa/Dengeli/Direkt` sürme puanı payları −1/0/−3'tür. İsimlerin kaynağı `tactics.json`'dır.

Koruma desteği 1,5 sn bekler; sonra her saniye 10 puan maliyet eklenir. Çıkış gelmezse oyuncu en iyi sürme yönünden kurtulmayı dener. Bu kural topu ve takımı sonsuz koruma döngüsünde tutmaz; top kaybı yine gerçek serbest dokunuştan doğar. Elle uzun basılan oyuncuda sürme tercihi zorlanır; fizik ve rakip teması aynıdır.

Pas isabetini etkileyen iki fizik düzeltmesi de bu iştedir: çıkış anında rakibin kontrol zarfındaki top güvenli pas sayılmaz; tepki vermiş alıcıya ikinci tepki gecikmesi eklenmez. Otomatik kısa hedef, alıcının 0,4 sn hız öngörüsünü içerir. İlk dokunuş hata katsayıları yukarıdaki daha düşük değerlere indirildi: önceki 1.358 pasın her normal alıcı temasında yüksek kayıp üretmesi sürme tercihinden bağımsız bir sapmaydı. Karar ve takip hâlâ sonucu garanti etmez.

### Jokey, ayakla/kayarak müdahale ve omuz

Basan 5 m içinde kale tarafındaki 1,65 m hedefe geçer. Hedef rakibin tepki süresi kadar hız öngörüsüyle kayar; savunmacı rakibe bakarak geriye/yanlara hareket edebilir. Jokey hız hedefi topsuz kapasitenin %64'üdür; anlık hız/ivme sınırı korunur. Örten aynı hesabın iki kat mesafesinde ikinci adamdır. Hedef, tepki saatinde yenilenir.

Müdahale isteği gerçek top–gövde uzaklığını okur. Eşik `0,75 − 0,25·ortalama(tackling,positioning,composure)/100 − 0,12·presÇarpanı`; sarılıya 0,15 m eklenir. Pres çarpanları Düşük/Normal/Yüksek için 0,65/0,85/1,1'dir. Ayrıca top rakibin gövdesinin önünden açıkça erişilebiliyorsa ayak fırsatı görülebilir: top mesafesi + 0,30 m bacak zarfı + sarı temkini + `0,5·(1−beceri)` payı, gövde mesafesinden küçük olmalıdır. Böylece gövdenin içinden topa doğru koşmak fırsat sayılmaz.

- Ayakla müdahale en çok 1,85 m, kayma 3,10 m uzanır. Kayma için topun eşikten 0,25 m daha açıkta olması gerekir. Temel hazırlık 0,2/0,4 sn; tackling eksikliği en çok 0,25 sn seed'li gecikme ve ±0,25 radyan yön hatası ekler. Sonuç için başarı zarı yoktur.
- Hazırlık tam temas adımına yuvarlanır. Serbest top aynı top fiziğiyle; kontrollü top taşıyıcının mevcut sür/pas/şut niyeti, ivme, fren ve dönüşü aynı hareket integratörüyle ilerletilerek öngörülür. Ayağın sabitlenen nişan noktasına doğrultusu, hazırlık sonundaki gerçek savunmacı konumundan yeniden kurulur; topa kilitlenen takip veya sonuç zarı yoktur. Sonra ayağın uzandığı doğru parçası çözülür. Top için ayağın süpürme etkin yarıçapı 0,36 m, rakibin ayak/bacak zarfı 0,30 m'dir. Ayak ancak 0,36 m ve altındaki top yüksekliğine erişir. **İlk kesişim top ise** top oynanır; **ilk kesişim bacak ise** faul; hiçbir kesişim yoksa ıska. Arkadaki topa ulaşmadan bacağın içinden geçen ayak topu kazanamaz. Top ilk temas olsa da aynı ayak yolu daha sonra gerçekten bacağa giriyorsa, kaymada en az 9 m/sn, ayakta 10 m/sn müdahale hızında devam teması fauldür; topa değmek tehlikeli devam hareketini otomatik yasal yapmaz. `bodyContact` bu ikinci kesişimi taşır.
- Ayakla topa temas, top gerçek 1,2 m kontrol zarfındaysa `won`; uzaktaysa veya kaymadaysa `loose` olur. Sekme hızı en az 2 m/sn, müdahale hızının %55'idir. Serbest topu yine ilk gerçek temas kazanır. `missed` kaydının `contact:player` hali hemen ardından faul üretir.
- Kaymadan sonra oyuncu `1,2 + 1,2·(1−ortalama(acceleration,fitness)/100)` sn yerde kalır. Ayağa kalkana kadar rol, pres, serbest top kontrolü veya yeni müdahaleye katılmaz. Frenlemesi fiziksel ivmeyledir. Yeni müdahale bekleyişi 5 sn'dir; seri ayak sokmalarını ve sürekli kaymayı sınırlar.
- Aynı serbest topa aynı yönde koşan rakipler 0,8 m içinde omuz temasına girebilir. Güç `0,65·strength/100 + 0,35·hız/azamiHız`; düşük olanın hedef hızı %70'e iner. Hız/konum bir anda değiştirilmez. Sahiplik verilmez; yavaşlama sonrası ilk yetişen kazanır. Olay tekrar payı 1,2 sn'dir. Kariyer kurallarında gövdelerin ayrılması ve itiş aşağıdaki [vücut teması](#vücut-teması) bölümündedir.

### Vücut teması

Yalnız kariyer kurallarıyla oynanan maçlarda geçerlidir; laboratuvar maçları değişmez. Oyuncu ve Menajer modu, rakip takım, korner ve baraj aynı kuralı kullanır. Değerler `match-sim-bodies.json`.

- **Ayrılma.** İki gövdenin merkezi 0,45 m'den fazla yaklaşmaz. Herkes adımını tek başınaymış gibi atar; sonra birbirine giren çiftlerin yaklaşma hızı son 0,2 saniyede yumuşakça sıfıra iner. Yer hiç değiştirilmez, yalnız hız; bu yüzden kimse ışınlanmaz. Kaybedilen hızın bir kısmı yana kayar, böylece kimse kimseye takılmaz.
- **Kim açılır.** Yerini koruma gücü = kilo × (0,6 + 0,8 × güç/100) × duruş. İtene yüzü dönük olan biraz, topu saklayan sırtıyla 1,3 kat sağlam durur. İtiş bu güçlerin tersiyle bölüşülür; hız ve açı yaklaşma hızından gelir. Toplam itiş 1,7 m/sn'yi geçince oyuncu sendeler.
- **Yol.** Hedefe giden oyuncu yoldaki rakibin 0,75 m, takım arkadaşının 1 m yanından dolanır. Topu saklayana gelen, topun olduğu taraftan dolanır. Joystick, çalım ve müdahale bundan etkilenmez.
- **Topun el değiştirmesi.** Rakibin topu ancak ayak değince alınır: top 0,6 m içine girince ya da en çok 0,8 m uzatılan bacakla. Sahiplik, tuşlar ve çizilen dokunuş aynı andadır. Saklayan oyuncunun gövdesinin içinden uzanılmaz. Saklanan top ancak ayağının dibine, 0,45 m içine gelirse onundur. Topa giden topun içinden koşar, yolda yavaşlamaz; 1,8 saniyede varamazsa vazgeçer. Müdahaleye uzanan ayak topu yolda değil temas anında oynar. Çalımdaki top da ayakla alınır; şut engelleme, orta ve duran top kendi kurallarında kalır.
- **Arkada veya yanda duran top.** Kontrol ettiği top arkasında ya da yanında kaldıysa, duruştan kalkan oyuncunun ilk dokunuşu onu önüne çeker; oyuncu kendi topunu geride bırakıp koşmaz. Yolunun üstündeki topa (`dribbling.inHisWayMetres`, yanda en çok 0,18 m) her zamanki gibi adımında yetişir.
- **Topla duran oyuncu beklenmez.** 1,8 saniye duran top sahibinin üstüne 12 m içindeki en yakın iki savunmacı gelir. En yakındaki 0,8 m'ye yaklaşır ve topun açık yanına küçük adımlarla dolanır; ikincisi öbür yanı kapatır. Ayağını ancak top görünürken, adamın bacağından payla geçen bir yoldan uzatır: iyi savunmacı bu anı 0,4 saniyede görür, zayıfı 2,5 saniyeye kadar bekler. Güçlü oyuncu dolananı yavaşlatır. Sırtta tek kalan savunmacı bir yanı, sonra öbür yanı dener ve oyuncuyu ters yana döndürmeye çalışır. Kısa bir itilme durmayı bozmaz; yalnız oynamak için duran oyuncuya bu baskı yapılmaz. Kuralın kaynağı `standing-pressure.js`; ölçümü `npm run sim:pressure-report`.
- **Omuz omuza koşu.** Yan yana koşarken savunmacı yaklaşıp yaslanır; ikisi 0,4-0,9 saniye, birkaç adım boyunca mücadele eder. Güçler ne kadar yakınsa o kadar uzun sürer. Üstünlük güç, hız ve küçük bir şans payından her adımda birikir. Kaybeden dengesini kaybeder ve toptan ayrılır; top boşta yuvarlanır, kazanan önüne geçip ayağıyla alır. Topla yana dönen mücadeleden çıkar, kimse kazanmaz.
- **Denge.** Oyuncu dengesini dört derecede kaybeder: omuzda geçilen ve boşa müdahale eden birkaç adım sendeler, itişin ya da bacağa gelen ayağın hızı arttıkça tek diz (itiş 2,1, ayak 8,6 m/sn) veya tam düşme (2,6 ve 10 m/sn). Çevik oyuncu çabuk toparlanır. Bu sürede yavaştır, topa ve baskıya katılmaz; dizi ya da gövdesi yerdeyse topu olduğu yerde kalır. Koşarken bacağına girilen koştuğu yöne düşer.
- **Ucuyla dürtme.** Müdahale eden ayak topu 0,95 m içinde kazanır. Daha uzaktaysa ancak ucuyla dokunur ve top boşta yuvarlanır.
- **Arkadan itme.** Topla oynayanı ya da 2 m içindeki boş topa gideni arkasından, koştuğu yöne 1,5 m/sn ve üstü bir hızla itmek fauldür; geç kalıp bacağa giren ayak da öyle. Yandan omuz omuza temas serbesttir. Kart ve avantaj aşağıdaki kurallarla verilir.
- **Hariç olanlar.** Yerde yatan ve kayan oyuncu gövdeyle değil ayakla karşılanır. Kaleci degajı için ayağını kaldırmışken yerinden oynamaz.

### Topla dönüş, açık koşu, ilk dokunuş ve çalım

Yalnız kariyer kurallarıyla oynanan maçlarda geçerlidir; iki mod ve iki takım aynı kuralı kullanır. Oyuncunun farkı yalnız kararı kendi vermesidir.

- **Ani dönüş** (`sharp-turn.js`). İstenen yön gidilenden 0,6 radyandan çok ayrılırsa topu süren ayağını basar: önce frenler, sonra aynı ayakla yeni yöne iter. Fren 4,9-8,8, itiş 4,2-7,4 m/sn²; çeviklik (hızlanma ve kondisyon) belirler, yorulunca düşer. İtiş hız arttıkça azalır. Ayağın çimde tutabildiği kuvvet frenle itiş arasında bölüşülür. Hızlı gelen bu yüzden geç döner. Gövde, eski yöne kayma bitmeden yeni yöne bakmaz (`turnedAway`). Eski yöndeki hız 2,2 m/sn'nin altına inince ayak topu yeni yöne alır. Topa çıkan savunmacı aynı sertlikte frenler (`defender-footwork.js`).
- **Çizgi boyunca** (`courseInsidePitch`, `pitch-movement.js`). Topu çizgiye doğru süren adam çizgi boyunca gider ve gittiği yöne bakar. Eskiden dışarı bakıp yan yan kayıyordu. Dimdik çizgiye sürülürse durur.
- **Yakın sürüş ve açık koşu** (`open-run.js`). Depar yokken top yarım metre içinde, her adımda oynanır. Deparda, düz koşarken ve önü açıksa oyuncu topu bir iki metre önüne açar, ona yetişene kadar dokunmaz. O sırada top sahipsizdir: savunmacı müdahale etmez, topu alır. Bilgisayarın oyuncusu topu ancak yolu 0,8 saniye boşsa açar.
- **İlk dokunuş** (`first-touch-error.js`, `ball-possession.js`). Pas gelirken joystick bir yönü gösteriyorsa top o yöne alınır. Hata payı topun hızı, rakibin yakınlığı (3 m içinde artar) ve yetenekle büyür. Kaçan top gösterilen yönün çevresine gider; joystick duruyorsa geldiği yöne.
- **Koşarken çalım** (`running-moves.js`, `feints.js`). Oyuncu en çok 6 m önündeki rakibe durmadan çalım yapar. Her çalımın bir karar anı vardır; o anda rakibin topa uzaklığı sonucu belirler. Aralıktaysa **ters ayağında kalır**: 0,6-1 saniye hızının üçte biriyle, gönderildiği yana gider. Daha yakındaysa ayağını koyar ve topu alır. Daha uzaktaysa çalımı okur: ayağını basar ve topu, yolunda ilk yetişebileceği yerde keser (`readsMove`). Usta çalımcı daha erken başlayabilir. Aynı rakip aynı çalımı ikinci kez görünce yarım metre daha geç kanar. Zar yoktur.
- Bilgisayarın oyuncuları koşarken çalıma başlamaz; duran çalımları seçer (`ground-skill-choice.js`). O çalımlar da aynı karar anını kullanır; bilgisayarın oyuncusu, ikisi böyle hareket ederken o an artık gelmeyecekse çalıma başlamaz (`comesInTime`).

| Çalım | Karar anı | Rakibin topa uzaklığı | Top |
|---|---|---|---|
| Makas | 0,2 sn | 0,9-2,6 m | 0,4 sn'de yana |
| Şut çalımı | 0,2 sn | 1,0-3,0 m | 0,4 sn'de içeri |
| Dönüş | 0,2 sn | 0,6-2,0 m | 0,1 ve 0,6 sn'de iki taban |
| Gökkuşağı | 0,4 sn | 1,4-3,5 m | 0,3 sn'de başın üstünden |
| Topu açıp depar | hemen | 0,7-2,2 m | rakibin 1 m yanından, 3,5 m arkasına |

Ölçüm: `npm run sim:dribble-report`; sonuçlar [top sürme ve çalım raporunda](player-dribbling-report.md).

### Faul, kart ve avantaj

Yeni çekirdek eski dakika motorunun faul zarını çağırmaz. Bir `foul` yalnız gerçek bacak temasının hemen ardından, aynı zaman ve oyuncularla yazılır. `tackle`/`duel` olmadan faul yoktur. Kod bu kaydı sahneleme öncesinde bir niyet olarak üretmez.

Şiddet `0,10·müdahaleHızı + 0,65·arkadan + 0,45·kayma + 0,55·topaŞansYok`. Müdahale hızı savunmacının gerçek sürati + 7 m/sn ayak uzanma hızıdır. Arkadan gelme, rakibin **gerçek bakış yönüne** göre geri yarı düzlemidir. Topa oynama şansı, o türün gerçek uzanma mesafesi ve ayak erişim yüksekliğiyle değerlendirilir. Sarı eşiği 2,15; doğrudan kırmızı şiddeti 3,20. Sarı sonrası fırsat marjı büyür; ikinci sarı kırmızıdır. Kırmızılı oyuncu tüm rol/kontrol listelerinden çıkarılır, fiziksel olarak frenler.

**Net gol şansı için bu aşamanın kesin kuralı:** faul yapılan oyuncunun kontrolü/taşıması olmalı; kaleye en çok 30 m, ortadaki 22 m koridorda, hücum yönüne en az 1 m/sn gidiyor olmalı. İlerisinde aynı koridorda uygun saha savunmacısı kalmamışsa `dogso:true`; arkadan da gelindiyse `redCandidate:true` ve doğrudan kırmızı. Şiddet eşiği de ayrı kırmızı adayıdır. Bu konumsal aday hesabı artık aşağıdaki kaleci erişimi/perspektif hesabıyla da süzülür. Tam DOGSO/ceza sahasında topa oynama indirimi, şut/kaleci ve gerçek penaltı işinde genişletilecektir. Kuralın dayanağı [IFAB Law 12](https://theifab.com/laws/latest/fouls-and-misconduct/)'deki kontrol, yön, kaleye uzaklık ve kalan savunmacı ölçütleridir; bu sayısal eşikler simülasyonun kendi kararıdır.

Faul yapılan takımın sahibi/taşıyıcısı kontrolü sürdürüp hücum yönüne en az 0,8 m/sn gidiyorsa avantaj başlar. Pencere **3 sn**. Bu sırada rakip kontrolü veya saha dışı atağı bitirirse ilk faul konumuna geri dönülür. Pencere sonunda aynı takım devam edip en az 1 m ilerlemişse avantaj kalır; ilerleyememişse geri çağrılır. İlk `foul` silinmez veya yeniden yazılmaz; `advantage.status` `played/recalled` olur. Bu aşamada kart kararı temas anında kayda girer. Doğrudan kırmızı/ikinci sarıda oyun durur; bu aşamada kırmızı adaylarında oyun durdurulur; gol fırsatı avantajındaki kart indirimi henüz uygulanmaz. Avantajda kartın sonraki duruşta gösterilmesi ve DOGSO avantajında gol sonucuna göre indirim, gerçek duran top/şut entegrasyonunun açık işidir.

### GEÇİCİ serbest vuruş — 7. işe kadar

Faul verilince top durur; en yakın uygun oyuncu faul yerinde taker olur. Oyuncular taşınmaz, aynı ivmeyle yerleşir. En az 2 sn beklenir; taker 0,8 m içine gelmeden ve **yerde olanlar dahil kırmızı görmemiş bütün rakipler 9,15 m** uzaklaşmadan oyun başlamaz. Kenar/köşedeki uzaklaşma hedefi 9,45 m çemberinde saha içinde seçilir; saha dışında erişilemeyen hedefe kilitlenmez. Devam eden müdahale hazırlıkları düdükte iptal edilir.

Taker topu faul noktasından, en yakın uygun takım arkadaşına doğru en çok 12 m'lik yerden pasla oyuna sokar. Bu pas da kesilebilir; `temporaryRestart:true`, en yakın rakip mesafesi ve varsa `penaltyPending` kayda girer. Kaleye yönelme/şut/baraj/penaltı vuruşu yoktur.

**Ceza alanı içi faul GEÇİCİ olarak** en yakın ceza alanı kenarının 0,30 m dışına taşınan toptan aynı pasla başlar. Ön kenar ile yan kenarın en yakını seçilir. Oyuncu konumuna müdahale edilmez; asıl faul yeri kayıtta kalır, `foul.penaltyPending:true` yazılır. Bu bir uygulanmış penaltı kuralı değildir; 7. iş bu geçici yeniden başlamanın yerini alacaktır.

### Beat kaydı; özel hareket seçimi yok

Sürücü 3 m içinde gerçekten jokey/hazır/müdahale durumundaki bir savunmacıyla karşılaşırsa temas takibi başlar. En çok 5 sn içinde kontrol aynı sürücüde kalırken karşılaşma yerinden en az 2 m ilerleyip savunmacının ilerisine geçmesi ve aradaki mesafenin 4 m'ye açılması gerekir. O karşılaşma bir kez `beat` olur: sürücü/savunmacı kimliği, ikisinin gerçek konumu, sürücünün m/sn hızı ve savunmacının karşılaşmadaki durumu kaydedilir. Oyuncu uzaktan yalnız yanından geçti diye olay oluşmaz; sahiplik kaybı takibi iptal eder. `moves.json` yüklenmez, hareket seçilmez veya 3D'ye emir verilmez.

`dribble`, `tackle` (`won/loose/missed`), `duel`, `foul`, `advantage`, `yellow`, `red`, `beat` zaman sıralı gerçek olaylardır. Sürme metreleri ve kontrollü top kazanma ayrı istatistiktir. Omuz mücadelesi takım satırlarında iki oyuncunun katılımını, toplamda tek karşılaşmayı sayar. Pas kesme ile müdahaleyle kontrollü kazanma aynı sayaç değildir.

## Şut ve kaleci

### Karar ve xG — sonuç zarı değil

Sahip, her tepki anında **pas / sür / koru / şut** puanlarını aynı ölçekte karşılaştırır. Seçim seed tüketmez. Şut en çok 38 m'den, otomatik kararda xG en az 0,032 ise adaydır; düşük finishing/composure ile 25 m ötesinin maliyeti artar. Mentalite ortak `tactics.json` seçenekleridir: Temkinli/Dengeli/Cesur şut değerini 0,85/1/1,18 ile çarpar. Finishing/composure şut tercihini, vision/composure pas algısını etkiler. Güvenli pasın alıcısı hedef konumda daha yüksek xG alıyorsa fark ×120 pas puanına eklenir; bu nedenle iyi durumdaki takım arkadaşına pas, hemen şuta üstün gelebilir. Güvenli sürme açıyı iyileştirebildiğinde sürme de kazanır.

`d`: kale merkezine metre mesafe; `a`: iki direğe çizilen ışının arasındaki radyan açı; `b`: saha savunmacılarının kapattığı kale ağzı oranı; `p`: mevcut 6 m baskı değeri; `t`: kaleye dönme açısı / π; `v`: koşu hızı / azami hız; `k`: kalecinin perspektifteki konumu.

Savunmacının etkili 0,72 m şut blok silueti (kararla **aynı fiziksel yarıçap**) kale ağzına izdüşürülür; örtüşen aralıkların birleşimi alınır, aynı açı iki kez sayılmaz. Kaleci için şutçu–kale boyuna aralığındaki oran `f` hesaplanır. Kalecinin gördüğü kale merkezinden enine uzaklığı /7,32, öne çıkıp açıyı daraltma payı `max(0,1−f)·(oneOnOne+positioning)/200` ile azaltılır. Kaleci şutçunun gerisinde kaldıysa veya yoksa `k=1`; böylece kalecinin hem boyuna hem enine konumu hesaba girer.

`L = 0,15 − 0,09d + 1,1ln(max(a,ε)) − 0,35b − 0,65p − 0,4t − 0,3v + 0,35k`

`xG = clamp(max(0,025,1−b) / (1+exp(−L)), 0,005, 0,85)`

Bu simülasyonun **yaklaşık karar/istatistik modeli**dir; gerçek maç verisine kalibre edilmiş model değildir. xG şut sonucuna, kurtarışa veya gole yazılmaz. Kale ağzı tümüyle örtülünce düşük değerli şutu tekrar tekrar seçmek yerine çıkış aranır. Şut puanı `8 + 1200·xG + 7·(finishing+composure)/200`, mentalite, baskı aciliyeti ve uzak şut maliyetiyle karşılaştırılır. Bütün katsayılar JSON'dadır.

### Hedef, ayak/vücut ve uygulama

Hedef kalecinin konumunun karşı köşesidir. Finishing/technique yükseldikçe hedefin direğe payı küçülür; kusursuz oyuncunun bile 0,24 m hedef payı vardır. Hedef yüksekliği tekniğe göre yaklaşık 0,55–1,10 m. Güç `18 + 9·strength/100 + 4·technique/100` m/sn; plasede bunun 0,8'i. Güçlü/uzak vuruş sert, bitiriciliği yüksek yakın vuruş plase olur. Kaleci 6 m'den fazla çıkmış, oyuncuya boyuna 12 m'den yakın ve technique en az 65 ise 10 m/sn aşırtma denenir; aynı parabol kalecinin üzerinden geçip geçmediğini çözer.

Şutun yön/güç/yükseklik uygulama hatası finishing, technique, composure, baskı, koşu oranı ve vücut dönüş açısıyla büyür. **Kusursuz şutçuda da** yön tabanı 0,014 radyan ve güç tabanı %2,5'tir. `core/random.js` üretecinden yalnız uygulamada üç zar çekilir. Kalecinin uzanma başarısı veya gol için zar çekilmez. Şut bekleme tabanı 0,35 sn; oyuncu gerçek dönüşüyle yüzünü kaleye çevirir, ters vücutla erken vurmanın bedelini hata zarfında öder. Elle çift dokunma beklemeyi aşar, aynı özellik/hata/fizik kurallarını kullanır.

Güç hatasının yarı genişliği `0,025 + 0,14·(1−k) + 0,06·baskı + 0,04·koşu + 0,08·dönüş` olur; `k` üç şut özelliğinin 0–1 ortalamasıdır. Aynı seed ve aynı hedef/güçte baskı, koşu ve dönüşün her biri gerçek hız sapmasını artırır; bu ayrı regresyonla korunur. Yeni bir sonuç zarı çekilmez.

Vuran ayak ve yüzeyi vuruş sürecinde seçilir (aşağıda). Top, ayağın değdiği noktaya göre döner. Plase şut kalecinin durduğu yanın dışından dolanacak ayakla vurulur (`shot-curl.js`); kıvrımın büyüklüğü oyuncunun tekniğine bağlıdır. Şutun gücü yoldaki ortalama hızıdır: havanın alacağını ayak baştan verir.

**Durdurmadan vuruş.** Oyuncu modunda şut tuşunu top gelmeden bırakan, sekip kalkan topa (0,4 m altında yarım vole, 0,95 m altında vole) gösterdiği köşeye durdurmadan vurur (`manual-half-volley.js`); kaleye 18 m içinde olması ve sırtının dönük olmaması gerekir. Sapması 1,3 katıdır. Tuş hâlâ basılıysa, pas istenmişse, top alçalıyor veya yuvarlanıyorsa topu indirir. Beklerken vücudunu ortayı bekleyen gibi kaleye açar. Kimin, hangi ayakla, ne zaman ve nerede vuracağı 0,24 sn önceden görülür (`first-time-strike.js`): bacak temastan önce geri çekilir, top vücudun yaklaşık yarım metre önündeyken ayak ordadır. Ortadan gelen voleler de aynı yoldan çizilir; onların teması ve kararı değişmez.

**Tek pas.** Pas düğmesini top yoldayken bırakan, topu durdurmadan gösterdiği arkadaşa çevirir (`one-touch-pass.js`, `first-time-strike.js`): vuruş, top ayağına varmadan başlar. Top 0,4 metreden yüksekse ya da hedef hiçbir ayak tekniğine uymuyorsa önce indirir. Sapması 1,4 katıdır.

**Yapay zekânın direkt frikiği** topa ortasının 3 mm altından değer (`contacts.plannedFreeKick`): top daha düz gider ve sıçrayan baraj yetişebilir. Oyuncunun kendi frikiği kendi temas noktasını kullanır.

### Uçuş, blok, direk ve gol

Top yukarıdaki fizikle uçar. Kontrol altındaki topa veya kaleye bağlanan bir şut animasyonu yoktur. Her 0,1 sn adımda saha oyuncusu, kaleci ve kale çerçevesi temasları çizgi çıkışıyla **aynı zaman sırasına** girer. Şut yolundaki savunmacının süpürülmüş **0,72 m şut blok / 1,8 m yükseklik** zarfına ilk temas **blok**tur; top gövdeden de aynı çarpma hesabıyla döner (gövde hızın 0,45'ini geri verir, bacak hafif yatık olduğu için top biraz yükselir, gövdenin kendi hızı da eklenir) ve serbest kalır. Sonraki temaslar tekrar sonsuz blok sayılmaz; topa gerçekten ilk yetişen kontrol/ilk dokunuş kurallarıyla alır. Basan kale tarafı jokeyini korur, örten şut tehdidinde pas alıcısı yerine top–kale çizgisini kapatır.

Kalenin **net açıklığı 7,32 × 2,44 m**; direk merkezleri bu açıklığın 0,06 m dışında, üst direğin merkezi yerden 2,50 m'dedir. Direk yarıçapı 0,06 m, top yarıçapı **0,11 m**. Direkler dikey silindir, üst direk enine silindir olarak süpürülmüş top yoluyla çözülür; sekme katsayısı **0,72**. Şut dışındaki top da çerçeveden fiziksel seker. Uçuşun sabit adım içindeki temas geometrisi doğrusal süpürmedir; yükseklik temas anında topun kendi yolundan okunur. Direk topu tutup döndürür (`goal-frame.js`). Gol olan top ağa takılır, düşer ve kalenin içinde yuvarlanır (`goal-net.js`); bu yol yalnız çizilir.

Gol için top merkezi hücum edilen kale çizgisini **0,11 m tamamen geçmeli**, `abs(y)+0,11 < 3,66` ve `height+0,11 < 2,44` olmalıdır. Üstten veya yandan çıkış gol değildir. Bir topun çizgiyi yalnız kısmen geçmesi, çizgiye değmesi veya şutsuz geçmesi gol yazmaz. Her `goal`, önündeki aynı oyuncunun gerçek `shot` kaydına `shotId` ile bağlıdır. Skor olayın gerçek çizgi anında artar. Şutsuz kendi kalesine gol ile gol atan/son dokunan kimliği sözleşmesi bu kabul kuralı değiştirilmeden genişletilemez; açık sorudur.

Asist, aynı atakta şutçuyu bulmuş son başarılı pasın vereni olur; sürme bunu bozmaz. Rakip kontrolü, hakem müdahalesi ve yeniden başlama pas izini temizler. Blok, direk veya kaleci sekmesinden sonra asist kaldırılır; ikinci şut yeni şut olayıdır. Parmağın değdiği top yine kaleye girerse fiziksel `save` teması günlükte kalır ama `success:false/goalAfterTouch:true` olur; başarılı kurtarış sayacından düşer. İsabetli şut yalnız gerçekten kaleye girecek yoldaki kurtarış veya golle sayılır; kalecinin dışarı giden topa dokunması isabet üretmez.

### Kalecinin konumu, set ve kurtarış erişimi

İki takım aynı `gk.reflexes`, `gk.handling`, `gk.oneOnOne` ve genel pace/acceleration/positioning/composure şemasını kullanır. `gk` oyuncunun doğrudan alanı veya deney girdisindeki `attributes.gk` olabilir; eksik alan 65, geçersiz verilen alan açık hatadır. Rakip için ayrı sabit kaleci puanı yoktur.

Kaleci topun iki direğe göre açıortayında konum alır. Normal derinlik `clamp(1,2 + 0,075·topun kale uzaklığı,1,2,5)` m; enine hedef ±3,3 m. Kaleci tehditte hedefinin 1,05 m yakınına gelince frenler; hızı ≤0,45 m/sn iken 0,35 sn dengede kaldıysa **set** olur. Konum değişimi de aynı oyuncu hız/ivme/dönüş sınırlarını kullanır.

Şut anında topun kale çizgisine varış noktası gerçek yolundan (hava, falso ve sekme dahil) okunur. Tepki `0,16 + (1−reflexes/100)·0,20` sn; set değilse **0,04 sn ek** gecikme vardır. Tepki bitmeden yeni plonjon uzanması oluşmaz; yalnız zaten o noktadaki gövde/önceden açılmış kollar fiziksel temas edebilir. Set gövde/kol zarfı 1,25 m, normal gövde 1,15 m; birebirde önceden kapanmış zarf oneOnOne ile genişler.

Tepki sonrası yatay ek uzanma saniyede `4,1 + 2,2·reflexes/100 + 1,1·acceleration/100` m, en çok **2,65 m**. Yakındaki topa adım, uzağa plonjon hedefi alınır. Dikey erişim 2,05 m'den 3,8 m/sn ile en çok **2,90 m**'ye büyür; yatay/dikey uzanma elipsi aşılırsa topa değemez. Kalecinin gövdesi ışınlanmaz: temas, adım başı/sonu gerçek gövde konumuyla ball–keeper bağıl hareketinde çözülür; kol erişimi ayrı zarf olarak laboratuvarda görünür.

Gerçek temas varsa handling, topun üç boyutlu hızı ve uzanma zorluğu tutma kalitesini verir. **Tutma / yana veya kornere çelme / parmak ucuyla saptırma** için yalnız bu kalitede seed'li zar vardır. Çelme ve saptırma yeni gerçek hız/düşey hız üretir; top tekrar uçup ilk yetişene gidebilir, ikinci şut mümkün olur. Zorluk 0–1 arası yatay/dikey erişim oranından gelir; son anda erişimde en az 0,9 kaydedilir. `save` ayrıca `reachDifficulty`, `reactionAt`, `reactionMarginSeconds`, `lastMoment` taşır. Özel hareket ve akrep vuruşu seçilmez; ileride bu kayıtlar aday üretir.

### Birebir, elde top ve geri pas

Kaleye 19 m içinde, merkezi 18,32 m koridorda savunmacıyı geçmiş kontrollü taşıyıcı varsa kaleci açıyı daraltır. oneOnOne/positioning, en çok 13 m çıkışı ve önceden açılan zarfı etkiler. Top kalecinin gerçek el/gövde erişimine önce gelirse ceza alanında ayağa kapanarak alabilir; serbest sürme dokunuşunda da diğer oyuncularla aynı ilk temas yarışına girer. Hücumcu sürme/şut seçenekleriyle kaleciyi geçebilir, plase veya aşırtma deneyebilir.

Kaleci ceza alanında düşük hızlı serbest topu elle alabilir; kendi takımının bilerek ayakla gönderdiği pas `backpassTeamId` izi taşır ve **elle alınamaz**. O top ayakla kontrol/pas/sürme kurallarına döner; kalecinin serbest dokunuşu konum alma hedefiyle ezilmez. Ceza alanı dışı elle tutma/kurtarma yoktur, ayak teması mümkündür. Ceza alanı 16,5 × 40,32 m, altıpas 5,5 × 18,32 m; kalecinin elle oynama sınırı altıpas değil ceza alanıdır.

Elde top `heldBy` ile görünür; mevcut kontrol sahibinin erişiminde taşınır, müdahale başlayamaz veya çözülemez. Kaleci **3,5 sn** içinde takım arkadaşına elle atar veya mesafe uzunsa elinden uzun vurur; `keeperDistribution.kind` `throw/punt` olur. Dağıtılan top yine gerçek uçuş, ilk dokunuş ve pas sonucuna tabidir. Henüz topu elde tutma ihlali, kalecinin ikinci kez elle alması ve dolaylı serbest vuruş modeli yoktur; 7. işin açık kuralıdır.

### Maç, santra, devre ve geçici kale çizgisi kuralı

`createSimulation({...,match:true})` tam maçı etkinleştirir; laboratuvar bunu açar. Maç başında ev sahibi, golden sonra yiyen, ikinci yarıda diğer takım santra yapar. Gol sonrası en az 2 sn, devrede en az 3 sn beklenir; oyuncular **aynı fiziksel hareketle kendi yarı alanlarına koşar**, karşı takım orta daire dışına yerleşir. Taker gerçekten kontrol erişimine gelince ve taker ile merkeze yakın seçilen alıcı 0,5 m/sn altına frenleyince merkezdeki toptan takım arkadaşına gerçek yerden **santra pası** çıkar. Karşı takımın orta daire dışındaki gerçek uzaklığı da kontrol edilir. Oyuncu konumu değiştirilerek hızlı başlatılmaz.

Saat 2.700 sn'de `half`, iki takımın yönünün tersine çevrilmesi ve ikinci yarı santrasını üretir. 5.400 sn'de `end` olur, adım/konum/olay/skor ilerlemesi durur. Uzatma yok; bu aşamada gol/devre/yeniden başlama beklemeleri 90 dakikalık sabit saatin içindedir. Sentetik sahneler için `match:false` saat akışını kapatır; golün skor kaydı yine gerçektir.

Güncel kariyer motoru için [ortaya yumruk ve kaleci dağıtımı](v2-keeper-cross-distribution.md).

**GEÇİCİ — 7. işe kadar:** kale çizgisi çıkışında son dokunan hücum takımıysa top ceza alanı/altıpas içindeki basit yeniden başlama noktasına alınır; kaleci oraya gerçekten gelir, elle alır ve dağıtır. Son dokunan savunmaysa hücum takımı en yakın köşeden en çok 8 m hedefli yerden kısa pasla başlar. Topun ayak çıkış hatası ve rakibin gerçek teması bu kısa pası da etkiler. Bunlar gerçek kale vuruşu/korner yerleşimi ve orta değildir. Taç çizgisinin önceki rakipten kısa yeniden başlama kuralı sürer.

DOGSO'nun önceki kontrol/yön/mesafe/kalan saha savunmacısı koşulları korunur; artık kalecinin perspektifte iki köşeyi fiziksel olarak kapatabildiği durumlar net gol şansı adayı sayılmaz. Bu, özelliklerden tepki/erişim hesabıdır; kurtarış olasılığı zarı değildir. Ceza sahasında topa oynama indirimi ve avantajda kartın sonraki duruşa bırakılması gerçek duran top işine kalır.

### Günlük ve laboratuvar

Gerçek ayak/temas/çizgi/yeniden başlama anında `shot` (xG, hedef, güç, stil), `block`, `save` (tür/zorluk), `post`, `wide`, `goal`, `keeperClaim`, `keeperDistribution`, `kickoff`, `half`, `end` oluşur. Konumlar metre, zaman saniye; golün şut kaydı ve asist kimliği açıktır. Aynı tohum ve aynı komut adımları aynı fizik/olay/skoru üretir.

Üstte skor ve saat, devrede değişen yönler; şut değeri/xG, kaleyi gören iki çizgi, şutun gerçek izi, kalecinin erişimi/tepki anı ve kurtarış türü gösterilir. Top sahibine **iki kez dokunmak** (350 ms içinde) hemen şut ister; ilk dokunma kendine pas hatası üretmez. Tek takım arkadaşı dokunuşu ve uzun basma korunur. Canlı takım tablosu şut, isabet, gol, xG, blok, kurtarış, direk gösterir. Olay listesinde şut/kurtarış/gol; golde kısa işaret vardır. Telefon denemeleri ve tarihli beş tohum ölçümü [şut raporundadır](match-sim-shooting-report.md).


## Laboratuvarın sınırı ve kullanım

Otomatik mod çekirdeğin kendi oyunudur: iki takım fiziksel topu sürer, pas verir, korur, mücadeleyle kazanır ve kaybeder. Sahadaki bir takım arkadaşına dokunmak sahibinden elle pas ister; bu istek güvenlik seçimini aşabilir ve kesilebilir. `Elle havadan pas` aynı deneyi lobla yapar. Oyuncuya 550 ms uzun basmak, o oyuncuyu topu aldığında sürmeye zorlar; kısa dokunmanın pası aynı anda gönderilmez. Sürme tercihi fizik/müdahale sınırlarını aşmaz. Hareket 12 pikseli geçer veya dokunma iptal edilirse uzun basma iptal edilir. Boş sahaya dokunmak otomatiği kapatıp hakem müdahalesi kuyruğuna top yerleştirir; duraklatılmışken önizlenir, sonraki fizik adımında uygulanır. Takım düğmeleri hakemin yeniden başlatma takımını seçer. Oyuncu konumu değişmez. Otomatik kapalıyken topun fiziği sürer, otomatik pas kararı bekler; elle istek çalışır.

Kontroller: duraklat, **0,25×**/0,5×/1×/2×, tohumla sıfırla, iki diziliş, pres, hat, pas stili, tempo ve mentalite. `90 dakikayı tamamla` çizim yapmadan kalan sabit adımları tamamlar, duvar süresini gösterir ve durur; adım atlamaz. Katmanlar: roller/örtme, hat/blok, hız, çapalar; **pas seçenekleri** (yeşil güvenli, kırmızı riskli, çizgi kalınlığı değerlendirme), **seçilen pas**, **top yolu**, hedefte alıcı/rakip saniyeleri. Havada topun metre yüksekliği görünür. Ek katmanlar sahibin pas/sür/koru puanları ve sürme yönü oku; savunmacının jokey/hazır/müdahale/yerde durumu; müdahaledeki top/oyuncu/ıska temas noktasıdır. Faul/kart/avantaj 2,2 sn işaretlenir. Son 10 ilgili olay listelenir. Canlı sayılar pas/isabet/mesafe ve sahipliğin yanında sürme/metre, beat, kazanılan/seken/ıska müdahale, top kazanma, faul, sarı, kırmızı ve avantajı içerir. Duraklatılmış sabit SVG her çizim karesinde yeniden kurulmaz; oyuncuya dokunma hedefi kararlı kalır.

Sayfa ayrı Vite girişidir; oyun hiçbir laboratuvar modülü yüklemez. Laboratuvar dosyaları çevrimdışı önbelleğe alınmaz; service worker laboratuvar ad alanını ağdan geçirebilir. Önceden kurulmuş oyun worker'ı listesinde olmayan `.js` dosyalarını reddettiği için bağımsız giriş `lab/laboratory.mjs` olarak yayınlanır; böylece kullanıcı önce oyunu açıp yenilemek zorunda kalmaz. Bu geçiş eski worker fikstürüyle ayrıca tarayıcıda sınanır. Laboratuvar kendi service worker'ını kaydetmez, kariyerin localStorage alanını okumaz/yazmaz.

## Kabul ve ölçüm

### Kariyer için motor komutları (B)

- `requestSimulationSubstitution(simulation,{teamId,outId,player,slot?})` isteği günlükte bekletir. `applySimulationCommands` yalnız santra/devre/gol, çizgi veya hakem duruşunda uygular; menüde duraklatmak futbol duruşu değildir. Gelen aynı yuvayı, verilen farklı boş yuva varsa onu alır. Çıkan aktif kadrodan `departed` arşivine geçer; geri giremez. Kırmızı kartlı oyuncunun yerine oyuncu alınamaz; bekleyen oyuncu kart görürse isteği iptal edilir. Kadro değişince hızlandırma indisleri ve topsuz önbellekler yenilenir.
- `commandSimulationTactics(simulation,{teamId,tactics,formation?})`: pres, hat, mentalite, tempo, pas stili ve genişlik yalnız o takıma uygulanır; olay tam `tick` ve `time` taşır. Diziliş yeni çapa verir; oyuncu ışınlanmaz. Eksik yuvayı korur. Genişlik çarpanları Dar 0,84 / Normal 1 / Geniş 1,08; saha sınırı ortak zarfı sınırlar.
- `commandSimulationInstruction`: Dengeli varsayılan; Topu sakla koruma puanına +6; Daha fazla şut karar puanına ×1,18; Kısa/Uzun kullan kaleci alıcı mesafesini 12/45 m yapar (uzunda punt). Diğer bireysel talimatlar hedef konumlarına, pas değerlendirmesine veya kaleci derinliğine uygulanır. `commandSimulationMotivation` kariyerdeki moral/motivasyon farkını süreli AI tepki aralığına uygular; fizik ve manuel giriş değişmez.
- `workload:true` maçta kondisyon hareketten tüketilir: saha oyuncusunda saniyede 0,0006, kalecide 0,0032; metrede 0,0008, sprint metresinde ek 0,00035, mücadelede 0,0175 puan; stamina çarpanı `0,7+0,8·(1−stamina/100)`, taban 20. Kalan kondisyon hız/ivmeyi her adımda yeniler. Oyuncunun süre/mesafe/sprint/temas sayacı vardır. Eski topsuz koordinat fikstürü ve laboratuvarın Denge 1 karşılaştırması tüketimsiz kalır; kariyer tüketimi açar.
- Sakatlık yalnız tüketimli maçlarda: 60 sn'de bir oyuncu başına saniyelik 0,0000012 temel seed'li risk, yorgunlukla `1+3·(1−fitness/100)`; en az 6 m/sn sert bacak temasında 0,002 ek risk. `injureSimulationPlayer` oyuncuyu çıkarır, hakem duruşu ve `paused` üretir. Kullanıcıdan değişiklik istemek ve rakibin otomatik seçimi adaptörün işidir. Oranlar JSON'dadır; eski motorun maç başına yaklaşık 0,135 kullanıcı sakatlığı referanstır.
- `pauseSimulation` / `resumeSimulation` günlüklüdür; dururken saat/fizik ilerlemez. `snapshotSimulation` salt okur, `restoreSimulation` format 1 düz nesneden devam eder. Kesirli zaman, RNG, bekleyen komutlar, top/oyuncular/hakem/avantaj, kararlar, sayaç/günlük ve kovalamaca/alıcı algısı önbelleği saklanır. JSON'un kaybettiği ortak konum referansları, `undefined` ve sonsuz karar puanları yan tablolarla geri kurulur. Kaydetme yeni zar çekmez veya olay eklemez. Test: 45. dakikadan sonra bekleyen değişiklikle JSON'a kaydet/yükle ve kaydetmeden sürdürme, 90'daki **bütün durum** için eşittir.

`tests/match-sim.test.cjs`: deterministik konum dizisi, değişen kare hızında aynı adım sayısı, her adımda hız/ivme/dönüş sınırları, özellik ve kondisyon etkisi, presin tepki süresi ve sayısı, gerçek pas çizgisinin örtülmesi, blok ölçüleri/kayması/genişlemesi, taktik karşılıkları, girdi ve kopya sınırı. Başsız test: 90 dk = 54.000 adım, 22 oyuncu; otomatik top betiğiyle süre ölçülür. Hız bütçesi `tests/match-sim-performance.test.cjs` içinde ayrı korunur. Tüm pahalı maç testleri bittikten sonra seri çalışır; paketlenmiş yerel motor için topsuz 3 sn ve sürme/müdahale dahil gerçek oyun için **üç ayrı tam 90 dakika koşusunun her birinde 2 sn** CI sınırları vardır; bütün süreler test çıktısında görünür. Önceki pas bütçesi 4,5 sn idi; eski profil ayrımı [pas raporunda](match-sim-passing-report.md), yeni sonuç [sürme/mücadele raporunda](match-sim-duels-report.md). Aynı dosya, başlangıç main sürümünün 54.000 × 22 × 2 koordinatının SHA-256 özetini birebir korur; eski testler veya altınlar güncellenmez.

### Ölçülen ilk sonuçlar (28 Ekim 2026)

Node 22.23.4, aynı ortamda mevcut tam test paketi de çalışırken. Deterministik yerleşim deneyi: tohum 731, Normal pres/hat, iki takım 4-2-3-1; merkez top 35 sn, kanat topu `(0,29)` 30 sn, aynı noktada sahiplik değişimi 35 sn. Boy/en kaleci hariç, basan dahil gerçek konumların sınırıdır.

| Durum | Boy | En | Ek ölçüm |
|---|---:|---:|---|
| Merkezde savunma | 31,0 m | 40,0 m | İlk pres tepkisi 0,4 sn |
| Kanatta savunma | 35,0 m | 40,0 m | Blok merkezi kanada 10,1 m kaydı |
| Aynı takım topu kazanınca | 50,1 m | 58,0 m | Derinlik ve destek açıları açıldı |

Başsız otomatik top deneyi: tohum 901, 22 oyuncu, 54.000 adım = 90 dakika; **16,51 saniye** (yaklaşık 327 kat gerçek zaman). Bu süre çizim içermez, telefonun kare hızı ölçümü değildir. Paralel hızlı test koşusunda aynı deney 16,10 sn sürdü. Süre bir hızlandırma hilesiyle veya adım atlayarak elde edilmez.

İlk doğrulamada Node 24 üzerinde mevcut altın maç testi hem değişmemiş `main` hem bu dalda aynı farkı verdi. Depodaki CI ile aynı Node 22 kullanıldığında altınlar değiştirilmeden geçti; doğrulama raporu Node 22 içindir.

## Sonraki adımlar — henüz uygulanmayanlar ve açık sorular

| Adım | Amaç | Karar bekleyen soru |
|---|---|---|
| Top fiziği ve pas (uygulandı) | Yukarıdaki kurallar ve kabul testleri | Rüzgâr ve ıslak çim eklenecek mi; 1,8 m zarfı sıçrama ve kafa mücadelesine nasıl ayrılacak? |
| Sürme, müdahale, faul (uygulandı) | Yukarıdaki fizik, temas, karar ve geçici yeniden başlama kuralları | Çok tohumlu faul/kart dengesi, tam gövde temas geometrisi ve avantajda kart gösterme zamanı? |
| Şut ve kaleci (uygulandı) | Gerçek uçuş, blok/direk/kaleci teması, gol/skor, santra/devre | Çok tohumlu xG/kurtarış kalibrasyonu, görüş engeli, ayak tercihi ve şutsuz kendi kalesine gol sözleşmesi? |
| Orta ve duran toplar | Açık oyun ortası, kafa, ofsayt, korner, penaltı, serbest vuruş/baraj, taç/kale vuruşu, kaleci yumruğu ve elle dağıtım; geçici faul yeniden başlamasını kaldırma | Hava topu zamanlaması, ofsayt anı, duran top yerleşimi ve kart eşikleri? |
| Özel hareket | Motor özellik, hız ve rakip mesafesinden seçer; 3D sadece oynatır | Başarı/başarısızlık zarfı ve hareket sırasında kontrol kaybı nasıl ölçülecek? |
| Olay günlüğü ve 3D | Konumlardan yan ürün `{type,minute,second,…}`; mevcut 3D olay alanlarıyla uyum ve gerçek konum akışı | Sürekli konum örnekleri günlüğe mi ayrı zaman çizgisine mi; tekrar/saklama bütçesi ne? |
| Taktikler | Mentalite, tempo, genişlik, pas stili, yaklaşım ve bireysel talimatlar davranış olur | Kullanıcı müdahalesinin ilk görülen etkisi ve denge sınırları? |
| Denge ve geçiş | Pres süresi, koşu mesafesi/sprintler, pas mesafesi/başarı, top kazanma yerleri, şut/xG/faul/kart dağılımları ölçülür | Hedef maç temposu ve istatistik aralıkları birlikte seçilecek; eski altınlar yeni motorun birebir skor hedefi değildir |

V7.15.0 yeni motoru yalnız kullanıcının maçına, varsayılan kapalı anahtarla bağlar; kayıt biçimi 4 geçişi bu iştedir. 3D entegrasyonu ve son denge sonraki işlerdir; eski motor ancak açık geçiş kararı ve testlerden sonra silinir.

### Top/pas ölçümü — 28 Ekim 2026

Node 22.23.4, tohum 901, 22 oyuncu ve aynı 54.000 adım; çizimsiz yerel paket, derleme ölçüm dışında. Üç koşunun medyanı: topsuz **0,673 sn**, top/paslı **1,291 sn** (sırasıyla 0,602–0,713 ve 1,249–1,484 sn). İlk bildirilen 16,51 sn test VM'i içindeydi; yerel paketle birebir karşılaştırma değildir. Profilleme ve aynı ölçüm türünün önce/sonrası [ayrı raporda](match-sim-passing-report.md).

1.358 pas, 758 kontrollü tamamlama, **%55,82** isabet; gerçek ortalama mesafe **25,84 m**; **15,09 pas/dk**, **186 kontrollü kesme**, ortalama oyuncu tutması **1,16 sn**, sahiplik Sarı **%49,08**, Mavi **%50,92**. Bu sayılar futbol dengesi olarak onaylanmış değildir: toplam pas fazla, isabet düşük ve paslar uzun. Sürme/şut yokken baskıdan çıkış yalnız pasla denenir; geçici yeniden başlama ve ilk dokunuş kayıpları da etkilidir. Hız hedefi sağlanırken bu sapmalar gizlenmez; sonraki denge için başlangıç ölçümüdür. Takım sahiplik süresi ve doğrulama sonuçları iş raporundadır.

### Sürme/müdahale ölçümü — 28 Ekim 2026

Node 22.23.4, tohum 901, iki 4-2-3-1, Normal pres/hat/tempo ve Dengeli pas; 22 oyuncu ve 54.000 gerçek adım. **807 pas, %77,94 isabet, 19,78 m ortalama**; önceki 1.358 / %55,82 / 25,84 m belirgin iyileşti. 748 taşıma / 10.871,91 m, 51 beat, 154 müdahale (28 kazanma / 31 sekme / 95 ıska), 159 kontrollü kazanma; 13 faul, 1 sarı, 0 kırmızı, 2 avantaj. Faul ve sarı hedefin altında; nedenleri, üç tohum ve hız serisi [ayrı raporda](match-sim-duels-report.md). Eski altınlar ve topsuz koordinat özeti korunur.


### Şut/kaleci ölçümü — 28 Ekim 2026

Node 22.23.4; beş tohum 901/731/42/2026/508, 54.000 adım/maç, iki 4-2-3-1. Ayrıntılı tablo ve hedefler [şut raporundadır](match-sim-shooting-report.md). Ortalama **34,2 şut, 14,0 isabet, 8,2 gol, 7,60 xG**, ağırlıklı xG/şut **0,222**, başarılı kurtarış **%41,4**; şut kalitesi/gol/kurtarış dengesi hedeflerinden belirgin uzak. Pas ortalaması **795,0**; beş maçta isabet ve mesafe hedefte, iki pas sayısı dışında. Faul **15,6**, sarı **2,4**; 689 müdahalenin 464'ü ıska (**%67,3**). Son güç hatası düzeltmesinden önceki daha iyi dağılım nihai sonuç diye korunmadı. 8. iş bu dağılımları birlikte kalibre edecek; fiziksel sonuç yerine ayrı gol/faul/kurtarış zarı eklenmeyecek. Üç ayrı tam maç için 2 saniye CI eşiği ve değişmemiş topsuz koordinat özeti korunur.



## Denge 1 — 28–29 Ekim 2026

Kariyere bağlama öncesi A teşhisi: 50 maçın dokuz yüksek skorlu örneğinde 52 golün önceki 30 sn'si incelendi. Santradan 30 sn içinde gol yok; goller arası medyan 693,36 sn. Kaleci çıkışının hemen kesilmesinden doğan beş gol görüldü; çıkış seçimi/ilk alçak uçuş zayıflığı son denge işine bırakıldı. Durumu bozup kalan bir santra döngüsü saptanmadı. Motor değiştirilmedi; 50 skor ve sayaçlar Denge 1 ile aynı. Ayrıntı ve ham tanılar [kariyer raporunda](match-sim-career-report.md).

Ölçüm ayardan önce kuruldu: 50 benzersiz tohum, aynı iki takım/diziliş/taktik, 54.000 gerçek adım; derleme ve rapor zaman dışında. Her ölçünün ortalama/medyan/P10/P90’ı, şut/kaleci/müdahale dilimleri, xG kalibrasyonu ve +5/+10/+20 güç farkı aynı düzenekle raporlanır. Rastgelelik yalnız uygulama/temas kalitesindedir; gol/kurtarış/müdahale sonucuna kota veya ayrı zar yoktur.

| Ölçü | Önce | Sonra | Hedef |
|---|---|---|---|
| Gol | 7,34 | 2,44 | 2,2–3,4 |
| Şut | 38,30 | 18,14 | 18–30 |
| İsabetli şut | 13,56 | 9,14 | 6–11 |
| Toplam xG | 6,89 | 2,34 | Golle tutarlı |
| xG / şut | 0,180 | 0,129 | 0,09–0,14 |
| Kurtarış % | 45,87 | 73,30 | 62–76 |
| Blok | 14,88 | 4,04 | 3–8 |
| Yasal kazanma + sekme % | 35,08 | 58,15 | >50 |
| Faul | 14,72 | 10,62 | 16–26 |
| Sarı | 2,20 | 2,68 | 2–5 |
| Kırmızı | 0,12 | 0,22 | Sabit hedef yok |
| Pas | 800,92 | 776,02 | 750–1.000 |
| Pas isabet % | 77,01 | 77,32 | 75–88 |
| Pas mesafesi m | 18,32 | 19,90 | 15–20 |

Bitiricilik tek başına artınca aynı şutun amaçlanan gücü düşmez. Plase/sert stilinde fiziksel güç teknikle karşılaştırılır; finishing köşe seçimi ve uygulama doğruluğunu etkiler. Bu ayrım +10 finishing artışının yanlışlıkla %20 daha zayıf plaseye geçmesine karşı testle korunur.

Canlı top son üçte birdeyken 35 m tetik ve 18 m kademeyle blok daralır/derinleşir; iki kale tarafı markaj ve penaltı noktası çevresinde dönen top görevi vardır. Ortak hedef zarfı oyuncuyu sıçratmaz. Hızlı şutta karar/fizik tek 0,72 m blok yarıçapı kullanır; 1,2 m kontrol yarıçapı pas ve boş top içindir. Müdahale hazırlığı tam temas adımına ve taşıyıcının aynı hareket integratörüyle öngörüsüne dayanır; gerçek çıkış noktasından sabit nişana uzanır. Etkin ayak/bacak zarfı 0,36/0,30 m, bekleme 5 sn. Tehlikeli devam bacak teması top önce oynansa da ayrıca fauldür.

Yayımlanmamış 7.19.4 adayında gerçek orta uçuşu (`ball.flight.cross`) sırasında iki markajın alıcı filtresi ve önceliği kaleye iki boyutlu uzaklığı kullanır. Böylece köşedeki kullanan, merkezdeki alıcı yerine markaj hakkı tüketmez. Mevcut 23 m sınırı ve diğer topların eski x uzaklığı seçimi korunur. Fizik ve sonuç çözücüsü değişmez; [ölçülen kısmi denge etkisi ve açık kabul](goal-regression-report.md).

Yayımlanmamış 7.19.5 adayında ceza alanına gerçek orta uçuşu varken merkez markajı pres/cover görevlerinden önce planlanır; gerçek topa yetişme ortak ball-chasing yolunda kalır. Normal ve eski cross bayrağı olmayan pasların görev sırası korunur. `simulationInterceptPlan` mevcut hedefe ek olarak saha içinde erişilebilir bir karşılama bulunup bulunmadığını bildirir; kaleci geçersiz orta takibini normal konumlanmanın yerine geçiremez. Diğer oyuncuların mevcut fallback hedefi, fizik/RNG/kurtarış ve kayıt alanları aynı kalır. [İki ek yaklaşım ve ölçülen etkiler](goal-regression-continuation-report.md).

Kalecinin normal/set gövde ve açılmış kol zarfı 1,15/1,25 m; tepki 0,16+0,20·(1−reflexes/100), set değilse +0,04 sn. Parmak ucu ileri/yana hız bileşenleri düzeltilmiştir; plonjon azami ek uzanması korunur. Gol ve kurtarış hâlâ gerçek temas ve çizgi geçişidir. Şut haritası olaylardan maç boyunca birikir; renk sonucu, alan xG’yi gösterir. Skorun altında xG/kurtarış oranı vardır.

İlk 50’de şut sayısı hedefte, ek 100 maçta hafif altında; faul hedef altında ve 5+ gol oranı hedefin üstünde; xG’nin bazı dilimleri uyumsuz kalır. Genel gövde faulleri, orta/kafa/duran top şutları yoktur; uzak şut seçimi hâlâ tutucudur. Bu alanlar kapanmış sayılmaz. Ayrıntı, nedenler, başarısız adayların neden korunmadığı ve güç deneyleri [Denge 1 raporunda](match-sim-balance-report.md); ham önce/sonra dosyaları `docs/measurements/` içindedir.


## V7.18.0 — aynı fizik karelerinden kariyer 3D

`presentation.simulation3d` ayrı bağlantıdır. Mevcut rig, formalar, kaleci ve stadyumu kullanır; eski `createDirector` bu yolu sürmez. Tek sürücü `liveFrameStep` → `advanceExperimentalSimulation` olarak kalır. Görünüm seçimi `fieldView` değerini değiştirir; motor, seed/RNG, kadro veya saat başlatmaz. Renderer `stepSimulation`, runtime hareket/top çözücüleri, temas, pas, gol ve kariyer yazıcılarını çağırmaz.

`captureSimulationFrame` bağımsız çizim kopyası artık takım yönü, slot, velocity, heading, role/gait/motionMode, keeper/duel, top hızı/elde tutan/şut ve yakın gerçek olay temaslarını taşır. Oyuncu konumu `(x,0,y)`, top merkezi `(x,height+0,11,y)`; rig heading `π/2-heading`. Devrede sahneyi yeniden aynalama yoktur, yeni yön çekirdektedir. Kayıttaki eski çizim önbellekleri checkpoint'ten yeniden türetilir.

Ara konum geçmiş ve güncel fizik kareleri arasındadır; geleceğe kestirim yoktur. Yürüme/koşma çevrimi gerçek görsel mesafe ve fizik süresini kullanır. Şut/pas takip pozu ve müdahale/dağıtım klibi yalnız gerçek eyleme bağlanır. Kaleci hazır duruşu `keeper.mode`, uzanması gerçek tepki/target alanlarından gelir. Top el/ayağa çekilmez; oyuncu kökü vuruş temasını tamamlamak için kaydırılmaz. Yeni hareket veya uydurma yıldız tekrarı yoktur. Genel kariyer özet/arşiv akışı korunur.

Ortak süre ve manuel hız aynıdır; eski cihazın bağımsız oyuncu/top, şut ağır çekimi ve tekrar ayarları okunmaz. Canlı ekran dakikası `matchTime`, animasyon `physicsTime` kullanır. Duraklamada çizim önbelleği güncel kareye oturur; devam ederken geri kaymaz. WebGL/yükleme hatasında açıklamayla aynı maça 2D'de devam edilir. Gerçek dokunmatik Chromium kanıtı ve açık animasyon sınırları [raporda](match-sim-3d-report.md).

## 3D sunum eşitliği inceleme adayı

Eski kamera/top varlıkları ve pozları yeni motorun gerçek olay kopyasına uyarlanır; `core/sim/` ve karar/fizik kuralları değişmez. İlk temas yüksekliği/alıcı, carry dokunuşu ve yeniden başlama türü çizim kopyasına eklenir. Yakın plan yalnız eski uygun mücadele/kart/şut/gol tetiklerine bağlanır. Özel çalım kimliği olmayan genel olay özel hareket diye gösterilmez. Devre hazırlığı görünür alanda maskelenir, ama motorun hazırlık zamanı hâlâ gerçek maç bütçesindedir. [Özellik envanteri, testler ve açık kalanlar](3d-restoration-report.md).

Bu işteki açık el bağlantısı isteğiyle, `heldBy` sırasında görünür top iki el kemiklerinin ortasını izler; motorun metrik top çapası ve 2D değişmez. Serbest top yine doğrudan fizik karesinden çizilir. Bırakma anında 0,12 fizik saniyelik görsel geçiş yapılır; ikinci top fiziği, yeni kurtarış/dağıtım kararı veya sonuç yoktur. Eski V7.18 mesh kısıtının bu dar sunum uyarlaması ve gerekçesi restorasyon raporunda kayıtlıdır.

## 3D restorasyon Faz 2 — ortak devre saati

Devre yerleşimi yalnız oyuncuların mevcut hareket sınırlarıyla hazırlanır. O sırada fizik saati ilerler, maç saati 45:00’da durur; açık top, karar, temas, fitness ve sakatlık adımları çalışmaz. Bu hazırlık seçili 3/5/7/10 dakika bütçesinden tüketilmez; izleme süresine yerleşimin fizik süresi eklenir. Takımlar bir kez yön değiştirir, rakip ikinci santrayı kendi yarısında ve yasal orta yuvarlak mesafesinde kullanır. Skor, kayıt/devam ve 2D/3D aynı durumu okur. Eski varsayılan referans model de devrede aynı duruşu kullanır; topsuz replay değişmez.

### Havadan ilk kontrol

Başarılı gerçek ilk temasta yükseklik sıfırlanmaz. Temas yüksekliği ayak/göğüs/kafa türünü belirler; aynı temas noktasından kontrollü düşüş başlar, yer çekimiyle zemine iner. Oyuncuya göre ilk yatay ofset zamanla ayağa yaklaşır; sahiplik anında ayak ofsetine atlama yapılmaz. Top havadayken ilk kontrolü silen pas/sürme/şut çıkışı engellenir. Kontrol başarısı zarı ve özellik ağırlıkları değişmez; geçiş ek RNG tüketmez. Eski referans checkpoint’inin özgün sonucu korunur.

### Konumlanmış duran toplar

Yeni doğal maçlar ve yeni laboratuvar maçlarında eski geçici taç/aut/ceza alanı düzeni yerine ortak `ball.restart` hazırlığı kullanılır. Önce top durur; oyuncular mevcut ivme/hız/dönüş sınırlarıyla hedefe gelir ve yüzlerini oyuna döner. Top oyunu/kararlar hazırlıkta ilerlemez; duran top saati normal maç saati içindedir. Yerleşimde toplu oyuncu konumu ataması yoktur. Taçta rakip 2 m, korner/frikikte 9,15 m uzak kalır. Yakın frikikte üç kişiye kadar baraj vardır. Aut ayakla, rakipler ceza alanının dışında kullanılır. Taç hazır olduktan sonra elde tutma/baş üstü bırakma vardır. Korner ve serbest vuruş mevcut kısa pas uçuşunu kullanır; yeni bir orta/frikik şut tercihi dengesi eklenmez.

Ceza alanındaki durdurulmuş faul artık topu dışarı taşımaz: 11 m noktasında gerçek şut, kaleci çizgide, diğer oyuncular ceza alanı/yay dışında ve noktanın gerisindedir. `throwIn`, `corner`, `freeKick`, `penalty`, `goalKick` yalnız gerçek bırakmada üretilir; ardından mevcut pas veya şut fiziği sonucu belirler. Santra ve kalecinin gerçek elle/degaj dağıtımı önceki zinciri kullanır. Oyuncu değişikliğinde hazırlık hedefleri yeni kadroya göre yeniden kurulur. Eski referans checkpoint'inin önceki fizik sonucu için geçici yol korunur; önceki paragraflardaki geçici davranışlar bu uyumluluk yolunu tarif eder.

### Gerçek çalım gözlemleri

Mevcut sürme, yön kararı ve gerçek birebirden çıkış korunur. `dribble-observation.js`, yakındaki gerçek savunmacıyla karşılaşmada gerçekleşmiş yön değişimini `skill/cut`, aynı dönüşün devamını `skill/turn`, savunmacı önceki yöne gerçekten hareket ederken yapılan ters dönüşü `skill/bodyFeint` olarak bildirir. Başarı veya rakibi geçme sonucu bu olaydan verilmez; mevcut `beat` geometrisi tek kaynaktır. Gözlem ek RNG tüketmez; top/oyuncu/karar/istatistiğe yazmaz. Gözlem geçmişi karşılaşmada saklanır; eski checkpoint’in eksik yönü ilk gözlemde tamamlanır. Sunum eski sağ/sol cut ve feint pozlarını kullanır, gerçek hareket sonrasında koşuya döner. Rakibe gözlenmemiş düşüş eklenmez. İsimli stepover/roulette/rainbow gibi farklı top yolları, genel sürmeden türetilmiş gibi etiketlenmez.

## 1 Kasım 2026 — frikik, penaltı ve ofsayt adayı

Yakın ve uygun açılı frikikte beceri ve savunmanın kapattığı açıklık doğrudan şut/pas kararına katılır. Koşu, gerçek vuruş, mevcut parabol, barajın yasal mesafesi/gecikmeli sıçrama zarfı ve kalecinin gerçek uçuşa tepkisi ortak çekirdektedir. Sıçrama süresi dışında normal temas geri gelir. Servis ortası, P3 kabulü başarısız olduğu için teslim edilmedi; uzak/dar açıda kısa pas korunur. Falso eklenmedi.

Penaltıda yüksek oneOnOne özellikli kaleci, yaklaşma sırasında gördüğü gövde yönüne fiziksel yan adımla erken bağlanabilir. Yüksek teknik/composure oyuncu, kalecinin mevcut yanal hızı ve frenlenebileceği konumu merkezden uzaksa Panenka seçebilir. Normal vuruş alternatifi ve bütün uygulama hataları/kaleci erişimi korunur; gol/kurtarış sonucu hareket adına göre yazılmaz.

Ofsaytta pas/şut çıkışındaki ikinci son rakip/top/yarı alan konumu saklanır. Yalnız pasif konum düdük değildir; gerçek dokunma, top mücadelesi veya yakındaki kaleci görüşünün kapanması gerekir. Doğrudan taç, aut ve korner istisnadır; sonraki takım arkadaşı teması yeni konum anıdır. Kontrollü rakip oyunuyla hızlı sekme/çelme ayrılır; ihlalde endirekt frikik gerçek yerinden, fiziksel yerleşmeyle kullanılır. Geometri motorun kök noktası modelidir; bütün uzuv ve öznel hakem durumları modellenmiş değildir. Birincil kural: https://www.theifab.com/laws/latest/offside/ .

Kayıt biçimi 7 ve gerçek tekrarın salt okuma sınırı `save-format.md` içinde. Tam özellik eşitliği sağlanmadı; özel çalım, servis/hava bitirişleri ve otomatik/kalıcı tekrar sınırları `3d-feature-parity-report.md` içinde açıkça ayrılmıştır.

## PR #16 sonrası taşıma karar düzeltmesi

Yeni maçlarda taşıma niyeti dokunuştan önce kurulabilir; `carry.touchTick:null` henüz vuruş olmadığını belirtir. Seçilen koridora fiziksel dönüş tamamlanınca gerçek serbest dokunuş çıkar. Kaleci taşıma niyetini bırakmaz; kontrol zarfı dışındaki gerçek topa yine koşar. Sonuçsuz kısa sürme/koruma dönüşü destek bekleme maliyetini sıfırlamaz; en az mevcut `minimumLookAhead` kadar gerçek taşıma yeni koruma bekleyişini açar. Pas güvenliği, top kaybı, hız/ivme/dönüş ve RNG kaynakları korunur. Tarihsel referans checkpoint'leri önceki davranışla devam eder. Yeni kalıcı alan eklenmedi; mevcut `touchTick` dokunuş yokken null olabilir. Kabul ve deneme kaydı: `3d-remaining-parity-progress.md`.

Korner ve uygun geniş frikik servisi, açık oyun ortasıyla aynı `simulationPassFlight` ve yerçekimini kullanır. Yüksek passing/technique servis; düşük beceri kısa pas seçebilir. Kullanan, koşucular, markajcılar ve kaleci gerçek hareket sınırlarıyla yerleşir; top köşe yayı içinde, yaklaşma saha içindedir. Ortanın hedef yüksekliği ve pas değerlendirmesindeki uçuşu aynıdır. Oyuncu/boşluk hedefi mevcut hızdan hesaplanır; uygulama hatası, kesilme ve çizgiden çıkma mümkündür. Asıl pas `restartKind` bilgisini korur; gerçek cross olayı aynı pasın sonucuyla kapanır. Tarihsel reference checkpoint'leri sınıflandırma ve düşey hız artışını kullanmaz. Hava bitirişleri bu temel üzerinde ayrı kabul edilir.

### Servis sonrası gerçek hava teması

Ortalarda saha oyuncusunun yatay temas zarfı 0,45 m; kafa 1,45–1,80 m, vole 0,40–0,95 m aralığından seçilir. Uygun mesafe/vücut yönünde gerçek şut; daha uzakta görünür/güvenli/erişilebilir kafa pası; çıkış yoksa gerçek uzaklaştırma oluşur. Başlangıç yüksekliği silinmez; temas kesirli fizik zamanında yazılır ve kalan adım aynı yerçekimiyle devam eder. Normal kafa kontrolü bu şutların yerine sayılmaz. Röveşata iki başarısız yaklaşım sonrası geri alındı; ölçülen gerçek krampon boşluğu ayrı yeniden üretmede korunur.

### Fiziksel isimli yer hareketleri

Yeni motor makas, elastico, Cruyff, croqueta, roulette ve drag-back niyetlerini gerçek beceri, yakın baskı, hız, hücum alanı ve taşıma yönünden seçer. Aynı top ve ivme/dönüş integratörüyle farklı serbest dokunuş dizileri yürür; her sonraki vuruş için oyuncu yeniden gerçekten yetişir. Makas sırasında topa değmeden ayak dolaşır; elastico aynı, croqueta iki ayrı ayaktan oynanır; roulette turu normal açısal sınırda tamamlanır. Savunmacı sinyali gerçek tepki/konumlanma becerisiyle okuyup fiziksel hedefe hareket eder; topu kazanabilir. Başarı, beat veya top kaybı hareket adıyla verilmez. Eski salt ayak eğrileri çizilir; yönetmenin ikinci fizik çözücüsü çalıştırılmaz.

Gökkuşağında tabanla geri çekiş, ayak üstüyle arkada havalandırma ve diğer ayağın topuk teması üç ayrı fiziksel adımda gerçekleşir. Sektirmede ilk hafif havalandırma ve top yere düşmeden ikinci ayak teması vardır. Top serbestken savunmacılar normal temas hakkını korur; sonraki özel temas yalnız fiziksel adım sonundaki erişim zarfı uygunsa yapılır. Zarf kaçırılırsa hareket sona erer. Otonom seçim doğal maç saatinde konum ve öğrenilmiş hareketlerle sınırlandırılmıştır; eski referans saatinin sombrero seçimi değişmez. Sunum gerçek temas ayaklarını izler; motorun konumu veya top uçuşunu değiştirmez.

Bakmadan pasta eski nolook pozu gerçek farklı takım arkadaşına bakışla birleşir. Vision/technique, mesafe, hız, gerçek baskı ve görülebilir baş dönüşü seçim şartıdır; normal top uçuşu/RNG aynen korunur. Gerçek pas olayı style:nolook ve gazeTargetId/gazeTarget taşır; başarılı sonuç yazılmaz.

Topuk pası, gerçek gövde yönünün arkasındaki yakın hedef ve uygun teknikle; rabona, uygun yüksek teknikli havadan pas için seçilir. Oyuncu hız/ivme sınırlarıyla topun yanına gelir, topa ulaşan ayak duruşu ve hazırlık tamamlanınca aynı normal pas fiziği serbest kalır. Dönüş/erişim/alan uygunsuzsa sıradan pas alternatifi kalır; saha dışındaki rabona duruşu seçilmez. Gerçek topuk teması ve destek ayağı arkasından dolanan rabona kramponu rig testlidir.

Teknik/durağan alıcı, kesilmemiş uygun düşen serviste gerçek incik yüksekliğini bekleyip ayağıyla öldürebilir. Ortanın kafa/vole ve şutun kaleci temas yolları önceliklidir. Özel trap, normal foot kontrolüne etiket eklemekten farklı düşey yumuşatma ve gerçek yakınlık gerektirir; hata olasılığı korunur.

### Kariyerde topu taşıyan oyuncunun karar sürekliliği

Doğal maç saatinde otonom oyuncu, pas veya sürüş kararı az farkla geriye
düşerse ilk 0,85 saniyede bu kararı koruyabilir. Eski pas hattı tekrar
değerlendirilir; kapanan pas, müsait olmayan alıcı ve güvenli olmayan
sürüş korunmaz. Şut seçimi, oyuncu komutları ve pasın vuruş anındaki
güvenlik kontrolü bekletilmez. Karar yaşı, simülasyon anlık görüntüsündeki
isteğe bağlı bir alandır. Eski kayıtta yoksa ilk yeniden değerlendirmede
başlatılır.

Oyuncu modunda kaleye uygun açı ve mesafedeki direkt frikik, vuruş
beklenirken topun arkasından gösterilir. Seçim, yapay zekânın pas/şut
planından bağımsızdır. Nişan sağa ve sola ekrana göre hareket eder;
pas seçeneği açık kalır. Top bırakılınca kamera kısa bir geçişle Yayın
açısına döner. Endirekt, uzak ve ters açılı vuruşlarda bu görünüm açılmaz.

Yakın frikik nişangâhı, kalenin çizgisinde hedeflenen yatay noktayı
gösterir. Yan tuşlar hedefi değiştirir; sol kolun yatay hareketi
falsoyu ayrı olarak ayarlar. İnce çizgi yatay yönü gösteren kılavuzdur;
vuruş yüksekliğini, oyuncu hatasını veya baraj temasını tahmin etmez.
Falso, ayağın topa vurduğu yerdir: kol ne kadar yana itilirse ayak topa o kadar
yandan değer. Top bu dönüşü taşır; sekince, bloktan ve direkten sonra da.

3D tekrarın sarı zaman çizgisi sürüklenebilir. Sürükleme boyunca kayıt
seçili karede durur; parmak kalkınca aynı noktadan oynar. Bu işlem
canlı maçın saatini, skorunu ve olaylarını değiştirmez. Klavyeyle zaman
çizgisine odaklanıp ok tuşlarıyla da ilerlenebilir.

3D tekrarında Yayın, Oyuncu Arkası ve Kale Arkası arasında geçiş
yalnız kamerayı değiştirir. Seçili kare ve oynatma hızı korunur;
maça dönülünce maç kamerası yeniden kullanılır.

Duraklatma menüsündeki **Son pozisyonu izle**, kullanıcı incelemesidir. Kayıt son karede açık kalır; sarma ve kamera değişimi yeniden kullanılabilir. **Geri** duraklatma menüsünü açar ve maçın saati, skoru veya motor durumu ilerlemez. Otomatik yıldız tekrarı eski bitiş ve Atla davranışını korur; golden sonraki tekrar aşağıda, "Gol anı" bölümündedir.

3D kaleci kurtarışı tekrarında topun gerçek temas noktası ve zamanı kayda alınır. Kalecinin eldiveni kayıtlı temas noktasına tepki anından başlayarak uzanır; ileri/geri sarma ve kamera değişimi aynı pozu üretir. Bu yalnızca görsel sunumdur: kalecinin motor konumu, kurtarış kararı, maç saati ve skor değişmez.

Kale Arkası tekrar kamerası gol çizgisi geçişini veya kurtarış temasının x yönünü olay anında sabitler. Takımların sonradan yön değiştirmesi ya da kaleci olayında takım kimliğinin bulunmaması kaydı diğer kaleye taşımaz.

### Gol anı

Golden sonra ekranı `presentation/sim/goal-show/` çizer. Motor bu sırada bekler: saat, olaylar, rastgele sayılar ve kayıt değişmez. Gösteri bitince `finishGoalPause()` motorun 2 saniyelik gol beklemesini bir kerede oynatır ve santra düzeni hazır olur. 2× hızda, Maçı sonuna geç'te ve 2D görünümde gösteri yoktur. Devre sonu, maç sonu, zorunlu değişiklik ve ekrandan çıkmak gösteriyi bitirir; duraklatma olduğu yerde tutar.

1. **Canlı an.** Oyun kamerası topla birlikte kalır; top fileye değdikten sonra da bir süre oradadır. Çizgiden yavaş geçen topta fileye varış beklenir.
2. **File** (`goal-net-catch.js`, `newview/goal-net-mesh.js`). Motor topu filenin asılı olduğu yerde durdurur; çizilen file verir. Yay ve sönüm topun hızından ne kadar esneyeceğini bulur, top aynı hesapla yavaşlar ve filenin iç yüzünden dışarı çıkmaz. Dalga topun değdiği yerden yayılır ve yumuşakça söner; direğe, üst direğe ve yere bağlı kenarlar kımıldamaz.
3. **Sevinç.** Golcü motorun bıraktığı yerden, kendi hızıyla koşmaya başlar. Yönü kendi seçer: çevresi boş, kameranın görebildiği bir yol. Takım arkadaşları ona koşar ama önünde durmaz; rakipler üzgün yürür ve kamera ile golcünün arasından çekilir. Kimse ışınlanmaz, kimse kimsenin içinden geçmez. Kamera yeri, golcünün bütün sevinç boyunca görüneceği yerlerden seçilir; ileride neyin önüne geçeceği önceden denenir.
4. **Seçim.** Oyuncu modunda, golü kullanıcının takımı attıysa 1,5 saniye Şut, Depar ve Ara Pası'ndaki kaydırma beklenir. Yoksa oyun seçer: durum (gerideyken topu alma, geç galibiyet, geç beraberlik, kafa, vole, röveşata, frikik, fark) uygun sevinçleri verir, `core/random.js` üreteci maçın tohumu ve golün sırasıyla birini çeker. Üreteç ayrıdır; maçın rastgele sayılarına dokunmaz. Bir önceki sevinç yeniden çıkmaz.
5. **Tekrar.** Üç plan, sert kesme: hazırlık (geniş açı), vuruş (top hizasından, vuruşta 0,3 hız), top filede (kale arkası). Hazırlık golden önceki son pas, duran top, sürüş ya da kapılan toptur. Tekrar tamponu o kadar geriye gitmez, bu yüzden tamamlanan her pasın anı ayrıca saklanır (`goal-film.js`, en çok 60 kare). Her planın yeri gol türüne göre sıralı adaylardan seçilir; topun ya da golcünün önünde biri, direk veya file varsa sıradaki denenir. Uzaktan açılan ortada kamera yakınlaşır ve yukarı çıkar ki top tribünün önünde kaybolmasın. Sevinç sırasında çizilen kareler tekrar tamponuna yazılmaz.
6. **Ayak izleri.** Golün en çok üç adımı (ör. pas, kontrol, vuruş) oyuncu adıyla resmin altındaki şeritte sırayla belirir. Şerit resmin üstüne gelmez, resim onun üstünde biter.

Ölçüm: `npm run sim:goal-report`, sonuçlar [gol anı raporunda](goal-moment-report.md).

### Ortak kariyer oynanışı
Oyuncu kontrolü yalnızca eylemin seçimini ve şiddetini belirler; Menajer ve diğer oyuncular bu seçimleri taktik/özellikleriyle yapar. Her iki takımın açık oyun pasları aynı mesafeye bağlı hız sınırını ve havadan pasın ilk inişindeki 0,48 yatay hız çarpanını kullanır. Manuel güç korunur, otonom normal pasın güç niyeti varsayılandır; kısa pas ve orta seçimi AI'ya aittir. Kaleyi hedefleyen şutun yolunu otonom takım arkadaşları açar; fiziksel gövde teması ve gerçek ofsayt geçerlidir. Kayma temas zarfı, uzanma ve hazırlık süresi, boş topun yeniden alınma tepkisi, temiz ayakta müdahaleden çıkarken yakın ilk dokunuş, omuz mücadelesi ve frikikte takım arkadaşı mesafesi kariyer maçında kontrol modundan bağımsızdır. Ayakta müdahale ve omuz tepkisi animasyonları ortak olay türlerinden seçilir. Eski laboratuvar ve bağımsız Santra demo referansları kendi tarihî ayarlarını korur; doğal saatli ve kariyer iş yükü etkin olan maçın iki modu aynı kuralları çalıştırır. Joystick dönüşü ve nişanlama gibi girişe özel davranışlar otonom karar motoruna aktarılmaz.

Gol kararı top yüksekliğini motorun duraklama durumunda sıfırlasa da 3D örnekleme gol çizgisindeki gerçek konum ve yüksekliği kullanır. Tekrar, şutun çıkışını ve gol çizgisinin geçişini ayrı hassas kareler olarak kaydeder; böylece iki fizik karesi arasındaki erken kalkış veya golde düşüp tekrar yukarı sıçrama görünmez. Canlı gol sonrası top ağı hızına göre gerer, ağın içinde yavaşlar ve orada kalır. Açık oyundaki normal ayak vuruşunun hazırlığı yalnızca motorun kaydetmiş olduğu şut olayıyla eşleşir; vurucu ayak gerçek çıkış noktasına ulaşır, topu uçuşta takip etmez. Duran top ve hava vuruşu klipleri ayrı kalır. Oyuncu ve Menajer ortak sunumu kullanır; motor fiziği, kararları, skor ve saat değişmez.

Geniş ekranlı kariyer maçında (telefon yatay veya tablet) ana ekran, Saha/Detaylar/İstatistik/Taktik ve devre arası aynı tam genişlikli kabuğu kullanır. Saha sekmesinde gömülü çizim kullanılabilir yüksekliği doldurur; yorum/fitness bölümü kaydırarak erişilebilir. Geniş ekranda alt kontroller tek satır, saha dışı sekmelerde yorum sağ sütunda, müdahale/oyuncu talimatı/değişiklik panelleri güvenli alanlara uyan tam genişliktedir. Cam duraklatma penceresi ve gerçek 3D tam ekranın davranışı değişmez.

### Vuruş süreci: hazırlık, temas, takip

Kariyer maçında yerden pas ve şut tek bir anlık olay değildir. Motor vuruşu `ball.strike` kaydında yürütür (`sim/strike-process.js`); Oyuncu modu, Menajer modu ve rakip takım aynı yolu kullanır. Modlar yalnız vuruşu kimin istediğinde ayrılır.

1. **Hazırlık.** Oyuncu modunda duran oyuncuda tuşa basınca başlar (`manual-held-strike.js`). Koşan oyuncu (`runningSpeed` üstü) tuş basılıyken topu sürmeyi sürdürür; kayıt ancak tuş bırakılınca veya güç çubuğunun dolmasına bir adım kala açılır, vuruşun tamamı son adımdır. Bu sırada kare yalnız `ball.readied` ile hangi oyuncunun neye hazırlandığını söyler; tuşun kendisi `simulationRuntime`'dadır ve kayda girmez. Takımın kendi vuruşunda hazırlık bekleme süresinin içine yerleşir (`planned-strike.js`), bu yüzden oyun yavaşlamaz. Vücut hedefe döner, top en fazla sürme dokunuşu hızıyla vurulacağı noktaya yuvarlanır. Bir adım önde olan top hazırlık için geri alınır; daha uzaktaysa oyuncu ona yetişmeyi bekler. Yön çubuğu bırakılmışsa oyuncu koşusunu aynı hızla vuruşa taşır (`strike-run.js`). Takım kendi pasında bacağı yalnız pas yolu temas anında da açık kalacaksa kaldırır: rakipler ve alıcı o ana kadar şimdiki hızlarıyla ilerletilip hat yeniden ölçülür (`evaluateSimulationPassAhead`).
2. **Teknik.** `strike-technique.js` topun gideceği açıya, topun durduğu tarafa ve dönme bedeline göre teknik ve ayak seçer: önde ayak üstü/ayak içi, yanda ayak içi/dışı, arkada kısa topuk. Hiçbiri açıyı kapsamıyorsa önce döner. Seçimde zar yoktur.
3. **Temas.** `contactAt` bırakınca veya güç dolunca belli olur ve adımın içine düşebilir (pas en erken 0,06 sn, şut 0,14 sn sonra; en az hazırlık 0,10/0,20 sn). Koşarken şutun son adımı 0,24 saniyedir (`lastStepSeconds`); pasta tuşun basılı kaldığı süre hazırlıktan sayılır, gecikme eklenmez. Ayak açıya veya topa yetişemezse temas ertelenir. Top tam bu anda çıkar, adımın kalanını uçarak geçirir (`strike-release.js`, `ball-step.js`). Güç çubuğu 0,62 saniyede dolar ve tuş kendiliğinden bırakılır (`derby-input.js`); motor da `maximumHoldSeconds` dolunca vurur. Takımın kendi pasında hat hazırlık boyunca her adımda yeniden okunur; kapanırsa oyuncu yeniden düşünür ve aynı salınımı yeni kararına çevirir, vuracak yeri kalmadıysa bacağını indirir.
4. **İptal.** Kayıt yalnız topun sahibi vuran oyuncuyken geçerlidir. Top kaybı, çalım, tuşu iptal ederek bırakmak veya oyunun durması vuruşu siler; sonradan top çıkmaz. Kalkık ayak 0,1 saniyede çime iner, bacağın geri kalanı 0,2 saniyede toparlanır. Silinen vuruşun tuşu da bitmiştir: parmak kalkana kadar yeni istek doğurmaz.

Santra pası da aynı süreçten geçer: vuruşu yapan topun gerisinde alıcıya dönük bekler, düdükten sonra geri salınır (`dead-ball-pass.js`). Kaleci elle atmadan önce alıcısına döner (`keeper-throw.js`). Kafa, vole, röveşata, frikik, penaltı, taç, korner ve kaleci degajı kendi yollarında kalır. Laboratuvar ve eski referans fikstürleri eski anlık çıkışı kullanır (`usesCareerGameplayRules`).

3D görünüm hazırlık, karar ve temas anlarını kareden okur (`scene-strike-cue.js`). Salınım koşunun üstüne binen bir katmandır: `scene-strike-swing.js` bacağın o anda ne kadar geride olduğunu hesaplar, `scene-strike-feet.js` ayağı topun yolunda taşır, `scene-support-foot.js` diğer ayağı temastan önce topun yanında çime bastırır ve top gidene kadar orada tutar, `scene-strike-entry.js` vuruş başka bir pozun ortasında başladığında aradaki farkı eritir. Topun ve oyuncunun yeri poza uydurulmaz.

Koşudan vuruşa geçişte iki ayağın da bir işi vardır. `scene-stride-timing.js` bacakların döngüsünü biraz hızlandırıp yavaşlatır: sürme dokunuşunda topa değecek ayak önde, vuruşta denge ayağı vücudun altında olur. Pas tuşu basılıyken adımlar kısalır (`scene-short-steps.js`), çünkü pas bırakınca hemen çıkar ve basılacak ayak yere yakın olmalıdır. Vuran ayak önce kendi adımını bitirir ve çimden iterek kalkar (`scene-push-off.js`); denge ayağı uzun bir adımla topun yanına iner (`scene-boot-step.js` bir adımın yolunu çizer). Temastan sonra vuran ayak çimin üstünden geçer ve koşu onu bastığında olduğu yere iner, geri çekilmez (`scene-footing.js`). Temas ertelenirse geride kalan denge ayağı yeniden adım atar.

Ayak hiçbir karede olmadığı yere konmaz. Bütün paylar son çizilen kareden devam eder: tuş bırakılınca iniş o anki yerden ve o andan başlar, süresi ayağın gerçek yolundan ve hızından çıkar. Karardan sonra geri çekilmiş bacak yalnız öbürü daha çabuk yetişecekse değişir. İlk kontrolde ayak topa bir önceki adımda uzanmaya başlar (`scene-touch-cue.js`); vücut kazanılan topa bir anda değil dönerek yönelir. Değerler `match-sim-strikes.json` ve `match-sim-strike-view.json` içindedir. Ölçüm: `npm run sim:strike-report`, sonuçlar [vuruş teması raporunda](strike-contact-report.md).

### Yere basan ayak

Motor oyuncunun yerini ve hızını söyler; ayaklar yalnız çizimdir. Kaydedilmiş koşu tek hızda ve dümdüz ileri gider, oyuncu ise fren yapar, yan koşar, döner. Bu yüzden her karede şu sırayla çizilir:

1. Adım ritmi gerçek hızdan bulunur (`newview/gait.js`); adım uzunluğu hız ÷ ritimdir. Hız motorda saniyede on kez basamak basamak değişir, çizim onu yumuşatarak izler.
2. Koşu, gidilen yöne ve bu uzunluğa uydurulur (`scene-stride-fit.js`). Kalçanın zıplaması azaltılır; koşarken kalça biraz alçalır, arkadaki ayak yerde daha uzun kalır.
3. Gövde ivmeye karşı yatar, dizler yükü alır (`scene-balance.js`): frende geriye, dönüşte içeri, kalkışta öne.
4. Yere basan ayak kalkana kadar yerinde kalır (`scene-footing.js`). Duruşa uymayan, bacağın yetişemediği veya ters dönen ayak sürünmez, kısa bir adım atar; iki ayaktan aynı anda yalnız biri bu yüzden kalkar. Basılan yer itiş yönünün tersine kayar: yön değiştirirken dış ayak dışarı, frende ayak öne basar.
5. Top, vuruş, müdahale ve beceri bir ayağı devralabilir (`scene-boot-claims.js`); işi bitince ayak bulunduğu yerden adımına devam eder.
6. Ayak ve diz titremez. Her ayağın bir yeri ve bir hızı vardır; sıradaki karede ikisinden devam eder ve hızını en çok bir bacağın yapabileceği kadar değiştirir (`scene-boot-pace.js`, diz için `scene-knee-pace.js`). Hedef sıçrarsa ayak onunla sıçramaz, hızlanıp peşinden gider. Hedef izlenebiliyorsa ayak tam hedeftedir: pozun tamamı süzgeçten geçip gecikmez. Ayak ancak çime inince basmış sayılır; inişin son santimlerini bastığı yerin üstünde süzülerek bitirir (`scene-plant.js`). Yetişemeyeceği yere basmaz, kalkar. Diz, kalça ile ayak arasındaki yerini de aynı kuralla değiştirir.

Kilit yalnız ayakta olunmayan pozlarda yoktur: kayarak müdahale, düşme, sendeleme, kaleci dalışı, röveşata, akrep. Bu pozlara oyuncu son çizilen duruşundan geçer, bir karede yere yatmaz. Oyuncu iki kare arasında başka yere taşınırsa (gol sonrası santra, duran top) ayaklar yeni yerde yeniden konur. Ağır çekim tekrar ekranın gösterdiği her kareyi saklar; aradaki karelerde de ayak yerinde kalır (`newview/replay-boots.js`). Vuruş ve gol anı iki kare arasına düşerse o an yalnız top için saklanır; oyuncular o an için çizilmemiştir ve acele etmeden aradan geçer. Ölçüm: `npm run sim:foot-report`, sonuçlar [ayak basma raporunda](foot-planting-report.md). Titreme: `npm run sim:twitch-report`, sonuçlar [titreme raporunda](steady-legs-report.md).

### Top sürerken ayak ve top

Motor, sürülen topu oyuncunun önündeki bir noktada tutar; yön değişince top o noktaya kendi kendine kayar. Oyun için bu yeterlidir, ama yakından bakınca top ayağın içinden geçer. Çizim bu yüzden kendi topunu yuvarlar (`scene-dribble-ball.js`). Motorun topu, joystick, hız, top kapma ve denge bundan etkilenmez; hiçbir şey motora geri yazılmaz. İki kariyer modu, rakip takım ve yapay zekâ oyuncuları aynı yoldan geçer.

1. **Top kendi başına yön değiştirmez.** Ayaktaki top düz yuvarlanır ve yavaşlar; yönü yalnız çizilen bir ayak ona gerçekten değdiği karede değişir.
2. **Dokunuşun planı.** `scene-carrier-path.js` oyuncunun az sonraki yolunu motorun kendi hareket kuralıyla önceden görür: ne istediğini (yön, hız, dönüş hızı) motor her karede söyler (`playerCourse`, `ball.course`). Böylece dönüşün, frenin ve çıkışın ortasında da nereye varacağı bilinir. `scene-touch-plan.js` sıradaki dokunuşu bulur: hangi ayak, ne zaman, topun neresine. Düz koşuda iki adımda bir ayağın üstüyle öne açar; dönüşte iç veya dışla çevirir; geri dönüş, sert fren ve durmada topa tabanıyla basıp çeker; gövdesi ters yöne bakıyorsa topukla geri gönderir. Rahat olmayan dokunuşu `scene-touch-reach.js` eler: ayak öbür ayağın tarafına geçmez, taban yalnız önünde veya yanında ve yakındaki topa basar, arkada kalan bacak ancak koşarken ve topu öne götürecekse dokunur. Topla dönüp çıkarken taban biraz daha uzağa uzanır; başlamış bir uzanış yarıda bırakılmaz. Öyle bir dokunuş yoksa öbür ayak ya da bir sonraki adım seçilir. Düz koşan oyuncu topu altına alana kadar beklemez. Top oyuncunun gövdesinden ve bastığı ayaktan geçmez, kısa olan yandan dolandırılır. Duran oyuncunun topu ayağının yanında bekler; oyuncu başka yöne çıkınca bu beklemez, dönüş topla başlar.
3. **Oyuncu topa döner, ayak topa gider.** `scene-body-heading.js` gövdeyi oyuncu yavaşladıkça yeni yöne çevirir; bacak dönüşü tek başına yapmaz. Topu arkasında kalan oyuncu, ayağı ona yetişecek kadar topa döner; koştuğu yön ve hız motorundur, değişmez. `scene-dribble-feet.js` ayağı topun dışına, gideceği yönün tersine koyar ve içini ya da dışını topa çevirir. Koşunun bastığı ayak topa giderse öbür ayak kalçanın altına küçük bir adım atar: ağırlık hep bir ayaktadır. Uzaktaki top için kalça alçalır ve yana kayar. Koşarken topa değen ayak orada yere basar ve adım sürer; adımın temposu bu ana ayarlanır (`scene-stride-timing.js`).
4. **Dokunmayan bacak dolanır.** `scene-ball-clearance.js` çizilen her bacağı topun dışında tutar: havadaki ayak topun etrafından veya üstünden geçer, yere basan ayak yerinde kalır ve top onun etrafından gider. Çalımda, kayarak müdahalede ve topu kapmaya gelen rakipte de geçerlidir. Bacağın biçimi `scene-leg-shape.js` içindedir. Vuruşun kendisi bunun dışındadır. Havadan, göğüsten veya dizden inen topun altında kalan bacak önceden çekilir; yine de değerse top ona sürtünüp geçer, ayak bir karede kaçmaz.
5. **Koşarken çalım.** `scene-running-moves.js` makasta ayağı topun üstünden ve çevresinden geçirir, gövdeyi aldatılan yana yatırır; şut çalımında bacağı şuta çeker; dönüşte oyuncuyu tam tur çevirir; gökkuşağında topu topukla kaldırır. Bu sırada ayak topa ancak motorun dokunduğu anda değer.
6. **Topun geri dönmesi** (`scene-ball-return.js`). Vuruş, uzun top ve çalım motorun topuyla çizilir; aradaki fark vuruş anına kadar erir. Motorda oyuncu topundan uzaklaşırsa top yolunu bükerek ona döner. Oyuncunun gitmek istediği yönün gerisinde kalan top daha çabuk toparlanır, hangi ayağın dokunacağı belli olunca yumuşar. Kendisinden kaçan sahipsiz topu kazanan oyuncu ayağını uzatıp durdurur. Koşarken parmak ucuna basan ayak da basmış sayılır; yoksa hızlanan oyuncu topa yarım saniyeden uzun dokunamazdı. Topa uzanıp vazgeçen rakipten sonra top, onu tutan oyuncuyla birlikte yuvarlanmayı sürdürür. Oyuncunun önüne açtığı top yalnız onun yolunda kaldığı sürece serbesttir; oyuncu yavaşlarsa ya da top fazla sert gitmişse çimden çabuk yavaşlar ama yön değiştirmez. Duran oyuncunun ayağındaki top orada duracak kadar yumuşak oynanır: yuvarlanıp giden top, birden depara kalkınca bir adım uzakta kalırdı. Sahibinin yanından koşarak geçtiği rakibin bacağı topu durdurmaz, top bacağın etrafından dolanır.

Ağır çekim çizilen topu ve bacakları kaydeder. Değerler `match-sim-dribble-view.json` içindedir. Ölçüm: `npm run sim:ball-report`, sonuçlar [top sürme raporunda](dribble-touch-report.md); dönüşte topun arkada kalması: `npm run sim:turn-report`, sonuçlar [topla dönüş raporunda](turn-with-ball-report.md).

### Bacağın eklemleri

Çizilen bacaklar bir insanın yapamayacağı poza girmez. Kalça, diz ve bileğin sınırları `match-sim-leg-joints.json` içindedir ve herkes için aynıdır: iki takım, kaleciler, çalımlar, ağır çekim, "İzle" ve transfer sahneleri.

1. **Çözücü** (`newview/leg-reach.js`, sınırlar `newview/leg-joints.js`). Bacak istenen noktaya bükülürken diz ayak ucunun yönüne bakar. Bilek yetmezse ayak döner, kalça yetmezse ayak daha yakına iner. Noktaya yetişmek için eklem zorlanmaz.
2. **Hazır pozlar.** Kaydedilmiş koşu ve hareketlerin bacakları da aynı süzgeçten geçer; insanın yapabildiği poza dokunulmaz.
3. **Yumuşak geçiş.** Çalım, kafa ve müdahale son karedeki pozdan başlar (`scene-action-entry.js`), havadaki ayağın bileği en çok belli bir hızla döner (`scene-ankle-pace.js`).

Ölçüm: `npm run sim:joint-report`, sonuçlar [eklem raporunda](leg-joints-report.md).

### Kariyer V2 topsuz konum alma

V1'deki akıllı saha yerleşiminin başarılı tarafları, kişiye sabit LEASH kutusu geri getirilmeden
V2'nin ortak hareketli takım zarfına taşınır. Kariyerin iki kontrol modu aynı topsuz planı kullanır.
Top kontrol altındayken pas verilmeden önce hücum oyuncularının hedefi ikinci-son savunmacı/top
çizgisine göre planlanır; pozisyon alma özelliği küçük zamanlama sapmasını belirler. Derin koşu hedefi
yakın üç koridorda rakip uzaklığı ve doğal mevki sapmasıyla değerlendirilir. Pas uçuşu başladığında
topun gerçek takip ve müdahale sistemi çalışmaya devam eder. Ofsayt kararı ve manuel giriş değişmez.
Laboratuvarın tarihî topsuz senaryosu ve eski referans maç kayıtları bu kariyer davranışını almaz.

### Rakibin taktik karakteri ve skor tepkisi

Yeni V2 kariyer maçında gerçek rakip kulübün karakteri başlangıç taktiklerine
aktarılır: önde baskı, derin savunma, kısa pas, direkt pas, cesur hücum veya
yüksek tempo. Rakip gerideyken 55. dakikada baskıyı, 70. dakikada riski artırır;
öndeyken 70. dakikada riski, 72. dakikada baskıyı azaltır. Skor eşitlenince
başlangıç karakterine döner. Kullanıcının taktiği değişmez. Karar yalnızca
değişen ayar için ortak motor komutuyla uygulanır; iki kontrol modu ve iki
görünüm aynı simülasyonu okur. V1 dosyaları değişmez.

### Doğal mevki ve fiziksel rol

V2 kariyer oyuncusu doğal mevki bilgisini ve etkilenebilir temel becerilerini
saklar. Oluşturulurken, maç içi diziliş değişiminde ve yedek girerken, V1'in
`positionPenalty` ve `balance.json` ağırlıkları gerçek motor rolüne uygulanır.
Hız, ivme, güç, dayanıklılık ve mevcut kondisyon değişmez; rol tekrar doğal
mevkiye geldiğinde beceri kaybı birikmez. Kaleci olmayan birinin zorunlu
kaleci rolünde normal kaleci varsayılanı yerine V1'deki 0,30 katsayısı uygulanır.
Kariyer oyuncu kaydı değiştirilmez. V1 kaynakları ve laboratuvar senaryoları korunur.

### Kariyer oyuncusunun yaş ve maç durumu

V2 kariyer oyuncusunun yaşa bağlı fiziksel farkı sınırlıdır. V1'in yaş
katsayıları hız/ivme, genç oyuncunun gücü, yaşlı kalecinin becerisi ve
kondisyon tüketimine uyarlanır. V2'nin mevcut kondisyon-hareket ilişkisi
korunur; tekrar bir fizik cezası verilmez. Teknik ve zihinsel icra
becerilerinde V1 kondisyon hassasiyetinin yarısı, oyuncunun moral, özgüven, motivasyon
ve baskısından türeyen en fazla ±%3,5 hazır olma etkisiyle birleşir.
Ham kariyer ve motor becerileri değişmez; pas, şut, ilk kontrol, savunma ve
kaleci kararında ortak etkin beceri okunur. Topsuz koşunun zamanlaması
pozisyon alma (%75) ve topsuz oyun (%25) ile değerlendirilir. Özel hareket
yetenek eşikleri, kontrol düzeni, animasyonlar ve top fiziği korunur.
Hoca konuşmasının geçici tepki etkisi korunur; maç içi moral de sınırlı
olarak güncellenir. Yeni kariyer maçı dışındaki mevcut senaryolar değişmez.

### Kariyer kale vuruşu çeşitliliği (V1 eşitliği)

Doğal saatli kariyerin otomatik kale vuruşlarında, kalecinin kısa/uzun kullanma talimatı ve takımın pas tarzı kısa, orta veya uzun kullanımın ağırlığını belirler. Seçim hazırlıkta bir kez çekilir ve mevcut `ball.restart.delivery` planında saklanır. Savunma (8–22 m), orta saha (23–38 m) ve hücum hattı (39–65 m) uygun hedefleri mevcut hareket sistemiyle alır; kısa ve orta yerden, uzun havadan çıkar. Pas hatası, rakip müdahalesi ve ilk kontrol ortak V2 fizik zincirinde kalır. Oyuncu modundaki kendi vuruşu otomatik planla zorlanmaz. Kalecinin açık oyunda elinden dağıtımı ve laboratuvar/işlevsel V1 referansları değişmez. Ayrıntı ve ölçümler: [v2-goal-kick-variety.md](v2-goal-kick-variety.md).

### Yedek oyuncunun bireysel talimatı

Kariyer oyuncu değişikliği isteği, mevcut `orderKey` dönüşümüyle yedeğin kendi etiketini gireceği rol için çözer. Motorun bekleyen oyuncu verisinde isteğe bağlı `instruction` taşınır; ilk futbol duruşunda yeni oyuncu oluşturulurken mevcut bireysel taktik anahtarına atanır. Çıkan oyuncunun talimatı kopyalanmaz. Talimatsız eski/normal komutun biçimi ve davranışı aynı kalır. Oyuncu ve Menajer aynı talimat mekanizmasını kullanır, manuel kontrol önceliği değişmez.

### Canlı yardımcı antrenör

V2 kariyer yansıtması, mevcut görünür kareyi ve yalnız tüketilmiş motor olaylarını beş maç dakikası aralığında değerlendirir. Uyarı koşulları `match-sim-career.json` içinde toplanır. Bek arkasındaki rakip için gerçek bek/hat geometrisi ve örtme kontrolü kullanılır; orta saha üstünlüğünde kaleciler, ihraç ve yerdeki oyuncular sayılmaz. Başarısız müdahale/gerçek top kazanma olayları, kondisyon, rakibin ortaları ve görünür istatistikler değerlendirilir. Notlar sadece kariyer durumundaki mevcut yardımcı antrenör alanlarına yazılır; motor adımı, RNG, taktik ve oyuncu kontrolü değişmez.

### Gerçekte oluşan maç istatistikleri ve anlatım

Doğal saatli V2 kariyerinde korner hakkı gerçek `restartPosition/corner` kararından (vuruşla ikinci kez sayılmaz), orta ve ofsayt kendi motor olaylarından türetilir. Topsuz koşu, takımın topu kontrol ettiği ya da arkadaşının pası uçuşta olduğu sırada uygun hücum rolündeki oyuncunun gerçek ileri hareketinde en az 5 m net ilerlemedir. Kesintisiz koşu bir kez sayılır; top sürüşü, duran top ve geri koşu sayılmaz. Yeni `offBallRun` gözlem olayı fizik veya karar üretmez ve 3D temas geçmişi bütçesinden yer kaplamaz.

Kilit pas gerçek başarılı pasın alıcısının yarattığı şuta verilen son pas bağlantısıdır; gol olması gerekmez, asist aynı kilit pası tekrar saydırmaz. İlerletici pas ayrı istatistiktir: gerçek tamamlanmış alıcı konumu hücum yönünde en az 21 m ilerlemiş olmalıdır. Bekleyen/başarısız pas sayılmaz. Maç istatistikleri, duraklatma menüsü ve maç özeti aynı görünür motor olaylarını kullanır. Yeni anlatım pas, orta, ofsayt, kurtarış, müdahale ve koşuyu gerçek eyleme göre çeşitlendirir; ifade seçimi RNG tüketmez. Tarihî referans motor kayıtlarının eski anlatım ve sonuçları korunur.

Baskı anlatımı, rakip topu kontrol ederken ona doğru gerçekten ilerleyen pres oyuncusundan (veya Oyuncu modunda basılı baskı komutundan) gelir. Top saklama, motorun baskı altında gerçekten seçtiği koruma hareketidir; boş top, yalnızca yakın durma ve kullanılmayan komutlar anlatılmaz. Aynı takım ve olay türü için tekrarlı anlatım sınırlandırılır. İki olay da yalnız anlatım içindir; topa temas ya da kamera tetikleyicisi olamaz.

### Faul ve kartların kariyer kaydı

V2 hakem olayında takım, avantajı veya duran topu alan taraftır. Kariyer olay günlüğü faulü ve kartı müdahaleyi yapan oyuncunun takımına yazar; top tarafı hakemin belirlediği takım olarak kalır. Kullanıcının oyuncusuna ilk ve ikinci sarı birer kez, doğrudan kırmızı ise sarı eklenmeden yazılır. Hakem kararı, avantaj, duran top, motor istatistikleri ve kayıt şeması değişmez.

### Güncel kariyer laboratuvarı

Tek kullanıcı laboratuvarı `/FootSteps/lab.html` güncel V2 kariyer girişini (`createCareerSimulation`) kullanır. Sabit tohumla türetilen sentetik Sarı ve Mavi kadrolar gerçek kariyer özelliklerine ve mevki profillerine çevrilir; gerçek kariyer kaydı okunmaz/yazılmaz. 3/5/7/10 dakika, doğal saat, kondisyon, duran toplar ve güncel fizik kuralları etkin. Sentetik kadroların yedeği yoktur; sakatlanan oyuncu ayrılır ve maç eksik oyuncuyla sürer. İzolasyon için iki takım da otonomdur; her takımın taktiği ayrı seçilir, rakip hoca otomasyonu deneyi karıştırmaz. Oyuncu modu manuel kumanda ve kariyer ekranları bu laboratuvarın kapsamı değildir.

Takım seçicisinde pres, mentalite, çizgi, tempo, pas stili, hücum yaklaşımı ve genişlik bağımsız canlı komutlardır. Radarın konum/rol/pas/temas/şut katmanları, gerçek maç dakikasıyla olay listesi, ortalama kondisyon ve mesafe/sprint ölçümü aynı motor durumundan gelir. Tohum, süre ve başlangıç dizilişi deneyi yeniden kurar. Tarihî 90 fizik dakikalık, tüketimsiz referans yalnızca eski otomatik testlerde `lab.html?mode=reference` ve mevcut sabit fikstürlerle korunur; ayrı kullanıcı ekranı değildir. Yeni testler güncel laboratuvarın aynı girdili gerçek kariyer motoruyla birebir durum ürettiğini, bağımsız taktikleri ve tamamlanan maçı doğrular. Bu çalışma maç motoru veya kayıt şemasını değiştirmez.

### V1 son karşılaştırmasından gelen kariyer davranışları

- **Mentalite:** yalnız güncel kariyer kurallarında Temkinli/Cesur, orta saha ve hücum çapalarını sırasıyla −1,25/+1,25 m değiştirir; savunma çizgisi ve kaleci ayrı kalır. Destek hedefi de aynı yönü izler. Yerleşim yine hedef/ivme/konum, rakip koridoru ve ofsayt sınırı üzerinden yürür. Otonom ve gerçekten güvenli pas seçeneklerinin sınırlı ilerleme ve rota güvenliği puanları farklılaşır; elle istenen pas, pas fiziği ve mevcut şut tercihi korunur.
- **Pres kondisyonu:** açık oyunda top rakipteyken pres ve pres koridoru koşusunun gerçekleşen metre/sprint maliyeti Düşük/Normal/Yüksek için 0,94/1/2,4; örtme/markaj hareketi 1/1/1,5. Sabit duruş, normal blok, kaleci, duran top, top bizdeyken hareket, mevcut tempo profili, temas ve temel saniye maliyeti ayrı kalır.
- **Kanatlar/Merkez:** yalnız gerçek açık oyun orta adayına otonom seçimde +6/−4 puan. Görünürlük, erişim ve güvenli rota koşulları önce uygulanır. Manuel ortalar, duran toplar, diğer havadan paslar ve top fiziği değişmez.
- **Topa sahip olma anlatımı:** doğru alıcısına atfedilen önemli başarılı ilk kontroller, gerçekten seken sahipsiz top ve en az bir dokunuşla 2,5 m kat etmiş tamamlanmış sürmeler görünür. Müdahale/interception için ikinci yanıltıcı kontrol satırı eklenmez; oyuncu ve takım tekrar aralığıyla sıradan temaslar ayıklanır. Sürme kaydı tamamlanana kadar beklenir; kayıt dönüşünde tekrar üretilmez. Ham motor olayları, RNG, fizik ve istatistikler değişmez. Taktik tavsiyesinin önceki olay penceresi de korunur.

Ayarlar `balance.json` ve `match-sim-career.json` içindedir. Tarihî referans maç davranışı ve V1 testleri korunmuştur. Tek güncel laboratuvarın çapa çizimi gerçek kariyer koşulu ve canlı top durumuyla hesaplanır.
