# Top sürme raporu (0.39.0 → 0.40.0)

> 0.40.1 bu sürümdeki doğal olmayan bacak pozlarını düzeltti; güncel ölçümler [bacak eklemleri raporunda](leg-joints-report.md).

Top sürerken bacağın topun içine ne kadar girdiği ve topun nerede yön değiştirdiği, telefonun çizdiği modelin yüzeyiyle ölçüldü: `npm run sim:ball-report -- <çıktı.json> [--view=<başka sürümün klasörü>]`. Araç aynı oyunu iki sürümün çizimiyle oynatır. Ham sonuçlar: [önce](measurements/v2-dribble-touch-before.json), [sonra](measurements/v2-dribble-touch-after.json).

- **Sürüş:** tek başına 75 saniye: sürekli yön değiştiren joystick, düz koşu, yürüyüş, depar. **Maç:** Menajer tohum 1, Oyuncu tohum 3, 20. saniyeden sonra 75 saniye, iki takım birden. **Ağır çekim:** dönüş koşusunun tekrarı. Hepsi saniyede 60 kare; vuruş anları hariç.
- **İç içe geçme:** bir ayakkabı veya bacağın topa 5 cm'den fazla girdiği kesintisiz süre. **Ayaksız dönüş:** topun yönü 35 dereceden fazla değişirken hiçbir ayağın topa 2 cm'den yakın olmaması.

## Önce / sonra

| | İç içe geçme, dakikada | 5 cm'den derin kare | 2 cm'den derin kare | En derin | Ayaksız dönüş |
|---|---|---|---|---|---|
| Sürekli dönerken | 130 → **0** | %20,5 → %0 | %29,7 → **%0** | 10,9 → **1,1 cm** | 19/46 → **0/69** |
| Düz koşu | 150 → **0** | %21,1 → %0 | %22,4 → **%0** | 10,8 → **1,0 cm** | 1/7 → **0/7** |
| Yürüyüş | 218 → **0** | %34,5 → %0 | %52,7 → **%0** | 10,7 → **0,7 cm** | 2/2 → **0/2** |
| Depar | 150 → **0** | %13,5 → %0 | %22,6 → **%0** | 10,9 → **0,7 cm** | 7/18 → **0/9** |
| Menajer maçı | 74 → **0** | %9,2 → %0 | %15,7 → **%0** | 10,8 → **1,6 cm** | 3/7 → **0/28** |
| Oyuncu maçı | 74 → **0** | %11,3 → %0 | %16,2 → %0,04 | 10,8 → 2,2 cm | 8/23 → **0/33** |
| Ağır çekim tekrar | 125 → **0** | %22,5 → %0 | %29,9 → %0,05 | 10,8 → 3,1 cm | 7/12 → 2/23 |

- Oyuncu maçındaki 2,2 cm tek bir karedir: omuz omuza mücadelede iki oyuncunun ayağı topu aynı anda sıkıştırır.
- 9 çalımın iki yöne yapılışında ve ilk kontrolde en derin iç içe geçme 1,6 cm.
- Ayarda kullanılmayan 8 dönüş koşusu ve 6 maçta (toplam 327 saniye top sürme) 270 dönüşün 269'unda ayak toptaydı.

Ayaklar yerinde kaldı: 3 cm'den az kayan temasların payı 0.39.0'da %99,96-99,98, şimdi **%99,98**. Tek karede 35 cm'den uzun sıçrama iki maçta 1'den 0'a indi.

## Sebep

- **Ayağın hedefi topun merkeziydi** (`scene-ball-reach.js`, `withinReach`). Kemik topun ortasına gidince ayakkabı topun içine giriyordu.
- **Top kendi kendine kayıyordu** (`ball-possession.js`, `rolledBallPosition`). Motor topu oyuncunun önündeki noktada tutar; yön değişince top düz çizgiyle yeni noktaya gider, çizilen bacaklar arada kalır.

Yalnız hedefi geri almak ve ayağı yana açmak ikinci sebebi çözmüyor: top yine kendi kayıyor, bacak ondan kaçıyor. Bacağın gereğinden açık durması ve basan ayağın kayması buradan geliyordu.

## Çözüm

**Motor değişmedi.** Çizim, sürülen topu kendisi yuvarlar; topun yönü yalnız çizilen bir ayak ona değdiği karede değişir. Ayrıntısı: [match-sim.md](match-sim.md), "Top sürerken ayak ve top".

- **Düz koşu:** ayak topu iki adımda bir üstüyle öne açar.
- **Dönüş:** topun dışında kalan ayak iç ya da dış vuruşla çevirir.
- **Keskin dönüş, geri dönüş ve durma:** ayak topa tabanıyla basar ve çeker. Durunca top ayağın yanında bekler.
- **Dokunmayan bacak** topun etrafından veya üstünden geçer. Yere basan ayak yerinde kalır, top onun etrafından gider.
- Yapay zekâ oyuncuları, rakip takım, Menajer ve Oyuncu modu aynı koddan geçer. Ağır çekim, çizilen topu ve bacakları kaydeder.

Joystick tepkisi, dönüş hızı, oyuncu hızı, top kapma, gol, şut ve top kaybı birebir aynıdır: `src/core` içinde yalnız `presentation/` değişti ve altın kayıtlar değişmeden geçiyor. Bu yüzden 300 maçlık karşılaştırma gerekmedi.

## Maliyet

22 oyuncunun bir karedeki çizim hesabı, aynı makinede, ekran kartı hariç, ikişer ölçümün ortalaması: 1,66 → 1,76 ms, yani **yaklaşık +0,1 ms** (ölçümler arasındaki oynama da bu kadar). Tekrar kaydı kare başına yaklaşık 0,05 ms ekler. Gerçek telefonda ölçülmedi; önizlemenin üst çubuğu kare hızını gösterir.

## İstenenin dışında eklenenler

- **Topa uzanma.** Top uzaktaysa oyuncu yalnız bacağını değil kalçasını da indirip o yana kaydırır; tabanla çekerken gövdesi topun üstüne yatar.
- **Dokunuşun ritmi.** Koşu adımının temposu topa göre ayarlanır: ayak topa adımının sonunda gelir, dokunduğu yerde yere basar ve koşu kesilmeden sürer.

## Bilinen sınırlar

- Ağır çekimde tek tek karelerde bacak topa 3-4 cm girebilir (karelerin %1'inden azı). Tekrar, kaydedilen iki kare arasında bacağı en kısa yoldan götürür.
- Motorda oyuncu bazen topundan 2 metreye kadar uzaklaşır; o anlarda top yolunu bükerek ona yetişir.
- Oyuncu yerinde hızla dönerken top arada bir ayak değmeden dar bir yay çizer (270 dönüşte 1).
- Topa basılı çekişte ayak 1,3 saniyeye kadar havada kalabilir.
- Göğüsten inen ve havadaki toplar, eller ve vuruşun kendisi eskisi gibidir.
- Gerçek telefonda denenmedi.

## Testler

Yeni: `ball-at-feet` (dönüş, düz koşu, depar, yürüyüş, iki maç, ağır çekim, keskin dönüş, durma) ve `ball-at-feet-moves` (9 çalım ve ilk kontrol). İkisi de iç içe geçmeyi en çok 2 cm'ye, ayaksız dönüşü sıfıra bağlar.

Değişen testler:

- `touch-boot-motion` artık motorun dokunuşlarını değil çizilen topun yön değiştirdiği anları denetler.
- `strike-swing-motion`: koşarken pasta vuran ayağın en yüksek hızı 18'den 21 m/sn'ye çıktı, koşarken topukta geriye açılma şartı kalktı; ayak artık adımın ortasında topun yanında olabiliyor.
- `strike-on-the-run`: yavaş koşuda geçerli olan 0,68 saniyelik en uzun adım payı her hızda geçerli oldu; topla atılan adımlar serbest koşudan kısa, ölçü onlara göre kalıyordu.
- `standing-foot`: topu müdahaleden önce kazanmış oyuncu denetimden çıktı; o artık topla koşuyor.
- `match-sim-replay` ve `match-sim-automatic-replay`: tekrar artık saniyede 20 kare sakladığı için kare sınırı 180'den 360'a çıktı; bellek sınırı aynı.
- `match-sim-presentation` ve `match-sim-restoration`: koşu pozu denetlenirken top koşan oyuncudan uzağa kondu.
