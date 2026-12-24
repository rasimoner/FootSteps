# Vuruş teması raporu (0.37.0 → 0.38.0)

Pas ve şutun ayaktan çıkışı aynı araçla önce ve sonra ölçüldü: `npm run sim:strike-report -- <çıktı.json> --balance-matches=50`. Ham sonuçlar: [önce](measurements/v2-strike-contact-before.json), [sonra](measurements/v2-strike-contact-after.json).

- **Menajer bölümü:** 20 maç, 7'şer dakika, laboratuvar kadrosu, tohum 1-20.
- **Oyuncu bölümü:** 12 maç, betikle basılan tuşlar. **Alıştırma:** sabit konumlardan yaklaşık 200 pas ve 200 şut.
- **Açı:** vücudun baktığı yön ile topun çıktığı yön arasındaki fark. **Tekniksiz:** 60 dereceden büyük olup o açıya uygun bir ayak tekniği taşımayan vuruş.
- **Ayak-top mesafesi:** 3D iskeletteki ayağın topuktan parmak ucuna çizgisi ile topun yüzeyi arasındaki uzaklık, temas karesinde.

## Açı

| 20 maç | Önce: adet / >45° / >90° / tekniksiz | Sonra: adet / >45° / >90° / tekniksiz |
|---|---|---|
| Açık oyun şutu | 143 / 37 / 16 / 30 | 139 / 19 / 0 / **0** |
| Pas | 950 / 0 / 0 / 0 | 1031 / 111 / 24 / **0** |
| Santra pası | 69 / 62 / 61 / 62 | 67 / 0 / 0 / **0** |
| Stilli pas | 25 / 6 / 4 / 3 | 22 / 2 / 2 / **0** |
| Kaleci elle atış | 19 / 15 / 12 / – | 18 / 0 / 0 / – |

| Oyuncu modu | Önce: adet / >45° / >90° / tekniksiz | Sonra: adet / >45° / >90° / tekniksiz |
|---|---|---|
| Maçta pas | 200 / 35 / 12 / 25 | 233 / 44 / 25 / **0** |
| Alıştırma pası | 193 / 55 / 27 / 43 | 198 / 48 / 21 / **0** |
| Alıştırma şutu | 199 / 110 / 63 / 96 | 199 / 36 / 0 / **0** |

Pasta 45 derecenin üstündeki sayı arttı, çünkü oyuncu artık yana ve arkaya ayak içi, dışı veya topukla vurabiliyor; önceden önce dönmek zorundaydı. İlk ölçümde 45 derecenin üstündeki 62 düz pasın hepsi santra, 15 kaleci çıkışının hepsi elle atıştı.

## Bırakma-temas süresi (Oyuncu modu, saniye)

| | Önce medyan / p90 | Sonra medyan / p90 | En uzun (sonra) |
|---|---|---|---|
| Maçta pas | 0,217 / 0,467 | **0,127** / 0,160 | 0,350 |
| Maçta pas, büyük dönüş | 0,183 / 0,350 | 0,127 / 0,160 | 0,567 |
| Alıştırma şutu | 0,200 / 0,467 | **0,207** / 0,240 | 0,377 |
| Alıştırma şutu, büyük dönüş | 0,167 / 0,400 | 0,277 / 0,277 | 0,291 |

Oyuncu maçlarında betik sonra yalnız 1 şut çekti (0,207 sn); şut süresi bu yüzden alıştırmadan okunur. Büyük dönüşlü şut 96'dan 3'e indi, çünkü dönme artık tuş basılıyken yapılıyor.

## Temas karesi

| | Önce medyan / en çok | Sonra medyan / en çok |
|---|---|---|
| Menajer pası: ayak-top (m) | 0,031 / 0,432 | 0,121 / **0,182** |
| Menajer şutu: ayak-top (m) | 0,117 / 0,181 | 0,126 / **0,130** |
| Oyuncu pası: ayak-top (m) | 0,031 / 0,307 | 0,120 / **0,220** |
| Menajer pası: geri salınım (m) | 0,109 | 0,912 |
| Menajer pası: son karede ayağın yolu (m) | 0,517 | 0,171 |

Önceki 0,031 medyanı iyi bir temas değildi: ayak tek karede yarım metre sıçrayıp topun üstüne konuyordu. Şimdi ayak geriden gelip topun yüzeyine yaklaşık bir top yarıçapında ulaşıyor.

## Denge

| 50 maç | Önce | Sonra | Fark |
|---|---|---|---|
| Gol | 65 | 71 | +%9 |
| Şut | 398 | 412 | +%4 |
| Pas isabeti | %79,6 | %82,5 | +%4 |
| Kurtarış | 134 | 119 | −%11 |
| Engellenen şut | 77 | 101 | **+%31** |

Aynı ölçüm 200 maçta gol +%10, şut +%6, pas isabeti +%2, kurtarış −%7, engellenen şut +%41 verdi. Engellenen şut, istenen dört ölçünün dışında kalır ve 15 yüzdeyi aşar: şutun artık bir hazırlığı var, savunmacı o sürede araya girebiliyor. Denge değerlerine dokunulmadı.

## Seçilen yol

İki yol karşılaştırıldı. Yalnız sunumu geciktirmek (topu görüntüde bekletmek) her vuruşa yaklaşık 0,2 saniye gecikme ekler, açıyı düzeltmez ve kaybedilen topta hayalet vuruş üretir. Seçilen yolda vuruş motorun kaydıdır: temas anı önceden bellidir, kayda girer, iptal edilebilir ve 3D aynı saati okur.
