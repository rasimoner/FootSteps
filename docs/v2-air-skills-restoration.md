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
