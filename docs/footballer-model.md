# Maçtaki futbolcu ve yakın çekim görüntüsü

Kariyer maçında, yıldız transfer sahnesinde ve "İzle" sahnesinde görünen futbolcular bu modeli kullanır: tek bir gövde ve forma ağı, 24 kurgusal kafa, her forma için piksel başına hesaplanan desen. Gerçek oyuncu, kulüp ya da marka yoktur.

## Parçalar

| Dosya | Görevi |
|---|---|
| `footballer/body-model.js` | Gövdeyi çözer, animasyon iskeletinin 22 kemiğine bağlar, ayrıntı seviyelerini kurar |
| `footballer/head-model.js` | 24 kafayı çözer, yüz resimlerini arkadan yükler |
| `footballer/kit-shader.js`, `kit-material.js` | Forma, şort, çorap, krampon ve kaleci eldiveni; renk ve desen kulüp verisinden gelir |
| `footballer/lettering.js` | İsim, numara, göğüs yazısı ve kulüp renginde arma |
| `footballer/skin-material.js`, `hair-cards.js`, `hair-lighting.js` | Ten, göz, saç ve sakal |
| `footballer/surface-lighting.js`, `stadium-light.js` | Ortak ışık: güneş, tribün ışıkları, yansıma, film tonu |
| `footballer/match-ball.js` | Yakın çekimde de net kalan top |
| `footballer/footballer-model.js` | Hepsini maçtaki oyuncuya giydirir |
| `sim/scene-picture.js` | Bir kareyi hazırlar: ışık, gölge, ayrıntı seviyesi, zemin |
| `sim/scene-close-ground.js` | Yakın çekim çimi, ayak altı gölgeleri |
| `sim/roster-identity.js` | Oyuncuya kalıcı yüzünü seçer; Burak kendi yüzünü korur |

Ayarlar `src/data/match-sim-view.json` içindedir: `footballer`, `footballerLight`, `closeGround`, `renderer`.

## Ayrıntı seviyeleri

Seviye, oyuncunun ekrandaki yüksekliğine göre seçilir (`footballer.detailHeights`). Giriş eşiği çıkış eşiğinden yüksektir; sınırdaki oyuncu titremez.

| Seviye | Ekrandaki boy | Üçgen | Saç tutamı |
|---|---|---|---|
| Uzak | 130 pikselin altı | 3.105 | yok |
| Orta | 130–330 piksel | 5.904 | yok |
| Yakın | 330 pikselin üstü | 19.845 | var |

Seviyeler aynı noktaları paylaşır. Gölge her seviyede uzak modelle çizilir ve yalnız ışığın gördüğü oyuncular gölge düşürür. Formanın iç yüzü, orta ve yakın seviyede ayrı ve düz koyu bir astardır; kumaşın pahalı hesabı yalnız dış yüzde yapılır.

## Forma yazısı

Düz formada isim, numara ve göğüs yazısı kulübün ikinci rengiyle basılır. İki rengin ışık oranı `lettering.readable` değerinin altında kalırsa koyu ya da açık mürekkep seçilir. Desenli formada yazı her zaman konturludur.

## Yakın çekim

- **Tribün:** her kamerada nettir. Arka plan bulanıklığı denendi ve kaldırıldı; tribünün ayrıntısını sildiği için oyun daha düşük kaliteli görünüyordu.
- **Çim:** kamera yaklaştıkça çim koyulaşır, yaprak dokusu belirir; 10 metreden yakında ayakta yapraklar çizilir. Geniş kamerada çim resmi olduğu gibi kalır.
- **İlk çekim:** yükleme ekranı açıkken bir yakın plan denenir (`rehearseCloseShot`), böylece maçtaki ilk yakın plan gölgelendirici derlemeyi beklemez.
- **Tokalaşma:** kaptanlar arasındaki mesafe ve bilek hedefi (`matchIntro.lineup`) bu gövdenin kol boyuna göredir; avuçlar ortada buluşur.

## Telefon yavaş kalırsa

Çözünürlük 45 karelik pencerelerde ölçülür. Kareler yavaşsa çizim 2'den en az 1,5'e adım adım iner; 1,5 maçın 0.36.0'daki netliğidir, altına inilmez. En küçük boy da hızlandırmıyorsa sorun çözünürlük değildir (pil tasarrufu 30 karede tutuyor olabilir) ve tam boy geri gelir.

Aynı kayıtlarda, 844×390 ekranda bir karenin yükü. Süreler ekran kartı olmayan bir makinede, yazılımsal WebGL ile ölçüldü; telefon için yalnız iki sürümün oranı anlamlıdır.

| Kamera | 0.36.0 çizim / üçgen | Bu model çizim / üçgen | 0.36.0 süre | Bu model süre |
|---|---|---|---|---|
| TV | 187 / 342.844 | 127 / 142.671 | 142 ms | 132 ms |
| Yakın | 230 / 350.942 | 118 / 159.545 | 137 ms | 138 ms |
| Gol sevinci | 215 / 980.535 | 125 / 510.560 | ölçülmedi | ölçülmedi |
| Portre | 277 / 1.086.625 | 156 / 516.730 | 154 ms | 203 ms |
| Tünel | ölçülmedi | ölçülmedi | 244 ms | 320 ms |

Oyuncular ekranı doldurduğunda piksel başına hesap ağır basar; portre ve tünel bu yüzden daha uzun sürer. **Gerçek telefonda kare hızı henüz ölçülmedi.**

## Eski görünümle karşılaştırma

Geliştirme sunucusunda `/FootSteps/?stadium-model=roster-before`, 0.36.0'daki yüz ve gövdeleri açar. `?stadium-angle=portrait` gol sevincine portre açısını verir. İkisi de üretim derlemesine girmez.

## Kaynak ve sınırlar

- Gövde, kafa ve kemik ağırlıkları MakeHuman'ın CC0 1.0 temel ağından türetildi. Forma, saç, yüz resimleri ve desenler bu proje için üretildi.
- Ağlar ve resimler bir kez hazırlanıp `src/assets/models/footballer-*` ve `faces/` altına yazıldı. Hazırlama betikleri depoda değildir; modeli yeniden üretmek için ayrıca eklenmeleri gerekir.
- Bütün oyuncular aynı boydadır; boy ve kilo farkı yoktur.
