# Maçtaki futbolcu ve yakın çekim görüntüsü

Kariyer maçında, yıldız transfer sahnesinde ve "İzle" sahnesinde görünen futbolcular bu modeli kullanır: tek bir gövde ve forma ağı, 48 kurgusal kafa, her forma için piksel başına hesaplanan desen. Gerçek oyuncu, kulüp ya da marka yoktur.

## Parçalar

| Dosya | Görevi |
|---|---|
| `footballer/body-model.js` | Gövdeyi çözer, animasyon iskeletinin 22 kemiğine bağlar, ayrıntı seviyelerini kurar |
| `footballer/head-model.js` | Bir kafayı ilk giyen oyuncu sahneye çıkınca çözer, yüz resimlerini arkadan yükler |
| `footballer/kit-shader.js`, `kit-material.js` | Forma, şort, çorap, krampon ve kaleci eldiveni; renk ve desen kulüp verisinden gelir |
| `footballer/body-shape.js` | Ortak gövdeden oyuncunun kendi bedenini çıkarır: boy, kilo, yapı |
| `footballer/lettering.js` | İsim, numara, göğüs yazısı ve kulüp renginde arma |
| `footballer/skin-material.js`, `hair-cards.js`, `hair-lighting.js` | Ten, göz, saç ve sakal |
| `footballer/surface-lighting.js`, `stadium-light.js` | Ortak ışık: güneş, tribün ışıkları, yansıma, film tonu |
| `footballer/match-ball.js` | Yakın çekimde de net kalan top |
| `footballer/footballer-model.js` | Hepsini maçtaki oyuncuya giydirir |
| `sim/scene-picture.js` | Bir kareyi hazırlar: ışık, gölge, ayrıntı seviyesi, zemin |
| `sim/scene-close-ground.js` | Yakın çekim çimi, ayak altı gölgeleri |
| `scenes/player-mirror.js` | Tek futbolcuyu oyuncu düzenleyicide canlı gösterir; gövdeyi yerinde yeniden şekillendirir (`shapeFootballer`), isim ve numarayı yeniden basar (`printShirt`) |
| `sim/roster-identity.js` | Oyuncunun kariyerdeki yüzünü (`player.face`) ve bedenini (`player.body`) giydirir; sahnelenen figüranlarınki ismine bağlıdır |

Ayarlar `src/data/match-sim-view.json` içindedir: `footballer`, `footballerLight`, `closeGround`, `renderer`.

## Ayrıntı seviyeleri

Seviye, oyuncunun ekrandaki yüksekliğine göre seçilir (`footballer.detailHeights`). Giriş eşiği çıkış eşiğinden yüksektir; sınırdaki oyuncu titremez.

| Seviye | Ekrandaki boy | Üçgen | Saç tutamı |
|---|---|---|---|
| Uzak | 130 pikselin altı | 3.105 | yok |
| Orta | 130–330 piksel | 5.904 | yok |
| Yakın | 330 pikselin üstü | 19.845 | var |

Seviyeler aynı noktaları paylaşır. Gölge her seviyede uzak modelle çizilir ve yalnız ışığın gördüğü oyuncular gölge düşürür. Formanın iç yüzü, orta ve yakın seviyede ayrı ve düz koyu bir astardır; kumaşın pahalı hesabı yalnız dış yüzde yapılır.

## Boy, kilo ve yapı

Herkes aynı gövde ağını ve aynı iskeleti kullanır; oyuncu başına yeni model yoktur. `body-shape.js` üç şeyi değiştirir (`footballer.figure`):

- **Boy** bütün bedeni ölçekler. Baş boyu yalnız kısmen izler (`headSteadiness`): uzun oyuncunun başı bedenine göre küçük durur.
- **Kilo** bedenin genişliğidir. Model kendi boyunda `modelWeight` kilodur; oyuncu, aynı oranlardaki adamdan ne kadar ağırsa kolu, gövdesi ve bacağı o kadar kalındır (`girth` sınırları içinde). El ve ayak değişmez.
- **Yapı** aynı kilonun nereye gittiğini söyler (`builds`): kaslı oyuncunun omzu ve kolu geniş, beli incedir.

Her oyuncunun yalnız nokta konumları kendinindir (8.477 nokta, 99 KB; 22 oyuncu 2,1 MB). Üçgenler, kumaş kıvrımı, desen ve kemik ağırlıkları ortaktır.

Motor herkesi aynı boyda oynatır; bedenin oyuna etkisi yoktur. Sahne bu yüzden bedene göre uyar (`newview/rig.js`):

- Rigde ölçülen her uzunluk oyuncunun boyuyla çarpılır (`sizeOf`, `boneOffset`): adım boyu, topa giden ayak, kaleci adımı, taçta topu tutma yüksekliği, tokalaşma.
- Top, modelin yetiştiği yere gelir. Kısa oyuncu kafa vuruşunda, yumruklamada ve röveşatada o kadar fazla, uzun oyuncu o kadar az yükselir (`extraRise`).

Yeni bir poz kemik uzunluğu ya da metre kullanıyorsa aynı yolu izler; `tests/footballer-heights-scene.test.cjs` kısa ve uzun oyuncuyla sınar.

## Forma yazısı

Düz formada isim, numara ve göğüs yazısı kulübün ikinci rengiyle basılır. İki rengin ışık oranı `lettering.readable` değerinin altında kalırsa koyu ya da açık mürekkep seçilir. Desenli formada yazı her zaman konturludur.

## Yakın çekim

- **Tribün:** her kamerada nettir. Arka plan bulanıklığı denendi ve kaldırıldı; tribünün ayrıntısını sildiği için oyun daha düşük kaliteli görünüyordu.
- **Çim:** kamera yaklaştıkça çim koyulaşır, yaprak dokusu belirir; 10 metreden yakında ayakta yapraklar çizilir. Geniş kamerada çim resmi olduğu gibi kalır.
- **İlk çekim:** yükleme ekranı açıkken bir yakın plan denenir (`rehearseCloseShot`), böylece maçtaki ilk yakın plan gölgelendirici derlemeyi beklemez.
- **Tokalaşma:** kaptanlar arasındaki mesafe ve bilek hedefi (`matchIntro.lineup`) bu gövdenin kol boyuna göredir; avuçlar ortada buluşur.
- **Takılan kare:** maç açılışı kendi saatiyle ilerler (`introClock`). Uzun süren bir kare açılışı bekletir, hiçbir bölümü yutmaz (`matchIntro.longestStepMs`).

## Telefon yavaş kalırsa

Çözünürlük 45 karelik pencerelerde ölçülür. Kareler yavaşsa çizim 2'den en az 1,5'e adım adım iner; 1,5 maçın 0.36.0'daki netliğidir, altına inilmez. En küçük boy da hızlandırmıyorsa sorun çözünürlük değildir (pil tasarrufu 30 karede tutuyor olabilir) ve tam boy geri gelir.

Aynı kayıtlarda, 844×390 ekranda bir karenin yükü. Süreler ekran kartı olmayan bir makinede, yazılımsal WebGL ile ölçüldü; telefon için yalnız iki sürümün oranı anlamlıdır.

| Kamera | 0.36.0 çizim / üçgen | Bu model çizim / üçgen | 0.36.0 süre | Bu model süre |
|---|---|---|---|---|
| TV | 187 / 342.844 | 127 / 142.671 | 151 ms | 138 ms |
| Yakın | 230 / 350.942 | 118 / 109.392 | 145 ms | 145 ms |
| Gol sevinci | 215 / 980.535 | 125 / 466.063 | ölçülmedi | ölçülmedi |
| Portre | 277 / 1.086.625 | 156 / 504.950 | 162 ms | 152 ms |
| Tokalaşma | ölçülmedi | ölçülmedi | 193 ms | 224 ms |
| Tünel, 22 oyuncu arka arkaya | ölçülmedi | ölçülmedi | 260 ms | 299 ms |

Oyuncular ekranı doldurduğunda piksel başına hesap ağır basar; tünel ve tokalaşma bu yüzden daha uzun sürer. Oyun içindeki derbi açılışında ortalama kare her bölümde 0.36.0'ı geçmez. **Gerçek telefonda kare hızı henüz ölçülmedi.**

Yükü düşük tutan iki karar:

- **Çim yaprağı sayısı uzaklığa bağlıdır** (`closeGround.blades.fullDistance`). Bu mesafeden sonra daha az ve daha geniş yaprak çizilir; ekrandaki yaprak genişliği aynı kalır.
- **Tribün ışıkları yansıma resmindeki lambalardır** (`footballerLight.panorama.lamps`). Forma ve ten için piksel başına ayrı ışık hesaplanmaz. `standLights` yalnız saçın parlaması içindir.

## Eski görünümle karşılaştırma

Geliştirme sunucusunda `/FootSteps/?stadium-model=roster-before`, 0.36.0'daki yüz ve gövdeleri açar. `?stadium-angle=portrait` gol sevincine portre açısını verir. İkisi de üretim derlemesine girmez.

## Kaynak ve sınırlar

- Gövde, kafa ve kemik ağırlıkları MakeHuman'ın CC0 1.0 temel ağından türetildi. Forma, saç, yüz resimleri ve desenler bu proje için üretildi.
- Ağlar ve resimler bir kez hazırlanıp `src/assets/models/footballer-*` ve `faces/` altına yazıldı. Hazırlama betikleri depoda değildir; modeli yeniden üretmek için ayrıca eklenmeleri gerekir.
- Boy, kilo ve yapı yalnız görünüştür; hava topuna, ikili mücadeleye ya da hıza etkisi yoktur.

## Oyuncu portreleri

Kariyer ekranlarındaki resimler ayrı çizilmez: `tools/build-player-portraits.mjs`, maçtaki futbolcuyu bir stüdyo sahnesinde (`tools/player-portraits/studio.js`) fotoğraflar. Bu yüzden kadroda görülen kişi sahadakiyle aynıdır.

- Her yüz için bir resim (`public/assets/portraits/face-NN.webp`, 400 × 400, saydam zemin): baş ve boyun.
- Forma herkes için ortaktır ve dört katmandan oluşur: `shirt` (dış çizgi), `shirt-trim` (yaka ve kol ucu), `shirt-stripes` (rakip kulüplerin çizgileri), `shirt-shade` (kıvrım ve ışık). Kulüp rengi resme gömülü değildir; `src/ui/player-portrait.css` maskelerin içini boyar. Renkler maçtaki formayla aynı yerden gelir (`sim/scene-kits.js`): bizim forma düz, rakibinki çizgili, kaleci kendi formasıyla.
- Kafa, forma veya stüdyo değişince yeniden üretilir: `node tools/build-player-portraits.mjs` (Playwright'ın kendi tarayıcısı yoksa `SMOKE_CHROMIUM=<chrome yolu>`). Tek yüz için sonuna numarası yazılır.
- Yeni kafa eklemek: `footballer-heads.json`'a kafa, `faces/` altına iki resim, `src/data/player-faces.json`'a kime uyduğu; sonra portre aracı.
