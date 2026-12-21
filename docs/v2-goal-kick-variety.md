# V2 kale vuruşları çeşitliliği (V1 eşitliği, madde 5)

Temel 0.30.0 (f28a6a8). V1'in ağırlıkları korunarak doğal saatli kariyerin otomatik kale vuruşlarına bağlandı: dengeli kısa/orta/uzun %46/%33/%21; kısa kaleci talimatı %78/%17/%5; uzun talimat %12/%23/%65. Kısa/direkt pas tarzı V1'deki gibi dağılımı değiştirir. Seçim seed'li motor RNG'sinden hazırlanır, mevcut `delivery` planı bir kez saklanır. Alıcı savunma, orta saha veya hücum hattından seçilir, mevcut hareket sınırlarıyla 8–22, 23–38 veya 39–65 m'lik hedefe yerleşir. Kısa/orta yerden, uzun havadan çıkar. Yeni bir fizik veya otomatik isabet kuralı yoktur. Elle vuruş komutu, kalecinin açık oyun dağıtımı, eski motor dosyaları ve kayıt şeması korunur. Önceden kaydedilmiş kısa hazırlık devam eder.

## Doğrulama

- Yeni 9 test ve mevcut 12 duran top testi: gerçek kale çizgisi çıkışı, her iki takım ve yön, üç mesafe/hava türü, kaleci talimatı, pas tarzı, Oyuncu modunda nişan/güç, mod geçişi, alıcının ihracı, aktif duran top kaydı.
- Node 22: 1.049 hızlı test başarılı, bir mevcut telefon kaydı fikstürü yokluğu nedeniyle atlandı; 5/5 performans testi geçti. Lint ve build başarılı. Gerçek kariyer arşivi salt 73 ile tick 1125'te üretildi. Fiziksel iPhone Safari doğrulaması yapılmadı.
- 136 eşleştirilmiş gerçek yedi dakikalık kariyer maçı (272 motor koşusu), iki bağımsız 68 maç grubu. Aynı kadro ve seed, aynı sakatlıkta yedek seçimi politikası. [Ham ölçümler](measurements/v2-goal-kick-variety.json).

| Ölçüm | 0.30.0 | Aday |
|---|---:|---:|
| Gol (ilk 68 çift) | 102 | 89 |
| Gol (bağımsız 68 çift) | 86 | 85 |
| Toplam gol | 188 | 174 |
| Gol/maç | 1,38 | 1,28 |
| Şut | 1305 | 1277 |
| Pas | 8553 | 8587 |
| Golsüz maç | 32 | 38 |
| Kısa / orta / uzun kale vuruşu | 85 / 0 / 0 | 47 / 29 / 14 |

İlk örnekte gol sayısı düşerken bağımsız örnekte hemen hemen aynı kaldı. Birleşik fark %7,4 (eşleştirilmiş ortalama -0,103 gol; yaklaşık %95 aralık -0,239 ile 0,033). Genel maç dengesinin aynı olduğu iddia edilmez. Açık oyun fiziği ve test eşikleri değiştirilmedi, eski altın kayıtlar güncellenmedi. Diğer bağımsız PR'larla birleşimde aynı maç dengesi tekrar ölçülmelidir.
