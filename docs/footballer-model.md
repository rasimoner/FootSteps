# Maçtaki futbolcu ve yakın çekim görüntüsü

Kariyer maçında, yıldız transfer sahnesinde ve "İzle" sahnesinde görünen futbolcular bu modeli kullanır: tek bir gövde ve forma ağı, her oyuncu için o anda biçimlenen ve boyanan tek bir kafa ağı, her forma için piksel başına hesaplanan desen. Hiçbir iki oyuncunun yüzü aynı değildir. Gerçek oyuncu, kulüp ya da marka yoktur.

## Parçalar

| Dosya | Görevi |
|---|---|
| `footballer/body-model.js` | Gövdeyi çözer, animasyon iskeletinin 22 kemiğine bağlar, ayrıntı seviyelerini kurar |
| `footballer/head-model.js`, `head-shape.js` | Ortak kafayı oyuncunun tarifine göre biçimlendirir; saçın ve sakalın hacmini ekler |
| `footballer/face-layers.js`, `face-painter.js`, `face-paint-shader.js` | Ortak katmanları yükler, yüzün renk ve kabartma resmini ekran kartında bir kez boyar |
| `footballer/face-colors.js` | Ten, saç, sakal ve kaş renklerini tariften çıkarır |
| `footballer/kit-shader.js`, `kit-material.js` | Forma, şort, çorap, krampon ve kaleci eldiveni; renk ve desen kulüp verisinden gelir |
| `footballer/body-shape.js` | Ortak gövdeden oyuncunun kendi bedenini çıkarır: boy, kilo, yapı |
| `footballer/lettering.js` | İsim, numara, göğüs yazısı ve kulüp renginde arma |
| `footballer/skin-material.js`, `hair-cards.js`, `hair-lighting.js` | Ten, göz, saç ve sakal |
| `footballer/surface-lighting.js`, `stadium-light.js` | Ortak ışık: güneş, tribün ışıkları, yansıma, film tonu |
| `footballer/match-ball.js` | Yakın çekimde de net kalan top |
| `footballer/footballer-model.js` | Hepsini maçtaki oyuncuya giydirir; giyinmiş oyuncunun yalnız yüzünü değiştirebilir (`changeFace`) |
| `sim/scene-picture.js` | Bir kareyi hazırlar: ışık, gölge, ayrıntı seviyesi, zemin |
| `sim/scene-close-ground.js` | Yakın çekim çimi, ayak altı gölgeleri |
| `scenes/player-mirror.js` | Tek futbolcuyu oyuncu düzenleyicide canlı gösterir; gövdeyi yerinde yeniden şekillendirir (`shapeFootballer`), isim ve numarayı yeniden basar (`printShirt`) |
| `sim/roster-identity.js` | Oyuncunun kariyerdeki yüzünü (`player.face`) ve bedenini (`player.body`) giydirir; sahnelenen figüranlarınki ismine bağlıdır |

Ayarlar `src/data/match-sim-view.json` içindedir: `footballer`, `footballerLight`, `closeGround`, `renderer`.

## Ayrıntı seviyeleri

Seviye, oyuncunun ekrandaki yüksekliğine göre seçilir (`footballer.detailHeights`). Giriş eşiği çıkış eşiğinden yüksektir; sınırdaki oyuncu titremez.

| Seviye | Ekrandaki boy | Üçgen | Saç tutamı |
|---|---|---|---|
| Uzak | 130 pikselin altı | 3.112 | yok |
| Orta | 130–330 piksel | 5.916 | yok |
| Yakın | 330 pikselin üstü | 19.867 | var |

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

## Yüzler

Kariyerdeki herkesin kendi yüzü vardır. Yüz bir resim ya da model değil, 65 harflik bir **tariftir** (`player.face`): şekil ayarları, köken payı, ten, saç, sakal, kaş ve göz. Biçimi `src/data/face-recipe.json` anlatır, `core/players/face-recipe.js` okur ve yazar. Yeni parça yalnız sona eklenir; araya eklenen parça bütün kayıtlardaki yüzleri değiştirir.

| Adım | Nerede | Ne olur |
|---|---|---|
| Üretim | `core/players/face-maker.js`, `face-origins.json` | İsim kökeni, köken renkleri ve saç türlerini belirler; kilo yüzün dolgunluğuna geçer. Birkaç adaydan, takımındakilere en az benzeyen seçilir |
| Yaş | `core/players/face-look.js` | Tarif + yaş → görünüm. Kırışık, açılan saç çizgisi, ağaran saç ve genç oyuncuda gelen sakal hesaplanır. Göz, burun, ten ve saç rengi ömür boyu aynıdır |
| Şekil | `footballer/head-shape.js` | Düz kafa + 98 şekil hedefi; normaller üçgenlerden hesaplanır (kafa başına 2 ms) |
| Resim | `footballer/face-painter.js` | Katmanlar 512 × 512 renk ve kabartma resmine boyanır |

Sahnede ve portrede taşınan yüz `tarif@yaş` biçimindedir (`wornFace`): gösterim için başka bir şey gerekmez. Hazır yüzler (`data/player-faces.json`) numarayla da anılabilir; eski kayıtlar ve tekrarlar böyle açılır.

**Katmanlar** (`src/assets/models/faces/`, 24 dosya, 2,3 MB) gri tonlu sayfalardır; bir sayfada aynı boyda birkaç karo vardır:

- `skin`: ten tonu, kızarıklık, göz altı, göz kapağı, çil, dudak, dudak dokusu, açıklık, sakal bölgesi, tıraş izi, (boş), saç çizgisinin gerileyebileceği mesafe, ten kabartması, kırışık kabartması.
- `hair-*`: tenin ne kadar göründüğü, saçın ışığı, saçlı deri, kabartma, açıklık. `beard-*`: aynı şey, sakal köküyle. `brow`: beş kaş biçimi alt alta. `eyes`: altı göz rengi.

Katmanları ve ortak kafayı (`footballer-heads.json`) `tools/build-face-layers.py` üretir: düz kafanın üstünde her saç telini, sakalı ve kaşı büyütüp resme çizer. Tohumlar sabittir; iki kez çalıştırınca aynı dosyalar çıkar. Yaklaşık iki dakika sürer; `numpy`, `scipy`, `opencv-python` ve `Pillow` ister. Yeni bir saç için:

1. `tools/face_layers/growth.py` içindeki `HAIR` tablosuna uzunluğu, yönü ve sıklığıyla bir satır ekle, aracı çalıştır.
2. Adını `face-recipe.json` → `choices.hair` listesinin **sonuna** yaz (araya giren ad kayıtlı yüzlerin saçını değiştirir), `face-origins.json` → `straightHair` / `curlyHair` içinde ne sıklıkta görüleceğini, `player-editor.json` içinde ekrandaki adını ver.

Saç çizgisi gerilerken saç silinmez, saçlı deri geriye çekilir: gölgelendirici, saç katmanını her sütunda o karodaki mesafe kadar yukarı kaydırır; kayma tepeye doğru azalıp biter. Tel uçları bu yüzden doğal kalır. Saçın hacmi yeni çizginin arkasından başlar, gevşek tutamlar da ancak hacmin tam olduğu yerde durur.

Boyama, kafa ilk çizildiğinde o sahnenin çizicisinde yapılır (`paintWhenSeen`). Resimler kafanın malzemesine aittir ve onunla birlikte bırakılır. Oyuncu başına grafik belleği eskisiyle aynıdır (2,8 MB); katmanlar son boyamadan birkaç saniye sonra bırakılır. Kaç oyuncu olduğundan bağımsız olarak indirilen dosya aynı kalır.

Yakın plandaki gevşek saç tutamları saç türüne aittir; oyuncuya yalnız konumları özeldir ve altındaki deri nereye gittiyse oraya taşınır (`hair-cards.js`).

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
- Gövde ağı ve kumaş resmi bir kez hazırlanıp `src/assets/models/footballer-*` altına yazıldı; onların ilk hazırlama betikleri depoda değildir. Formanın düşüşü ise depodaki araçla yeniden üretilir (aşağıda).
- **Formanın düşüşü:** modellenen forma beli kemer gibi sarıyordu: numaranın altında yatay bir kırışık, düz bir kuşak ve aynı hizada başlayan etek kıvrımları vardı. `tools/build-shirt-drape.py`, `tools/shirt_drape/` içindeki özgün gövdeden ve kumaş resminden `footballer-body.json` ile `footballer-surface.webp` dosyalarını yeniden üretir: kumaş göğüsten eteğe düz iner, yalnız bel çukurunda biraz içeri girer, yoksa oyuncu kambur görünür (`shape.py`), kıvrımlar etekten farklı yüksekliklere çıkarak söner (`cloth.py`); sırtı ya da karnı çaprazlama kesen kıvrım yoktur, iki yandan inen böyle bir çift kabarıklık gibi görünür. Tohum sabittir, aynı dosyalar çıkar; yaklaşık 10 saniye sürer; `numpy`, `scipy` ve `Pillow` ister. Ayarları değiştirince üç ayrıntı düzeyine de bak. Test: `footballer-shirt`.
- Kafanın kaynağı `tools/face_layers/source.npz` içindedir; kafa aracı, ağın üçgenlerini ve kemik ağırlıklarını var olan dosyadan alır.
- Boy, kilo ve yapı yalnız görünüştür; hava topuna, ikili mücadeleye ya da hıza etkisi yoktur.

## Oyuncu portreleri

Kariyer ekranlarındaki resimler ayrı çizilmez: oyun, maçtaki futbolcuyu bir stüdyo sahnesinde (`core/presentation/portraits/portrait-studio.js`) fotoğraflar. Bu yüzden kadroda görülen kişi sahadakiyle aynıdır ve yaşlandıkça portresi de değişir.

- Ekranda `<face-picture face="tarif@yaş">` durur (`src/ui/face-picture.js`). Resim sırayla bellekten, hazır portrelerden, cihazın albümünden (`portrait-store.js`, IndexedDB) ve en son stüdyodan gelir (`face-pictures.js`). Stüdyo yalnız görünen kişiler için, birer birer çalışır; beklerken baş silueti durur. Bir resim yaklaşık 7 KB'tır; WebP yazamayan tarayıcı (Safari) PNG saklar, o da yaklaşık 47 KB'tır. Albüm en çok 600 resim tutar (`kept`), yeni gelenler en eskilerin yerini alır.
- Hazır portreler (`public/assets/portraits/face-NN.webp`, 400 × 400, saydam zemin) başlangıç kadrosu içindir; 3D çizemeyen cihazda herkes için en benzer hazır portre gösterilir.
- Forma herkes için ortaktır ve dört katmandan oluşur: `shirt` (dış çizgi), `shirt-trim` (yaka ve kol ucu), `shirt-stripes` (rakip kulüplerin çizgileri), `shirt-shade` (kıvrım ve ışık). Kulüp rengi resme gömülü değildir; `src/ui/player-portrait.css` maskelerin içini boyar. Renkler maçtaki formayla aynı yerden gelir (`sim/scene-kits.js`): bizim forma düz, rakibinki çizgili, kaleci kendi formasıyla.
- Kafa, forma, katman veya stüdyo değişince iki iş gerekir: `src/data/portrait-studio.json` içindeki `edition` bir artırılır (cihazlar eski resimleri bırakır) ve hazır portreler yeniden çekilir: `node tools/build-player-portraits.mjs` (Playwright'ın kendi tarayıcısı yoksa `SMOKE_CHROMIUM=<chrome yolu>`). Tek yüz için sonuna numarası yazılır.
