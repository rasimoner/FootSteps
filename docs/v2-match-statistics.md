# V2 gerçek maç istatistikleri ve anlatımı (V1 eşitliği, madde 8)

Temel 0.30.0 (f28a6a8). Yeni doğal kariyer olaylarından korner hakkı, orta, ofsayt, gerçek topsuz koşu, kilit pas ve ilerletici pas hesaplanır. Eski geçici duruş sayacı geriye dönük uyumluluk için iç veri olarak korunur, yeni kariyer ekranında korner yerine gösterilmez. 18 satır aynı kaynaktan tam istatistik ve duraklatma tablosuna verilir. Oyuncu istatistikleri gerçek koşu ve pas verisini kullanır. Gözlem, top fiziğini, kararları, RNG'yi ve 3D temas/animasyon bütçesini değiştirmez. Yeni anlatım eylem çeşidi ve doğru oyuncuya göre deterministiktir; orta pası iki kez anlatılmaz. Eski V1 ve V7.15 referans kariyerinin anlatımı aynen korunur. 13 → 14 göçü kayıt ortası koşu gözlemi için açıkça tanımlıdır.

## Doğrulama

- 10 yeni hedefli test: her iki takım/taraf korner hakkı, orta/ofsayt/kaleci dağıtımı, kilit pasın şut ile kazanılması ve golde tekrarlanmaması, ilerletici pas, başarısız pas, gerçek topsuz koşu ve checkpoint devamı, eski aktif kayıt korner toplamı, doğru müdahale oyuncusu, 3D gözlem olaylarının temas geçmişine etkisizliği. İlk 6 test önceki sürümde başarısızdı.
- 12 eşleştirilmiş yedi dakikalık gerçek kariyer maçı (24 koşu), her üç fizik saniyesinde skor, RNG, pozisyonlar, hızlar, yön/rol/yürüyüş, kondisyon, top durumu ve motor takım istatistiklerinin özeti alındı. 12/12 maçın tüm örnekleri aynı hash değerini verdi. [Ham ölçüm](measurements/v2-match-statistics.json).

| Ölçüm | Eski kariyer tablosu | Aday |
|---|---:|---:|
| Korner | 0 | 17 |
| Orta | görünmüyordu | 23 |
| Ofsayt | görünmüyordu | 14 |
| Topsuz koşu | 0 | 1126 |
| Kilit pas | takım tablosunda yoktu | 40 |
| İlerletici pas | ayrı ölçüm yoktu | 39 |

Gerçek korner/orta/ofsayt sayıları motor olayları ile birebir eşleşti. Kayıt bütçesi testi de geçti. V1 dosyaları ve altın referanslar korunur. Diğer bağımsız şema 14 adaylarıyla birleştirilirken tek 13 → 14 göçü oluşturulmalıdır.
- Son Node 22 koşusu 1.050 hızlı test başarılı, bir mevcut gerçek telefon kaydı örneği yokluğu nedeniyle atlandı; 5/5 performans testi, lint ve build başarılı. V7.15.0 gerçek kayıt eski skor, RNG, oyuncu verileri ve olay SHA-256 özetiyle birebir geçti. İlk genel koşuda bu tarihi anlatım farkı tespit edilmiş, yeni anlatım doğal kariyere sınırlandırılarak düzeltildi. Gerçek yıldız arşivi salt 73 tick 1125'te üretildi. Fiziksel iPhone Safari denenmedi; 18 satır ve iki istatistik ekranı eşitliği mevcut tarayıcı CI tarafından denetlenir.
