# Topa bakan kaleciler ve savunmacılar (0.42.1 → 0.43.0)

Kaleci ve savunmacı gittiği yere bakıyordu, topa değil. Artık topu önünde tutup yan ve geri adımla kayıyorlar, kaleci şuta hazır duruyor ve eli gerçekten topa değiyor.

Ölçüm: `npm run sim:watch-report -- <çıktı.json> [--fixtures=6] [--first=0] [--view=<başka sürümün klasörü>]`. Kariyer maçlarının ilk yarısını oynatır; motoru ve telefonun çizdiği gövdeyi, eldivenleri, ayağı ve topu ayrı ayrı okur.

## Önce / sonra

Senin sayıların doğrulandı: aynı altı maçta kaleci %53 ters, %81'inde 45 dereceden fazla (sende 51 ve 76); şutların 9'unda sırtı dönük. Ayarı bu altı maçta yaptım, sonra hiç kullanmadığım sekiz maçta ölçtüm.

| | 6 ayar maçı (17,6 dk) | Kullanılmayan 8 maç (23,8 dk) | Hedef |
|---|---|---|---|
| **Kaleci** topa 90 dereceden fazla ters | %52,9 → **%0,1** | %54,9 → **%0,2** | %3 altı |
| … 45 dereceden fazla | %80,8 → %0,5 | %80,4 → %0,3 | |
| … dururken 90 dereceden fazla | %56,9 → 0 | %57,7 → %0,2 | |
| … ters kaldığı en uzun süre | 14,0 → 0,3 sn | 10,4 → 0,2 sn | |
| Şut anında 45 dereceden fazla ters | 25 şutta 16 → 27'de **0** | 35'te 18 → 37'de **0** | %5 altı |
| Şut anında ayakları yerde, hazır | 5 → 11 | 10 → 13 | |
| **Markajdaki savunmacı** dururken ters | %31,1 → %3,6 | %42,5 → **%5,9** | %5 altı |
| **Topa yakın savunmacı** dururken ters | %35,8 → %1,6 | %37,2 → %1,8 | %5 altı |
| Markajdaki savunmacı, koşarken de sayılırsa | %39,2 → %20,1 | %39,1 → %16,6 | |

Telefonda çizilen gövde:

| | 6 ayar maçı | Kullanılmayan 8 maç |
|---|---|---|
| Şut anında kalecinin göğsü 45 dereceden fazla ters | 25'te 16 → 26'da **0** | 35'te 18 → 36'da **0** |
| Kurtarışta eldiven ya da ayak topta (3 cm içinde) | 9'da 0 → **15'te 15** | 20'de 0 → **17'de 17** |
| … aradaki boşluk, ortanca / en büyük | 1,0 / 2,25 m → 0 / 0 | 0,95 / 2,64 m → 0 / 1 cm |
| Dururken göğsü ters savunmacı | %33,7 → %1,4 | %44,0 → **%1,6** |
| Başı ters savunmacı, koşarken de | %26,0 → %2,3 | %27,3 → %3,2 |
| İnsan sınırını aşan boyun (80 derece) | 0 → 0 | 0 → 0 |

- **Bir hedef motorda kıl payı tutmadı:** kullanılmayan maçlarda markajcı dururken %5,9 ters (14 maçın toplamında %4,8). 28 anın hepsi 0,3 saniye ya da daha kısa: adam koşmaya başlarken gövdesini çeviriyor ya da itiliyor. Çizilen gövdede oran %1,6.
- Kalan %17-20, adamının peşinden koşan savunmacıdır. O sırada başı omzunun üstünden topta.

Ham sonuçlar: önce [6](measurements/v2-watching-before.json) / [8](measurements/v2-watching-before-unseen.json) maç, sonra [6](measurements/v2-watching-after.json) / [8](measurements/v2-watching-after-unseen.json) maç.

## Sebep

Söylediğin doğruydu: kaleciye bakacağı yer hiç verilmiyordu. `gkLeft`, `gkRight` ve `gkBack` hareketleri çizimde bağlıydı, ama kaleci hep gittiği yere döndüğü için pek açılmıyordu. Ölçüm iki şey daha gösterdi:

- **Eller topa hiç değmiyordu.** Motor topu kalecinin yanından geçerken durduruyor, çizim de ayrı bir atlayış oynatıyordu. 29 kurtarışın 29'unda eldiven toptan en az birkaç santim, ortanca bir metre uzaktaydı.
- **Savunmacı da aynı nedenle tersti:** yürüdüğü yöne bakıyordu.

## Film şeridi

Her satır bir şut: yarım saniye önce, uzanırken, **topa değdiği an**, hemen sonra, yerden kalkarken.

**Önce (0.42.1):** sırtı dönük bekliyor, top yanından geçerken başka yere atlıyor.

![0.42.1](measurements/keeper-watching-before.jpg)

**Sonra (0.43.0):** uçarak çelme, yandan kesme, uçarak çelme, tek elle uzanma, ayakla kurtarma, gövdeyle durdurma ve parmak ucundan içeri giren penaltı.

![0.43.0](measurements/keeper-watching-after.jpg)

Son halinden 14 şut ve kurtarış, ara hallerinden 16 tane daha yakından izlendi. Filmde ve ölçümde bulunup düzeltilen tuhaf kareler:

- Düdükten ya da golden sonra kaleci boşa atlıyordu.
- Topu elle attıktan sonra sırtını dönüyordu.
- Yerdeyken gelen ikinci şuta ayağa fırlayıp atlıyordu; şimdi yattığı yerden uzanıyor, sonra kalkıyor.
- Bir metreden vurulan topa imkânsız hızda uçuyordu.
- Orta havadayken yakın direğe yürüyordu; şimdi topun ineceği yere gidiyor.
- Orta bekleyen forvet kaleye sırtını dönüyordu.
- Penaltıda parmak ucuna gelen her top dışarı dönüyor, gol oranı %80'den %55'e düşüyordu. Düzeldi: %79,5 → %79,3.
- Parmak ucundan içeri giren penaltıda çizilen top eldivenden 26 santime kadar uzaktan geçiyordu. Ayakla kurtarışta bot topun 5-9 cm içindeydi.
- Yakın kamera şutla birlikte gitmiyor, kaleci dikey telefonda ekranın dışında kalıyordu.

## Kaleci

- **Bakış ve adım** (`ball-watching.js`). Top rakipteyken hep topa döner, yan ve geri adım atar. Uzak bir yere giderken döner ve koşar, başı topta kalır.
- **Hazır duruş** (`keeper-stance.js`). Şut hazırlanınca durur, dizlerini büker, ellerini açar. Yürürken yakalanırsa tepkisi 0,12 saniyeye kadar gecikir, ters ayakta yakalanırsa daha çok.
- **Açı** (`keeper-positioning.js`). Topla kale ortasının arasında durur, bire birde öne çıkar.
- **Kurtarış** (`keeper-meeting.js`, `keeper-save-technique.js`). Topla ellerin buluşacağı nokta ve an önceden bellidir; motor topu orada durdurur, çizim eli oraya götürür. Yere kapanma, göğüste tutma, yandan kesme, baş üstü, uçma, tek elle uzanma ve ayak, topun yerine ve kalan süreye göre seçilir.
- **Sonrası** (`keeper-fall.js`). Tuttuğu top elinde kalır, düştüğü yerden kalkar. Yerdeyken dönen topa uzanır, yakındaysa üstüne kapanır.

## Savunmacı

- Adamıyla topun arasına yarı dönük durur, yan ve geri adımla kayar.
- Adamı arkasına koşunca döner ve koşar, omzunun üstünden topa bakar.
- Bütün oyuncularda önce göz ve boyun, sonra göğüs topa döner; boyun insan sınırında kalır (`scene-gaze.js`).
- Kural iki modda ve iki takımda aynı.

## Oyun dengesi

1.280'er maç, iki takım da yapay zekâ, maç başına. Denge sayılarına dokunulmadı.

| | 0.42.1 | 0.43.0 | Fark |
|---|---|---|---|
| Gol | 1,74 | 1,70 | -%3, şans payı içinde |
| Şut | 9,17 | 9,34 | +%2, şans payı içinde |
| İsabetli şut | 4,42 | 4,59 | +%4 |
| Kurtarış | 2,68 | 2,89 | **+%8** |
| Pas / isabetli pas | 58,3 / 47,3 | 58,0 / 47,2 | değişmedi |
| Faul | 6,56 | 6,59 | değişmedi |
| Penaltı | 0,90 | 0,95 | +%6, şans payı içinde |
| Top kazanma | 26,3 | 26,6 | +%1, şans payı içinde |
| Kazanılan müdahale | 12,5 | 13,2 | +%6 |
| Araya girme | 5,03 | 4,91 | -%2, şans payı içinde |
| Çalımla geçme | 6,30 | 7,01 | **+%11** |
| Sarı / kırmızı kart | 0,72 / 0,05 | 0,77 / 0,05 | şans payı içinde |
| Korner | 2,80 | 3,08 | +%10 |
| Şuta hazır yakalanan kaleci | 2,36 | 4,10 | **+%74** |

Goller yer değiştirdi: ortadan sonra gelenler 640 maçta 115'ten 64'e indi (şutların beklenen golü 66, yani önceki sayı fazlaydı), dönen toptan gelenler 86'dan 147'ye çıktı.

## Korunanlar

| | 0.42.1 | 0.43.0 |
|---|---|---|
| Durup çıkışta top 0,5 sn'den uzun arkada (384 çıkış) | 2, en uzun 1,05 sn | **0**, en uzun 0,43 sn |
| Koşarken ani dönüşte (360 dönüş) | 0, en uzun 0,47 sn | 0, en uzun 0,47 sn |
| Menajer maçında ani dönüşte (42 dönüş) | 2, en uzun 0,60 sn | 2, en uzun 0,60 sn |
| Gövde merkezleri 35 cm'den yakın (6 yarı) | 0 | 0 |
| İnsan sınırını aşan eklem | %0 | %0 |
| Yerinde kalan ayak, Menajer / Oyuncu maçı | %99,95 / %99,80 | %99,93 / %99,78 |
| Ayağın topun içine girmesi | 0 | 0 |
| Vuruşta ayağın topa uzaklığı, pas / şut (ortanca) | 12,3 / 12,6 cm | 12,4 / 12,6 cm |
| Duran oyuncu baskı altında topu kaç saniyede kaybeder | 4,9 sn | 4,6 sn |
| **Kare başına iş**, Menajer / Oyuncu maçı (4 tur) | 2,13 / 1,98 ms | **2,05 / 1,92 ms** |
| Maç motorunun bir adımı (saniyede 10 kez) | 1,47 ms | 1,66 ms |
| Joysticke tepki, 4 sahne, 8 yön, koşu ve depar (64 deneme) | 0,40 sn, 1,7 sn'de 4,6 m | 0,40 sn, 4,6 m |

Dönüş, ayak ve kare satırlarında iki sürüm aynı kareleri çizdi; öbürlerinde her sürüm kendi maçını oynadı.

- **0.42.1 raporunda menajer maçında uzun kalan dönüş yoktu, burada iki tane var** (0,60 ve 0,53 sn). İkisi de yeni aktığı için ilk kez görülen anlar; 0.42.1'in çizimi de aynı anlarda aynı süreyi veriyor. Düzeltmedim, kalıcı testin izlediği maçlar da değişti.
- Topu kazananın ayağı 0,05 saniyeden geç yetişen el değiştirme %10'dan %14'e çıktı. Yeni maçları 0.42.1'e çizdirince de aynı.
- Vuruştan önce ayağın bir karede 40 cm'den çok gitmesi 1.135 vuruşta 10 kez (0.42.1'in maçlarında 1.145'te 4). Eski çizim aynı karelerde de 10 veriyor.
- Motorun adımı %13 uzadı; kare başına payı 0,03 ms. Çizimde kazanılan 0,06-0,08 ms bunu karşılıyor.
- Ağır çekim tekrarda bakılan 8 kurtarışın 8'inde eldiven ya da ayak topta.

## İstenenin dışında eklenen fikirler

1. **Köşeni ezberleyen kaleci.** Aynı oyuncu üst üste iki kez aynı köşeye vurduysa kaleci orayı bekler. Yine oraya vurursan 0,05 saniye erken, öbür köşeye vurursan 0,05 saniye geç davranır: iki kez sağa, sonra sola vurmak işe yarar.
2. **Canlı duruş.** Şutçu yaklaştıkça alçalıp büyür, zor bir kurtarıştan sonra yumruğunu sıkar, duran toplarda savunmasına eliyle yer gösterir.

## Bilinen sınırlar

- Gerçek telefonda denenmedi.
- Uzaktan şutun gol olması zor, ama bu yeni değil: 14-27 metreden bıraktığım 450 şutta 0.42.1'de hiç gol yoktu, şimdi 3. Bire birde 0.42.1'de %2, şimdi %5. İstersen denge işinde bakılır.
- Kafa vuruşu motorda seyrektir ve az gol olur (640 maçta 5 → 1).

## Testler

Yeni: `ball-watching` (kim nereye bakar, ne zaman koşar), `keepers-watch-the-ball` (iki kariyer maçında bakış, şut anı, eldiven ve boyun), `keeper-saves` (teknikler, açı, hazır duruş, hatırlama, orta ve penaltı), `keeper-drawn-saves` (eldiven ve bot topta), `keeper-on-the-ground` (ikinci şut, kalkış, atış), `keeper-poses`.

Bilerek değişenler:

- Maçlar farklı aktığı için bazı testler başka bir maçı ya da anı izliyor: `ball-at-feet`, `planted-feet`, `standing-foot`, `body-contact-save`, `turn-with-ball-in-play`. Sınırları değişmedi.
- `strike-on-the-run`: oyuncu artık topukla da pas verebiliyor; ayağın geldiği yön tekniğe göre denetlenir.
- `touch-boot-motion`: sert pasta ayağın topa varması için pencere 0,10 yerine 0,15 saniye; top ayağa kadar yuvarlanıyor.
- `career-keeper-punt`: vuruştan sonra kaleci herhangi bir yöne değil, topa döner.
- Topla dönüş ölçümü topu saklayarak geri çekilen oyuncuyu saymaz; top ölçümü dokunuşu iki kare önceden de kabul eder.
- Altın kayıt: sezon özetleri kayıt biçimi 22 ile yenilendi, başka fark yok.
