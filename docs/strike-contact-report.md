# Vuruş teması raporu (0.37.0 → 0.38.0)

Pas ve şutun ayaktan çıkışı aynı araçla önce ve sonra ölçüldü: `npm run sim:strike-report -- <çıktı.json> --balance-matches=50`. Ham sonuçlar: [önce](measurements/v2-strike-contact-before.json), [sonra](measurements/v2-strike-contact-after.json).

- **Menajer bölümü:** 20 maç, 7'şer dakika, laboratuvar kadrosu, tohum 1-20.
- **Oyuncu bölümü:** 12 maç, betikle basılan tuşlar. **Alıştırma:** sabit konumlardan yaklaşık 200 pas ve 200 şut.
- **Açı:** vücudun baktığı yön ile topun çıktığı yön arasındaki fark. **Tekniksiz:** 60 dereceden büyük olup o açıya uygun bir ayak tekniği taşımayan vuruş.
- **Ayağın yolu:** 16 ms aralıklı ardışık iki karede bir ayağın gittiği mesafe; iki ayak da, temastan önceki son yarım saniyede ölçülür. 0,4 metreyi aşan yol **sıçrama** sayılır.
- **Ayak-top mesafesi:** 3D iskeletteki ayağın topuktan parmak ucuna çizgisi ile topun yüzeyi arasındaki uzaklık, temas karesinde.

## Açı

| 20 maç | Önce: adet / >45° / >90° / tekniksiz | Sonra: adet / >45° / >90° / tekniksiz |
|---|---|---|
| Açık oyun şutu | 143 / 37 / 16 / 30 | 147 / 19 / 0 / **0** |
| Pas | 950 / 0 / 0 / 0 | 1025 / 112 / 28 / **0** |
| Santra pası | 69 / 62 / 61 / 62 | 74 / 0 / 0 / **0** |
| Stilli pas | 25 / 6 / 4 / 3 | 19 / 1 / 1 / **0** |
| Kaleci elle atış | 19 / 15 / 12 / – | 17 / 0 / 0 / – |

| Oyuncu modu | Önce: adet / >45° / >90° / tekniksiz | Sonra: adet / >45° / >90° / tekniksiz |
|---|---|---|
| Maçta pas | 200 / 35 / 12 / 25 | 203 / 47 / 22 / **0** |
| Alıştırma pası | 193 / 55 / 27 / 43 | 198 / 48 / 21 / **0** |
| Alıştırma şutu | 199 / 110 / 63 / 96 | 199 / 36 / 0 / **0** |

Pasta 45 derecenin üstündeki sayı arttı, çünkü oyuncu artık yana ve arkaya ayak içi, dışı veya topukla vurabiliyor; önceden önce dönmek zorundaydı. İlk ölçümde 45 derecenin üstündeki 62 düz pasın hepsi santra, 15 kaleci çıkışının hepsi elle atıştı.

Stilli pasta bir açık 20 maçta tesadüfen görünmemişti: rabona hazırlanırken alıcı değişirse pas yeni alıcıya, oyuncunun sırtının arkasına çıkıyordu (60 maçta 8 kez, en çok 143 derece). Artık pas başka yöne dönünce hazırlık baştan yapılır; 60 maçta 0.

## Bırakma-temas süresi (Oyuncu modu, saniye)

| | Önce medyan / p90 | Sonra medyan / p90 | En uzun (sonra) |
|---|---|---|---|
| Maçta pas | 0,217 / 0,467 | **0,127** / 0,160 | 0,217 |
| Maçta pas, büyük dönüş | 0,183 / 0,350 | 0,127 / 0,167 | 0,567 |
| Alıştırma şutu | 0,200 / 0,467 | **0,207** / 0,240 | 0,377 |
| Alıştırma şutu, büyük dönüş | 0,167 / 0,400 | 0,277 / 0,277 | 0,291 |

Oyuncu maçlarında betik sonra yalnız 8 şut çekti (medyan 0,207 sn); şut süresi bu yüzden alıştırmadan okunur. Büyük dönüşlü şut 96'dan 3'e indi, çünkü dönme artık tuş basılıyken yapılıyor.

## Temas karesi

| Ayak-top mesafesi (m) | Önce medyan / en çok | Sonra medyan / en çok |
|---|---|---|
| Menajer pası | 0,031 / 0,432 | 0,121 / **0,182** |
| Menajer şutu | 0,117 / 0,200 | 0,126 / **0,126** |
| Oyuncu pası | 0,031 / 0,307 | 0,120 / **0,237** |
| Alıştırma şutu | 0,115 / 0,155 | 0,121 / **0,126** |

Önceki 0,031 medyanı iyi bir temas değildi: ayak tek karede yarım metreden fazla sıçrayıp topun üstüne konuyordu. Şimdi ayak geriden gelip topun yüzeyine yaklaşık bir top yarıçapında ulaşıyor.

## Ayak topa giderken sıçramaz

0.38.0'ın ilk hâli ayağı doğru yere, ama yanlış yoldan getiriyordu. İlk rapor yalnız temastan önceki **son** kareyi ölçüyordu ve görüntüler 33 ms aralıklıydı; ikisi de sıçramayı gizledi. Üç sürüm aynı araçla yeniden ölçüldü.

| Sıçrama olan vuruş | 0.37.0 | 0.38.0, ilk hâl | 0.38.0, son hâl |
|---|---|---|---|
| Menajer, 20 maç | 1079 / 1211 | 566 / 1282 | **3** / 1290 |
| Oyuncu, 12 maç | 195 / 209 | 190 / 240 | **5** / 215 |
| Alıştırma | 243 / 390 | 306 / 396 | **0** / 396 |
| Şutta ayağın kalçaya göre en yüksek yeri (m) | −0,167 | +0,331 | **−0,032** |

**Kalan 8 sıçramanın 7'si vuruş hazırlığından öncedir:** altısı topu ayakta müdahaleyle kazanıp hemen vuran oyuncunun müdahale klibi, biri tam hızda koşan kalecinin adımı. Sekizincisi, hazırlığı yalnız 0,1 saniye süren bir vuruşun temas karesindeki hızlı iniştir (0,41 m). Tabloya girmeyen kaleci elle atışında da klip atış anında tek karede başlar.

Bulunan nedenler:

- Tuş bırakılınca geçiş penceresi geçmişten başlıyor, salınımın ağırlığı tek karede bire atlıyordu. Geçiş artık bırakma anından ve ayağın o anda çizildiği yerden başlar.
- Topa uzanma inişin başında tam güçle devreye giriyordu; topukta en belirgindi. İniş artık ayağın gerçek yerinden topa tek bir yoldur.
- Vuruş başlayınca koşu yumuşatması, basan ayak ve önceki hareket aynı anda kesiliyordu. Aradaki fark artık 0,24 saniyede erir.
- Tuş bırakılınca motor geri çekilmiş bacağı değiştirebiliyordu. Bacak artık yalnız diğer ayak topa daha erken yetişecekse değişir.
- Temastan hemen önce iptal edilen vuruşta destek ayağı ve kısaltılan adım tek karede bırakılıyordu. İki ayak da son çizildiği yerden iner.
- Kayarak müdahaleyle düşürülen oyuncu hemen vurursa tek karede ayağa dikiliyor, vuruştan sonra da düşüşü kaldığı yerden sürüyordu. Artık vuruşa yerden kalkarak girer.
- Sürüşte ve ilk dokunuşta en yakın ayak topa dokunma karesinde konuyordu. Motor dokunuşu bir adım önceden bildiği için ayak o adım boyunca topa uzanır.

**Testin sınırı** gerçek bir bacağın hızından gelir. Tam şutta ayak topa yaklaşık 20 m/sn ile gelir: 16 ms karede 0,32 m. Pas yaklaşık yarım metreden 0,06 saniyede iner: ortalama 8, topta 16 m/sn, karede 0,26 m. Hızlı iniş dışında koşan bacağın toparlanma hızı geçerlidir: 10 m/sn, karede 0,16 m. Test basılı tutmayı, kısa dokunuşu, topuğu, sol ayağı, nişan değişimini ve iptali hem dururken hem koşarken dener (`tests/strike-swing-motion.test.cjs`).

## Denge

| | 50 maç: önce / sonra | Fark | 400 maçta fark |
|---|---|---|---|
| Gol | 65 / 78 | **+%20** | +%7 |
| Şut | 398 / 436 | +%10 | +%9 |
| Pas isabeti | %79,6 / %81,3 | +%2 | +%2 |
| Kurtarış | 134 / 133 | −%1 | −%1 |
| Engellenen şut | 77 / 100 | **+%30** | **+%42** |

Gol farkı 50 maçta 15 yüzdeyi aşar, 200 maçta +%17, 400 maçta +%7'dir (574 → 615; standart hata yaklaşık ±33 gol). Yani farkın bir bölümü küçük örneğin oynaklığıdır, ama artış yönü tutarlıdır. Engellenen şut her örnekte artar: şutun artık bir hazırlığı var, savunmacı o sürede araya girebiliyor. Denge değerlerine dokunulmadı.

## Seçilen yol

İki yol karşılaştırıldı. Yalnız sunumu geciktirmek (topu görüntüde bekletmek) her vuruşa yaklaşık 0,2 saniye gecikme ekler, açıyı düzeltmez ve kaybedilen topta hayalet vuruş üretir. Seçilen yolda vuruş motorun kaydıdır: temas anı önceden bellidir, kayda girer, iptal edilebilir ve 3D aynı saati okur.
