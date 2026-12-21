# V2 kariyer eşitliği — birleşik doğrulama

Canlı 0.30.0 (`f28a6a8`) tabanına PR #54–62 birlikte alındı: rakip teknik direktör, mevki uyumu, kariyer oyuncusu özellikleri, duran top uzmanı, kale vuruşu çeşitliliği, yedek talimatı, canlı yardımcı antrenör, gerçek istatistik/anlatım ve ilk sürüş teması. V1 dosyaları silinmedi. Kayıt biçimi 13→14 tek göçte dört isteğe bağlı alanı tamamlıyor; eski kaydı fizik, skor, RNG, kondisyon ve konumu değiştirmeden açıyor.

Ayrı özelliklerde görünmeyen etkileşimler:
- Yardımcı antrenörün ilk uygun canlı taraması, beşinci dakika bir duran topa denk gelirse ertelenebilir; test gerçek bir canlı tarama/uyarı bekler, motor kararı değişmez.
- Motor pası çözüme ulaştırınca gerçek mesafeyi değiştirir. Aynı pasın canlı izleme ve hızlı bitirip/yeniden yükleme sırasında farklı mesafe görünmesi giderildi; orta sonucu da gerçek motor temasında uzlaştırılır. Yeni test erken/geç tüketimi birebir karşılaştırıyor. Tarihî V7.15.0 motor sonucu/anlatımı korunur.
- Mevki ve kariyer özellikleri birlikte çalışır: ham topsuz oyun becerisi profil içinde bulunur, yanlış mevkinin etkisi ve etkin beceri ayrı katmanlarda bir kez uygulanır.

## Birleşik maç dengesi

İlk 136 ve farklı tohum/34 fikstürden bağımsız 136 eşleştirilmiş gerçek kariyer motor maçı; 7 dakikalık maçlar aynı başlangıç koşullarıyla oynatıldı, sakatlık duruşunda mevcut yedek kullanıldı. 544 tamamlanmış ana koşu; ayrıca ilk grupta #62 olmadan 136 karşılaştırma. [Ham maç ölçümleri](measurements/v2-career-parity-integrated.json).

| Ölçüm | Canlı | Birleşik |
|---|---:|---:|
| Gol/maç | 1,441 | 1,529 |
| Açık oyun golü | 243 | 236 |
| Penaltı golü | 142 | 175 |
| Doğrudan frikik golü | 7 | 5 |
| Penaltı şutu | 208 | 229 |
| Şut/maç | 9,794 | 9,353 |
| xG/maç | 0,930 | 0,869 |
| Pas/maç | 62,971 | 65,110 |
| Müdahale/maç | 28,415 | 25,636 |
| Kazanılan müdahale/maç | 3,570 | 3,184 |
| Sürüş/maç | 55,794 | 55,500 |
| Faul/maç | 6,221 | 6,607 |
| Golsüz maç | 63 | 43 |

İlk kümede gol 188→224, bağımsız kümede 204→192; toplam 392→416 (+%6,1). Açık oyun golleri %2,9 azalırken farklı duran top uzmanı ve maç olayları penaltı gollerini artırdı. Penaltı sayısının mevcut sürümde de yüksek olduğunu, adayda maç başına 0,765→0,842 olduğunu not ediyoruz; penaltı faul eşiği veya şut gücü bu entegrasyonda değiştirilmedi. Karşılaştırmalı örneklem tüm olası oynanışı garanti etmez.

İlk 136 maçta #62 olmadan gol 228, müdahale 3833, kazanılan müdahale 478; #62 ile gol 224, müdahale 3474, kazanılan müdahale 446. Bu ilk sürüş düzeltmesinin top kazanma fırsatlarını değiştirdiğini doğrular; gerçek rakibin önceki temas hakkı dar kapsamlı testte korunur. Bilinçsiz top kaybını azaltmak hedef olduğundan yapay bir müdahale veya gol denge ayarı eklenmedi. Penaltı sıklığı ve müdahale farkı kullanıcı incelemesinde açıkça değerlendirilmelidir. Birleşik dalda eşikler ve golden kayıtlar değiştirilmedi; yayın kararı ayrı.

## Otomatik doğrulama

Node 22: 1.153 hızlı test başarılı, bir mevcut telefon kaydı örneği yokluğu nedeniyle atlandı. Beş performans testi başarılı; lint ve üretim derlemesi başarılı. Gerçek kariyer yıldız arşivi seed 78, tick 284'te gerçek kaleci kurtarışı oluşturdu. Birleşik kaydın hem sıkıştırılmış hem eski açık biçimi sınandı. Fiziksel iPhone Safari doğrulaması yapılmadı; yerel Chromium çalıştırılabilir dosyası mevcut değil, GitHub mobil ve WebGL kontrolleri ayrıca çalışır.
