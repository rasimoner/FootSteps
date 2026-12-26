# Vücut teması ve hafifletme raporu (0.40.1 → 0.41.0)

İki iş bir arada: telefonu ısıtan kare başına iş azaldı, oyuncular birbirinin içinden geçmeyi bıraktı. Ölçüm: `npm run sim:body-report -- <çıktı.json> [--view=<başka sürümün klasörü>]`. Araç aynı kariyer maçlarının ilk yarısını iki sürümün motoru ve çizimiyle oynatır. Ham sonuçlar: [önce](measurements/v2-body-contact-before.json), [sonra](measurements/v2-body-contact-after.json).

## Önce / sonra

6 kariyer maçının ilk yarısı, açık oyun:

| | 0.40.1 | 0.41.0 |
|---|---|---|
| Gövde merkezleri 35 cm'den yakın, dakikada | 17 (toplam 293) | **0** |
| 15 cm'den yakın, toplam | 138 | **0** |
| Çizilen gövdelerin iç içe olduğu süre, dakikada | 4,1 sn | **0,01 sn** |
| Çizilen kafaların iç içe olduğu süre, dakikada | 2,7 sn | **0,03 sn** |
| Top el değiştirdikten sonra ayağın topa değmesi (ortanca / en geç dörtte bir / en geç onda bir) | 0,29 / 0,38 / 0,72 sn | **0,00 / 0,03 / 0,44 sn** |
| O anda çizilen top ile motordaki topun arası (ortanca / en geç onda bir) | 30 / 83 cm | **4 / 18 cm** |

Hariç: hava topu, düşen ve kayan oyuncu. Sahnelenmiş 16 korner ve frikikte 35 cm'den yakın an 28'den 0'a indi, en yakın iki gövde 46 cm.

**Önce kendi ölçümüm.** Verdiğin sayılar doğrulandı: dakikada 17 yaklaşma buldum (sen 15 demiştin; sayma ayrıntısı farklı), üçte ikisi rakiplerle, 79'u topu taşıyanla. Top el değiştirdikten sonra ayak topa ortanca 0,29, en kötü onda birde 0,72 saniye sonra değiyordu; videondaki 0,8 saniye bunun uç hâli.

## Film şeridi

Aynı an, iki sürüm. Üst sıra: topla duran oyuncuya arkadan gelen rakip. Alt sıra: yan yana koşarken rakibe giren oyuncu.

**Önce (0.40.1):** rakip gövdenin içinden topa uzanıyor.

![0.40.1](measurements/body-contact-before.jpg)

**Sonra (0.41.0):** rakip sırtta kalıyor, oyuncu koluyla onu uzak tutuyor; koşarken omuzlar değiyor.

![0.41.0](measurements/body-contact-after.jpg)

İtiş, top saklama, takım arkadaşları, korner ve baraj anlarından şeritler yakından bakıldı. Bulunan ve düzeltilenler: müdahalede ayağın topun 30-60 cm yanına inmesi, o sırada dayanılan ayağın 22 cm'ye kadar kayması, rakip öbür yana geçince kolun birden atlaması, eğilen kafanın öbür oyuncuya girmesi, topa uzanırken basan ayağın kalkması, itilen oyuncunun ayaklarının geç kalması.

## Ne yapıldı

- **Ayrılma** (`body-contact.js`). Yer değil hız değişir: yaklaşma son 0,2 saniyede yumuşakça durur, kalan hız oyuncuyu öbürünün yanından geçirir. Bu yüzden ışınlanma, titreme ve yapışma olmaz.
- **İtişin sonucu** (`body-hold.js`). Yerini koruma gücü kilo, güç ve duruştan gelir; hız ve açı itişin büyüklüğünü verir. Zayıf olan daha çok açılır, sert itişte sendeler.
- **Yol** (`body-paths.js`). Rakip topu saklayanın etrafından, top tarafından dolanır. Takım arkadaşları birbirine ve topu taşıyana yol verir.
- **Topla kalkış** (`dribbling.js`). Topu arkasında ya da yanında duran oyuncunun ilk dokunuşu onu önüne çeker.
- **Top ayakla alınır** (`ball-taking.js`). Sahiplik, tuşlar ve çizilen dokunuş aynı andadır. Ayak topa uzanmaya temastan önce başlar, çizilen top da o anda motorun topuna gelir.
- **Görünen tepki** (`scene-jostle.js`). İtilen omuz geri gider, gövde yatar, uzak kol dengeye açılır, ayaklar hızlı bir denge adımı atar. Yerini koruyan omzuyla yaslanır.

Oyuncu ve Menajer modu, rakip takım, korner ve baraj aynı kodu kullanır.

## Joystick

Joystick yavaşlamaz ve oyuncu rakibe takılmaz: duran rakibin tam üstüne koşan oyuncu 0,9-1,5 m kaybeder ve yanından geçip devam eder. Rakip yanındayken topu kaybetme süresi, 24 sahnelenmiş omuz omuza koşunun ortancası:

| Joystick | 0.40.1 | 0.41.0 |
|---|---|---|
| Düz | 0,5 sn, hepsi kayıp | **1,4 sn**, 24'te 16 kayıp |
| Rakibin üstüne | 0,1 sn, hepsi kayıp | **0,6 sn**, 24'te 20 kayıp |
| Rakipten uzağa | 1,7 sn, hepsi kayıp | 3 saniyede **24'te 3 kayıp** |

## Kare başına iş

| | 0.38.0 | 0.40.1 | 0.41.0 | Artışın geri alınan payı |
|---|---|---|---|---|
| 22 oyuncunun çizim hesabı | 0,94 ms | 2,33 ms | **1,36 ms** | %70 |
| Gerçek sayfada bütün kare, ekran kartı hariç: 1. ölçüm (5 tur) | 3,27 ms | 4,01 ms | **3,63 ms** | %52 |
| Aynısı: 2. ölçüm (4 tur, son hâl) | 3,17 ms | 3,86 ms | **3,36 ms** | %72 |

Masaüstünde ölçüldü; 0.41.0 sayılarının içinde vücut teması da var. Üç yerden kazanıldı: karede olmayan oyuncuların pozu saniyede 10 kez hesaplanır, iskeletin yalnız değişen kısmı güncellenir, görünmeyen oyuncu hiç çizilmez. Karede olan oyuncular 0.40.1 ile aynıdır (fark metrenin on milyonda biri). Topa 6 metreden yakın olanlar hep tam hesaplanır.

**Pil dostu** (Ayarlar ve maç duraklatma ekranı): saniyede 30 kare. Varsayılan 60. Oyun hızı ve tuşların okunması aynı kalır. Ayar telefona aittir, kayda girmez.

## Oyun dengesi

320 maç, her birinde iki takım yapay zekâ, maç başına ortalama ve ortalamanın hata payı. Denge ayarlarına dokunulmadı.

| | 0.40.1 | 0.41.0 | Fark |
|---|---|---|---|
| Gol | 1,49 ± 0,07 | 1,86 ± 0,08 | **+%25** |
| Şut | 9,32 ± 0,20 | 10,22 ± 0,19 | +%10 |
| İsabetli şut | 5,01 ± 0,14 | 5,30 ± 0,14 | +%6 |
| Faul | 6,27 ± 0,12 | 5,22 ± 0,12 | -%17 |
| Penaltı | 0,78 ± 0,05 | 0,95 ± 0,05 | +%22 |
| Top kazanma | 28,6 ± 0,3 | 14,6 ± 0,2 | **-%49** |
| Araya girme | 5,37 | 3,96 | -%26 |
| Kazanılan ayakta/kayarak müdahale | 3,14 | 2,40 | -%24 |
| İkili mücadele | 21,9 | 26,1 | +%19 |
| Çalımla geçme | 6,18 | 8,30 | +%34 |
| Kafa topu | 0,48 | 0,41 | -%15 |
| Pas / isabetli pas | 69,1 / 56,6 | 69,5 / 57,8 | +%1 / +%2 |

Değişimin iki ayrı sebebi var, ikisi de ayrı ayrı 320 maçla ölçüldü:

| | Yalnız vücut teması | Top sahibi topunu geride bırakmayınca |
|---|---|---|
| Gol | +%8 | +%25 |
| Top kazanma | -%34 | -%49 |
| Faul | -%19 | -%17 |
| Penaltı | aynı | +%22 |

1. **Ayak değmeden el değiştirme kalktı.** 0.40.1'de top, yaklaşan rakibe kendiliğinden geçiyor ve çoğu kez hemen geri geliyordu.
2. **Eski bir kusur düzeldi.** Arkasında ya da yanında duran topla koşuya kalkan oyuncu topu yerinde bırakıp gidiyordu; altı yarıda 63 adımda topu 80 cm'den fazla gerisinde kaldı (0.41.0'da 1 adım). Rakipler bu bedava topları alıyordu, çizimde ise top hâlâ oyuncunun ayağındaydı.

Savunma bu hâliyle eskisinden zayıf. Denge işinde ilk bakılacak yer top kazanma ve goldür.

## 0.40.1'in kazanımları

| | 0.40.1 | 0.41.0 |
|---|---|---|
| İnsan sınırını aşan eklem | %0 | %0 |
| Yerinde kalan ayak, Menajer / Oyuncu maçı | %99,98 / %99,96 | %99,88 / %99,98 |
| Bacağın topa en derin girişi, Menajer / Oyuncu maçı | 0,9 / 0,4 cm | 3,4 / 0,4 cm |
| Aynısı, ağır çekim | 1,9 cm | 1,9 cm |
| Şut ve pasta ayağın topa uzaklığı | aynı | aynı |

İki sürüm aynı maçı çizdi. 3,4 cm tek bir karedir: iki oyuncunun ayağı arasında sıkışan topa müdahale eden ayak değiyor. Menajer maçında 4.862 basıştan 6'sı kayar sayıldı; en uzunu, müdahaleye giren oyuncunun ayağını yere indirirken yaptığı 18 cm'lik son hareket.

## İstenenin dışında eklenen fikirler

1. **Omuzla kazanılan top boşta kalır.** Koşarken omuz mücadelesini kaybeden toptan ayrılır, ama top kendiliğinden rakibe geçmez: yuvarlanır ve ilk yetişen ayak alır. Bazen üçüncü bir oyuncu kapar.
2. **Uzanan kol.** Topu saklayan oyuncu rakibi koluyla uzak tutar. Oyuncu modunda topla durursan ve rakip 1,6 metreye girerse oyuncun kendiliğinden topu saklar.

## Bilinen sınırlar

- Gerçek telefonda denenmedi; ısınma ancak telefonda anlaşılır.
- 29 el değiştirmenin 4'ünde çizilen ayak topa 0,4-0,7 saniye geç yetişir: top omuzla ya da havada kazanılınca, bir çalım anında ve bir kez de sıradan bir müdahalede. Çizilen top bu sırada motordaki topun gerisinde kalır.
- Rakip topu almadan hemen önce, ayak değmeden küçük ve yavaş bir kavis görülebilir: iki topun o anda aynı yerde olması için (25 saniyede en çok bir kez, 20 cm).
- Kayarak müdahaleden kalkan bir oyuncu kısa süre 35 cm'ye kadar yaklaşabilir (düşme ve kayma istisnası).
- Omuz omuza koşu, gövdeyi araya koyma, düşme dereceleri ve itme faulü bu işte yok; ikinci bölümdedir.

## Testler

Yeni: `standing-foot` (müdahalede dayanılan ayak kaymaz), `career-start-run-contact` (top geride kalmaz), `body-contact` (ayrılma, güç, joystick, kalabalık), `body-paths` (dolanma, yol verme), `ball-taking` (ayak değmeden el değiştirmez), `body-contact-view` (omuz, kol, denge adımı, iç içe geçmeyen çizim), `body-contact-save` (kayıt 20), `unseen-players` (karede olanlar aynı), `battery-saver`.

Değişen testler:

- `match-sim-bergkamp-trailing`: iki oyuncu artık sürtündüğü için geride kalma alt sınırı 1,2 m.
- `strike-support-foot`: iki takımın da vuruş yapması için maçın 40 değil 60 saniyesi izlenir.
- `juggle-recovery-visual`: sektirilen top adımın başka bir anına denk geliyor; bacağın topa uzaklık sınırı 4'ten 4,5 cm'ye çıktı.
- `career-running-shoulder`: kazanılan omuz topu hemen vermez; top önce boşta kalır, sonra ayakla alınır.
- `career-start-run-contact`: rakip artık gerçekten değebilsin diye 25 cm daha yakından başlar.
- `match-sim-current-lab`, `match-sim-duration-career`, `standing-foot`, `strike-planned`: tek bir maçın akışına bağlı kalmasın diye sakatlığı, canlı oyunu ve iki takımın müdahalesini arar ya da daha uzun izler. Atlanan maçın olay özetinde şutun isabet bilgisi karşılaştırılmaz; o fark 0.40.1'de de var.
- `ball-at-feet`: rakip topu alırken görülen kavis ayrı sayılır, 25 saniyede en çok bir kez.
- Altın kayıtlar: sezon özetleri kayıt biçimi 20 ile yenilendi, Ayarlar ekranına yeni düğme girdi.
