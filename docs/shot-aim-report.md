# Şut nişanı raporu (0.43.0 → 0.43.1)

Oyuncu modunda joystick kaleyi gösterirken atılan şutların üçte biri direklerin dışına nişanlanıyor, gol sayısı şansın üçte birinde kalıyordu. Nişan düzeldi: aynı şutlarda hedefin tamamı direklerin içinde, gol sayısı beklenenin %91'i.

Ölçüm: `npm run sim:aim-report -- [çıktı.json] [--fixtures=12] [--first=0] [--view=<başka sürümün klasörü>] [--shots]`. Kariyer maçlarının ilk yarısında, kullanıcının oyuncusu topla kaleye 22 metreden yakınken en az bir saniye arayla an seçilir. Her an 12 kez oynanır: joystick kalenin 3 m solunda, ortasında, 3 m sağında ve boşta; gerçek şut düğmesi 0,1, 0,4 ve 0,7 saniye basılı. Ham sonuçlar: [önce](measurements/shot-aim-before.json), [sonra](measurements/shot-aim-after.json).

## Önce / sonra

Ayarda kullanılmayan 100 maç (200-299), iki sürümde aynı anlar. Joystick kaleyi gösterirken:

| | Şut | xG | Gol | Gol / xG | Hedef direklerin içinde |
|---|---|---|---|---|---|
| **Hepsi** | 5.213 → 5.210 | 434 → 433 | 125 → **393** | %29 → **%91** | %69 → **%100** |
| 0-12 m | 1.812 → 1.814 | 308 → 308 | 113 → 288 | %37 → %94 | %62 → %100 |
| 12-18 m | 2.091 → 2.087 | 99 → 99 | 9 → 85 | %9 → %86 | %72 → %100 |
| 18 m üstü | 1.310 → 1.309 | 27 → 27 | 3 → 20 | %11 → %75 | %74 → %100 |
| Sol | 1.737 → 1.739 | 141 → 142 | 32 → 120 | %23 → %85 | %67 → %100 |
| Orta | 1.732 → 1.732 | 145 → 145 | 25 → 117 | %17 → %81 | %69 → %100 |
| Sağ | 1.744 → 1.739 | 149 → 147 | 68 → 156 | %46 → %107 | %71 → %100 |
| 0,1 sn basış | 1.875 → 1.875 | 142 → 142 | 35 → 125 | %25 → %88 | %70 → %100 |
| 0,4 sn basış | 1.724 → 1.725 | 146 → 147 | 47 → 160 | %32 → %109 | %69 → %100 |
| 0,7 sn basış (dolu çubuk) | 1.614 → 1.610 | 146 → 144 | 43 → 108 | %30 → %75 | %67 → %100 |

- Joystick boşta: 1.748 şut, xG 136, gol 98 → 89 (%72 → %65). Köşeyi eskisi gibi kendi seçer; fark şans payı içinde.
- Görülmemiş başka 100 maçta (100-199, kaleci öndeyken hız düzeltmesinden önce) sonuç %97'ydi: 4.647 şut, xG 341, gol 331. Aynı an 9 kez oynandığı için goller birbirinden bağımsız değil; iki sonucun arası şansın payını gösterir.
- 18 metreden uzakta ve dolu çubukta sonuç hedef aralığının (%80-120) biraz altında. Uzakta örnek küçük: 27 xG'den 20 gol. Dolu çubuğun şutları %20 yana ya da üste gidiyor (kısa basışta %4); fazla basmanın bedeli bu.

## Sebepler

1. **Nişan topun yerini bilmiyordu** (`manual-strike.js`, `shotBearing`). Hedef yalnız joystickin açısından hesaplanıyordu, oyuncu hep kalenin tam karşısındaymış gibi. Yandan kaleye 45 dereceden dik gösterince hedef direğin dışına çıkıyordu. Yalnız bu düzelince ayar maçlarında oran %33'ten %100'ün üstüne çıktı: maçların genelinde ayrı bir blok, vuruş süresi ya da kaleci tepkisi sorunu yok. Bire birde kaleci hâlâ belirleyici (aşağıda).
2. **Kamera kaleyi yatırıyor.** Telefon yan tutulurken sahada 50 derece dönük duran kale, ekranda 8 derecede görünebiliyor. Parmağın ekrandaki kaleyi gösterince saha yönü metrelerce kayıyordu. Dokunmatikte şut yönü artık kameranın gözünden okunuyor.
3. **Nişan, bırakma ile temas arasında kayıyordu.** Koşarken bu sürede top 1-2 metre ilerliyor. Seçilen nokta artık düğmeyi bırakınca sabitleniyor.
4. **Kaleci öne çıkınca şut yarı hızda çıkıyordu.** Kaleci çizgisinden 6 metreden fazla uzaklaşınca yapay zekâ aşırtmayı düşünür (10 m/s); oyuncunun düz şutu da bu hızı devralıyordu: 22 yerine 10 m/s. Ölçülen anlarda ender (3.800 şutta 19), kaleciyle bire birde sık.

## Şimdi nasıl çalışıyor

- Joystick kalenin neresini gösterirse top oraya gider, en çok oyuncunun kendi köşesine kadar (iyi bir forvette ortadan 2,8 metre). Kalenin yanını gösterirse o taraftaki köşenin içine çekilir. Kalenin tersini gösterirse köşeyi oyuncu seçer.
- Kısa basış yerden (15 cm) ve isabetli; dolu çubuk 2,3 metreye nişan alır, sapması iki katına yakın ve üstten gidebilir.
- Iskalama yetenek, soğukkanlılık, baskı, denge ve basıştan gelir; yapay zekânın şutuyla aynı formül.
- Sağ, sol ve orta; 12 yerden, sahanın iki yönünde, telefonun iki tutuluşunda testle sabit.

## Nişan halkası (ek fikir)

Şut basılıyken kalede bir halka belirir: ortası hedef, büyüklüğü topun ne kadar sapabileceği. Baskı altında ve dengesizken büyür, top üst direği aşabilecekse kızarır. Ayak topa değince kaybolur. Kale ekranda yoksa kenarda bekler. Kare başına yükü basılıyken 0,012 ms, basılı değilken 0,001 ms'nin altında.

## Yakın köşe, uzak köşe

Yandan gelirken yakın köşe uzak köşeden çok daha verimli:

| | Şut | xG | Gol | Gol / xG |
|---|---|---|---|---|
| Yakın köşe | 1.323 → 1.327 | 98 → 98 | 38 → 144 | %39 → %146 |
| Uzak köşe | 1.259 → 1.256 | 85 → 85 | 9 → 49 | %11 → %58 |

Kaleci topla kale ortası arasındaki çizgide durur. Yandan bakınca bu çizgi uzak köşeye giden topa daha yakındır: "Kaleciyle bire bir" sahnesinde 11 metreden uzak köşeye giden top kaleciye 1,3, yakın köşeye giden 1,9 metre uzaktan geçer. Köşeleri eşit kapatsaydı biraz daha yakın direğe yaslanırdı. Bu, yapay zekânın gollerini de değiştireceği için dokunulmadı.

## Bire bir: kaleciden başka kimse yokken

Önizlemedeki iki sahnede yedi an, üç köşe, üç basış, beş tohum ("Köşeni seç"te beş an; son ikisinde top artık oyuncuda değil):

| Sahne | Şut | xG | Gol | Direklerin dışına nişan |
|---|---|---|---|---|
| Kaleciyle bire bir | 315 | 27,3 | 0 → **7** | 0 → 0 |
| Köşeni seç | 225 | 54,9 | 46 → 32 | 75 → 0 |

- **"Bire bir"de gol artık mümkün ama zor.** 7 golün hepsi yakın köşeye, 18 metreden yakından; uzak köşe ve ortadan gol yok. 11 metreden yakın köşeye 36 şutun 16'sı gol. Kalan sebep nişan değil, kaleci: aynı anlardan yapay zekânın kendi şutu 168 denemede **0 gol**. Şutu görüp yerini almış kaleci uzaktan gelene yetişiyor. xG önünde yalnız kaleci olan şutu olduğundan yüksek değerlendiriyor. Kaleci zayıflatılmadı.
- **"Köşeni seç"te toplam gol düştü, çünkü seçim gerçek oldu.** 0.43.0'da joystick kalenin ortasını gösterince top 3 metre sola, sağını gösterince 2 metre sola gidiyordu; yani dışarı gitmeyen her şut uzak köşeyeydi. Şimdi uzak köşeyi seçince 29,4 xG'den 31 gol (eski sürümün en iyi yönü 32), yakın köşeyi seçince 22, kalecinin durduğu ortayı seçince 2 (köşe başına 120 şut).

## Değişmeyenler

| Ölçü | 0.43.0 | 0.43.1 |
|---|---|---|
| Yapay zekânın 320 maçı (gol, şut, pas, faul, kurtarış…) | — | **birebir aynı** |
| Pas tatbikatı, 200 vuruş (açı, süre, ayak-top) | — | **birebir aynı** |
| Şutta bırakma-temas süresi, ortanca / %90 | 0,283 / 0,340 sn | 0,284 / 0,340 sn |
| Şutta temas anında ayak-top, ortanca / en çok | 12,3 / 13,5 cm | 12,2 / 14,0 cm |
| Gövde ile şut yönü arası, ortanca / %90 / %99 | 9° / 34° / 39° | 1° / 33° / 40° |
| Penaltı 64, serbest vuruştan şut 192, duran toptan pas 256 (aynı girdiler) | — | **birebir aynı** |
| Oyuncunun pası, ara pası, havadan pası ve ortası, 420 vuruş | — | **birebir aynı** |

- Kaleci, topla dönüş, eklem, basan ayak ve gövde teması kodları değişmedi; kalıcı testleri geçiyor.
- Kayıt biçimi aynı (22).

## Film şeritleri

![Sekiz yerden sekiz şut: her şeritte vuruştan 0,3 saniye öncesinden 0,8 saniye sonrasına on kare](measurements/shot-aim-strips.jpg)

Sekiz yerden sekiz şut, oyunun kendi çizimiyle: çizgiye 2 metreden 19 metreye, iki yandan ve karşıdan, iki yarıda, sol ve sağ köşeye. Üst vuruşta gövde hedefe 0-4 derece, ayak içi ve dışıyla vuruşta en çok 35 derece dönük. Kaleye sırtı ya da yanı dönükken basılan şutta oyuncu önce döner, sonra vurur. Tuhaf kare görülmedi.

## Kalıcı testler

- `manual-shot-aim`: 12 yer, iki yön, nişanın tekdüzeliği, basış, baskı, bırakınca sabitlenme, kaleci öndeyken hız.
- `shot-aim-on-screen`: ekrandaki kaleyi gösteren parmak, telefonun iki tutuluşu, halka.
- `player-shot-goals`: 16 görülmemiş maçın ilk yarısı gerçek düğmeyle oynanır (hedef en az %95 direklerin içinde, gol/xG %60-150); 100 maçlık ölçümün dosyası %80-120 ister.
- `preview-build` ve tarayıcıda `smoke:preview`: "Köşeni seç" sahnesi, iki köşeye gerçek dokunuşla.
