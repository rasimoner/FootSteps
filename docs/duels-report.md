# İkili mücadele raporu (0.41.0 → 0.42.0)

Topla duran oyuncuya baskı ve ikili mücadelenin ikinci bölümü. Önceki bölüm: [vücut teması](body-contact-report.md). İki sürüm aynı kariyer maçlarında ölçüldü.

## Savunma açığı

**Önce kendi ölçümüm.** Senin sayıların doğrulandı: 0.41.0'da 30 başlangıcın 25-27'sinde (ölçüme göre) top 20 saniye sonra hâlâ duran oyuncudaydı.

**Neden.** Topu saklayanın gövdesinin içinden uzanılmaz; rakip bu yüzden önünde durup bekliyordu. Etrafından dolanmasını isteyen bir kural yoktu, ikinci rakibe de iş verilmemişti.

**Şimdi**, boş joystickle 60 başlangıç, 20 saniye:

| | 0.41.0 | 0.42.0 |
|---|---|---|
| Top hâlâ bende | 10'da 9 | **hiç** |
| Topu kaybettim / faul kazandım | 10'da 1 | **52 / 8** |
| Süre, ortanca | 20 sn'den uzun | **4,9 sn** |

60 denemenin 41'i 3-6 saniyede bitti, 10'u daha kısa, 9'u daha uzun sürdü. Ölçüm: `npm run sim:pressure-report`.

Süre oyuncuya göre değişir. Sahnelenmiş 24'er denemenin ortalaması:

| | Tek rakip | İki rakip |
|---|---|---|
| Sıradan oyuncular | 6,4 sn | 4,0 sn |
| Ben güçlüyüm | 7,3 sn | 6,4 sn |
| Ben zayıfım | 5,8 sn | 4,0 sn |
| Rakip iyi savunmacı | 6,2 sn | 4,0 sn |
| Rakip kötü savunmacı | 7,3 sn | 4,5 sn |

Menajer modunda da aynı kural işler ve iki takım için geçerlidir: iki rakibin baskısında bizim oyuncu 4,1, rakip takımın oyuncusu 3,2 saniye dayandı. 1,8 saniyeden kısa duran, yani yalnız oynamak için duran oyuncu rahat bırakılır.

## Film şeridi

Aynı an, iki sürüm. Üst sıra: topla duran oyuncuya iki rakip geliyor. Alt sıra: yan yana koşu.

**Önce (0.41.0):** kimse topa gelmiyor; koşuda rakip bacağa takılıp faul yapıyor.

![0.41.0](measurements/duels-before.jpg)

**Sonra (0.42.0):** biri topun yanına dolanıyor, öbürü diğer yanı kapatıyor, oyuncu dizlerini büküp dönüyor; koşuda omuz omuza yaslanıp topa öne geçiyor.

![0.42.0](measurements/duels-after.jpg)

Temas anlarından şeritler yakından bakıldı: baskı, omuz koşusu, sendeleme, tek diz, düşme ve gerçek bir maçın yedi denge kaybı. Bulunan ve düzeltilen tuhaf kareler:

- Topu saklayanın uzattığı kol, eğilen rakibin göğsünden geçiyordu.
- Yan yana geçen iki oyuncudan eğilenin yüzü bir an öbürünün ensesine giriyordu (0.41.0'da da vardı).
- Çelme yiyen oyuncu koştuğu yöne değil yana düşüyordu.
- Topunu geçip koşan oyuncunun çizilen topu 1,7 metre peşinden sürükleniyordu.
- Müdahaleye giden oyuncu son adımda yavaşlıyor, ayağı topa bu yüzden geç yetişiyordu.

## C bölümü

- **Omuz omuza koşu** (`owned-ball-shoulder.js`). Savunmacı yaklaşıp yaslanır; mücadele 0,4-0,9 saniye, birkaç adım sürer. Üstünlük güç, hız ve küçük bir şanstan her adımda birikir. Kaybeden sendeler, top boşta yuvarlanır, kazanan önüne geçip ayağıyla alır. Joystick açık kalır: yana dönen mücadeleden çıkar.
- **Top saklama.** Dizler bükük, kalça alçak, top uzak ayakta. Rakip dolanınca oyuncu küçük adımlarla döner.
- **Boşa müdahale** (`unsteady.js`). Topa da bacağa da değmeyen savunmacı birkaç adım sendeler; o sırada baskı yapamaz, yerini ikinci savunmacı alır.
- **Temasın şiddeti** (`push-consequences.js`, `scene-falls.js`). İtişin ya da bacağa gelen ayağın hızına göre sendeleme, tek diz veya tam düşme. Çevik oyuncu çabuk toparlanır.
- **Faul.** Topla oynayanı arkasından itmek ve geç kalıp bacağa girmek faul. Omuz omuza temas serbest.
- **Geç yetişen ayak.** 12 yarıda sayıldı:

| | 0.41.0 | 0.42.0 |
|---|---|---|
| El değiştirme | 63 | 158 |
| Ayak 0,2 sn'den geç | 7 | 3 |
| Ayak 0,4 sn'den geç | 4 | **0** |

## Korunanlar

| | 0.41.0 | 0.42.0 |
|---|---|---|
| Gövde merkezleri 35 cm'den yakın (6 yarı, duran toplar dahil) | 0 | **0** |
| 15 cm'den yakın | 0 | **0** |
| Çizilen gövde ya da kafanın öbür oyuncuya girmesi, 21 dakikada | 0,4 sn | **0** |
| İnsan sınırını aşan eklem | %0 | %0 |
| Yerinde kalan ayak, Menajer / Oyuncu maçı | %99,88 / %99,98 | %99,94 / %99,94 |
| Ayağın topa değmesi, el değiştirmeden sonra (en geç onda bir) | 0,44 sn | 0 sn |
| O anda çizilen top ile motordaki topun arası (ortanca / en geç onda bir) | 4 / 18 cm | 2 / 8 cm |
| Şut ve pasta ayağın topa uzaklığı | aynı | aynı |

Hariç: hava topu, düşen ve kayan oyuncu. Sahnelenmiş 16 korner ve frikikte de 35 cm'den yakın an yok; en yakın iki gövde 48 cm. Ham sonuçlar: [önce](measurements/v2-body-contact-after.json), [sonra](measurements/v2-duels-bodies.json).

**Joystick.** Tepki yavaşlamadı. 64 denemede, 16 yönde ölçüldü: yakında rakip yokken oyuncu eskisi gibi 0,44 saniyede harekete geçer; rakip yanındayken 0,44 yerine 0,34 saniyede. Hiçbir yönde takılıp kalmadı. Rakip yanında koşarken 3 saniyede olanlar, 24'er sahnelenmiş koşu:

| Joystick | Topu kaybetme, 0.41.0 | 0.42.0 | Alınan yol, 0.41.0 / 0.42.0 |
|---|---|---|---|
| Depar, düz | 0 | 6 (ortanca 2,2 sn) | 20,8 / 20,8 m |
| Depar, rakibin üstüne | 21 (0,4 sn) | **5** (1,3 sn) | 19,2 / 17,3 m |
| Depar, rakipten uzağa | 0 | 0 | 20,0 / 20,0 m |
| Deparsız, düz | 8 (1,4 sn) | **22** (1,9 sn) | 14,6 / 16,1 m |

Omuz koymak artık işe yarıyor, ama yaslanmak o yönde %10 yavaşlatır. Deparsız düz koşmak ise yanındaki rakibe topu verir.

**Kare başına iş.** Geçmedi.

| | 0.41.0 | 0.42.0 |
|---|---|---|
| 22 oyuncunun çizim hesabı (5 tur) | 1,17 ms | **1,15 ms** |
| Gerçek sayfada bütün kare, ekran kartı hariç (5 tur) | 4,43 ms | **4,22 ms** |
| Maç motorunun bir adımı (saniyede 10 kez) | 0,85 ms | 0,92 ms |

Masaüstünde, sırayla ölçüldü. Bu tablo yeni bir maç kesitidir; önceki raporun sayılarıyla değil kendi içinde karşılaştırılır. Yeni hareketler çizime %2-3 ekliyordu. İskeletin aynı karede ikinci kez baştan hesaplanması kaldırılınca bu geri alındı; çizilen kemikler milimetrenin milyarda biri kadar bile değişmedi. Motorun adımı biraz uzadı, kare başına payı 0,01 ms.

## Oyun dengesi

320 maç, her birinde iki takım yapay zekâ, maç başına ortalama ve ortalamanın hata payı. Denge sayılarına dokunulmadı.

| | 0.41.0 | 0.42.0 | Fark |
|---|---|---|---|
| Gol | 1,86 ± 0,08 | 1,51 ± 0,06 | **-%19** |
| Şut | 10,22 ± 0,19 | 9,78 ± 0,20 | -%4 |
| İsabetli şut | 5,30 ± 0,14 | 4,84 ± 0,14 | -%9 |
| Faul | 5,22 ± 0,12 | 5,75 ± 0,13 | +%10 |
| Penaltı | 0,95 ± 0,05 | 0,78 ± 0,05 | -%17 |
| Sarı kart | 0,74 ± 0,05 | 0,56 ± 0,04 | -%24 |
| Kırmızı kart | 0,07 ± 0,01 | 0,05 ± 0,01 | hata payı içinde |
| Top kazanma | 14,6 ± 0,2 | 26,9 ± 0,3 | **+%84** |
| Kazanılan müdahale | 2,40 ± 0,09 | 11,88 ± 0,27 | yaklaşık 5 kat |
| Araya girme | 3,96 ± 0,11 | 4,96 ± 0,13 | +%25 |
| İkili mücadele | 26,1 ± 0,4 | 32,3 ± 0,5 | +%24 |
| Çalımla geçme | 8,30 ± 0,17 | 7,12 ± 0,17 | -%14 |
| Pas / isabetli pas | 69,5 / 57,8 | 58,7 / 47,8 | -%16 / -%17 |

Beklediğin oldu: top kazanma kendiliğinden 0.40.1'in 28,6'sına, gol de 1,49'una yaklaştı. Pas azaldı, çünkü top daha sık el değiştiriyor. Denge işinde ilk bakılacak yer pas sayısıdır.

Artışın çoğu müdahaleden gelir: maç başına deneme 17,1'den 27,6'ya çıktı, boşa giden aynı kaldı (13,5 ve 13,0). Yani savunmacı daha sık ve daha yerinde müdahale ediyor.

## İstenenin dışında eklenen fikirler

1. **Yan değiştiren savunmacı.** Sırtında tek başına kalan savunmacı bir yanı dener, sonra birden öbür yana geçer. Yanlış yana dönersen topu verirsin, doğru yana dönersen önün açılır.
2. **Ucuyla dürtme.** Bacağını sonuna kadar uzatan savunmacı topu alamaz, ancak ucuyla dokunur. Top boşta yuvarlanır ve ilk yetişen alır; bu bazen yine sen olursun.

## Bilinen sınırlar

- Gerçek telefonda denenmedi.
- 158 el değiştirmenin 3'ünde ayak topa 0,2-0,4 saniye geç yetişir; biri havadaki top, biri omuzla kazanılan top.
- Temasın şiddeti 24 maçta sayıldı, maç başına: 2 tam düşme, 2-3 tek diz, 8 boşa müdahale sendelemesi, 1-2 omuzda geçilme, 1 itme faulü. Telefonda seyrek görünürse sıklığı denge işinde ayarlanabilir.
- Takım arkadaşı pası ucu ucuna aldığında çizilen top bir an ayak değmeden yön değiştirebilir (25 saniyelik kesitlerde bir kez görüldü).

## Testler

Yeni: `standing-pressure` (baskı, iki yan, kör dalış yok, faul yok), `losing-balance` (sendeleme, diz, düşme, arkadan itme), `shielding` (uzak ayak, küçük adımlar), `tackled-player-view` (düşüşün çizimi; `career-slide-opponent-reaction` yerine geçti).

Bilerek değişenler:

- `strike-planned`: ayağını kaldırıp vuruştan vazgeçenlerin payı baskı altındayken ayrı sınırlanır (%15). Baskı yokken sınır eskisi gibi %5.
- `standing-foot`: müdahalede dayanılan ayağın izlendiği an 0-0,045 saniye oldu; ayak artık topa daha erken değiyor.
- `ball-at-feet`: Oyuncu maçında başka bir an izlenir; eskisinde rakip takım topu hiç almıyordu.
- `body-contact-view`: itilen göğsün en az gidişi 4 yerine 2,5 cm. Eski baş kuralı karşılaştırılan itişsiz koşuyu rakibe doğru 1 cm eğiyordu; itilenin yalnız koşana göre tepkisi değişmedi (3 ve 5 cm).
- Altın kayıt: sezon özetleri kayıt biçimi 21 ile yenilendi, başka fark yok.
