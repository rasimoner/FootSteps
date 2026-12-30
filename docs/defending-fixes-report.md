# Savunma düzeltmeleri raporu (0.47.0 → 0.48.0 → 0.48.1)

0.48.0'ı telefonda denedikten sonra istediğin beş düzeltme. Hiçbir şeye basmayınca takım topu 8 saniyede %25 geri alıyor (0.47.0'da %20, 0.48.0'da %17). İkinci adam açıkken %45. Halkada kendin basınca %59, faul %4; ikisi birlikte %74. Bilgisayarın oynadığı maçlar 0.48.0 ile birebir aynı.

Sayılar ayar yaparken kullanmadığım 500-531 numaralı 32 maçtan. Üç sürüm de aynı 775 andan (0.47.0'ın oynadığı maçlarda topun rakipte olduğu anlar) başlar ve 8 saniye sürer. Ham sonuçlar: [0.47.0](measurements/defending-0.47.0.json), [0.48.0](measurements/defending-0.48.0.json), [0.48.1](measurements/defending-0.48.1.json). `tests/player-defence-goals.test.cjs` hedefleri bu dosyalarda her koşuda yeniden sorar.

## %47 ile %20 arasındaki fark

**Benim hatamdı.** Raporun "kazandı" sütunu arkadaşının aldığı topları zaten içeriyordu; ben ikisini bir kez daha topladım. Doğru sayılar seninkiyle aynı resmi veriyor:

| 0.48.0, 8 saniyede top geri | Yazdığım | Doğrusu | Senin ölçümün |
|---|---|---|---|
| İkinci adam, joystick boş | %47 | %25,5 | %20 |
| Hiçbir şeye basmayınca | %28 | %18,0 | %7 |
| 0.47.0'da hiçbir şeye basmayınca | %39 | %24,9 | %25 |

İkinci adamda kalan 5 puan şans payı içinde (senin 125 anında ± 7 puan, bende 879 anda ± 3). 0.48.0'da hiçbir şeye basmayınca %7 ile %18 arasındaki fark şansla açıklanmıyor; hangi anlardan başladığımız farklı olabilir, sebebini kesin bulamadım. Yön ikimizde de aynı: 0.48.0'da belirgin düşüş. Eski raporu düzelttim; ölçüm aracı artık sütuna "bunun arkadaşının aldığı kısmı" diyor.

İkinci adamın sen basarken işe yaramamasının sebebi ise gerçekti: arkadaşın yalnız topa geliyordu, yanında kimse pas yolunu kapatmıyor, bir başkası arkasını örtüyordu. Topçu sıkışınca en yakın adamına pas verip kurtuluyordu.

## Hedefler

| Hedef | 0.47.0 | 0.48.0 | 0.48.1 | |
|---|---|---|---|---|
| Hiçbir şeye basmayınca: 0.47.0 düzeyi | %19,9 | %16,5 | **%25,0** | tuttu, 5 puan üstünde |
| Aynısı, faul | %3,6 | %2,5 | %3,5 | |
| İkinci adam, joystick boş: bundan en az 12 puan fazla | yoktu | +7,1 | **+20,4** (%45,4) | tuttu |
| Doğru anda tek basış: kazanma / faul | %65 / %15 | %75 / %7 | **%75 / %5** | 0.48.0 gibi |
| Topa git, halkada bas: kazanma / faul | %46 / %37 | %57 / %31 | **%59 / %4** | tuşsuz |
| Aynısı, 0.48.0'da takip tuşu basılı | | %47 / %9 | gerek kalmadı | |
| Yanlış anda tek basış: kazanma / faul | %23 / %58 | %21 / %44 | %22 / %34 | ödül yok |

**0.47.0 düzeyini aşan 5 puan** arkadaşlarından geliyor (3 puan) ve joystick boşken kestiğin paslarla önünde açık bulduğun toplardan (2 puan). Halkada basmak yine açık farkla önde.

**Yanlış anda faulün azalması** duruştan: oyuncun artık topçuyu arkadan itmiyor. Kazanma artmadı, yani erken basmak hâlâ boşa gider ve 1,2 saniye yeniden basılamaz.

## Alışkanlık alışkanlık

| Ne yapıyorsun | Takım kazandı (0.48.0 → 0.48.1) | Faul | Top onlarda kaldı |
|---|---|---|---|
| Topa git, halkada bas | %57 → **%59** | %31 → **%4** | %4 → %28 |
| Aynısı, ikinci adam açık | %61 → **%74** | %27 → **%5** | %4 → %9 |
| Karşısında dur, halkada bas | %47 → %49 | %9 → %5 | %33 → %34 |
| İkinci adam, başka bir şey yok | %24 → **%45** | %5 → %4 | %56 → %34 |
| Topa koşup hemen müdahale | %45 → %45 | %45 → %45 | %3 → %3 |
| Topa koşup kaymak | %26 → %26 | %42 → %42 | %18 → %18 |
| Depar ve Baskı basılı | %40 → %40 | %19 → %19 | %29 → %29 |
| Yalnız joystick'i topa itmek | %34 → %33 | %43 → **%2** | %15 → %54 |
| Hiçbir şeye basmamak | %17 → **%25** | %3 → %4 | %69 → %59 |

Kazanma sütunu arkadaşlarının aldıklarını içerir.

## Gerçek bir elde

Yukarıdaki ölçüm halkayı görür görmez basar ve joystick'i her an tam topa tutar. Aynı 775 anı kusurlu bir elle de oynadım: joystick yarım saniyede bir düzeltilir ve 20 derece şaşar, parmak halkadan 0,3 saniye sonra iner.

| Kazanma / faul | 0.47.0 | 0.48.0 | 0.48.1 |
|---|---|---|---|
| Halkayı bekleyip basmak | %33 / %13 | %42 / %7 | %39 / %7 |
| Aynısı, takip tuşu basılı | | %38 / %9 | gerek yok |
| Aynısı, ikinci adam açık | | %50 / %14 | **%55** / %10 |

Yani beklemen gereken sayı %59 değil, %40 dolayı; alıştıkça artar. Tuşsuz duruş, tuşlu 0.48.0 kadar iyi. Basmadan ikinci adamı açmak (%45) kusurlu elle tek başına basmaktan iyi, ikisi birlikte hepsinden iyi.

## İkinci adam hep açık kalırsa

64 ilk yarı baştan sona oynandı, savunmada başparmak hep boş. Hücumda takım kendisi oynuyor:

| İkinci adam | Şutumuz | Şutları | Topu tuttukları dakika başına şutları | Kalan kondisyon | En yorgun oyuncu |
|---|---|---|---|---|---|
| Hiç | 1,61 | 0,92 | 0,45 | 91 | 90 |
| Hep açık | 2,27 | 1,55 | **1,22** | 86 | **78** |
| Top yakınındayken 5 saniye | 2,30 | **1,11** | 0,73 | 89 | 84 |

Hep açık tutmak topu çok geri kazandırıyor ama rakip topu tuttuğu her dakikada neredeyse üç kat şut buluyor ve bir oyuncun ilk yarıda tükeniyor. Gerektiğinde açıp kapatan aynı şutu daha az bedelle alıyor: şut farkı +1,2; hep açıkta +0,7, hiç açmayınca +0,7.

## Halka ve duruş, yakından

![On bir film şeridi](measurements/defending-fixes-strips.jpg)

On bir an: dördü halka (ikisi dik, ikisi yatay telefonda, oyunun kendi kamerasıyla), dördü kendiliğinden duruş, biri boş joystick, ikisi ikinci adam. Bulduğum ve düzelttiklerim:

- **Halka topun yanındaydı.** Topçunun ayağı topu ekranda birkaç santim kaydırıyor; halka ilk karelerinde maçın topunu izliyordu. Şimdi gördüğün topu izliyor.
- **Tuşun ışığı kalındı** (5 piksel). 3 piksele indi, dolgu yok.
- **Rakibin omzunda takılma.** Yanından geçmek için ittiğinde oyuncun yerinde kalıyordu. Şimdi yanından geçiyor.
- **Arkadan itme.** Joystick boşken topla kale arasına girmek için rakibin içinden koşuyordu; 1,6 metre açıktan dolaşıyor.

![Halka telefonda](measurements/defending-ring-on-a-phone.jpg)

Halka dik telefonda 8 × 4, yatayda 11 × 4 piksel; en geniş olduğu an 25 pikselin altında (test korur). Bir an 0,1 saniye sürmezse hiç yanmaz, 0,2 saniyede belirir ve kaybolur.

Topa iterken iki oyuncunun gövde merkezleri yarım metreden yakın olduğu süre %49'dan %1'e indi; birbirinin içine giren gövde yok.

## Denge: 1.200 maç

Bilgisayarın bilgisayara karşı oynadığı 1.200 tam maçın (10000-11199) sonuç dosyaları 0.48.0 ile **bayt bayt aynı**: gol, şut, pas, faul, kart, müdahale (kazanma %46,4) ve müdahale başına faul (0,170) hiç oynamadı. Değişen her şey yalnız senin takımının savunmasında, sen oynarken çalışıyor.

## Korunanlar

Aynı maçlarda iki sürümün rapor dosyaları **harfi harfine aynı**: duran toplar (taç 2,2 sn, serbest vuruş 2,6 sn, aut 2,9 sn), paslar, tuş tepkisi, şut nişanı, takım savunması, kaleci, top uçuşu, gövde teması, baskı altında top kaybı.

| Sen oynarken | 0.48.0 | 0.48.1 |
|---|---|---|
| Top sürme, 1.592 dönüş | | top sendeyken aynı; 52'sinde top kaybından sonraki savunma farklı |
| Pastan 0,3 sn sonra seçilen adam, aynı 519 pas | | hepsinde aynı adam |
| En uygun adam elinde: 0.48.0'ın pasları / 0.48.1'in pasları | %95 / %90 | %95 / %90 |
| Eklem sınırı aşan, gövdenin içinden geçen | 0 | 0 |
| Yere basan ayağın kaymadığı süre, 8 maç | %99,88 | %99,89 |
| Birbirinin içine giren gövde | 0 | 0 |

Alttaki iki satır birlikte okunmalı: seçim kuralı aynı, ama takım daha çok bastığı için rakip daha sıkışık paslar atıyor ve onlarda doğru adam daha zor yetişiyor.

Ayaklarda tek küçük iz: 8 maçta (10 dakika) bir ayağın bir karede sınırdan (35 cm) uzağa gittiği anlar 5'ten 12'ye çıktı. Üçü bir kalecinin uzanışı, sekizi vuran bacağın savruluşu; bunların kodu değişmedi, anlar başka. Biri duruştan: bir kare, 37 cm.

## Önizleme sahneleri

"Topu temiz al" sahnesini yeniden seçtim. Eskisi, başparmağı ekranda biraz yana iten ve halkadan yarım saniye sonra basan birine 15 denemede 2 kez topu veriyordu. Yenisi 25 dereceye kadar şaşan, 1,2 saniyeye kadar geciken 65 denemenin 64'ünde veriyor; halkadan önce basmak boşa gidiyor. "İkinci adam" tek basışla açılıyor. İkisi de telefonun iki tutuluşunda gerçek dokunuşla oynandı.

## Tam karşılanmayan ya da bilmen gereken

- Halkada kendin basmak kusursuz elde açık farkla en iyi tek yol (%59), ama kusurlu elde (%39) joystick'i bırakıp ikinci adamı açmanın (%45) gerisinde kalıyor. Hiçbir şeye basmamaktan (%25) her durumda iyi; en iyisi ikisi birlikte.
- Senin 0.48.0'da ölçtüğün %7'yi (hiçbir şeye basmayınca) üretemedim; bende aynı sürüm %17-18.
- İkinci adam açık ve sen de basarken faul %5 (kusursuz elde), %10 (kusurlu elde): iki kişi basınca ikisi de faul yapabiliyor.
- Topu kazandıktan sonra durursan rakip geri basıyor: "Topu geri kazan" sahnesinde 0,7 saniyede, baskı altında duran oyuncuda ortanca 4,7 saniyede top gidiyor (bu süre 0.48.0 ile aynı). Joystick'le uzaklaşmak gerekiyor.
