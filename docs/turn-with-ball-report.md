# Topla dönüş raporu (0.42.0 → 0.42.1)

Duran ya da topu saklayan oyuncu ters yöne veya yana çıkınca çizilen top arkasında kalıyor, hiçbir ayak değmeden 2-3 saniye peşinden yuvarlanıyordu. Motorun topu, hız, joystick ve denge değişmedi; hata çizimdeydi, düzeltme de orada.

Ölçüm: `npm run sim:turn-report -- <çıktı.json> [--of=rests,turns,manager] [--view=<başka sürümün klasörü>]`. Önizleme kayıtlarını oynatır, telefonun çizdiği her kareye bakar. "Arkada": oyuncu yeni yöne giderken top o yöne göre arkasında.

## Önce / sonra

| | Deneme | 0,5 sn'den uzun arkada | Ortanca | En uzun |
|---|---|---|---|---|
| Durup çıkış: 8 kayıt, 8 yön, 0,5 ve 1,3 sn bekleme, yürüme, koşu, depar | 384 | 127 → **0** | 0 → 0 sn | 3,43 → **0,30 sn** |
| … topun tarafına (0-60 derece) | 132 | 15 → **0** | 0 → 0 sn | 2,88 → **0,27 sn** |
| … yana (60-120) | 120 | 39 → **0** | 0,03 → 0 sn | 3,35 → **0,30 sn** |
| … ters yöne (120-180) | 132 | 73 → **0** | 0,67 → 0 sn | 3,43 → **0,28 sn** |
| Koşarken ani dönüş (90, 135, 180 derece) | 360 | 45 → **0** | 0 → 0 sn | 3,50 → **0,47 sn** |
| … yanında rakip olan üç kayıtta | 126 | 14 → **0** | 0 → 0 sn | 2,45 → **0,27 sn** |
| Menajer modu: 24 yarıdaki 90 derece ve üstü dönüşler, iki takım | 30 | 5 → **0** | 0,02 → 0 sn | 2,25 → **0,30 sn** |
| … rakip 2 metreden yakınken | 8 | 2 → **0** | 0,30 → 0,02 sn | 0,93 → **0,17 sn** |
| Ayarda hiç kullanılmayan beklemeler (0,2, 0,7, 0,9, 2 sn) | 256 | 79 → 2 | 0 → 0 sn | 3,35 → 0,70 sn |
| Ayarda hiç kullanılmayan koşu dönüşü (0,8 sn koşup dönme) | 186 | 32 → 1 | 0 → 0 sn | 3,45 → 0,52 sn |

- **Verilen iki örnek:** `turn-with-ball`, 1,3 sn, aşağı ok: 2,30 → **0 sn**, dokunuş 3 → 8. `under-pressure`, 0,5 sn, sol ok: 2,38 → **0 sn**, dokunuş 1 → 8.
- **Ayaksız gidiş:** 384 çıkışta topun kimse değmeden yön ya da hız değiştirdiği süre toplam 11,3 → **0,2 sn**.
- **İki top buluşuyor:** çizilen top motorunkinden yarım metreden uzakta 1 saniyeden fazla kalan çıkış 99 → **10**, en uzunu 3,27 → 1,83 sn. Ortancası 0,17 → 0,23 sn: top artık ayağın çektiği yoldan dönüyor. Rakip topa uzanınca çizilen top onun ayağının ineceği yere gider.
- **Bacak topun içinde:** en derin 5,5 → **0,5 cm**.

## Sebep

Verdiğin sebep doğruydu: `comeBack`, 0,65 m'den yakın topa bakmıyordu. Ama tek başına onu düzeltmek topu yine ayaksız yürütürdü. Asıl eksik daha önceydi:

1. Çizim, oyuncunun döneceğini bilmiyordu. Dönerken onu duruyor sanıyor, topu bırakıyordu; oyuncu koşmaya başladığında top bacağın yetişemeyeceği yerdeydi.
2. Arkadaki topa hiçbir ayak uzanamıyordu, planlanan dokunuşlar da kolay bozuluyordu: basan ayak topun yolunu kapatıyor, fren sırasında "adım sonu" hep ileri kayıyordu.

## Çözüm

- **Motor niyetini söyler.** Her karede oyuncunun istediği yön, hız ve dönüş hızı (`playerCourse`) çizime verilir. `scene-carrier-path.js` onun yolunu aynı hareket kuralıyla 1,6 saniye önceden görür. Yer tahmini 0,8 saniye sonrası için 20 cm'nin içinde.
- **Dönüş topla başlar.** Yöne göre taban çekişi, ayak içi veya dışı, topuk ya da koşuda arkada kalan bacak seçilir. Topla çıkarken taban biraz daha uzağa uzanır ve başlamış uzanış yarıda kalmaz.
- **Oyuncu topa döner.** Yavaşken gövdesi, ayağı topa yetişecek kadar ona çevrilir. Koştuğu yön ve hız motorundur.
- **Top basan ayağın ve gövdenin çevresinden gider**, kısa olan yandan.
- **Vazgeçen rakip.** Topa uzanıp vazgeçen rakip çizilen topu 1,6 metre geriye savuruyordu; şimdi top oyuncuyla yuvarlanmayı sürdürür. Motor o sırada topu bir kare oyuncudan ayrı saysa bile.
- **Sıkışan top.** Top birkaç ayağın arasındaysa hepsinden kurtulana kadar kayar, havadaki ayak da topta durur. Koşarken vuruşta ayak, son karede göründüğü yerden iner.
- **Düz yürüyüş.** Top bir sonraki adımda da iyi duracaksa ayak o adımı bekler: yürürken topun uzaklığı 0,61 → 0,57 m.

## Film şeritleri

15 dönüş yakından çizilip kare kare bakıldı: 9'u durup çıkış, 4'ü koşarken, 2'si menajer modunda (ikisi de rakip takım). Hepsinde topu bir ayak götürüyor. Aşağıdakiler verilen iki örnek, 0,15 saniyede bir kare: üstte `turn-with-ball`, altta `under-pressure`.

0.42.0: top arkada, ayak değmeden geliyor.

![0.42.0](measurements/turn-with-ball-before.jpg)

0.42.1: ilk karede ayak topta, dönüş topla birlikte.

![0.42.1](measurements/turn-with-ball-after.jpg)

Seçilen dokunuşlar (96 dönüş): 343 kez ayağın içi, dışı veya önü, 107 kez taban, 1 kez topuk. Topuk seçeneği var ama taban ve ayak içi neredeyse her yönde daha rahat.

## Korunanlar

| | 0.42.0 | 0.42.1 |
|---|---|---|
| Motorun kareleri, 12 maç parçası (iki mod, 7.200 kare) | | birebir aynı |
| Sınırı aşan eklem | %0 | %0 |
| Yerinde duran basan ayak, menajer / oyuncu | %99,94 / %99,94 | %99,91 / %99,94 |
| Topa giren bacak, menajer / oyuncu maçı | 3,1 / 0,5 cm | 0,4 / 0,3 cm |
| İç içe geçen gövde, 6 yarı | 0 | 0 |
| Joystickten ilk harekete, ortanca / en geç | 0,02 / 0,03 sn | 0,02 / 0,03 sn |
| Bir karenin çizim işi, dört ölçümün ortalaması | 1,22 ms | 1,25 ms |

Joystick satırı gövdenin dönmeye ya da hızlanmaya başladığı andır. Çizim işindeki fark ölçüm gürültüsü kadar (tek ölçümler 1,14-1,34 ms); profilde topla ilgili kısım yaklaşık %1 arttı.

## Sınırlar

- Fiziksel telefonda ölçülmedi.
- Ayarda kullanılmayan 442 denemenin 3'ünde top yarım saniyeyi aştı (0,52, 0,68 ve 0,70 sn). İkisinde oyuncu yerinde dönerken top tabanından yeni çıkmıştı; oyuncu topa dönüp yetişiyor. Üçüncüsünde motorun topu da 0,93 saniye arkada.
- Çizilen top ile motorunki dönüşten sonra genelde 0,2 saniyede buluşur; 384 çıkışın 10'unda 1 saniyeyi aşar.
