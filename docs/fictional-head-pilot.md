# Kurgusal yüz, yakın çekim pilotu

Yerelde `npm run dev` ile oyunu açtıktan sonra `/FootSteps/face-closeup-pilot.html` yolu kullanılır. Aynı FootSteps iskeleti ve forma iki tarafta da çalışır. Solda mevcut oyuncu, sağda Burak için aday kafa vardır. Bakış açısı kontrolüyle modelin açısı değişir. Oyun içi kamera, maç verisi ve fizik değişmez.

Kaynak: kullanıcı tarafından verilen `yuz-motoru-kucuk.zip` içindeki kafa, CC0 lisansı bu depoda saklanır. Bir kurgusal profil üretilip üçgenler ve renkler çevrimdışı oyuna uygun koordinatlarda kaydedildi. Prototip 8.430 kafa üçgeni, basit göz geometrileri ve mevcut iskeletin kafa kemiğini kullanıyor. Boyun geçişi ayrı 192 üçgenlik deridir; kafa ve boyun kemikleriyle birlikte hareket eder. Tarayıcı orijinal 160 bin üçgenli portre motorunu başlatmıyor; ikinci WebGL bağlamına gereksinim yok. Pilot özel Vite sayfasıdır; normal oyun paketine veya maç akışına eklenmez.
Adayı yeniden üretmek için Node 22 ile `node tools/face-pilot/bake-head.mjs /.../futbolcu-yuzleri` çalıştırılır. Üretici, arşivdeki modülü çevrimdışı kullanır; oyuna aktarmaz.

Saç ayrımı, göz çevresi ve çene-boyun geçişi yeniden işlendi; senaryoya bağlı yüz ifadeleri henüz yok.

## Oyuncu karşılaştırması

Her iki yanda aynı kurgusal kimlik, onaylanan kumaş, forma renkleri ve kemik seti kullanılır. Solda önceki model, sağda güncel kafa ve sürekli kol/bacak yüzeyleri bulunur. Omuz ve kol kesimi birbiri üzerine binen kürelere dayanmıyor. Yaka, bel kıvrımları ve mat kumaş gölgelendirmesi korunur. Pilot kadraj, bakış açısı ve mevcut oyun animasyonundan bir poz seçimine izin verir. Varlıklar üretim maç paketine eklenmez. Fiziksel iPhone Safari ve gerçek maç tekrarına entegrasyon ayrı doğrulanmalıdır.

## Stadyum pilotu

Yalnız yerel Vite geliştirme sunucusunda `/FootSteps/?stadium-model=candidate` Burak’ın (kurgusal kariyer oyuncusu, id 6) mesh ve malzemesini değiştirir. Diğer oyuncular, animasyon iskeleti, maç motoru ve kamera varsayılanları korunur. Özel deneme açıları `stadium-angle=tv` ile mevcut yayın kamerası ve `stadium-angle=portrait` ile gol sevinci sırasında göğüs üstü kadrajdır. Bu portre kadrajı canlı oyun kamerası değildir. Bu ayar ve yüz varlıkları üretim paketinden çıkarılır.

`node --experimental-vm-modules tests/smoke/stadium-player-pilot.mjs` tek bir kontrollü Burak şutunu gerçek motorla gol olarak kaydeder. Oyun aynı fizik karesinde durdurulur; yayın, mevcut sevinç ve deneme portre kameraları karşılaştırılır. Başlangıç konumu kontrol edildiği için kendiliğinden gelişen maç örneği değildir. Tarayıcı kanıtı fiziksel iPhone denemesinin yerine geçmez.

### Baş, boyun ve gerçek Yakın kamera

Boyun fit'i yaka tabanını değiştirmiyor. Önceki adayda kafa 2 cm aşağıdayken yeni fit, toplam 4,4 cm aşağı ve 2,7 cm öne alıyor; baş iskeletinin kendi pivotundan 0,112 radyan öne eğiliyor. Üst boyun kesitleri aynı fit'e kademeli olarak katılır. Kumaş gölgelendirmesi, renkler ve oyun animasyonu değişmez. Yalnız yerel aday karşılaştırmasında `stadium-model=before` önceki fit'i gösterir.

`node --experimental-vm-modules tests/smoke/stadium-neck-pilot.mjs` kontrollü Burak pozisyonunu gerçek kariyer arayüzünde durdurur ve mevcut **Yakın** kamera düğmesine basıp iki fit'i aynı fizik anında karşılaştırır. Ayrıca görsel bağlam için önceki özel portre kadrajını da ayrı alır. Fikstür'deki oyuncu konumu ve duruşu kontrollü; doğal gelişen maç olayı değildir.

### Gövde hacmi denemesi
Önceki yeni gövde daraldığı için stadyumda üçüncü aday, maçın mevcut Santra gövdesini temel alır. Gövde, kol, bacak, forma, numara ve kemik konumları korunur; yalnız eski kafa yüzeyleri yeni kurgusal kafayla değiştirilir. Ten renkleri ortak Phong malzemesi üzerinden aynı ışığı alır; boynun üst halkaları yeni çene ile uyumlanır. Önceden onaylanan kumaş örgüsü aynı hesapla mevcut forma üzerinde uygulanır. Aday yalnızca geliştirme ortamındaki `stadium-model=volume` seçeneğiyle açılır. Motor, kayıt veya yayın değişikliği yoktur.

Kafa-gövde oranı için `stadium-model=proportion` adayı: önceki hacimli modelle aynı gövde; kafanın genişliği %11,8, yüksekliği %9,7, derinliği %8 artırılır. Yaka sabit kalır, boyun üst halkaları genişletilir; gözler aynı dönüşümü kullanır. Eski hacimli aday karşılaştırma için korunur.

### Anatomik yüzey denemesi
`stadium-model=anatomy` boyun silindirini ve eski el yüzeylerini çıkarır. Kafa açıklığının 60 gerçek tepe noktası yeni boyun halkalarına bağlanır; normal ve kemik ağırlığı yaka bölgesine kadar yumuşak geçer. Eller, beş parmak için birleşik hacim alanından kapalı model olarak üretilir ve mevcut ön kol kemiklerine bağlanır. Üst kol, ön kol, diz, uyluk ve baldır çevrelerinde ölçülü üç boyutlu kontur değişikliği uygulanır. Mevcut gövde/forma temel hacmi, palet, numara, kumaş hesabı ve motor aynı kalır. Bu yalnızca geliştirme adayıdır; el ve kafa için maç mesafesine göre düşük ayrıntılı ağ ve tüm oyuncularla cihaz performansı henüz değerlendirilmemiştir.

Ense profili: yanal koşu görüntüsündeki baş-boyun çıkıntısı, alt kafanın arka hattında bir santimetrelik yükseklik adımında oluşan 8,3 mm yön değişimiyle doğrulandı. Yalnızca arka orta bölge, yakadan kafatasına yumuşak eğriye oturtuldu. Yüz, kulak, kafa yüksekliği, eller ve gövde değiştirilmedi.

### Boyun hacmi karşılaştırması
A, B ve C farklı üst boyun en/depth değerleriyle karşılaştırıldı. D, orta-üst dolgunluğu ve çene altı eğimini yakaya doğru genişleyen geçişle birleştirir; yaka altında kapalı taban oluşturur. Kafa ölçüleri, eller, gövde ve kumaş değişmez. D'nin kafa-boyun yüzeyi aynı iskelete bağlı ayrı bir çizim yüzeyi olarak kalır. Yakın ön görüntüde aydınlatmaya bağlı küçük koyu bir iz hâlâ gözlenmektedir; aynı pozun ışık almayan görünümünde yoktur. Adaylar yalnızca geliştirme ortamında ve `stadium-model=neck-a|neck-b|neck-c|neck-d` ile açılır.

### Boyun ekleminin bağımsızlaştırılması
`stadium-model=neck-rig` D adayının ölçülerini korur. Santra gövdesindeki tek baş-boyun eklemi yerine mevcut CC0 animasyon iskeletinin Neck (1,495 m) ve Head (1,595 m) bağlantılarını kullanır. Yeni boyun kemiği gövdeyi izler; başa kalan dönüş, kaydedilmiş bakış yönünü korur. Derinin ağırlıkları yaka, boyun ve kafa arasında kademelidir. Yerel sahada aynı hareket, aynı kamera ve ışıkta baş tabanı ile gövde eksenleri arasındaki açı yürüyüşte 1,1°→1,7°, üç koşu örneğinde 10,2°→3,2°, 7,4°→2,6° ve 7,7°→3,2° oldu. Bunlar kontrollü model hareketi ölçümleridir, tüm maç animasyonlarının doğrulaması değildir. Oyun motoru ve diğer oyuncular değişmedi.

### Kafa-boyun birleşiminin hizalanması
`stadium-model=neck-aligned` ayrı eklemli adayı temel alır. Kafatası ve gözler, ölçekleri korunarak yerel ileri eksende 2,2 cm taşınır; kafa eklemi de aynı miktarda öne gelir. Boyun geçişi 1,478–1,565 m arasında yumuşakça bu konuma bağlanır, yaka tabanı sabit kalır. Yüzey normalleri bu dönüşümle birlikte düzeltilir. Bacaklar, eller, giysi ve oyun fiziği değişmez. Yalnız geliştirme ortamında Burak için denenebilir.

### Daha doğal alt boyun yüzeyi
`stadium-model=neck-soft` ileri alınmış başı, eski forma yakasını ve kafa ölçülerini korur. Görünür alt boyundaki sert genişleme üç yerine altı kesitle kademeli hale getirilir. Alt hacim yaka çizgisinin altında korunur. Önceki yaka halkasını kaldıran deneme görsel olarak reddedildi; bu adayda forma değiştirilmez.

### Saç çizgisi altındaki ense düzeltmesi
Kullanıcının son yakın çekimde işaretlediği çıkıntı yaka değil, saç çizgisinin hemen altındaki arka baş yüzeyidir. Aynı koşu karesindeki gerçek ağ tepe noktalarının ekrana izdüşümü, çıkıntının yaklaşık 1,63–1,66 m bind yüksekliğinde olduğunu gösterdi. `stadium-model=neck-nape` yalnızca bu arka yüzeyi kademeli olarak en çok 16 mm içeri alır. Saçın üstü, yüz, kulak, yaka ve alt boyun sabit kalır. Çevredeki geçiş sıfır eğimle sonlanır ve ağ normalleri yeniden hesaplanır.

### Boyun ve yüz ışık geçişi

Yüz ağı boyun halkalarından önce normal verisi taşıyordu. Yeni boyun noktaları eklendiğinde mevcut normal dizisi yeniden boyutlanmadığı için 4.246 normal, 4.607 konumu karşılıyordu. Birleştirmede gözlerin normal verileri boyuna kayarak açık renkli bant ve koyu iz oluşturuyordu. Boyun yüzeyi tamamlandıktan sonra normal dizisi yeniden oluşturuluyor. Geometri, ten pigmenti, kemik ağırlıkları, ense profili ve forma korunuyor. Gerçek yüz ağıyla yapılan regresyon testi bu eksik normal dizisini doğrudan yakalıyor.

### Ön boyun ekseni

Dik duruşta ve koşuda üst boynun ön hattı, çene altındaki doğal geçişe göre fazla öndeydi. Üç kontrollü aday karşılaştırıldı: 10 mm ön yüz geri çekilmesi, 18 mm geri çekilmesi ve ikincisine ek 8 mm kafa ilerletilmesi. `neck-axis-b` kafa merkezini değiştirmeden üst boynun ön yüzünü en çok 18 mm geriye alır; lateral genişliği, arka hattı ve yaka tabanını sabit tutar. Etki aşağı doğru kademeli sıfırlanır. Önceki ense biçimi ve normal dizisi düzeltmesi korunur.

### Yakın çekimde yüz ışığı

Işıksız malzeme karşılaştırmasında yüzdeki kararmanın ağırlıklı olarak sahne aydınlatmasından kaynaklandığı görüldü: yeşil zemin yansıması özellikle gölgeli çene ve yanak üzerinde koyu yeşilimsi ton oluşturuyordu. `neck-face-light` adayında yalnız yüz-boyun malzemesindeki dolaylı ışık yumuşak ve nötr hale getirildi. Doğrudan güneş ışığı, forma, stadyum ışıkları, kafa-boyun geometrisi ve ten pigmentleri korunur; koyu saç/göz bölgeleri filtrelenir. Aynı pozdaki farklı aydınlatma seçenekleri karşılaştırıldı, gölgeyi düzleştiren taban sınırlaması yerine ölçülü dolgu tercih edildi.

### Alından çeneye uzanan koyu pigment

Kaş maskesinde yatay ve dikey sınırların dışında kalan iki negatif değer çarpılınca pozitif sonuç oluşuyordu. Bu nedenle kaş bölgesi dışındaki yüz noktalarına da saç rengi uygulanıyordu. İki maske çarpılmadan önce ayrı ayrı 0–1 aralığına sınırlandı. Kaynak CC0 kafa aynı ayarlarla yeniden üretildi; yalnızca 428 tepe noktasının pigmenti değişti. Konumlar, üçgen indisleri, göz yerleri, saç ve tenin temel paleti birebir aynı. Alın ve burun bölgesindeki pigment kontrolü eski veride başarısız, yeni veride başarılı.

### Omuz kaplaması ve kafa-boyun hacmi

İki ayrı omuz kabuğu mevcut kol kılıfı ve göğüs ağının üzerine taşıyordu. `neck-shoulder-shell` yalnızca bu iki kabuğun üçgenlerini kaldırır; gövdenin, kolun, formanın koordinatları ve kemik ağırlıkları değişmez. Tüm gövde tipleri için regresyon testi bunu doğrular. Eski kafa ve yeni kafa ölçümlerinde kulaklar dahil genişlik 0,221 m ve 0,243 m; omuz bağ duruşu genişliği yaklaşık 0,626 m. Görsel oran için `neck-shoulder-ratio` sadece kafa genişliğini %4, `neck-shoulder-volume` ise kafa eksenlerini ve üst boyun kesitlerini %4,5 artırır. Alt yaka tabanı ve vuruş/animasyon iskeleti korunur. Bunlar geliştirme adayları; önceki onaylı model ayrı kayıtta durur.

Kullanıcı %4,5 adayının yerine %3 artış istedi. `neck-volume-three` aynı omuz düzeltmesiyle kafa genişliği, yüksekliği, derinliği ve üst boyun kesitlerinde %3 artış uygular; yaka tabanı ve asıl animasyon iskeleti değişmez. %4,5 aday karşılaştırma için korunur.

## Kadro modeli adayı

Kullanıcı kafa ve üst boyun için %4,5 hacimsel ölçü artışını seçti; %3 ve diğer
oranlar yalnızca geliştirme karşılaştırmasıdır. Onaylı Burak verisi değişmedi.
23 ek kurgusal yüz çevrimdışı hazırlanır, 24 yüzlük bankadan isim ve kimlik ile
deterministik seçim yapılır; forma numarası, mevki ve kamera seçimi kimliği değiştirmez.
Kamera yakınken ayrıntılı beş parmaklı el ve yüz, yayın mesafesinde hafif el ve yüz geometrisi
kullanılır. Yüz ve ten rengi aynı kalır. Kalecinin orijinal eldiven, temas ve
animasyon iskeleti değiştirilmez. Maç ve gerçek kayıt arşivi aynı yüz bankasını kullanır.
Yayın onayı olmadan ana dal ve canlı sürüm değiştirilmeyecektir.

Yüz bankası: `node tools/face-pilot/bake-head.mjs /.../futbolcu-yuzleri --roster`.
23 aday aynı kafa topolojisini paylaşır; ortak indis dizisi sayesinde banka
yaklaşık 1,2 MB'tır. Kafa geometrisinde yakın çizim birebir, uzak çizimde 18 mm
hücre birleştirmesi uygulanır. 22 kişilik gerçek gol sahnesinde yakın kameradaki
oyuncu üçgenleri 230.662'den 162.668'e, yayın açısında 123.018'e düştü
(eski model 99.352). Sayılar sadece oyuncu geometrisidir; cihaz FPS ölçümü değildir.

Üretim derlemesi, GitHub Pages taban yolu ile Chromium'da 844×390 görünümde
açıldı. 22 oyuncu ve yüz bankası yüklendi; duraklatılmış gerçek kariyer maçında
Oyuncu ve Menajer geçişleri konsol hatası olmadan tamamlandı. İlk eşzamanlı koşu
yükleme sırasında zaman aşımına uğradı; sonraki doğrulama başarılı oldu.
Fiziksel iPhone Safari performansı, uzun süreli maç ve arşivdeki tüm hareketlerin
görsel doğrulaması henüz yapılmadı.

Doğrulama: Node 22.24.0 ile 1.275 hızlı senaryo testi geçti, mevcut bir kayıt
fikstürü atlandı. Lint ve derleme başarılı. Beş ayrı motor performans testinin
üçü geçti; iki adet 2 saniyelik sınır hem değişikliksiz 0.32.1 tabanında hem de
adayda aynı makinede aşıldı. Motor, eşikler ve referanslar değişmedi; bu nedenle
genel performans kapısı geçmiş sayılmadı. Canlıya alma yapılmadı.

### Kadro yüzlerinde genişlik sınırı

Gol sevinci yakın çekiminde iki üretilmiş yüzün, onaylı Burak yüzünden
%12–15 daha geniş olduğu görüldü. Yüz varyantının üst kafa genişliği referansın
%103'ünü aşıyorsa yalnız yatay ölçü düzeltilir; diğer 22 yüz, kafa yüksekliği,
derinliği, boyun halkaları, gövde ve forma korunur. Gözler aynı dönüşümü izler.
Yakın ve uzak geometri aynı düzeltilmiş şekilden türetilir. Bu görsel düzeltme
maç motoruna veya oyuncunun özelliklerine etki etmez.

Genişlik düzeltmesi sonrası Node 22.24.0 ile 1.276 işlevsel test geçti (bir mevcut
kayıt testi atlandı). Ayrı motor performans aşamasında önceki tabanla aynı iki
zaman bütçesi aşıldı; motor kodu ve eşikleri değişmedi. Gerçek gol fikstürü 9.
tikte 22 oyuncuyla yüklendi; tam sayfa ekran görüntüsü bulut Chromium'da zaman
aşımına uğradı. Kontrollü 360° yakın model karşılaştırması konsol hatasız tamamlandı.

Tek başına yapılan son Chromium koşusunda aynı gol sahnesi ve 22 oyuncu konsol
hatası olmadan görüntülendi; önceki eşzamanlı ekran görüntüsü zaman aşımı tekrarlanmadı.

### Uzak yüz yüzeyinin bütünlüğü

0.35.0'da yayın mesafesindeki 18 mm uzamsal birleştirme, aynı hücreye düşen
ancak komşu olmayan yüzeyleri de birleştiriyordu. 24 kafa yüzeyinin tamamında
86–147 ikiden fazla üçgene ait kenar ve 37–79 yinelenen üçgen ölçüldü; yakın
modellerde bu iki değer sıfırdı. Artık yalnız gerçek komşu kenarlar daraltılır;
komşuluk ve üçgen yönü korunur, alt boyun ve yakın model değişmez. Aynı 24
kafada hatalı kenar ve yinelenen üçgen sayısı sıfırdır. Uzak geometri hâlâ
hafiftir; yeni test her kenarın karşılıklı yönlü tam iki üçgeni olduğunu denetler.
Bu bir sunum düzeltmesidir; oyun motoru ve yüz bankası değişmez.
