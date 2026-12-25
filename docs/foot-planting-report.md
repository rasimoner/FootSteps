# Ayak basma raporu (0.38.0 → 0.39.0)

Yere basan ayağın kayması bütün maçta, iki modda ve 22 oyuncuda aynı araçla ölçüldü: `npm run sim:foot-report -- <çıktı.json> [--view=<başka sürümün klasörü>]`. Araç aynı maçı iki sürümün çizimiyle oynatır. Ham sonuçlar: [önce](measurements/v2-foot-planting-before.json), [sonra](measurements/v2-foot-planting-after.json).

- **Menajer:** tohum 1. **Oyuncu:** tohum 3, betikle hareket eden joystick ve tuşlar. İkisi de 20. saniyeden sonra 75 saniye, saniyede 60 kare.
- **Temas:** ayakkabı tabanının çime 1,5 cm'den yakın olduğu kesintisiz süre (en az 0,04 sn). **Kayma:** ayağın bastığı noktadan en çok ne kadar uzaklaştığı.
- **Ayakta değil:** kayarak müdahale, düşme, kaleci dalışı, gol sevinci.

## Önce / sonra

| Ayakta olan bütün oyuncular | Menajer: önce → sonra | Oyuncu: önce → sonra |
|---|---|---|
| Kayması 3 cm'nin altındaki temas | %56,1 → **%99,98** | %53,0 → **%99,96** |
| 30 cm'den fazla kayma, dakikada | 417 → **0** | 428 → **0** |
| En uzun kayma | 157 cm → 4 cm | 178 cm → 16 cm |
| En derin çime girme | 14,7 cm → **0,7 cm** | 16,6 cm → 1,3 cm |
| 1 cm'den derin ayak (karelerin payı) | %2,53 → %0 | %3,26 → %0 |
| Tek karede 35 cm'den fazla sıçrama | 34 → **0** | 36 → 1 |
| Kalçanın sarsıldığı kareler | %2,31 → %1,17 | %2,77 → %0,98 |

3 cm'nin altındaki temasların payı duruma göre:

| Durum | Menajer: önce → sonra | Oyuncu: önce → sonra |
|---|---|---|
| Yavaşlarken | %54 → %100 | %51 → %99,9 |
| Dururken | %12 → %100 | %6 → %100 |
| Yürürken | %23 → %100 | %27 → %99,8 |
| Hızlanırken | %77 → %100 | %74 → %100 |
| Koşarken | %79 → %100 | %78 → %100 |
| Dönerken | %4 → %99,5 | %2 → %100 |
| Kaleci | %9 → %100 | %15 → %100 |

Oyuncu modunda kalanlar tek tek: elastico çalımında topu iten ayak 16 cm gider (hareketin kendisi), bir karede bir ayak 1,3 cm çime girer, tek sıçrama 7 m/sn'yle koşan ayağın kendi savruluşudur (36 cm).

Ağır çekim tekrar, dört ayrı maç kesitinde: 3 cm'nin altındaki temas %8-47'den **%98-100**'e, en derin çime girme 5-8 cm'den **0,6 cm**'ye geldi.

## Sebep

- **Asıl sebep adımın hıza uymaması.** Koşu 6 m/sn'de ve dümdüz kaydedilmiş. Fren yapan, yan koşan ve dönen oyuncuda bacaklar yanlış yöne ve yanlış uzunlukta gidiyordu; ayak kilidi bunu en çok 40 cm gizleyip ayağı bırakıyordu.
- **Kilit bırakılırken ayak sürükleniyordu** (`plantFadeSeconds`). Süreyi kısaltmak tek başına daha kötü sonuç verdi: 439 yerine 669 uzun kayma.
- **Durunca kilidin açılması** (`minimumPlantSpeed`) 439 uzun kaymanın yalnız 41'ini açıklıyor; dururken ise asıl sebep oydu.
- **Kaleciler kilidin dışındaydı** (`canPlantFeet`); temaslarının yalnız %14'ü yerinde kalıyordu.

Bu dört ayar kaldırıldı. Yeni düzen [match-sim.md](match-sim.md)'nin "Yere basan ayak" bölümünde anlatılır.

## Hareketler

- **Durma.** Yürürken 1-2, hafif koşuda 2-3, tam hızda (5,7 m/sn) 4-5 fren adımı; gövde geriye yatar, sonra iki ayak yerde sabit kalır. Motor tam hızdan 1,3 saniyede duruyor. Oyuncu hızı değişmediği için bu sürede üç adım yetmez, ayak yine kayardı.
- **Yerinde dönüş.** Ayak en çok 30 derece kadar geride kalır, sonra küçük bir adımla döner.
- **Yön değiştirme.** Ayak itişin tersine, dışa basar: sert yan itişlerde dış ayağın yerde olduğu süre %10'dan %34'e çıktı.
- **Kayarak müdahale ve düşme.** Eskiden vücut tek karede yere iniyor, ayak 1,4 metreye kadar sıçrıyordu. Artık son duruşundan 0,16 saniyede geçer; ayak topa temastan önce uzanır.
- **Koşusuz serbest vuruş.** Vuran ayak topa tek karede atlamaz, son anda kalkıp topa gider.

## Maliyet

22 oyuncunun bir karedeki çizim hesabı, aynı makinede, ekran kartı hariç: menajer 0,91 → 1,50 ms, oyuncu 0,84 → 1,33 ms; yani **yaklaşık +0,5 ms**. Dört kat yavaş bir telefonda bu 2 ms eder; 60 kare/sn için bir karenin payı 16,7 ms'dir. Gerçek telefonda ölçülmedi: önizlemenin üst çubuğu kare hızını gösterir. Ağır çekim tekrarda kare başına ayrıca 0,2-0,3 ms eklenir.

## İstenenin dışında eklenenler

- **Ağırlık aktarma.** Gövde ivmeye karşı yatar (frende geriye, dönüşte içeri, kalkışta öne), dizler yükü alırken esner.
- **Daha alçak ve sakin kalça.** Koşarken kalça 6 cm alçaldı, inip kalkması yarıya yakın azaldı. Arkadaki ayak yerde daha uzun kalır, oyuncu zıplayarak değil basarak koşar: 3-4,5 m/sn'de iki ayağın birden havada olduğu süre %56'dan %46'ya indi.
- **Ağır çekim tekrar.** Aynı kaymalar tekrarda da vardı; o da düzeltildi.

## Oyunu etkileyen tek değişiklik

Takım arkadaşı topu sürerken kendi kalecisi elinden almaz. Kural iki kariyer modunda ve rakip takımda aynıdır. Diğer değişiklikler yalnız çizimdir: tuş tepkisi, oyuncu hızı ve denge ayarları aynıdır.
