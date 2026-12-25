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

## Destek ayağı yere basar

0.38.0'ın önceki hâlinde vuruş anında destek ayağı çimin üstünde asılı kalıyordu. Destek noktası, adımı fark etmek için kullanılan 7 cm'lik eşiğe konuyordu; yere basan ayağın yüksekliği ise 0,4 cm'dir. Ayrıca ayağın inişi yatay adım sınırına bağlıydı: topa yetişemeyen ayak havada donuyordu.

Ölçü, çizilen ayakkabının çiviler dahil en alt noktasıdır. Menajer 3 maç, Oyuncu 4 maç, aynı tohumlar; tekrar aynı vuruşları 0,35 hızda yeniden çizer.

| Temasta taban (cm) | Önce en az / medyan / en çok | Sonra en az / medyan / en çok | 1,5 cm üstü (önce → sonra) |
|---|---|---|---|
| Menajer, 195 vuruş | 6,2 / 6,8 / 7,4 | 0,5 / 0,5 / 0,5 | 195 → **0** |
| Oyuncu, 85 vuruş | 2,2 / 6,2 / 20,4 | 0,5 / 0,5 / 0,5 | 85 → **0** |
| Ağır çekim, Menajer | 6,1 / 7,0 / 7,7 | 0,3 / 0,4 / 0,5 | 127 / 127 → **0** / 195 |
| Ağır çekim, Oyuncu | 4,2 / 6,8 / 17,1 | 0,3 / 0,5 / 0,5 | 62 / 62 → **0** / 85 |

- **Temastan önce:** ayak 0,05 saniye önce çimdedir (medyan 0,5 ve 0,9 cm). Oyuncu modunda 85 vuruşun 3'ünde daha geç, temastan yaklaşık 0,03 saniye önce basar: koşarken kısa dokunuşta topa yetişmek için 0,06 saniye vardır.
- **Kayma:** temastan önceki 0,05 saniyede medyan 7,2 → 0,0 cm (Menajer), 25,8 → 0,1 cm (Oyuncu); temastan sonraki 0,05 saniyede 0.
- **Tekrar sayısı:** tekrar kaydı artık her vuruşun bütün karelerini tutar; önceden 280 vuruşun yalnız 189'u ölçülebiliyordu.

Diğer hareketler, aynı 10 maçta temas anında:

| Taban (cm) | Önce medyan / en çok | Sonra medyan / en çok |
|---|---|---|
| Ayakta müdahale (214) | 7,1 / 7,1 | 0,5 / 0,5 |
| Frikik pası (71) | 6,5 / 7,1 | 0,5 / 0,5 |
| Frikik şutu (6) | 7,1 / 7,1 | 0,5 / 0,5 |
| Penaltı (8) | 0,2 / 1,7 | 0,5 / 0,5 |
| Korner (7) | −2,7 / −2,0 | 0,5 / 0,5 |
| Rabona (2) | 3,1 / 3,1 | 0,5 / 0,5 |
| Kaleci degajı (1) | 7,1 / 7,1 | 0,5 / 0,5 |
| Aut (5) | 1,1 / 1,6 | 1,1 / 1,6 (değişmedi) |

Sahnelenmiş becerilerde (makas, elastico, Cruyff, sombrero, gökkuşağı, sektirme, La Croqueta) taban 3–15 cm yukarıdaydı; şimdi en çok 1,5 cm. Aynı işte üç hata daha bulundu ve düzeldi: bazı becerilerde ve topuk pasında bacaklar çaprazlanıyordu, kaleci degajı bastığı ayakla vuruyordu, kornerde ayak çimin 3 cm altındaydı.

**Koşan ayak.** Koşarken basan ayak da çimin üstünde duruyordu: medyan 5,0–5,4 → 0,5 cm. 1,5 cm'yi aşan basışların payı yürürken %78 → %20, hafif koşuda %95 → %12, koşuda %99 → %17.

Yöntem (`scene-support-foot.js`, `scene-boot.js`): destek ayağı son çizildiği yerden, bir ayağın adım atabileceği hızla topun yanına gider ve oraya varamıyorsa vardığı yere basar. Vücut ayağın üstüne iner, bu yüzden diz ve kalça hafifçe çöker. Top gidene kadar ayak yerinden oynamaz. Vücut üstünden geçince topuk kalkar.

**Kalanlar:** kesme ve dönüşlerde (oyuncunun koşarken yön değiştirmesi) iki ayağın da havada olduğu koşu kareleri vardır. Vücut çalımında ayak kısa süre 2–4 cm çime girebilir. İkisi de hareket klibinden gelir ve vuruş değildir.

## Basılı tutma, koşu ve boşa giden hazırlık

0.38.0'ın önceki hâlinde (6343a1c) tuş basılı kaldıkça top çıkmıyordu: 0,8 saniyede hazırlık siliniyor, hemen ardından yenisi başlıyordu. Tuşa basıştan temasa kadar geçen süre, rakipsiz sahada, dokunmatik; her basışta bir vuruş çıktı:

| Basış (sn) | 0 | 0,4 | 0,8 | 1,5 | 3 |
|---|---|---|---|---|---|
| Şut, önce | 0,20 | 0,54 | 0,94 | 1,64 | 3,14 |
| Şut, sonra | 0,20 | 0,54 | **0,74** | **0,74** | **0,74** |
| Pas, Ara Pası ve orta, önce | 0,10–0,33 | 0,46 | 0,86 | 1,56 | 3,06 |
| Pas, Ara Pası ve orta, sonra | 0,10–0,33 | 0,46 | **0,66** | **0,66** | **0,66** |

Tablo duran oyuncu içindir; koşarken geçen süreler sonraki bölümdedir. Klavyede sonuç aynıdır (`tests/strike-hold.test.cjs`).

- **Koşu:** yön çubuğu bırakılıp vuruş tuşuna basılınca hız 5,4'ten 2,2 m/sn'ye düşüyordu; artık hızını olduğu gibi korur (sonraki bölüm).
- **Top kaybı:** kalkık ayak çime 0,15–0,2 yerine yaklaşık 0,1 saniyede iner.

**Takımın kendi hazırlıkları.** 1.500 maç, aynı tohumlar, maç başına:

| | Önce | Sonra |
|---|---|---|
| Vuruşla biten hazırlık | 63,0 | 63,1 |
| Top kaybı veya düdükle biten | 0,9 | 0,7 |
| Top ayaktayken inen bacak | **30,3** | **1,8** |
| Aynı oyuncunun üst üste boşa hazırlığı | 10,1 | 0,04 |

Neden: pas, yolu ancak açıkken seçiliyordu; rakip 0,25 saniyelik hazırlık sırasında yolu kapatıyordu. Kalan 1,8 hazırlıkta oyuncu vuracak yer bulamayıp topu saklamaya veya sürmeye geçer. Denge aynı 1.500 maçta örnek hatası içinde kaldı: gol 1,48 / 1,44, şut 8,71 / 8,61, pas 68,2 / 68,4, isabet %81,8 / %81,6, araya girme 5,10 / 5,22. Yalnız top sürme biraz arttı: 52,0 / 53,1.

## Koşarken basılı tutma

ff3f664'te koşarken Şut'a basılı tutunca vuran bacak basış boyunca geride bekliyor, oyuncu öbür ayağının üstünde sekerek kayıyordu. Artık iki ayağıyla koşar ve vuruşu son adımına sığdırır. Dokunmatik, yön çubuğu bırakılmış; yavaş 2,0, koşu 5,4, hızlı koşu 7,1 m/sn; 0,2, 0,4, 0,6 ve 3 saniyelik basış; adımın dört ayrı anında. Her hücre bu 16 basışın en kötüsüdür:

| Önce → sonra | Yavaş | Koşu | Hızlı koşu |
|---|---|---|---|
| Şut: çime basan ayağın kayması (cm) | 110 → **1** | 232 → **0** | 223 → **0** |
| Pas: çime basan ayağın kayması (cm) | 95 → **1** | 150 → **0** | 184 → **0** |
| Orta: çime basan ayağın kayması (cm) | 131 → **1** | 129 → **0** | 193 → **0** |
| Şut: normal koşudan uzun havada kalma (sn) | 0,40 → **yok** | 0,52 → **0,13** | 0,42 → **0,11** |
| Pas: normal koşudan uzun havada kalma (sn) | 0,32 → **yok** | 0,44 → **0,03** | 0,34 → **0,02** |
| Orta: normal koşudan uzun havada kalma (sn) | 0,32 → **0,07** | 0,44 → **0,12** | 0,38 → **0,08** |
| Boş çubukla hızlanma (m/sn) | 2,8 → **0** | 1,7 → **0** | 0 → 0 |

Ara Pası pasla aynıdır. Şut ve pasın ağır çekim tekrarında kayma en çok 3 cm'dir; ayak normalden uzun havada şutta en çok 0,14, pasta 0,11 saniye kalır. Denge ayağının tabanı bütün temaslarda çimin 0,5 cm üstündedir. Şut ve pasta temastan sonraki yarım saniyede denge ayağı koşuda çime girmez, yavaş tempoda canlıda en çok 2, ağır çekimde 4 cm girer; önce şutta 7 cm'yi buluyordu.

Şutta kalan 0,13 saniye uzayan son adımdır: denge ayağı normalden uzun bir adımla topun yanına iner. Adımın sekiz anı denendi, birinde görülür. Ortada oyuncu bazen önce döner.

Basıştan temasa kadar geçen süre (saniye):

| Basış | 0,2 | 0,4 | 0,6 | 3 |
|---|---|---|---|---|
| Şut, önce → sonra | 0,34 → 0,44 | 0,54 → 0,64 | 0,74 → 0,74 | 0,74 → 0,74 |
| Pas ve Ara Pası, önce → sonra | 0,26 → 0,26 | 0,46 → 0,46 | 0,66 → 0,66 | 0,66 → 0,66 |
| Orta, koşu ve hızlı koşu, önce → sonra | 0,26–0,69 → 0,26–0,38 | 0,46–0,89 → 0,46–0,59 | 0,66–0,89 → 0,66–0,70 | 0,66–0,89 → 0,66–0,70 |

Kısa basılan şut 0,1 saniye geç çıkar: gerilme artık bırakınca başlar ve 0,24 saniye sürer. Top basış boyunca normal sürüşteki gibi oyuncunun 0,6 metre önünde (yavaşta 0,5) gider.

**Kalanlar:** çubuk boşken oyuncu vuruştan sonra durur; o dururken ayakları 60 cm'ye kadar kayar ve çime 6 cm'ye kadar girer. Vuruşsuz duruşta da, ff3f664'te de böyledir (yaklaşık 50 ve 6 cm); durma animasyonunun ayrı bir işidir. Testler: `tests/strike-on-the-run.test.cjs`; 44 denetimin 33'ü ff3f664'te kalır. Takımların kendi vuruşları değişmedi: 300 maç ff3f664 ile birebir aynıdır.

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
