# Ayak ve diz titremesi raporu (0.50.1 → 0.50.2)

Topu süren oyuncunun ayakları ve dizleri tek karelik sıçramalarla titriyordu; en çok gol tekrarında ve Yakın kamerada görünüyordu. Kusur tekrarda değil, canlı çizimdeydi: tekrar yalnız çizileni saklıyor.

## Ölçü

`npm run sim:twitch-report -- <çıktı.json> [--speeds=1.25,1.75] [--view=<başka sürümün klasörü>]` aynı maçı iki sürümün çizimiyle oynatır. Kalıcı testi `tests/steady-legs.test.cjs`; aşağıdaki hedefleri canlıda ve gol tekrarında denetler.

- **Titreme:** art arda üç karedeki yol v0, v1, v2. Sıçrama |v1 − (v0 + v2) / 2|; 4 cm'yi geçiyorsa ve |v0 − v2| sıçramanın 0,6'sından küçükse sayılır. Kalkan, duran ya da dönen ayak titremiş sayılmaz.
- **Nerede:** ayak ucu (ToeBase) ve diz (Leg), oyuncunun sahadaki yerine göre. Kalçaya göre değil: kalçanın inip kalkması böylece ayağa yazılmaz. Verdiğin başlangıç değerleri bu tanımla çıkıyor.
- **Kim:** kaleci, kayarak müdahale, düşme ve gol sevinci dışındaki herkes, topu taşıyan ve taşımayan ayrı.
- **Ayar maçları:** Menajer tohum 3 (10. saniyeden), Oyuncu 3 ve 12 (20. saniyeden). **Hiç bakılmayan maçlar:** Menajer 1, 7, 14; Oyuncu 5, 8, 21. Hepsi 30 saniye, saniyede 60 kare. Gol tekrarı: her parçanın son 2,25 saniyesi oyunun yaptığı gibi 0,75 hızda yeniden oynatılır.

## Hedefler (gerçek hız 1,0)

| Saniyede titreme | Hedef | Ayar maçları: önce → sonra | Bakılmayan 6 maç: önce → sonra | Gol tekrarı (bakılmayan): önce → sonra |
|---|---:|---:|---:|---:|
| Topu taşıyan, ayak | ≤ 0,5 | 3,02 → **0,18** | 3,39 → **0,24** | 1,21 → **0,02** |
| Topu taşıyan, diz | ≤ 1 | 5,02 → **0,71** | 5,90 → **0,89** | 2,14 → **0,31** |
| Topsuz, ayak | ≤ 0,2 | 0,55 → **0,11** | 0,59 → **0,13** | 0,25 → **0,04** |
| Topsuz, diz | ≤ 0,6 | 1,86 → **0,43** | 1,95 → **0,48** | 1,12 → **0,22** |
| En büyük ayak sıçraması | ≤ 15 cm | 39,0 → **12,1 cm** | 39,9 → **9,1 cm** | 34,0 → **13,2 cm** |

Bütün hedefler tuttu. Ham sonuçlar: [önce](measurements/twitch-0.50.1.json), [sonra](measurements/twitch-0.50.2.json).

![Aynı top sürme, gol tekrarının 0,75 hızında, kare kare](measurements/steady-legs-replay.jpg)

Aynı koşu, tekrarın her karesi. Üstte arkadaki ayak 195,10'dan sonra iki karede geri düşüp yön değiştiriyor (canlıda tek karede 21 cm); altta iki ayak da yolunu eşit adımlarla alıyor. Önizlemenin ilk sahnesi bu koşudur: topla 4,9 saniye ve 28 metre. 0.50.1'de bu sürede ayak 6, diz 18 kez titriyordu; şimdi ayak hiç, diz bir kez (8 cm).

## Yeni 1× ve 2× hızda

1× tuşu artık 1,25 hızında oynatıyor; her karede daha çok yol geçtiği için aynı hareketin sıçraması da büyür. Bacaklar bu yüzden hızlı maçta ve saniyede 30 karede daha yumuşak salınıyor.

| Saniyede titreme, bakılmayan maçlar | 1× (1,25): önce → sonra | 2× (1,75): önce → sonra |
|---|---:|---:|
| Topu taşıyan, ayak | 3,97 → **0,68** | 5,33 → **1,98** |
| Topu taşıyan, diz | 6,44 → **1,29** | 8,03 → **3,04** |
| Topsuz, ayak | 0,65 → **0,21** | 1,06 → **0,93** |
| Topsuz, diz | 2,29 → **0,71** | 3,41 → **1,99** |
| En büyük ayak sıçraması | 47 → 17 cm | 57 → 39 cm |
| Gol tekrarında topu taşıyan, ayak / diz | 1,17 / 1,81 → **0,07 / 0,25** | 0,59 / 0,91 → **0,12 / 0,25** |

"Önce" sütunu 0.50.1 çiziminin aynı hızda oynatılmış hâlidir. Hedefler 1,0 hız için kondu. 1,25'te topu taşıyan oyuncuda ayak (0,68) ve diz (1,29), topsuz oyuncuda diz (0,71) hedefin biraz üstünde kalıyor. Daha yumuşatmak ayağı topa geç bıraktı ya da yerde kaydırdı, o yüzden zorlamadım.

## Nedenler ve çözüm

Bulduğun nedenlerin hepsi doğrulandı, altısı daha çıktı.

| Neden | Çözüm |
|---|---|
| Topa uzanma başlarken ya da bırakılırken ayak son yerinden başlıyor, bir karelik hareketini yitiriyordu | Ayağın yeri kadar hızı da saklanır; sıradaki kare ikisinden devam eder (`scene-boot-pace.js`) |
| Hedef bir karede başka yere geçince ayak da oradaydı | Ayak hızını en çok bir bacağın yapabileceği kadar değiştirir; hedefi izleyebiliyorsa tam oradadır |
| Ayak 10-13 cm havadayken basmış sayılıp bir karede yere düşüyordu | Basacağı yerin üstünde süzülerek iner, ancak çimde basmış sayılır (`scene-plant.js`) |
| Kalkan ayak bir karede 7 cm yükseliyordu | Kalkış da aynı kurala uyar |
| Diz, ayaktan ayrı sıçrıyordu: yönü bir karede dönüyor, düze yakın bacak çok bükülüyordu | Diz de yeri ve hızıyla devam eder; havadaki ayak bunun için en çok 3 cm pay verir (`scene-knee-pace.js`) |
| Dönen oyuncunun koşusu bir karede tersine çevriliyordu | Birkaç karede döner ve iki koşunun ortak duruşundan geçer (`gait.js`) |
| Göğüsten veya dizden inen top bastığı bacağın içinden geçecekken ayak bir karede 31 cm kaçıyordu | Bacak topu önceden görür; yine de değerse top ona sürtünüp geçer (`scene-ball-clearance.js`) |
| Topa uzanan ayak bir karede en sert gidişten en sert frene geçiyordu | İtişinin iki kare arasında ne kadar değişeceği de sınırlı (`hardestChange`) |
| Topa uzanması yarıda kalan ayak hâlâ 10 m/sn giderken yere konuyordu | O hızda basmaz, adımına havada devam eder (`fastestLanding`) |
| Şut için kalçaya kadar geri çekilen ayak inerken kalçanın dibinden geçiyor, diz bir karede ters dönüyordu | Şutta ayak en çok 50 cm'ye çıkar (`highestDrawMetres`) |
| Gol tekrarında vuruş ve gol anı iki kare arasına düşünce herkes o ana bir karelik yolu sıkıştırıyordu | O an yalnız top için saklanır (`replay.js`); `tests/replay-contact.test.cjs` |

Süzgeç yok: pozun tamamı gecikmez. Motor, motordaki topun yolu ve vuruş anları değişmedi.

**Ani dönüşte geç kalan ayak.** Oyuncu birden döndüğünde top 80-135 cm uzakta kalabiliyor. 0.50.1'de ayak oraya bir karede sıçrıyordu; artık bir bacağın yapabileceği hızla gidiyor. Top, ayak yoldayken kendi başına geri gelmez, en çok 0,05 saniye geç kalacak ayağı bekler (`lagSeconds`). Böylece topun yarım saniyeden uzun geride kaldığı dönüş yok (366 dönüşte 1'den 0'a); ortalama 0,023 yerine 0,03 saniye geride kalıyor.

**Yolda çıkan iki kusur daha giderildi.** Koşarken pas istenen oyuncunun vuracağı ayak, bacağı yetmediği hâlde çimde sürükleniyordu (bir kez 44 cm); artık yetmediği anda kalkar (`scene-push-off.js`). Gökkuşağı ve top sektirmede koşu, ayağı hareketin elinden alıp topa götürüyordu (`scene-multi-air-feet.js`).

## Korunanlar

| Dokuz maç kesiti, 1,0 hız | 0.50.1 | 0.50.2 |
|---|---:|---:|
| Yerinde duran basmış ayak | %99,84 | %99,92 |
| 30 cm'den uzun kayma | 0 | 0 |
| En uzun kayma | 24 cm | 19 cm |
| Ayağın çime en çok gömülmesi (sınır 1 cm) | 0,6 cm | 0,8 cm |
| Bacağın topa en çok girmesi (sınır 5 cm) | 3,7 cm | 3,5 cm |
| Ayak değmeden dönen top | 0 | 0 |
| İnsanın yapamayacağı eklem açısı | %0 | %0 |
| Topla sürekli dönerken bir ayağın 1,5 saniyeden uzun havada kalması (4 dakikada) | 4 | 1 |

22 oyuncunun çizim hesabı kare başına 1,72 ms'den 1,81 ms'ye çıktı: **+0,085 ms** (sınır 0,1; dört maç, on ikişer tur, aynı bilgisayar). Bacak çözücüsünü hızlandırmasam +0,2 ms'ye yakın olacaktı.

## Maç hızları

| Tuş | Gerçek hız: önce → sonra | 60 saniyede oynanan | 7 dakikalık maç |
|---|---:|---:|---:|
| 0,5× | 0,5 → **1,00** | 60,0 sn | 7 dk |
| 1× | 1,0 → **1,25** | 75,0 sn | 5,6 dk |
| 2× | 2,0 → **1,75** | 105,0 sn | 4 dk |

- Üç hızda da aynı tohum aynı maçı verir; her karede eşit oyun süresi geçer, pil dostu modda da. Hepsi `tests/match-speeds.test.cjs` içinde.
- Tuşların adı, kayıttaki değer ve eski yarım maçların seçili tuşu aynı. Gerçek hız hiçbir ekranda yazmaz. Çeviri tek yerdedir (`experimental-match.js`), değerler `match-duration.json` içindedir.
- Gol tekrarı 0,75, yıldız tekrarı 0,35 gerçek hızda kaldı.
- Eskiden kalma bir takılma da giderildi: maçın her dakikasında saha çevresi yeniden çizilirken bir kare duruyordu.

## Yenilenen altın kayıtlar

- **36 sahnelenmiş hareket:** bacak hesabı başka sırayla yapıldığı için 1.572.648 kemik dönüşünün 454'ünde son basamak değişti; gözle fark yok.
- **Ayarlar ekranı:** "Maç süresi"nin altındaki yazı. Gerekçeler [altın kayıtların notunda](../tests/golden/README.md). Hiçbir test sınırı gevşemedi.

## Bilinen sınırlar

- 1,25 ve 1,75 hızda her karede daha çok yol geçtiği için titreme 1,0 hızdakinden fazladır (yukarıdaki tablo). 1× hızın kare aralığında 146 vuruş denetiminin hepsi geçiyor.
- Yere inmek üzere olan topa son anda uzanan ayak 1× ve 2× hızda parmağa göre en çok 0,02-0,08 saniye kayabilir; eski 2× hızdan az.
