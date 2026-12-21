# Özel hareketlerin anatomisi ve gerçek maç kontrolü — 21 Aralık

Temel kaynak: PR #52, `b4588ee`. Kullanıcının sonraki geri bildirimi: sektirme sonrasında beklenmedik havadan kontrol ve hız kaybı, Neymar gökkuşağında yanlış ayak, röveşatada fizik dışı ayak dönüşleri. Diğer, daha önce onaylanan hareketler de yeniden incelenir.

## Sektirme: koşuyu bozmayan sonraki dokunuş

Aynı gerçek kariyer kaydı önceki sürümde 2,0 saniyede yüksek (1,8 m) kafa kontrolünü seçiyordu. Motor oyuncuyu 3,91 m/s hızdan 2,5 saniyede 1,61 m/s'ye düşürüyordu. Oyuncunun rakibi aşması doğruydu; gereksiz kafa hareketi ve duraklama değildi.

Yalnızca tamamlanmış sektirmenin sahibi için düşen topun ayağa erişebildiği yükseklik ve mesafe kullanılır. Oyuncu ilk iniş noktasında durmak yerine topun yönünde koşarak ayağıyla alır. Rakiplerin temas koşulları değiştirilmez. İlk ayak teması 2,1 saniyede, 0,75 m yükseklikte, 5,12 m/s oyuncu hızında gerçekleşir; top yere inerken oyuncunun hızı 4,63 m/s altına düşmez. 2,8 saniyede 5,69 m/s, 3,2 saniyede 6,79 m/s ile sonraki normal sürüş dokunuşları gelir.

İki yön ve iki kontrol modu için gerçek kariyer testi, koşu hızını ve ayakla kontrolü doğrular. Gerçek kariyer sunumunun ilk ayak temasını eski sektirme vuruşuna bağlamaması için ayrı rig testi iki yönde eklenmiştir. 65 karelik gerçek V2 kariyer motoru kayıt renderı kontrol edildi; oyuncu koşu içinde topu ayağına indiriyor. İlk iki sektirme teması, fizik ve normal rakip hakları aynen korunur.

## Görsel kalite ve kapsam

Neymar gökkuşağı ayrı anatomik düzeltmedir; kaynaklar ve video erişim sınırı `docs/v2-air-skills-restoration.md` dosyasında. Kullanıcıya ayrı özel Safari adayı sunulur. Bu çalışma V1 motoruna dönüş, canlı yayın veya V1 kaynak silme değildir.

## Eşlenmiş maç kontrolü

PR #52 ve bu düzeltmenin aynı tohumlarındaki tamamlanmış 7 dakikalık maçlar, iki takım mevkiye göre eşit özelliklerle, doğal saatli ve iş yükü kapalı olarak karşılaştırıldı. İş yükü açık gerçek kariyer pozisyonları ayrıca test edilmiştir.

| Örnek | Gol/maç | Şut/maç | Müdahale/maç | Eşleşen skor | Eşleşen tüm kayıt |
|---|---:|---:|---:|---:|---:|
| 100 normal | 1,21 → 1,21 | 7,36 → 7,36 | 28,25 → 28,25 | 100/100 | 100/100 |
| 50 elit teknik oyuncu | 1,12 → 1,12 | 8,04 → 8,00 | 25,08 → 25,06 | 50/50 | 49/50 |

Elit örnekte her iki adayda birer doğal sektirme gerçekleşti. Bu örnek doğal hareket sıklığının kalibrasyonu değildir; sonuçlar yalnızca eşlenmiş maçların dengesini kontrol eder.

Arşivdeki doğal Okoro 23′ topuk pasının 29 tam kayıt karesi bağımsız motor gözlemiyle birebir eşleşti. Kayıt yüklenince aynı kalır. 390×844 ve 844×390 WebGL ekranları, tam ekran oynatma, sarma, kamera, kapat/aç ve WebGL yokken 2D geri dönüş yeniden doğrulandı. 51 hedefli test geçti; arşiv kodu değiştirilmedi.

## Onaylı hareketlerin tekrar denetimi

- Flair: aynı kullanıcı onaylı kontrollü kayıtta 2,5 s'de tamamlanır; topuk-top 0,114 m, iki yönde gerçek stoper ayağı arasından geçer. Görsel test için stoperin müdahale bekleme süresi uzatılmıştır. Kısıtsız rakipli ayrı senaryoda savunma topu kesebilir; doğal başarı sıklığı doğrulanmış değildir. Mevcut kabul edilen hareket değiştirilmedi.
- Bergkamp: aynı iki gerçek kayıt 2,6 s'de tamamlanır, savunmacı 2,72 m / 3,11 m geride, vuruş ayağı-top 0,070 m, destek ayağı çime yakın. Mevcut animasyon ve fizik korunur.
- Higuita: onaylı animasyon, fizik ve temas aynı. Ancak otomatik tekrar aşırtma şutunu önceden oynatıp gerçek akrep kurtarışını 30 saniyelik aralıkla bastırabiliyordu. Sadece bekleyen gerçek akrep temasının sunum önceliği düzeltildi. Boşa çıkan denemede normal aşırtma tekrarı yine gösterilir. İki yön, 0,5× / 1× / 2× hız ve kullanıcının daha önce açtığı gerçek kayıt doğrulandı; otomatik geri dönüş ve manuel Son pozisyonu izle çalışır.
- Röveşata: eski gerçek 60 fps kaydında bir karelik ayak dönüşü 176 dereceye çıkıyordu. Çözüm ayrı anatomik diz ve ayak bileği menteşesi, kalça çevresinde makas yayı; ayrıntılar `docs/v2-bicycle.md` dosyasında. Motor şut sonucu değişmez.
