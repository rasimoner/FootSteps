# Hava topu raporu (0.49.1 → 0.50.1)

Ham sonuçlar: [0.49.1](measurements/aerial-0.49.1.json) (120 maç), [0.50.0](measurements/aerial-0.50.0.json) (1.200 maç), [0.50.1](measurements/aerial-0.50.1.json) (1.200 maç) ve [Oyuncu modu](measurements/aerial-player-0.50.1.json) (240 maç). Araç: `npm run sim:aerial-report`; Oyuncu modu için `-- --player`.

## 0.50.1

Sıçrayan oyuncu artık topa yetişiyor. Sekiz hedefin sekizi tuttu.

| | 0.50.0 | 0.50.1 | Hedef | |
|---|---|---|---|---|
| İki kişinin çıktığı topa kimse değmiyor | %11,3 | %0,3 | en çok %5 | tuttu |
| Tek kişinin çıktığı topa kimse değmiyor | %24 | %2,2 | en çok %5 | tuttu |
| Oyuncu modu: Şut'a basınca sıçranıyor, kimse değmiyor | %12,1 | %1,8 | en çok %5 | tuttu |
| Kalecinin aldığı oyun içi orta | %6,1 | %9 | %8-12 | tuttu |
| Röveşata | 71 maçta bir | 34 maçta bir | 30-50 maçta bir | tuttu |
| Kafa vuruşu | 3,99 | 4,24 | 4-7 | tuttu |
| Kafa golü | 0,15 | 0,23 | 0,15-0,35 | tuttu |
| Bütün goller | 2,22 | 2,31 | 1,9-2,6 | tuttu |

Ayarda 120 maç kullanıldı. Bu tablodaki 1.200 maç bir kez, en sonda oynandı; 0.50.0'ın ölçüldüğü maçların aynısıdır. 0.50.0'ın ilk üç satırı 120 maçtan: o sürümde bu ölçüm yoktu, sonradan yapıldı. Senin 30 maçlık ölçümündeki %21, %15 ve %35 daha yüksekti, çünkü o sayaç kaleci yumruklarını ve düdükleri de saymıştı. Düzeltilince 0.50.0 için %11,4 ve %12,5 çıktı.

### Değmeyen sıçrama

Biri kafa için yerden kesildiğinde topun sonu:

| 0.50.1 | Top | Sıçrayan değdi | Kaleci ondan önce aldı | Düdük | Kimse değmedi |
|---|---|---|---|---|---|
| İki rakip birlikte | 2636 | %92,9 | %0 | %6,8 | %0,3 |
| Tek kişi | 2563 | %81,5 | %11,8 | %4,6 | %2,2 |
| Hepsi | 5199 | %87,3 | %5,8 | %5,7 | %1,2 |

Kaleci sütunu 0.50.0'a göre arttı, çünkü kaleci daha çok çıkıyor. Ayrı 40 maçta tek tek saydım: 11'inin 11'inde top, kaleciyle rakip forvet arasındaki mücadelede 0,02-0,06 saniye farkla kalecide kalmış.

### Nasıl

- Top yoldayken nereye geleceği hesaplanır; oyuncu koşusunu ve kalkış yerini ona göre düzeltir. Yetişemeyeceğini görürse sıçramaz, topun düşeceği yere koşar. Top çekilmez, oyuncu havada kaydırılmaz.
- Kaleci, oyun içi ortayı kanattaki oyuncuyu izlediği için vuruş anında okur ve biraz daha öne çıkar; savunmacıları topu ona bırakır. Korner ve serbest vuruşta topu önce bulması gerekir.
- Röveşatada top daha uzaktayken fırsat aranır. Rakip daha önce kafa vuracaksa, oyuncu depardaysa ya da yakın mesafeden yüzü kaleye dönükse denenmez. İsabet değişmedi.

### Kendi kornerinde kamera (Oyuncu modu)

Vuruştan ilk temasa kadar geçen süre. Gerçek motorun oynadığı 100 korner (9 maç anı, en çok dört ayrı orta yönü, Şut'a basarak ve basmadan) yarım tur da çevrildi; böylece iki köşenin her biri 100 kornerle, iki hücum yönünde izlendi. Dik ekran / yatay ekran:

| Uzak köşe | tv | stand | close | auto | Hedef |
|---|---|---|---|---|---|
| Top ve adam birlikte ekranda, önce | %61 / %65 | %56 / %84 | %13 / %27 | %30 / %63 | |
| Top ve adam birlikte ekranda, şimdi | %99 / %100 | %99 / %100 | %99 / %100 | %99 / %100 | en az %95, tuttu |
| En kötü korner, şimdi | %96 / %100 | %96 / %100 | %96 / %100 | %96 / %100 | en az %95, tuttu |
| Son 0,6 sn'de tuş altında, şimdi | %0 / %1 | %0 / %1 | %0 / %1 | %0 / %1 | %0, yatayda 100 kornerin 4'ü hariç tuttu |
| En hızlı dönüş, şimdi (saniyede) | 63° / 75° | 63° / 75° | 63° / 75° | 63° / 75° | en çok 90°, tuttu |

Yatay ekrandaki %1, 100 kornerin 4'ünde 0,1 saniye sürüyor: oyun temastan hemen önce seçimi başka bir oyuncuna veriyor ve o anda yeni adam joystickin altında duruyor.

| Yakın köşe | tv | stand | close | auto | Hedef |
|---|---|---|---|---|---|
| Top ve adam birlikte ekranda, önce | %87 / %89 | %83 / %89 | %18 / %60 | %64 / %89 | |
| Top ve adam birlikte ekranda, şimdi | %99 / %100 | %99 / %100 | %99 / %100 | %99 / %100 | en az %95, tuttu |
| En kötü korner, önce | %15 / %10 | %14 / %10 | %0 / %5 | %0 / %9 | |
| En kötü korner, şimdi | %96 / %100 | %96 / %100 | %96 / %100 | %96 / %100 | en az %95, tuttu |
| Son 0,6 sn'de tuş altında, önce | %0 / %9 | %1 / %7 | %2 / %11 | %0 / %0 | |
| Son 0,6 sn'de tuş altında, şimdi | %0 / %1 | %0 / %1 | %0 / %1 | %0 / %1 | %0, yatayda 100 kornerin 4'ü hariç tuttu |
| En hızlı dönüş, önce (saniyede) | 50° / 58° | 70° / 127° | 77° / 77° | 185° / 59° | |
| En hızlı dönüş, şimdi (saniyede) | 63° / 75° | 63° / 75° | 63° / 75° | 63° / 75° | en çok 90°, tuttu |

İki köşenin yeni değerleri aynı, çünkü kamera aynadaki yerinde duruyor. Yakın köşe tv kamerasında eskisiyle yan yana filme alındı: eskiden kamera topla birlikte geriye açılıyor, oyuncular küçülüyor ve top ceza sahasının öbür ucuna giderken adam kenarda kalıyordu. Şimdi kale, top ve adam baştan sona önünde ve daha büyük. Kötüleşen bir şey görülmedi, bu yüzden tv'de de yenisi var. Beklerken görünen kare iki köşede de değişmedi.

Üç yol gerçek oyunda filme alındı:

1. **Köşenin arkasında kalıp yükselmek.** Sayılar tuttu. Ama kale yandan görünüyor, kafanın hangi köşeye gittiği okunmuyor; dik ekranda korneri kullanan adam tuşların altına giriyor ve temastan sonra yaklaşık 167° dönmek gerekiyor.
2. **Top havadayken saha tarafından dönmek.** Dönüş saniyede 103°'ye çıkıyor, tam kafa anında görüntü hâlâ dönüyor ve joystickin yönü görüntüyle çelişiyor.
3. **Senin tarafında kalan yayın kamerası (seçilen).** Kamera bayrağın arkasından, hangi köşedeysen o tarafta yükselir: kale açık görünür. İlk temastan sonra kalenin önünden, saha içinden 1,5 saniyede seçili kameraya döner. Top takım arkadaşına gitmiyorsa yönettiğin adam korneri kullanandır; o zaman kamera birinci yoldaki gibi onun arkasında yükselir, o da top da ekranda kalır.

Kafa kaleye giderken kale ve top birlikte ekranda: uzak köşede tv %99 / %100, stand %95 / %100, auto %96 / %100, close %87 / %100; yakın köşede dördü de %99-100. Uzak köşede joystick bekleme görüntüsündeki anlamını top havadayken korur. Parmağını kaldırmadan tutarsan kamera döndükten sonra da korur; kaldırınca ya da başka yöne itince olağan anlamına döner. Yakın köşede yön zaten hep aynıdır.

Uzak köşede temastan sonraki dönüş saniyede 90°'yi aşar (tv'de en çok 183° / 165°; stand kamerasının kendi hareketiyle 219° / 289°): 130-170°'lik dönüşün 1,5 saniyeye yumuşak başlayıp yumuşak bitecek şekilde sığması için. 90° hedefi vuruştan ilk temasa kadardı. Yakın köşede seçili kamera aynı taraftadır, dönüş kısa: ortanca tv'de 21° / 9°.

Ölçüm kalıcı test oldu: `tests/own-corner-visibility.test.cjs` (önizlemenin üç köşe sahnesi ve dışarı kesilen top, iki yön, iki ekran, dört kamera) ve `tests/corner-thumb.test.cjs`. Kameranın eski hâli bu testte kalıyor.

### Tam maç hesabının süresi

Korner bayrağı düzeltmesinden sonra hız testinin ikinci kariyer maçı (tohum 731) 0.50.0'dan %43 uzun sürüyordu. Neden hareket kodu değildi. Düzeltmeyle her tohumun maçı değişti ve 731'in yeni maçında 24. dakikada bir sakatlık oluyor. Sakatlıktan sonra zar üreteci kaldığı yerden yeniden kuruluyor ve konumunu o an işaretsiz tutuyordu. Bu sayı V8'in yerinde sakladığı tam sayılardan büyük olunca maç nesnesi biçim değiştiriyor, motorun derlenmiş kodu (268 parça) atılıp yeniden derleniyordu. Hata 0.50.0'da da vardı; o sürümün test maçlarında sakatlık çıkmadığı için görünmüyordu.

- `core/random.js` konumu artık baştan işaretli 32 bitlik tam sayı olarak tutuyor. Sayılar aynı, yani aynı tohum aynı maçı veriyor.
- `core/sim/simulation-runtime.js` oyuncuların `instruction` ve `push` alanlarını bir kez veriyor. Sakatlıktan sonra aynı boş değeri yeniden yazması 13 işlevi daha attırıyordu.
- Şut nesnesinde `penalty` alanı her şutta var; eskiden ilk penaltıda ekleniyor ve aynı şeyi küçük ölçüde yapıyordu.
- Hareket kodunu 0.50.0'daki hâline döndürüp köşeciyi ayrı yürütmek de denendi. Topsuz maçta %2 kazandırdı, 731'de ise %3 yavaştı; hareket kodu değişmedi.

Düzeltmeler oyunu değiştirmez: 25 tam maç, olay olay önceki hâliyle aynı. Kalıcı testler: `tests/steady-match-objects.test.cjs` ve `tests/random.test.cjs`.

Hız testi tek çekirdekte 0.50.0 ile dönüşümlü 6'şar kez, üç çekirdekte ayrı ayrı koşuldu (sürüm başına 18 koşu; düzeltmeden önceki hâli 6). 0.50.0'a göre ortanca fark; hedef en çok %5 uzun, tuttu:

| Maç | Düzeltmeden önce | Şimdi |
|---|---|---|
| Topsuz / yerli topsuz | +%1 / +%4 | +%3 / +%1 |
| Şut maçı 1, 2, 3 | -%2, -%1, -%3 | -%5, -%1, -%6 |
| Kariyer 1 (tohum 901) | -%1 | -%5 |
| Kariyer 2 (tohum 731) | **+%43** | -%2 |
| Kariyer 3 (tohum 16) | +%10 | +%2 |

### GitHub denetiminin iki kaydı

GitHub denetimi 0.37.0'dan beri ilk kez 0.50.1'de çalıştı ve iki eski kayıt düştü. Oyun kodu ikisi için de değişmedi.

**Denge kaydı.** `simulation-balance`, 50 maçı ve güç deneylerini yeniden oynayıp kayıttaki skorları birebir bekler. Skorları yalnız `32f2ab36` (korner bayrağı) değiştirdi: düzeltme denemek için yalnız kariyer maçlarında açık bırakılınca karşılaştırmanın tamamı eski kayıtla tutuyor. `match-sim-parity-reference.json` bugünkü maçlarla yenilendi; karşılaştırma ve payı aynı.

Denge kaymadı. Kayıttaki 50 maçın ortalaması oynadı, ama bu 50 maç az: başka 66 maçta (tohum 2001-2066) düzeltmenin önü ve arkası aynı.

| Maç başına | 50 maç, eski kayıt → yeni | 66 başka maç, önce → sonra |
|---|---|---|
| Şut | 36,86 → 38,22 | 37,53 → 37,52 |
| Gol beklentisi | 3,95 → 4,11 | 4,21 → 4,20 |
| Gol | 7,30 → 7,92 | 7,05 → 7,47 (fark +0,42 ± 0,93) |

**Akrep kurtarışı denemesi** (`tests/smoke/scorpion.mjs`) 0.50.0'da da düşüyordu (`4f35d7e`'den beri): kurtarıştan dönen topa artık bir hücumcu kafa vurup gol atıyor, kaleci de son karede dizlerini bükmüş oluyor. Deneme gövdenin orta noktasının yüksekliğini birebir 0 bekliyordu; dizler bükülünce o nokta 8 cm yükselir, ayaklar çimde kalır. Deneme şimdi:

- oyuncuları oyundaki gibi, kendi gövdeleri ve yüzleriyle çiziyor; eskiden 24 Aralık'tan önceki modeli gösteriyordu,
- gövdenin yerini (x, z) yine birebir bekliyor,
- çizilen kramponun en alt noktasına bakıyor: ayaktayken çimden en çok 3 cm yukarıda (ölçülen 0,5 cm), hiçbir karede 2 cm'den derin değil,
- topuk ile top arasındaki 30 cm sınırını koruyor (ölçülen 13 cm).

Gövde bilerek 10 cm yukarı ya da aşağı kaydırılınca deneme düşüyor. Aynı sayfayı kullanan kaleci ve çalım denemelerinin 110 karesi ve ölçümleri önceki hâliyle birebir aynı.

### Tutmayanlar

Hava topunda ve korner kamerasında yok. Bir yan etki var: ceza sahasında hava topuna ilk savunmanın değdiği pay %59,2'den %54,8'e indi (0.50.0'ın hedefi %60-70'ti). Hücumcu artık çıktığı topa gerçekten değiyor; kafa golü de bu yüzden 0,15'ten 0,23'e çıktı. Goller aralıkta kaldığı için savunmayı ayrıca güçlendirmedim.

### Bilmen gerekenler

- **Önizleme.** https://claude.ai/artifact/YZSM7hVehepUS6hT9hDggn Yalnız sen görürsün. İlk üç sahne iki köşeden korner, sonraki penaltı kamerası. Sonraki sürümlerde de bu adres güncellenir.
- **Kamburluk.** Göz yanılması değil. Ayakta duruşun hareket kaydında bel dik (1°), ama üst sırt modelin düz duruşuna göre 17° öne bükülü, boyun 15° önde. Yukarıdan bakan kamera bunu büyütür. Üst sırtı 8° dikleştirmek denemede iyi göründü; pozlar korunacaktı, oyuna koymadım.
- **Kurtarışta boşluk.** Çok seyrek, kalecinin eldiveni ya da ayağı topa 5-19 cm uzak kalıyor: 122 kurtarışın 3'ü (0.50.0'da 120'de 5, en çok 38 cm). Eski bir kusur, bu sürümde ele alınmadı.

## 0.50.0

Oyuncular artık topun geleceği yere koşup sıçrıyor, iki rakip birlikte çıkıyor, Oyuncu modunda kafayı ve röveşatayı elinle sen başlatıyorsun. Maçtaki 10 hedefin 7'si, Oyuncu modundaki 3 hedefin 2'si tuttu. Kamera bölümü 0.50.1'de geldi.

### Hedefler

Ayarda hiç kullanılmayan 1.200 maç, maç başına iki takım:

| | 0.49.1 | 0.50.0 | Hedef | |
|---|---|---|---|---|
| Kafa vuruşu | 0,86 | 3,99 | 4-7 | tuttu, tam alt sınırda (yuvarlayınca 4,0) |
| Kafa şutu | 0,06 | 0,99 | 0,8-1,5 | tuttu |
| Kafa golü | 0,03 | 0,15 | 0,15-0,35 | tuttu, tam alt sınırda |
| Vole ve yarım vole | 0,08 | 0,41 | 0,2-0,5 | tuttu |
| Röveşata | 120 maçta 0 | 71 maçta bir | 20-40 maçta bir | **tutmadı** |
| Kornerde uylukla ilk dokunuş | %37 | %0,1 | en çok %10 | tuttu |
| Kimse dokunmadan düşen orta | %26 | %9,5 | en çok %15 | tuttu |
| Kalecinin aldığı orta ve korner | %0,7 | %7,1 | %8-15 | **tutmadı** |
| Ceza sahasında savunmanın kazandığı | %47 | %59,2 | %60-70 | **tutmadı**, 0,8 puanla |
| Bütün goller | 2,08 | 2,22 | 1,9-2,6 | tuttu |
| Oyuncu modu, zamanında tek dokunuş → kafa ya da vole | %0 | %84,7 | en az %85 | **tutmadı**, 0,3 puanla |

1.200 maç iki kez oynandı. İlk koşudan sonra bir hata buldum: temas anı iki adımın tam sınırına düşünce vuruş sayılmıyordu. Düzeltip baştan ölçtüm; tablo ikinci koşu, sayılar ilkine çok yakın çıktı.

0.49.1 sütunu 120 maçtan, gol satırı kayıtlı 1.200 maçtan. İlk satırdaki "%0" senin 28 ortalık ölçümün.

Oyuncu modunun öteki iki hedefi de tuttu. Uygun duruşta ve teknik oyuncuyla çift dokunuş röveşatada %97,5, yan makas volede %100, uçarak kafada %94,4 başlıyor (hedef %80). Tek dokunuş hiç akrobatik vuruş başlatmadı.

#### Tutmayanlar

- **Röveşata.** Uygun top gelen her 10 oyuncudan yaklaşık 7'sinin tekniği yetmiyor; bu şartı sen istedin, gevşetmedim. Deneyenlerin de çoğu ıskalıyor: 1.200 maçta 22 akrobatik vuruşa karşı 60 ıska var. Ayrı 120 maçta tek tek baktığım 5 ıskanın 3'ünde, oyuncu kalkarken başka biri de aynı topa çıkıp ondan az önce kafasını koyuyor; öteki ikisi senin istediğin ıska payı. Sayıyı artırmanın en kolay yolu bu ikinci adamı topa çıkarmamak; ölçümden sonra ayar yapmamak için bıraktım.
- **Kaleci.** Kornerde %8,5 ile hedefte, oyun içi ortada %6,1. Kaleci yalnız ilk yetişenlerden biri olacağı topa çıkıyor; daha çok çıkması için bu payı düşürmek gerekirdi, onu zorlamadım.
- **Savunmanın kazanması.** 120 maçta %68 görünüyordu, 1.200 maçta %59,2 çıktı: küçük ölçüm yanıltmış. Sonradan ayar yapmadım, çünkü bu maçlar yalnız bir kez ölçmek içindi.
- **Tek dokunuşun kalan %15'inin** çoğu kaybedilen hava mücadelesi: rakip daha uzun ya da daha iyi yerde. Düdük ve kalecinin aldığı toplar sayılmadı.

### Senin gördüğün nedenler

Hepsi doğru çıktı: kafa yalnız ortada açıktı, saha oyuncusu zıplamıyordu, kafayla şut için kaleye dönük olmak gerekiyordu, röveşata koşulları çok dardı. Beşinci bir neden daha vardı: kaleci çıkarken sınırı değişiyor ve yarı yoldan dönüyordu; düzeltildi.

### Oyuncu modu

| Top havada gelirken | Ne olur |
|---|---|
| Şut, tek | Yüksekliğe göre kafa ya da vole; joystick köşeyi seçer |
| Şut, çift (en çok 0,35 sn arayla) | Röveşata, yan makas vole ya da uçarak kafa; uygun değilse en iyi normal vuruş |
| Şut'u kaydırma | Yukarı kaleciyi aşar, sağa sert, aşağı yere çakar |
| Pas / Ara Pası | Gösterdiğin arkadaşa indirir / koşanın önüne aktarır |
| Müdahale (savunmada) | Joystick yönüne uzaklaştırır |
| Hiçbir şey | Hücumda indirir, savunmada uzaklaştırır; şut çekmez |
| Kornerde joystick | Ön direk, orta, arka direk ya da kısa korner |

- En iyi an topa 0,35 sn kala. Çift dokunuşu biraz daha önce, topa 0,9-0,45 sn kala yap.
- Top gelirken joystick'i bırak: adamın topun altına kendi gider. Köşeyi basarken göster; daha önce itersen "başka yere gidiyorum" demek olur.
- Zamanında basılan kafa ve volelerin %26'sı gol oldu (61 vuruş); bilgisayarın kafa şutlarında bu %15.

### Eklediğim fikirler

Her biri tek başına açılıp kapatılarak ölçüldü.

| Fikir | Sonuç | Karar |
|---|---|---|
| Her takımdan bir adam ceza sahasının dışında bekler | Kornerden gol %4,1 → %8,7 | kaldı |
| Kornerde perdeleme | Fark yok | çıkarıldı |
| Ortayı kafası en iyi adama açmak | Fark yok | çıkarıldı |

### Animasyon

Yerinde kafa, koşarak tek ayakla sıçrama, yana sıyırma, savunma uzaklaştırması ve kaybedenin sıçraması ayrı ayrı görünüyor. Uçarak kafa ve yan makas vole inandırıcı durdu, ikisi de kaldı. Yeni hareket kaydı kullanılmadı; pozlar bu oyun için yazıldı, dışarıdan kaynak yok.

### Bilmen gerekenler

- Orta sayısı %20 arttı (3,4 → 4,0), bloklanan şut %38 azaldı: kafa şutu ayakla şut kadar bloklanmıyor. Pas, müdahale, faul ve şut sayısı değişmedi.
- Kayıt biçimi 26 oldu. Eski kayıtlar açılır; bilgisayarın kararları değiştiği için aynı tohum 0.49.1'dekinden başka bir maç verir.
- Mücadeleyi kazanan oyuncu seyrek de olsa topa 0,3 m kısa kalıyor ve ona kimse değmiyor (kornerlerin %3'ünde top kimse dokunmadan düşüyor). Örneği önizlemedeki kornerde var: arka direğe orta sertlikte kes. *(0.50.1'de düzeldi.)*
- Göğsünden düşen topla dönen oyuncunun baldırı çok seyrek topa sürtünüyor: yaklaşık 15.000 resimde bir resim.
