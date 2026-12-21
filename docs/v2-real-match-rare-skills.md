# Gerçek maç özel hareket incelemesi — 21 Aralık 2026

Kullanıcının önceki aday (#51) için geri bildirimi: gökkuşağı ve sektirme rakibi aşmalı; Bergkamp sonrasında rakip geride kalmalı; röveşata gerçek maçta görünmüyordu. Flair ve Higuita onaylandı ve korunuyor.

## Gerçek maçta yeniden üretim

Önceki özel testin oyun dosyaları #51 kaynak ağacının build'inden geliyordu. Ancak motor ve gerçek sunum farklıydı:

- Eski sektirme son dokunuşu 0,60 saniyede, rakibin göğüsle kesmesi 0,718 saniyedeydi.
- Eski Bergkamp'ta topu geri alırken savunmacı bir yönde 1,55 m, diğerinde yalnız 0,46 m gerideydi.
- Röveşata gerçek maçta motor olayı 0,394 saniyede oluşuyordu. Normal saha karelerinin gol sevinci yöneticisine ait olduğunu belirten bayrak yanlışlıkla özel hareketi devre dışı bırakıyordu. Yalıtılmış render testi bu bayrağı kullanmadığından hatayı kaçırdı.

## Yeni kontrollü gerçek kariyer sonuçları

Kariyerin kaydedilip yeniden açıldığı altı pozisyon, kondisyon/iş yükü açık gerçek V2 maç motorunda doğrulandı. Rakipler gerçek fiziksel müdahale ve topu yeniden kazanma koşullarını korur.

| Hareket | Top/rakip sonucu |
| --- | --- |
| Gökkuşağı | Top 1,4 saniyede hareketli rakibi havadan geçiyor; 2,3 saniyede oyuncu topu kontrol ettiğinde 1,81 m önde. |
| Sektirme | Top 1,2 saniyede rakibi havadan geçiyor; 2,0 saniyede oyuncu topu kontrol ettiğinde 1,40 m önde. |
| Bergkamp | Gerçek tamamlanma 2,6 saniye; iki yönün sonunda rakip 2,72 / 3,11 m geride. |
| Röveşata | Doğal gelen topa gerçek vuruş 0,544 saniyede. Gerçek kariyerin WebGL tarayıcı kontrolünde vuruş ayağı 1,422 m yüksekliğe ulaştı. |

Flair ve Higuita'nın kabul edilen kayıtlarındaki fizik, olaylar ve konum örnekleri önceki adayla birebir aynı. Gerçek sahada özel hareketlerin görünürlüğünü kontrol etmek için önceki poz testlerinin gerçek kariyer kare bayraklarıyla örneklenmesi ve röveşatanın tam kariyer WebGL smoke testi eklendi.

## Eşlenmiş maç dengesi

Node 22, aynı tohumlarla doğal 7 dakikalık maçlar; iş yükü kapalı çünkü sakatlık nedeniyle yarım kalan maçları karşılaştırmaya katmamak gerekiyor. Ayrı kontrollü kariyer testlerinde iş yükü açık. Ölçümler son görüntü inceleme adayına (f7ce7dc) göre aşağıdadır.

| Örnek | Önce gol/maç | Sonra gol/maç | Şut | Müdahale | Aynı skor |
| --- | --- | --- | --- | --- | --- |
| 100 normal | 1,37 | 1,37 | 7,82 → 7,82 | 27,71 → 27,71 | 100/100 |
| 50 elit hücumcu | 1,26 | 1,26 | 8,08 → 8,14 | 25,56 → 25,70 | 50/50 |

Normal örnekte ölçülen tüm maç sonuçları aynı; elit örnekte 47/50 tüm ölçümde aynı, 50/50 skor aynı. Bu denemede özel hareketler doğal maçlarda seyrek olduğundan örnek sıklık kalibrasyonu değildir. Doğal sektirme olayı önce 1, sonraki elit örnekte 0; kullanıcı testine özel başarılı pozisyon ile gerçek maçta otomatik oluşma sıklığı ayrı kavramlardır.

Kullanıcıya özel testte ilgili pozisyonlar yarım hızla duraklatılmış açılır ve Yakın kamera seçilebilir. Önceki V2 kaynakları, canlı sürüm ve ana dal değiştirilmez; V1 kaynaklarının kaldırılması kullanıcı görsel onayı sonrasına bırakılır.
