# V2 gökkuşağı ve sektirme: doğrulanan hareketler

R16/R18'in eski reddedilen adayları alınmadı. Serbest topa sonraki gerçek
ayağın erişmesi, genel topla yeniden buluşma yerine ayrı temas olarak
çözüldü. Kök/oyuncu konumu, topun konumu ve yerçekimi zorla değiştirilmez.
Rakibin daha erken veya eşzamanlı fiziksel teması önceliklidir. Kaçırılan
özel temas hareketi sonlandırır; tamamlanmamış hareket başarı diye yazılmaz.

| Ölçüm (her iki hücum yönü) | Gökkuşağı | Sektirme |
|---|---:|---:|
| Gerçek temas zamanı (s) | 0,10 / 0,40 / 0,70 | 0,10 / 0,60 |
| Son temas yüksekliği (m) | 0,369 | 0,674 |
| Son temas, oyuncuya göre ileri mesafe (m) | −0,360 | +0,482 |
| Topun tepe noktası (m) | 3,789 | 3,030 |
| İlk savunmacının bulunduğu düzlemde sürekli fizik yüksekliği (m) | 2,622 | 2,180 |
| Rig'deki en büyük gerçek krampon-top merkezi farkı (m) | 0,096 | 0,110 |

Sektirmenin ilk denemesinde 0,70 s'deki ikinci dokunuşun uçuşu savunmacı
tarafından kesildi. İkinci ayar 0,60 s'deki erişilebilir düşen topla daha
yüksek havalandırma sağladı. Savunmacının gerçek temasta kazanması
korundu. Gökkuşağında ilk deneme fiziksel kabul koşullarını sağladı.
Önceki referanslar ve eşikler değiştirilmedi.

Kariyer Oyuncu modunda E + X (üst analog yönü), mobil Koşu yukarı hareketi
gökkuşağını ister. Menajer modunda ve otonom oyuncularda mevcut yetenek
uygunluğu korunur; uygun fiziksel açıda gökkuşağı veya sektirme, diğer
durumda sombrero seçilebilir. Sektirme için yeni kullanıcı tuşu eklenmedi.
Eski referans saatinin otonom sombrero seçimi değişmedi. Hareket yalnız
ayağın kontrollü topa ulaşabildiği yavaş başlangıçta kabul edilir; her
koşulda başarılması amaçlanmaz.

Testler gerçek çekirdek adımlarını ve Three.js oyuncu rig'ini iki yönde
ölçer, rakip müdahalesini ve kaçırılan teması zorlar, kariyer kontrol
girişini iki modda kullanır, hareket ortası checkpoint ile devamı
karşılaştırır. Fiziksel iPhone Safari'de ve çalışan WebGL tarayıcı smoke
testinde doğrulanmamıştır; tarayıcı için beklenti testi güncellenmiştir.

## Görsel inceleme (ikinci aday)

Fiziksel temas ölçümleri yeterli olsa bile ilk adayda oyuncu tabanı topun
üzerine koymuyor, gövde yeterince eğilmiyor ve vuruştan sonraki karede
ayak birden yere dönüyordu. Bu nedenle iki hareket özellikle ilk
dokunuştan sonra birbirine benziyordu.

Yalnız sunum düzeltildi. Gökkuşağında tabanın topun üstündeki geri çekişi,
alttan kaldıran ayağın devam hareketi, o ayağın yeniden destek oluşu,
diğer topuğun arkadan yukarı vurması ve yere yumuşak dönüş ayrı pozlardır.
Sektirmede aynı ayak iki bağımsız yukarı dokunuş yapar; arada yere iner,
ikinci dokunuşun ardından yükselmeye devam eder. İki hareketin gövde
eğimi, ağırlık aktarımı, kol dengesi ve baş yönü farklı zaman eğrilerinden
gelir. Dünya kökü, gerçek temas zamanları ve topun fiziksel uçuşu aynı.

İki yön için dört yeni animasyon testi ilk adayda başarısız olup bu
adayda geçti. Doğrulama motorun kendi kaydını 20 kare/s örnekler ve gerçek
oyuncu kemiklerini ölçer; yalnız hareket etiketini kontrol etmez.
SwiftShader yazılımsal WebGL 2 çizimi ile yan kamera üzerinden normal
hızda aynı gerçek pozisyonun öncesi ve sonrası değerlendirildi.
iPhone Safari fiziksel cihaz testi yine gereklidir.

## Rakibi gerçekten geçme (üçüncü aday)

Önceki gerçek kariyer kayıtlarında gökkuşağı vuruşu 0,70 s'de yapılıyor,
ancak rakip topun önünde kalabiliyordu. Sektirmenin ikinci vuruşu 0,60 s'de
olmasına rağmen rakip 0,718 s'de göğüsle kesiyordu. Bu, animasyondan bağımsız
bir oyun sorunu olarak yeniden üretildi.

Son fiziksel vuruş sonrası top artık diğer oyuncular için de serbest
uçuş olarak ele alınıyor. Rakipler mevcut tepki süresi ve normal serbest
top kestirme kararlarını kullanır; topa temas hakları bekletilmez. Çalımcı
niyetini bildiğinden iniş noktasına topsuz sprintle koşar, gerçek kontrol
sağlanınca özel harekete ait bekleme biter. Menajer modu, uygun isimli
hava hareketini oyuncu hareket etmeden seçerek hazırlığı başlatır.

Gökkuşağında ileri uçuş artırıldı ve hafif açık tarafa yöneltildi.
Sektirmede ikinci ayak teması 0,50 s'deki gerçek düşüşe alındı; daha
çapraz çıkış, yakındaki rakip için biraz daha dik ve yavaş bir havalandırma
kullanır. Krampon animasyonu gerçek ikinci temas zamanına uyarlandı.
Başarılı hareket otomatik olarak rakibi geçmiş sayılmaz: isimli skill
olayı yalnız vuruşu bildirir, gerçek yeniden kontrol ve beat olayları
normal motor kurallarıyla ayrı gözlenir. Rakip hâlâ kesebilir, faul yapabilir
veya topu sonra geri kazanabilir.

Yeni açık alan kariyer senaryolarında gerçek sağ stoper normal müdahale
süresiyle sahadadır; kondisyon/iş yükü etkin, diğer oyuncular yerlerinde
ve faal. İki yön ve iki kontrol modu için sekiz test, rakibin o anki
konumunu havada aşmayı, aynı oyuncunun rakibin ilerisinde topu kontrol
etmesini ve topun yere inmesini ölçer. İki ek test aynı akışı gerçek
duraklatılmış kariyer kaydından açar. Sektirme için yeni kullanıcı tuşu
eklenmedi; Oyuncu modu motor komutu yoluyla ve Menajer modu otonom
seçim yoluyla test edildi.

## Neymar tipi iki bilekli gökkuşağı

PR52'de topun fiziksel olarak rakibi geçtiği kabul düzeltmesi aynen
korundu; fakat önce bir ayağın topu havalandırıp tekrar yere dönmesi,
sonra öteki topuğun ayrı vuruşu kullanıcıya yanlış ayak tekniği gibi
görünüyordu. [TNT Sports'un Santos–Corinthians klibi](https://www.tntsports.co.uk/football/neymar-magic-santos-stars-outrageous-rainbow-flick-against-corinthians_vid2321532/video.shtml)
ve [Neymar'ın iki bacağı birlikte arkaya kaldırdığı varyasyonu açıklayan
kaynak](https://www.planetfootball.com/lists-and-rankings/origin-skill-moves-originals-maradona-cruyff-neymar)
referans alındı. Video oynatıcı ve ham video/GIF bağlantıları çalışma
ortamında açılamadığından harici görüntüyü kare kare izlediğimiz iddia
edilmez.

Yeni sunumda taban topu iki bileğin arasına toplar, arka ayağın ucu ile
diğer ayağın topuğu topun zıt yüzlerinde birlikte yükselir. Oyuncu
öne eğilir ve iki ayağı kısa bir sıçramayla savurur, top ayrıldıktan
sonra ayaklar farklı anlarda yere basıp koşuya döner. Her iki hücum
yönünde gerçek topun iki ayağın arasında kaldığı ve her ikisinin de
havalandığı rig ölçümleriyle doğrulanır. Önceki animasyonda bu testler
başarısızdır. Topun gerçek üç temas zamanı, uçuşu, rakibi geçme
kararı, oyuncunun saha kökü ve diğer hareketlerin fiziği değişmez.
