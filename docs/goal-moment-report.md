# Gol anı raporu (0.50.2 → 0.51.0)

Golden sonra artık topun fileye girişi canlıda görünür, golcü 12 sevinçten birini yapar, gol üç planlı bir tekrarla yeniden gösterilir. Oyuncu modunda sevinci tuşu kaydırarak sen seçersin. Durup koşarken kaçan top da düzeldi.

## Ölçü

- **Goller.** İki modun toplam 315 golü: 152 Menajer, 163 Oyuncu; 96'sını kullanıcının takımı attı, 219'unu yedi, 158'i asistli. `npm run sim:goal-report -- <goller klasörü> <çıktı.json> [--size=390x844]` gösterinin kendisini, ekrana çizilen gövdelerle, saniyede 60 kare oynatır ve her kareye bakar.
- **Önü kapalı.** Kameradan golcünün başına, göğsüne ve kalçasına giden çizgiyi başka bir oyuncu kesiyor.
- **Kaçan top.** `npm run sim:turn-report`: önizlemedeki 8 kayıt × 8 yön × 3 tempo × 2 duruş = 384 deneme, üç hızda toplam 1.152. Çizilen top motorun topundan 1 metreden çok ayrılırsa kaçmış sayılır.
- 0.50.2 sütunu, aynı goller ve aynı ölçüyle 0.50.2 kodundan alındı. "Senin sayın" yazanlar görev metnindeki değerler.

## Hedefler

| Hedef | 0.50.2 | 0.51.0 | |
|---|---:|---:|:---:|
| Golcünün önü kapalı gol: 0 | 89 (64'ünde çekimin yarısından uzun) | **0** | ✓ |
| Oyunun seçtiği sevinçte en sık çeşit ≤ %35 | %95 (senin sayın) | bizde **%19,8**, rakipte **%23,3** | ✓ |
| Aynı sevinç art arda gelmesin | geliyordu | **gelmiyor** | ✓ |
| Asistli golde pas tekrarda ≥ %90 | %4 (senin sayın) | **%94,3** | ✓ |
| Her golde top fileye değsin | görünmüyordu | **315 / 315**, tekrarda 0,42-1,23 sn sürer | ✓ |
| Fileye giriş canlıda 0,6-0,8 sn | 0,08 sn (senin sayın) | ortanca **0,68 sn** (0,63-1,6) | 5 golde uzun |
| Tekrar 4-6 sn | 3,0 sn | **4,28-5,13 sn** | ✓ |
| Bizim golde bütün gösteri ≤ 11 sn | ölçülmedi | en çok **9,17 sn** | ✓ |
| Yenilen golde ≤ 7 sn | ölçülmedi | en çok **6,70 sn** | ✓ |
| Sevinçte basan ayak yerinde kalsın | %98,2 | **%99,96** | ✓ |
| Sevinçte eklem sınırı aşımı / savrulan bacak (dakikada) | 0 / 0,57 | **0 / 0,03** | ✓ |
| Tekrarda basan ayak yerinde kalsın | %99,49 | **%99,41** | ✗ |
| Tekrarda eklem sınırı aşımı / savrulan bacak (dakikada) | 0 / 0,16 | **0 / 0,17** | aynı |
| Ağır çekimde titreme, saniyede ayak / diz | 0,03 / 0,16 | vuruş planı **0,01 / 0,06** | ✓ |
| Kaçan top, üç hızda 0 | 32 (8 / 5 / 19), en çok 3,16 m | **0 / 0 / 0**, en çok 1 m'nin altında | ✓ |
| Oyun sırasında çizim yükü artmasın (kare başına çağrı / süre) | 129,3 / 106 ms | **129,2 / 108 ms** | ✓ |
| Tekrarda kare yükü canlıyı geçmesin | 135 ms | ortanca **121 ms** (canlı Yakın kamera 142) | ✓ |
| Sevinçte kare yükü canlıyı geçmesin | 168 ms | **194 ms** | ✗ |
| Kayıt belleği | 3,3 MB | 3,8 MB | bilgi |

Dikey ekranda (390×844) aynı 315 gol: golcünün önü kapanan 0, pası görünen asist %94,3, süreler aynı.

Süreler ekran kartı olmayan bir bilgisayarın yazılım çizicisinden: bir karenin tamamı, 844×390. Telefonda çok daha kısadır; yalnız oranlara bak.

Ham sonuçlar: [yatay](measurements/goal-moment-0.51.0.json), [dikey](measurements/goal-moment-0.51.0-portrait.json).

### Tutmayanlar

- **Tekrarda basan ayak, %0,08 geride.** Yeni tekrar golden sonrasını da gösteriyor: dalıştan sonra yerde kayan kaleciler ve kayarak müdahale edenler artık resimde. Plan plan: hazırlık %99,69, vuruş %99,36, file %99,06. Kaleciler dışında %99,69 (önce %99,74), kalecilerde %96,35 (önce %96,13). En uzun kayma 265 cm ile uçan bir kaleci. Kalecinin dalışını değiştirmek motorun anlattığı hareketi bozardı, zorlamadım.
- **Sevinç karesi canlıdan pahalı.** Yakın çekimde oyuncular ve çim büyük görünür: canlı Yayın kamerası 108, canlı Yakın kamera 142, sevinç 194 ms. 0.50.2'de de böyleydi (168); şimdi kamera biraz daha yakın, çevrede daha çok oyuncu var. İşlemci tarafında fark yok (canlı 8,0, sevinç 8,2, tekrar 3,8 ms). Telefon yetişemezse oyunun var olan koruması çözünürlüğü bir basamak düşürür; çimi seyreltmek kazanç sağlardı ama görüntüyü bozardı, zorlamadım.
- **Kale arkasına ilk geçişte bir kare uzun sürebilir** (yazılım çizicisinde yaklaşık 80 ms): o yöndeki tribün ilk kez ekran kartına yüklenir. Maç başına bir kezdir, sert kesmeye denk gelir, 0.50.2'nin tekrarında da vardı.
- **Canlı an 5 golde 0,8 saniyeden uzun.** Çizgiden yavaş yuvarlanan toplar. Kesme, top fileye değene kadar bekliyor; kısa tutmak dalgayı yine gizlerdi. En uzunu 1,6 saniye.
- **9 asistli golde pas tekrarda yok.** Pas ile gol arasına uzun bir sürüş ya da dönen top giriyor; tekrar golü asıl hazırlayan o anı gösteriyor.
- **Tekrarda kısa kapanmalar.** Top bir saniyenin onda birinden uzun süre bir oyuncunun ya da direğin arkasında kalan gol: hazırlıkta 18, vuruşta 6, filede 5. Golcü: 1, 1, 21 (kale arkasındaki planda uzakta, başka oyuncuların arkasında). Çoğu, kalecinin elindeki ya da ayakların arasındaki top: hiçbir yerden açık görünmüyor. Dikeyde de aynı gollerde oluyor.

## Sevinç ve tuş

| Tuş | ↑ | → | ↓ | ← |
|---|---|---|---|---|
| Şut | Kollar havada | Yumruklar | Dizüstü kayma | Armaya dokunma |
| Depar | Sıçrama | Açık kollar | Haydi santraya | Çak bir beşlik |
| Ara Pası | Tribünü coştur | Tribüne alkış | Kafaya dokunma | - |

On ikincisi "Topu al": gerideyken golcü topu fileden alıp santraya koşar. Yalnız oyun seçer, çünkü topun yakınında olmak gerekir.

Oyunun seçtikleri, bizim 96 golde: Kollar havada %19,8 · Tribüne alkış %16,7 · Tribünü coştur %11,5 · Dizüstü kayma %10,4 · Sıçrama, Yumruklar, Armaya dokunma %8,3 · Açık kollar, Çak bir beşlik %7,3 · Haydi santraya ve Kafaya dokunma %1.

## Seçimlerim

- **Seçim süresi 1,5 saniye**, kesmeden 0,25 saniye önce başlar. Üç tuş yanar, üstlerinde küçük "Sevinç: tuşu kaydır" yazısı çıkar; seçince yazı sevincin adına döner. Klavyede D, E veya W basılıyken X, Space, C, Sol Shift.
- **Seçince kamera bir kez kesebilir.** Seçtiğin hareket başka bir yöne koşturur; golcü oradan kapanacaksa kamera o anda başka yere geçer (172 golde ikişer seçim denendi; 344 seçimin 111'inde). Seçimden sonra ikinci bir sıçrama yalnız 3 seçimde var, golcünün önü hiçbirinde 0,1 saniye kapanmadı.
- **Sevinç hareketleri** oyunun kendi pozlarından ve yeni yazılmış kol ve gövde pozlarından kuruldu (`goal-celebration-poses.json`). Dışarıdan hareket verisi alınmadı, Blender kullanılmadı. Gerçek bir futbolcuyla özdeşleşmiş hareket yok.
- **Rakipler** donmaz: başı önde yavaş yavaş kendi yarısına yürür, golcü ile kameranın arasına düşen yana çekilir. Kimse ışınlanmaz; herkes motorun bıraktığı yerden ve kendi hızıyla başlar.
- **Duraklatma** gösteriyi olduğu yerde tutar; Devam et ile kaldığı yerden sürer. Başka sekmeye geçmek, devre ve maç sonu ile zorunlu değişiklik gösteriyi bitirir, maç takılmaz.
- **Motor bekler.** Gösteri sırasında maç saati, rastgele sayılar ve kayıt ilerlemez. Bitince motorun 2 saniyelik gol beklemesi bir kerede oynanır ve santra düzeni hazır olur. `src/core/sim` değişmedi.
- **Hazırlık planı** golden önceki son pastır, ne kadar önce olursa olsun: her pasın 60 karesi ayrıca saklanır. Pas yoksa kapılan top, çalım, sürüş ya da dönen top; frikik ve penaltıda topa koşu.
- **Işınlanma.** Sevinç kareleri tekrar kaydına yazılmaz; yalnız topun filedeki yarım saniyesi yazılır, çünkü o sırada herkes motorun yerindedir.
- **Açılar** gol türüne göre sıralı adaylardan denenir; topu ve golcüyü en iyi gösteren kalır. Röveşata yandan, alçaktan ve biraz uzaktan.
- **Ayak izleri** resmin üstünde değil, altındaki kendi şeridindedir; resim şeridin üstünde biter.
- **File.** Yay ve sönüm; artık hiçbir gol üst sınıra dayanmıyor: 8 m/sn'lik top 18, 14'lük 35, 20'lik 49, 26'lık 63, 32'lik 74 cm gerer. Top aynı hesapla yavaşlar. Dalga saniyede 8,5 metre yayılır, 2,6 saniyede söner.

### Denenip çıkarılan: bulanık arka plan

Vuruş planının arka planı önce bulanıktı. Sen beğenmedin, tamamen kaldırdım; istenen açık/kapalı yük ölçümü bu yüzden yok. Vuruş planı şimdi baştan sona net.

## Kendi fikirlerim

İkisi de ayrı ayrı çıkarılabilir; üçüncüsünü eklemedim.

1. **Kameranın küçük tepmesi.** Top fileye çarpınca kale arkasındaki kamera en çok 5 cm sallanıp durur. Çıkarmak için: `goal-show.json` içinde `replay.kick.metresPerPace` 0.
2. **Geç galibiyette bütün takım.** 85. dakikadan sonra öne geçiren golde yalnız yakındakiler değil, bütün takım golcüye koşar. Çıkarmak için: `goal-show-player.js` içindeki `everybodyComes`.

## Kaçan top

Oyuncu topu ileri dokunup koşusunu birden kısınca, çizilen top eski hızıyla yuvarlanmayı sürdürüyordu; oyuncu yeniden depara kalkınca da önünden kaçıyordu. Artık oyuncu yavaşlayınca top ona yetişeceği yerde durur ve geçtiği topa dönmeden yenisine koşmaz (`scene-dribble-ball.js`, `scene-ball-return.js`, `scene-rolling-ball.js`).

| 384 deneme | 0.50.2 | 0.51.0 |
|---|---:|---:|
| Kaçan, 0,5× / 1× / 2× | 8 / 5 / 19 | **0 / 0 / 0** |
| Ayak değmeden yön değiştiren toplam süre, 0,5× / 1× / 2× (sn) | 4,13 / 5,23 / 6,18 | **1,67 / 2,56 / 2,04** |

İkinci satır bir ölçü inceliği taşıyor: bu süre, topa 21 m/s²'den sert ivme verilen anları sayar. 0.50.2'nin itişi (20, sürtünmeyle 21,2) sınırın hemen üstünde, yenisi (19,7) hemen altındaydı; düşüşün bir bölümü bundandır. Kaçan top sayısı bundan etkilenmez.

## Küçük yan değişiklik

Geri geri koşan biri koşarken yüzünü dönünce kolları bir karede yer değiştiriyordu; şimdi 0,2 saniyede sallanarak geçiyor (`arm-turnover.js`). Golden sonra golcüde çok göründüğü için düzelttim, ama aynı kod oyun sırasında da çalışır. Ayaklar ve koşunun kendisi değişmedi.

## Değiştirdiğim eski testler

Otomatik testlerde hiçbir sınır gevşemedi.

| Test | Neden |
|---|---|
| `match-sim-goal-celebrations` | Üç sevinçli eski yönetmeni ve donan rakipleri anlatıyordu. Topun iki elde durması aynen ölçülüyor; gerisini yeni `goal-celebration-choice` ve `goal-celebration-stage` ölçüyor |
| `match-sim-goal-replay`, `match-sim-goal-ball-path`, `ball-in-replay` | Golün kendi tekrar yolu kalktı. Aynı denetimler Duraklat'tan açılan tekrarla sürüyor; sıra ve atlama `goal-show-timeline` ve `goal-show-player`'da |
| `match-sim-crowd` | Tribün görüntüsünün saati artık gösteride. Kadraj denetimi aynı |
| `turn-with-ball` | Kaçan topun dört kaydı eklendi, hızı da söylüyor |
| `preview-build` | Yeni sahneler listede |
| `career-goal-celebrations`, `career-goal-replay` (tarayıcı) | Yeni akış: kaydırarak seçme, Pas ile geçme, sade tekrar |
| `career-sim-3d` (tarayıcı) | Kalkan eski tribün kesmesi yerine yeni gösterinin tribün anını bekler; sevincin ortasında duraklatmayı da dener |
| `stadium-neck-pilot`, `stadium-volume-pilot`, `stadium-player-pilot` (elle çalışan karşılaştırmalar) | Yumruk sevincini ve artık olmayan portre açısını bekliyorlardı; ikisi çıkarıldı. `stadium-player-pilot` artık iki modelin kamera açısını birebir karşılaştırmıyor: gösteri canlı aktığı için duraklatma her seferinde başka kareye denk gelir |

## Önizleme

Sayfanın başında on bir sahne var: Oyuncu modunda sevincini seçme, sekiz gol ve kaçan topun iki kaydı. Yerden plase önceki sürümün, röveşata da 0.50'nin var olan kaydını kullanır. Röveşatada gol bu yüzden 5-8 değil, yaklaşık 2,6 saniye sonra gelir. Kare sayacı duruyor.

Kaçan top sahnelerine telefonu yan tutarak bak: dik tutunca yakın kamera ani depara geç yetişir ve top yaklaşık 0,8 saniye resmin sağında kalır. Kamera 0.50.2'deki gibi; bu sürümde değiştirmedim.

## Denediklerim

- **Bütün testler** (3.019): 3.018'i geçti, biri atlandı (telefondan alınmış gerçek kayıt bekleyen eski test). Bir süre ölçümü, makine aynı anda önizlemeyi de çizerken sınırı aştı; tek başına koşunca geçti. Lint ve derleme temiz.
- **Tarayıcı denemeleri**: `npm run smoke` (69 adım) ve GitHub'da koşan bütün 3B denemeler (on bir tane: 3B maç, kaleci, yıldız hareketleri, akrep, arşiv tekrarı, klavye, gol gösterisi, tekrar, tuşlar) geçti. Gol gösterisi denemesi sevincin ortasında duraklatmayı da sınar; tekrarın ortası filmde izlendi.
- **Önizleme**: bütün sahneler dik ve yatay telefon ekranında gerçek dokunuşla denendi.
- **Filmler**: on iki sevincin her biri, her gol türünden en az bir gol (penaltı ve aşırtma dahil), yatay ve dikey ekran kare kare izlendi.
- **Gerçek telefonda denenmedi.** Kare hızını ve kaydırma hissini telefonda ancak sen görebilirsin.
