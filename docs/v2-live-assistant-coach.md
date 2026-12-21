# V2 canlı yardımcı antrenör (V1 eşitliği, madde 7)

Temel 0.30.0 (f28a6a8). V2'nin gerçek görünür maç kareleri ve tüketilmiş motor olayları kullanılır. Tarama beş maç dakikasında bir; aynı uyarı aralığı en az 12 maç dakikasıdır. Duran top, santra, duraklama, devre veya maç atlama sırasında yeni uyarı gösterilmez. Sağ/sol bek arkasındaki rakip ve örtme, merkezde sayısal üstünlük, verimsiz yüksek pres ve kondisyon, ortalar, xG, şut, topa sahip olma, açık hatlar ve rakip savunmanın arkası izlenir. V2'de pres olay adı yerine gerçek müdahale/başarılı top kesme kayıtları kullanılır. Yalnız görünür rakip ortaları sayılır; sonraki olaylar bilinmeden değerlendirme yapılır.

Uyarı mevcut yardımcı antrenör panelinde gösterilir; tam ekran 3D'de gol/şut/önemli olay başlığını ezmeden kısa sürelik bilgi olarak çıkar. Otomatik taktik değiştirme, duraklatma veya motor müdahalesi yok. Mevcut V1 notu, taktik öneri düğmeleri ve devre arası önerisi korunur. Daha önce kullanılan `assistantNote` ve `assistantCooldown` haritası yeniden kullanılır; yeni kayıt şeması gerekmiyor.

## Doğrulama

- İlk testte 10/11 yeni kontrol başarısızdı; 15 yeni kontrol ve ilgili kariyer/taktik/diziliş testlerinden toplam 53 hedefli test geçti. 2D/3D Menajer, 3D Oyuncu, iki yön, örtülü koridor, ihraç edilmiş oyuncu, bekleyen olay, pres, kayıt dönüşü, duruş ve notun süresi doğrulandı.
- İlk hızlı testte tarihî V1 HTML referansının not işaretlemesi değişmişti; V1 işaretlemesi aynen korundu, karakterizasyon yeniden geçti. Altın dosyalar değiştirilmedi.
- Gerçek 6 kariyer maçında önceki aday 0 canlı not, yeni aday 19 not üretti. Aynı seed/kadro/oyuncu değişikliği politikasıyla 6/6 maçın olayları, istatistikleri, top/oyuncu durumu, RNG ve skor özeti aynı hash değerini verdi. [Ham karşılaştırma](measurements/v2-live-assistant-coach.json).
- Son Node 22 koşusu 1.055 hızlı test başarılı, bir mevcut gerçek telefon kaydı fikstürü eksikliği nedeniyle atlandı; 5/5 performans, lint ve build başarılı. Gerçek kariyer yıldız arşivi salt 73 tick 1125'te üretildi. Fiziksel iPhone Safari doğrulaması yapılmadı. Tarayıcı CI kontrolleri PR ile çalışır.
