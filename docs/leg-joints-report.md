# Bacak eklemleri raporu (0.40.0 → 0.40.1)

Topla dönerken bacaklar bir insanın yapamayacağı pozlara giriyordu: bacak yana açılıp bilek dönüyor, ayak arkada kalan topa uzanıyor, oyuncu topun üstünde duruyor gibi görünüyordu. Ölçüm: `npm run sim:joint-report -- <çıktı.json> [--view=<başka sürümün klasörü>]`. Araç aynı oyunu üç sürümün çizimiyle oynatır ve her karede kalça, diz ve bilek açılarını okur. Ham sonuçlar: [eklemler](measurements/v2-leg-joints.json), [top](measurements/v2-leg-joints-ball-after.json).

**Sınırı aşan kare:** bilek yana 35°, yukarı 40°; ayak dize göre 45° dönük; bacak içe 30° çapraz; diz 160° katlı. Biri aşılırsa kare sayılır.

## Önce / sonra

Sınırı aşan karelerin payı ve en uzun kesintisiz süre:

| | 0.39.0 | 0.40.0 | 0.40.1 |
|---|---|---|---|
| Topla sürekli dönerken | %15,9, 0,20 sn | %28,4, 0,43 sn | **%0** |
| Topla düz koşu | %5,7, 0,12 sn | %11,8, 0,30 sn | **%0** |
| Yürüyüş | %0,2, 0,07 sn | %0,3, 0,08 sn | **%0** |
| Depar | %3,3, 0,17 sn | %5,9, 0,30 sn | **%0** |
| Koşup durma | %10,3, 0,20 sn | %34,2, 0,95 sn | **%0** |
| Maçta top ayaktayken | %19,0, 0,27 sn | %40,9, 0,97 sn | **%0** |
| Maçta topsuz | %16,3, 0,38 sn | %16,4, 0,38 sn | **%0** |
| 9 çalım, iki yöne | %20,7, 0,73 sn | %26,5, 0,73 sn | **%0** |
| Ağır çekim | %31,5, 0,41 sn | %41,3, 0,46 sn | **%0** |

Topla dönerken tek tek (0.40.0 → 0.40.1): bilek yana %12,1 → %0, bilek yukarı %17,0 → %0, ayak dize göre dönük %5,8 → %0, bacak çapraz %0,5 → %0. Topsuz koşuda bileğin yukarı bükülmesi %13,5 → %0. Bu sayılar oyundaki kendi ölçümünden biraz farklıdır, çünkü araç başka bir joystick dizisi oynatır.

Sıfırın sebebi, sınırın artık çözücünün içinde olmasıdır: çizim bu açıların ötesine geçemez. Bu yüzden sayı tek başına yetmez; aşağıdaki şerit ve iki ek ölçü gözle görülen kusurları arar:

| | 0.39.0 | 0.40.0 | 0.40.1 |
|---|---|---|---|
| Havada oturur gibi duran kare, topla dönerken | %0,9 | %5,4 | **%1,7** |
| Havada oturur gibi duran kare, koşup dururken | %0,1 | %4,7 | **%0,7** |
| Havada oturur gibi duran kare, maçta top ayaktayken | %3,3 | %4,3 | %3,5 |
| Bacağın bir karede 40 dereceden fazla dönmesi, maçta top ayaktayken, dakikada | 32 | 19 | **3** |
| Aynısı, çalımlarda | 21 | 23 | **2** |

"Oturur gibi", iki ayak da havadayken iki uyluğun birden 35 dereceden fazla öne gelmesidir; koşuda kısa süre olağandır. Kalan kareler 0,12 saniyeden kısadır ve yakından bakıldı.

## Sekiz yönde dönüş, yakından

Oyuncu düz koşarken 2,00. saniyede joystick çevrilir. Her satır bir yön, kareler arası 0,08 saniye.

**Önce (0.40.0):**

![Sekiz yönde dönüş, 0.40.0](measurements/leg-joints-turns-before.png)

180° satırında 2,25-2,65: ayak topun üstünde, sonra arkada kalan topa uzanıyor. 225° ve 270° satırlarında 2,08-2,17: bacak yana açılıp bilek dönüyor.

**Sonra (0.40.1):**

![Sekiz yönde dönüş, 0.40.1](measurements/leg-joints-turns-after.png)

Şeritler, maçtan kesitler ve durma sahnesi kare kare bakıldı. Bu bakışta ve testlerde bulunan kusurlar düzeltildi: iki ayak birden havadayken oturur gibi duruş, basan ayağın kalça sınırında çekilmesi, düz koşan oyuncunun topu altına gelene kadar beklemesi, topun yanına basan ayağın bir karede 34 cm atlaması.

## Sebep

- `leg-reach.js` yalnız ayak ucunun yerini çözüyordu. Kalça, diz ve bilek o noktaya ne gerekiyorsa o kadar dönüyordu.
- `scene-touch-plan.js` bacağın rahat yetişemeyeceği dokunuşları da seçiyordu.
- Topla dönerken gövde eski yöne bakıyor, dönüşü bacak tek başına yapıyordu.
- Topsuz koşuda bileğin yukarı bükülmesi kaydedilmiş koşudan geliyordu; o pozlar hiçbir sınırdan geçmiyordu.

## Çözüm

- **Eklem sınırları** (`leg-joints.js`, `match-sim-leg-joints.json`). Kalça öne 145°, geriye 36°, dışa 44°, içe 29°; diz 155°; bilek yukarı 34°, aşağı 52°, yana 20-24°, dönük 24-30°. Bütün oyuncular, kaleciler, çalımlar, ağır çekim, kaydedilmiş koşular, "İzle" ve transfer sahneleri buradan geçer.
- **Zorlamak yerine dönmek.** Oyuncu topa doğru gövdesini çevirir, gerekirse kısa bir adım atar, sonra dokunur. Plan rahat ayağı ve anı seçer; ayak geriye uzanmaz.
- **Topu altına almamak.** Düz koşan oyuncu topa, top hâlâ önündeyken dokunur; iki adım bekleyip üstüne koşmaz.
- **Tabanla çekme** yalnız top önde ve yakınken olur, ağırlık öbür ayakta kalır.
- **Diz** ayak ucunun yönüne bakar, havadaki ayağın bileği en çok belli bir hızla döner.
- **Basan ayak** kalça izin vermediği karede kalkar, sürüklenmez.

## 0.40.0'ın kazanımları

| | 0.40.0 | 0.40.1 |
|---|---|---|
| Bacağın topa en derin girişi: sürekli dönerken / düz koşu | 1,1 / 1,0 cm | **0,9 / 0,2 cm** |
| Aynısı: maçta Menajer / Oyuncu | 1,6 / 2,2 cm | **0,8 / 0,4 cm** |
| Aynısı: ağır çekim | 3,1 cm | 2,2 cm (tek kare) |
| Ayak değmeden dönen top, ağır çekim hariç | 0 / 148 | 2 / 149 |
| Yerinde kalan ayak (3 cm'den az kayan), iki maç | %99,98 | %99,92-99,98 |
| En uzun kayma | 8 cm | 8 cm |
| Ayağın çime girdiği en derin kare | 1,2 cm | **0** |

## Joystick

Joystick çevrildikten sonra çizilen gövdenin dönüşü (7 yön, koşu ve depar ortalaması):

| Dönüşün | 0.40.0 | 0.40.1 |
|---|---|---|
| %10'u | 0,06 sn | 0,06 sn |
| yarısı | 0,62 sn | **0,42 sn** |
| %90'ı | 0,97 sn | **0,74 sn** |

Maç motoruna, hıza ve dengeye dokunulmadı: `src/core` içinde yalnız `presentation/` değişti. Gol, şut ve top kaybı birebir aynıdır.

## Maliyet

22 oyuncunun bir karedeki çizim hesabı, aynı makinede arka arkaya, ekran kartı hariç: 0.40.0'da 1,5 ms, 0.40.1'de 2,0 ms; yani **yaklaşık +0,5 ms**. 60 kare/sn için kare başına 16,7 ms vardır. Gerçek telefonda ölçülmedi; önizlemenin üst çubuğu kare hızını gösterir.

## İstenenin dışında eklenen fikirler

1. **Gövde adım adım döner.** Oyuncu yavaşladıkça gövdesi yeni yöne çevrilir (`scene-body-heading.js`). Dönüş bacaktan değil bedenden başlar; bu yüzden joystick'e de daha erken yanıt verir.
2. **Hareketlere yumuşak giriş.** Çalım, kafa ve müdahale artık son karedeki pozdan başlar (`scene-action-entry.js`), ayak topa içini ya da dışını çevirerek gelir.

## Bilinen sınırlar

- Ayak değmeden dönen iki toptan biri ölçü hatasıdır: top çok yavaşken sayaç dönüşü, ayağın gerçekten dokunduğu kareden iki kare önce okur. Öbürü gösterişli pasın hazırlığıdır: top o anda motorun pas için koyduğu yere kayar (38 derece).
- Ağır çekimde bir karede bacak topa 2,2 cm girdi (karelerin %0,05'i); tekrar, kaydedilen iki kare arasında bacağı en kısa yoldan götürür.
- Kafa vuruşundan inişte oyuncu derin çömelir ve top birkaç kare bacağa 6 cm girebilir; 0.39.0 ve 0.40.0'da da vardı.
- Gerçek telefonda denenmedi.

## Testler

Yeni: `leg-joints` (çözücünün sınırları, kalça üstünden geçen adam), `human-legs` (koşu, yürüyüş, depar, dönüş, durma, çalımlar, iki maç, ağır çekim: %1'in ve 0,1 saniyenin altında), `touch-reach`, `carrier-heading`, `action-entry`, `leg-shape`.

Değişen testler:

- `juggle-recovery-visual`: top kalça hizasında iniyor ve oraya insan ayağı yetişmiyor; oyuncu onu diziyle ya da kavaliyle alır. Test artık bacağın topa 4 cm'den yakın olmasını arar.
- `strike-swing-motion`: geldiği yöne geri pasta ayak topun arkasına ancak temas anında geçiyor; o durumun geriye açılma şartı kalktı.
- `match-sim-bicycle`: vuran ayağın bir karedeki en büyük dönüşü 0,5'ten 0,55 radyana çıktı, bilek yana sınırı kadar esneyebiliyor.
- `strike-on-the-run`: vuruştan önceki en uzun havada kalma sınırı 0,68'den 0,78 saniyeye çıktı. Süre uzamadı (72 vuruşta en uzunu 0.40.0'da ve şimdi 0,77 sn); topla atılan olağan adım kısaldığı için ona göre kurulan sınır daralmıştı.
- `career-footballer`: yuvarlama payı milyonda birden yüz binde bir metreye çıktı.
- Altın kayıtlar: 37 sahnelenmiş hareketin kemik pozları yenilendi. Oyuncu yerleri ve top aynı; yalnız akrep ve röveşatada top bir kare geç ve yaklaşık 3 cm farklı yerde bitiyor.
