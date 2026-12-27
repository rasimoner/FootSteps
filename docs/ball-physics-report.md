# Gerçek top fiziği raporu (0.43.1 → 0.44.0)

Havadan düşen top artık sekiyor, havada yavaşlıyor, dönüşüne göre kıvrılıyor. 1 metreden yüksekten boş düşen topların tamamı sekiyor (0.43.1'de hiçbiri). "Köşeni seç" sahnesinde uzak köşeye falsolu plasenin golü %21'den %54'e çıktı. Pas isabeti ve gösterilen köşeye şut 0.43.1'deki gibi.

"Bire bir" sahnesinde uzak köşe hâlâ çok zor (aşağıda, "Hedefin altında kalan").

Ham sonuçlar: [önce](measurements/ball-physics-before.json), [sonra](measurements/ball-physics-after.json). Araçlar: `sim:flight-report` (uçuş ve sekme), `sim:finesse-report` (plase), `sim:aim-report -- --played=<sürüm>` (iki sürüm aynı andan vurur).

## Senin ölçümün doğru muydu?

Evet. 6 maçın ilk yarısında (21 dk) 56 düşüş, 0 sekme; iniş hızının ortancası 7,8 m/sn (yaklaşık 3,1 m'den); havada hız oranı 1,00. Sebepler de dediğin gibiydi: iniş anında dikey hız sıfırlanıyordu, hava direnci yoktu, falso yalnız serbest vuruştaydı, çizim topu yatay ilerlemeye göre döndürüyordu.

## Önce / sonra

| | 0.43.1 | 0.44.0 |
|---|---|---|
| 1 m'den yüksekten boş düşen, seken | 0 / 50 | **85 / 85** |
| Sekmede geri gelen yükseklik | 0 | düşüşün %34'ü |
| Havada 0,1 sn'de kalan hız (15 m/sn üstü) | 1,00 | 0,976 |

Sekme satırında 0.43.1 için görülmemiş 6 maç, 0.44.0 için ayarda kullanılan 6 ve görülmemiş 6 maç birlikte.

## Gerçek değerlerle karşılaştırma

| | Gerçek | Oyun |
|---|---|---|
| 2 m'den düşen top, ilk sekme | 0,60-0,85 m (senin aralığın); FA/FIFA çim testi 0,60-1,00 m | 0,67 m, sonra 0,24 ve 0,08 m |
| 50 km/sa, 15 derece yatık gelen topta kalan hız | %45-80 (FA/FIFA testi, kuru ve ıslak) | %68 |
| Aynı hızda 60 derece dik gelen | daha az kalmalı | %60 |
| 1 m'lik rampadan inen topun yuvarlanması | 4-8 m (FIFA) | 5,6 m |
| Direnç katsayısı, yavaş / hızlı top | yaklaşık 0,5 / 0,2 (rüzgâr tüneli) | 0,47 / 0,21, geçiş 12 m/sn |
| 108 km/sa şut, 20 m sonra | direnç katsayısına göre beşte bir kadar yavaşlar | %19 yavaşlar |
| 35 derece çıkan uzun top | çıktığından dik iner | 51 derece iner; havasız 60 m yerine 44 m gider |
| Dönen topun yana itilmesi (kaldırma katsayısı) | ortalama 0,25 (NASA); dönüş oranı 0,19 iken 0,29 (dünya kupası topları) | 0,19'da 0,21; çok dönen topta en çok 0,35. Biraz temkinli |

Yerdeki yavaşlama (1,25 m/sn²) gerçeğe uyuyordu, değişmedi. Kaynaklar: [NASA, topun direnci](https://www.grc.nasa.gov/WWW/K-12/airplane/socdrag.html), [Goff, Physics Today](https://physicstoday.aip.org/quick-study/power-and-spin-in-the-beautiful-game), [NASA, falso](https://nasa.gov/aeronautics/aeronautics-stem/bga/lift-of-a-soccer-ball), [Goff ve Carré](https://eprints.whiterose.ac.uk/id/eprint/98035/), [dünya kupası topları](https://arxiv.org/abs/1710.02784), [FA suni çim koşulları](https://www.thefa.com/GetIntoFootball/Facilities/~/media/Files/PDF/Get%20into%20Football/AGP_Conditions_of_use_in_FA_Comps_2007_08.ashx).

## Şimdi nasıl çalışıyor

- **Topun tek bir yolu var.** Uçuş, sekme, kayma ve yuvarlanma tek yerde hesaplanır (`ball-path.js`). Pas, şut, orta, kaleci, topa koşan oyuncu, nişan halkası ve çizim aynı yola bakar. Eski hesaplar silindi.
- **Dönüşü ayak verir.** Ayağın topa değdiği nokta dönüşü belirler: ayak içi bir yana, dış ayak öbür yana kıvırır; altına vurulan geri döner ve havada kalır, sert vuruş ileri döner ve dalar.
- **Plase kalecinin dışından dolanır.** Var olan hareket: Şut'a bas, parmağını aşağı kaydır. Oyuncu, topu kalecinin durduğu yanın dışından içeri kıvıracak ayağı ve yüzeyi seçer. Halkaya giden noktalar kıvrılan yolu gösterir.
- **Yerden pas önce kayar, sonra yuvarlanır.** 12 m/sn ile çıkan top 0,9 saniye, 8,6 metre sonra tam yuvarlanır. Yavaşlayacağı kadar hızlı çıkar.
- **Direk, gövde, kaleci, ağ ve pano** aynı çarpma hesabını kullanır; yalnız sayıları farklı.
- **Oyuncular sekmeyi okur.** Yüksek topu vardığı yüksekliğe göre baş, göğüs, uyluk ya da ayakla indirir. Kaleci ve savunmacı topun sekip geleceği yere gider.
- **Şutun gücü yoldaki ortalama hızıdır.** Çıkış hızını aynı bıraksaydım hava topu yavaşlatır, kaleciye vakit kalırdı: 11 metreden gol %36'dan %23'e iniyordu. Bu yüzden ayak, havanın alacağını baştan verir.
- Eski kayıttaki havada kalan top aynı yere, aynı anda düşer (kayıt biçimi 23).

## Uzak köşeye falsolu plase

Aynı anlar, aynı kaleci, sahne başına 360-660 şut; parantez içinde ayarda kullanılmayan zarlar.

| Ceza sahası içinden | Gol, 0.43.1 | Gol, 0.44.0 |
|---|---|---|
| **Köşeni seç, plase uzak köşe** | %22,5 (%19,2) | **%56,4 (%52,5)** |
| Köşeni seç, plase yakın köşe | %48,0 (%47,7) | %52,4 (%53,3) |
| Köşeni seç, düz vuruş uzak köşe | %34,2 (%30,8) | %33,9 (%30,8) |
| **Bire bir, plase uzak köşe** | %0,0 (%0,2) | **%1,1 (%1,1)** |
| Bire bir, plase yakın köşe | %38,7 (%38,7) | %50,7 (%49,7) |
| Bire bir, düz vuruş yakın köşe | %43,8 (%42,3) | %45,0 (%44,8) |

Kaleci kodu ve sayıları değişmedi; düz vuruşların aynı kalması bunu gösteriyor. Yeni "Falsolu plase" sahnesinde farklı yön, an ve basışla 42 plasenin 32'si, 21 düz vuruşun 4'ü gol.

### Hedefin altında kalan

"Bire bir"de uzak köşe 12 metreden yakında %0,3'ten %3,3'e çıktı, daha uzaktan hiç gol yok. Kaleci orada yerini almış bekliyor ve topa yetişiyor. Gerçek kalecilerin kıvrılan topu geç okuduğunu gösteren çalışmalar var; bunu eklemek oranı yükseltir ama kaleciyi zayıflatmak olur. İstemediğin için eklemedim; karar senin.

## Pas ve nişan

| | 0.43.1 | 0.44.0 |
|---|---|---|
| Pas isabeti, 1.200 maç | %81,4 | %81,6 |
| Gösterilen köşeye şut, aynı 5.237 an: hedef direklerin içinde | %100 | %100 |
| … çerçeveyi bulan | %26,4 | %25,8 |
| … gol (xG 430) | 458 | 433 |

Aynı şut kaleyi iki sürümde de aynı yerden geçer (ortanca fark 1 cm). Şutlar iki sürümde de 0.43.1 maçlarının anlarından atıldı, 100 görülmemiş maç. Her sürüm kendi maçlarından vurunca gol 458'e 258 çıkıyor; sebep vuruş değil, o maçlarda daha az yakın pozisyon oluşması (xG 430'a 285). 1.200 maçta bu fark kayboluyor: toplam xG −%5.

## Denge: 1.200 görülmemiş maç

| | 0.43.1 | 0.44.0 | Fark |
|---|---|---|---|
| Gol | 1.976 | 2.127 | +%7,6 |
| Şut | 11.375 | 11.201 | −%1,5 |
| İsabetli şut | 5.530 | 5.523 | −%0,1 |
| Kurtarış | 3.554 | 3.396 | −%4,4 |
| Pas isabeti | %81,4 | %81,6 | +0,2 puan |
| Faul | 7.946 | 8.255 | +%3,9 |
| Penaltı | 961 | 911 | −%5,2 |
| Top kazanma (müdahale + araya girme) | 44.090 | 45.088 | +%2,3 |

İstediğin ölçülerin hiçbiri %10'u aşmadı. Denge sayılarına dokunmadım. Golün xG düşerken artması frikiklerden geliyor. Listende olmayan ama %10'u aşanlar ve sebepleri:

- **Korner +%38, taç −%26, dışarı giden şut +%31.** Eskiden kaleciden ya da gövdeden dönen top çimde az yavaşlayıp taç çizgisine kadar kayıyordu (bir ölçümde 1.441 tacın 381'i kurtarıştan sonraydı, şimdi 5'i). Şimdi top fiziğe göre döner ve daha çok kale çizgisinden çıkar.
- **Havada topa vurma +%85 (387 → 715), uzaklaştırma +%123 (162 → 361), orta +%14.** Eskiden düşen top yere yapışıyordu. Şimdi sekip kalkıyor, oyuncular havada karşılıyor.
- **Frikikten gol yaklaşık 3 kat.** 600 maçta 469 frikik şutundan 33 gol, şimdi 533'ten 91. Toplam gol artışının yarıdan fazlası buradan. Sebep: hava topu yavaşlattığı için aynı sürede kaleye varan top daha hızlı ve daha dik çıkıyor (dikey 7,6 yerine 9,3 m/sn) ve barajın üstünden yarım metre açıkla geçiyor; önceki açıklık 27 cm idi. Barajdan dönen 200 maçta 48'den 20'ye indi. Kaleci değişmedi, ama daha çok top ona kadar geliyor. Sebebi sınamak için frikiği daha düz giden bir vuruşla (geri dönüşlü, top barajın tepesi hizasında gider) denedim: 200 maçta barajdan dönen 57, gol 13 oldu. Aynı 200 maçta 0.43.1 8, bu sürüm 40 gol. Yani sebep barajın aşılması. Denemeyi oyuna almadım; bu bir denge kararı, senin.
- **Direkten dönen +%22 (258 → 314).** Direğe çarpan top artık gerçek açıyla geri geliyor.

## Kendi eklediğim fikirler

1. **Seken topa gelişine vuruş.** Top sana gelirken Şut'a basıp bırakırsan ve top sekip kalkıyorsa oyuncu durdurmadan vurur: yarım vole ya da vole. Yeni tuş yok. Sapması biraz fazla.
2. **Ağ topu tutuyor.** Gol olunca ağ çarptığı yerden esner, top ağda yavaşlayıp dibine düşer.

## Korunanlar

| | 0.43.1 | 0.44.0 |
|---|---|---|
| Kaleci topa 90 dereceden fazla dönük, resim payı | %0,15 | %0,20 |
| … şut anında | 0 | 0 |
| Çizilen kurtarışta el topa değiyor | 25 / 25 | 23 / 23 |
| Duran savunmacı topa 90 dereceden fazla dönük | %2,94 | %2,52 |
| Topla dönüşte topun en uzun geride kalışı (744 dönüş) | 0,47 sn | 0,47 sn |
| Joystick boşta, baskı altında kaybedilen top (30 başlangıç) | 26 | 26 |
| İç içe geçen gövde | 0 | 0 |
| Sınırını aşan bacak eklemi | %0 | %0 |
| Yerinden kaymayan basan ayak, menajer / oyuncu | %99,93 / %99,78 | %99,87 / %99,74 |
| Vuruş anında ayak-top, ortanca, menajer / oyuncu pası | 12,4 / 12,1 cm | 12,3 / 12,1 cm |
| Topun ayağa en çok girişi, menajer / oyuncu | 0,3 / 0,8 cm | 0,1 / 0,3 cm |

İki sürümün maçları farklı oynandığı için küçük farklar beklenir. Topsuz oyuncularda bacağın iki resim arasında savrulması 24 maçlık örnekte 17'den 36'ya çıktı. Tek tek baktım: çoğu kayarak müdahale ve baraj sıçraması. Bu hareketlerin çizimi değişmedi, aynı anları iki çizim de aynı gösteriyor; o anlar bu örnekte daha sık.

## Motorun hızı

| | 0.43.1 | 0.44.0 |
|---|---|---|
| Bir kareyi çizme, menajer / oyuncu (aynı kareler) | 2,09 / 1,86 ms | 2,06 / 1,87 ms |
| 0,1 sn'lik motor adımı, oyuncu modu | 0,13 ms | 0,14 ms |
| Şut'a basılıyken nişan, kare başına | 0,005 ms | 0,05 ms |
| Ekransız tam maç | 1,4-1,7 sn | 1,5-1,8 sn |

Kare başına iş aynı; yalnız Şut'a basılıyken kıvrılan yol 0,05 ms ekler. Ekransız maç %3-7 yavaş. "Tam maç 2 saniyenin altında" testi bu makinede ilk maçta iki sürümde de geçmiyor (0.43.1: 2,1-2,7 sn, 0.44.0: 2,1-2,2 sn).

## Film şeritleri

![Altı an: falsolu plase, sekme, yarım vole, göğüsle indirme, direkten gol, kaleciden dönen top](measurements/ball-physics-strips.jpg)

Yukarıdan aşağı: falsolu plase (top önce dışarı gider, sonra direğin içine kıvrılır), sekme, yarım vole, göğüsle indirme, direkten ağa giden gol, kaleciden dönen top. Toplam 24 ana yakından baktım; ayrıca uyluk, uzun top, korner, frikik, taç, degaj, blok ve ağır çekim. Düzelttiklerim: yüksek top oyuncuya varmadan kontrol ediliyordu (göğüsle arasında 33 cm vardı, şimdi 4 cm), yarım volede ayak geç kalkıyordu.

Kalan kusur: uzaklaştırılan bazı ortalarda top, kafa vuran savunmacının 20-30 cm üstünden geçiyor; oyuncu sıçramıyor. 0.43.1'de de böyle.

## Kalıcı testler

- `ball-physics`, `ball-spin-in-play`: gerçek değerler, dönüş, motorla çizimin 2 cm'den yakın olması, topun çime girmemesi.
- `half-volley-on-demand`, `match-sim-first-control`: gelişine vuruş, yüksek topu indirme.
- `pass-way`: pası düşünen oyuncunun baktığı yol ile topun gittiği yol aynı.
- `ball-in-replay`: ağır çekimde kıvrılan gol aynı yerde ve aynı dönüşte.
- `preview-build` ve `smoke:preview`: üç yeni sahne, gerçek dokunuşla.
