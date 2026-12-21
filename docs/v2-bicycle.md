# V2 röveşata adayı (R7)

Eski R7 raporlarındaki 0,934 m krampon–top boşluğu, geriye dönen modelin kökü ile V2'nin gerçek konumu arasındaki uyuşmazlıktan kaynaklanıyordu. Bu aday eski animasyonun kök hareketlerini taşımadı.

- İki modda aynı V2 fizik ve temas yolu kullanılır. Düşen ortanın gerçek uçuşu, hedef oyuncunun becerisi, kaleye ters yönü, mesafe, hız, savunmacı baskısı ve erişilebilir temas penceresi, kalkışın mümkün olup olmadığını belirler. Rakip araya girebilir. Joystick/komut ile yönetilen oyuncuya otomatik kalkış dayatılmaz.
- Gerçek temasta normal şut değerlendirmesi ve kesirli fizik zamanı kullanılır; başarılı sonuç veya gol garanti edilmez. Kafa, vole ve kalecinin normal yolları korunur.
- `bicyclePreparation` mevcut olay dizisine tahminî temas zamanı ve noktası ekler. Gerçek temas normal `aerialContact` ve `shot` olaylarıyla gelir; saklama şeması değişmedi. Karşılaşma kaydı gerçek simülasyon ve RNG ile devam eder.
- 3D hareket, kemik-yerel kalça dönüşü, makas, yükselen krampon, gerçek temas ve yere düşüp kalkma evrelerinden oluşur. Kökün yatay koordinatları ve fizik topu değiştirilmez. Gerçek temas anında iki yönde krampon–top merkezi uzaklığı 0,110 m, top yarıçapına eşittir.
- Ölçümler özel, gerçek motorla yürüyen ortadan elde edilmiştir; doğal maçlardaki sıklık için bir iddia değildir. Three.js sahnesinde iskelet matrisleri ve gerçek kariyer girişi doğrulandı; fiziksel Safari ve gerçek GPU/WebGL görüntüsü henüz doğrulanmadı.

Eski başarısız denemelerin tarihî raporları değiştirilmedi.
