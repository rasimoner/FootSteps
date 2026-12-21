# V2 duran top uzmanları (V1 eşitliği, madde 4)

Temel: 0.30.0, f28a6a8. V1 dosyaları ve kayıt şeması değişmedi; yeni seçim yalnız doğal saatli kariyer maçlarında etkin. Oyuncu ve Menajer aynı motor kararını kullanır. Penaltı için %60 bitiricilik/%40 soğukkanlılık; yakın doğrudan frikik için %50 bitiricilik/%50 teknik. V2'nin mevcut mesafe ve kale açısı sınırları ortak kullanılır. Uzak, endirekt, taç, korner ve kale vuruşları mevcut seçimde kalır. Açıkça belirtilen uygun vuruşçu korunur. Kullanılamayan uzman tekrar seçilir; vuruş planı eski oyuncuya ait komutu taşımaz. Şut değerlendirmesi uygun yakın frikikte oyuncunun ilk konumuna değil topun noktasına dayanır. Top fiziği, şut gücü, falso ve elle verilen hedef değiştirilmedi.

## Doğrulama

- Önceki kodda 11 yeni kontrolün 10'u başarısızdı; 14 yeni kontrol ve ilgili mevcut testlerle toplam 57 hedefli test geçti. İki takım ve iki yön, gerçek faul halinde seçilen oyuncu ve şut, Oyuncu giriş bekleyişi, vuruşçu değişimi ve aktif duran top kaydı sınandı.
- Node 22: 1.054 hızlı test başarılı, bir mevcut gerçek telefon kaydı fikstürü yokluğu nedeniyle atlandı. Lint ve build başarılı. İlk eşzamanlı performans koşusunda iki süre aşımı görüldü; ayrı çalıştırmada eşiklere dokunmadan 5/5 geçti. Gerçek kariyer arşivi salt 73 ile tick 1125'te üretildi. Fiziksel iPhone doğrulaması yapılmadı.
- Gerçek kariyer kadrolarından 68 eşleştirilmiş 7 dakikalık maç (136 tamamlanmış motor koşusu). 24 eşleştirme salt 73 ve 181; 44 bağımsız eşleştirme salt 307 ve 911. Sakatlıkta mevcut kariyer yedeklerinden aynı seçim politikası ile devam edildi. Ham ölçümler: [v2-set-piece-specialists.json](measurements/v2-set-piece-specialists.json).

| Ölçüm | 0.30.0 | Aday |
|---|---:|---:|
| Gol | 102 | 111 |
| Gol/maç | 1,50 | 1,63 |
| Şut | 707 | 719 |
| Penaltı kullanımı | 61 | 61 |
| Doğrudan frikik şutu | 43 | 52 |
| Pas | 4281 | 4263 |

Gol artışı %8,8; bu örnek genel denge garantisi değildir. Doğrudan frikik uzmanının seçilmesi aynı mesafede daha sık uygun şut kararı doğurabilir. Açık oyun fiziği veya denge eşikleri değiştirilmedi; eski altın kayıtlar güncellenmedi. İlk üç bağımsız PR ile birleştirilmeden önce ortak adayda denge yeniden ölçülmeli.
