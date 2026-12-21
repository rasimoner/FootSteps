# V2 — koşuya kalkışta topun yeniden kontrolü

0.30.0 (`f28a6a8`) üzerinde, eski #49 denemesinden bağımsız olarak iki iPhone kaydındaki şikâyeti yeniden ürettik. Rakip bulunmasa da Menajer modunda top ilk düşük hızla çıkıyor (1,60 m/s); oyuncu hızlanırken bir saniyelik yeniden temas engeli yüzünden arkada kalıyor (1,00 m). Kontrol sırasındaki hız farkı 9,45 m/s. Oyuncu modundaki kısa mevcut temas penceresi zaten daha iyi çalışıyor.

Yeni kural yalnız doğal kariyer maçında, sıradan sürüşün ilk 2 metresinde, top tekrar kontrol edilebilir zamandan önce taşıyıcının ayağının erişimine gerçekten giriyorsa devreye girer. Mevcut top hızıyla beklemeyi sürdürmek topu arkada bırakacaksa, 0,35 m temas yarıçaplı normal temas hesabı kullanılabilir. Rakip daha önce ulaşırsa topu alır. Eski temas sırası, vuruşun çıkış hızı, özel hareket, pas, şut, fizik, kondisyon ve mevcut ayakta müdahale çıkış dokunuşu korunur. Kayıt biçimi değişmez.

Her iki saldırı yönü ve Oyuncu/Menajer kontrolü; rakip taşıyıcı, gerçek rakip teması önceliği, mevcut hızda sürüş ve ayakta müdahale sonrası oynanış doğrulandı. İlk kalkışta top 0,18 m'den fazla geride kalmıyor; ilk saniyedeki yeniden temas hız farkı 4 m/s'nin altında. Bu kontrollü tekrar, iPhone görüntülerinin birebir tekrar üretildiği anlamına gelmez.

## Maç dengesi

İki ayrı 68 maçlık gerçek kariyer örneklemi; aynı başlangıçlar, 7 dakikalık normal maç, doğal oyun ve gerektiğinde oyuncu değişikliği:

| Ölçüm (maç başına) | 0.30.0 | Yeni aday |
|---|---:|---:|
| Gol | 1,382 | 1,316 |
| Şut | 9,596 | 8,978 |
| Pas | 62,890 | 65,779 |
| Müdahale denemesi | 28,515 | 25,853 |
| Sürüş | 56,125 | 55,640 |
| Faul | 6,140 | 6,338 |

Golsüz maçlar 32→35. Gol ortalaması ilk grupta 1,50→1,41 ve bağımsız grupta 1,26→1,22. Önceki hız/ivme temelli geniş çözüm müdahaleleri yüzde 25 azaltıyordu; bu dar çözüm yüzde 9,3 azaltıyor. Maç dengesi birebir aynı değil; gereksiz top kaybının azalmasıyla müdahale fırsatlarının değişmesi beklenir. Birleşik adayda tekrar denge ölçümü gerekir. Herhangi bir denge eşiği veya golden değiştirilmedi.

Gerçek arşivde ortaya çıkan nadir hareketin tohumu oynanışla birlikte değişebilir. Tarayıcı testi sınırlandırılmış doğal maç kümesinden gerçek kayıt seçer, olay uydurmaz. V1 dosyaları ve eski referanslar korunur. Fiziksel iPhone doğrulaması henüz yapılmadı.
