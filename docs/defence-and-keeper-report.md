# Takım savunması ve kaleci kararları raporu (0.46.0 → 0.47.0)

Savunma hattının derinlik farkı 7,0 metreden 3,8 metreye, ceza sahasında boş kalan rakip %43'ten %27'ye, topçunun yanında kimsenin olmadığı an %18'den %7'ye indi. Kaleci artık doğru anda çıkıyor, bazen yanlış köşeye yatıyor ve uzaktan iyi vurulan şutu bazen yiyor: 18 metreden uzak şutların golü gol beklentisinin %106'sı.

Ölçüm araçları:

- `npm run sim:defence-report -- [çıktı.json] [--fixtures=80] [--first=0] [--view=<başka sürüm>]`: kariyer maçının ilk yarısını oynar; hattı, ceza sahasını, topa basanı ve top kaybından sonrasını sayar.
- `npm run sim:keeper-report -- …`: bire birler, ortalar, şutlar ve kalecinin elden başlattığı toplar.
- `npm run sim:aim-report -- … [--shots]`: oyuncunun kendi şutları.
- `npm run sim:balance-report -- … [--before=<önceki.json>]`: tam maçlarda denge, ± ile.

Ayarı 0-79 numaralı maçlarda yaptım, sonuçları ayrıca hiç kullanmadığım 400-479 numaralı maçlarda ölçtüm. Aşağıdaki sayılar yazmıyorsa ikincisindendir. Ham sonuçlar: [savunma önce](measurements/v2-defence-before-unseen.json), [sonra](measurements/v2-defence-after-unseen.json); [kaleci önce](measurements/v2-keeper-before-unseen.json), [sonra](measurements/v2-keeper-after-unseen.json); [şutlar önce](measurements/v2-shots-before-unseen.json), [sonra](measurements/v2-shots-after-unseen.json); [denge önce](measurements/v2-balance-0.46.0.json), [sonra](measurements/v2-balance-0.47.0.json).

## Senin ölçümün doğru muydu?

| 0.46.0 | Senin ölçümün | Benim ölçümüm |
|---|---|---|
| Hattın derinlik farkı, ortanca / en kötü onda bir | 6,2 / 21,7 m | 7,0 / 20,2 m |
| Ceza sahasında boş rakip (3 metreden uzak) | %53 | %43 |
| Topçunun 5 metre yakınında kimse yok | %10 | %18 |
| Topta üç kişi ve fazlası | %12 | %12 |
| 12 metreden uzak kendi şutların, gol / beklenti | 18 / 40 (%45) | 76 / 91 (%83) |
| "Kaleciyle bire bir", uzak köşeye plase gol | %1 | %2 |

Resim aynı. "Kimse yok" bende daha yüksek. Ben rakip topu ayağında tutarken, top savunanın yarı sahasındayken yarım saniyede bir sayıyorum ve kaleciyi saymıyorum; senin sayımın hangi anlara baktığını bilmediğim için farkı açıklayamıyorum. Uzak şut ise maçtan maça çok oynuyor: ayar maçlarında 18 metreden uzaktan 200 şutta hiç gol yoktu, öbür maçlarda beklentinin %73'üydü. Senin %45'in ikisinin arasında.

## Hedefler

| | 0.46.0 | 0.47.0 | Hedef |
|---|---|---|---|
| Hattın derinlik farkı, ortanca | 7,0 m | **3,8 m** | < 4 |
| En kötü onda bir | 20,2 m | **11,0 m** | < 10 |
| En kötü onda bir, top kaybının ilk saniyeleri dışında | 20,0 m | **9,1 m** | < 10 |
| Ceza sahasında boş rakip | %42,8 | **%27,1** | < %30 |
| Topçunun yanında kimse yok | %17,7 | **%7,0** | < %5 |
| Aynısı, top ceza sahası hizasındayken | %9,3 | **%3,3** | < %5 |
| Topta üç kişi ve fazlası | %12,0 | %8,1 | |
| Baskı yapanın arkasında kimse yok | %30,2 | %19,3 | |
| Kendi şutların, gol / beklenti: 0-12 m | %107 | %96 | %80-120 |
| 12-18 m | %86 | %128 | %80-120 |
| 18 m + | %73 | %106 | %80-120 |
| "Kaleciyle bire bir", bütün vuruşlar gol | %28 | %26 | %25-40 |
| Aynısı, plase | %30 | %36 | %25-40 |

İki hedef tam tutmadı, bir üçüncüsü de tek başına bakınca taşıyor:

- **En kötü onda bir 11 metre.** Fark top kaybından hemen sonra oluşuyor: hücuma çıkmış bek o anda 20-30 metre ileride. Dönüp yerini aldıktan sonra en kötü onda bir 9,1 metre. Bunu sıfırlamak beklerin hücuma çıkmasını yasaklamak demek olurdu.
- **Yanında kimse yok %7.** Beşte ikisine indi. Top ceza sahası hizasındayken %3,3, daha uzaktayken %7,4. Senin sayımın benimkinden düşük çıkıyordu (%10'a karşı %18), o yüzden sende daha aşağıda görünebilir.
- **12-18 metre %128.** Ayar maçlarında aynı uzaklık %69'du. İki takım maç birlikte 1.929 şut, 101,7 beklenti ve 102 gol: %100. Yani sapma şans; iki takım maçta birden bakınca 0-12 metre %99, 12-18 metre %100, 18 metreden uzak %106.

Köşe köşe bakınca yakın köşe beklentinin %148'i, uzak köşe %123'ü, orta %93'ü. Yakın köşe hâlâ en kârlısı.

## Kaleciyle bire bir

Aynı sahne, 1.400 vuruş, köşe ve vuruş biçimi değiştirilerek:

| | 0.46.0 gol | 0.47.0 gol |
|---|---|---|
| Plase, uzak köşe | %2 | **%44** |
| Plase, yakın köşe | %54 | %28 |
| Düz, uzak köşe | %0 | %13 |
| Düz, yakın köşe | %49 | %19 |
| 12 metreden yakın, plase, yakın köşe | %98 | %61 |
| Kaleciyi doğru anda geçmek | hep | %77-97 |
| Geç kalmak | hep | %3-23 |
| Üstüne sürmek | hep | %0 |

0.46.0'da kaleci çizgisinde bekliyor, uzak köşeyi hep alıyor, yakın köşeyi hiç alamıyordu. Kendisine doğru süren adamı da durduramıyordu. Şimdi çıkıp açıyı kapatıyor; doğru cevap plase uzak köşe ya da topu yanından almak.

Dürüst olmak gerekirse maçta bilgisayarın oyuncuları bire birlerde daha kötü: şutla biten bire birlerin %18'i gol (0.46.0'da %14). Onlar plaseyi seyrek seçiyor ve kaleciyi geçmeyi denemiyor.

## Sebepler

1. **Dört savunmacı topu ayrı ayrı okuyordu.** Her biri kendi adamına ve kendi yerine göre çizgi seçiyordu; stoper çıkınca bek geride kalıyordu.
2. **Topa en yakın olan gidiyordu.** Geride kalmış, geçilmiş adam da topa en yakın olabilir. O kovalarken önde kimse kalmıyor, üç kişi birden topa toplanıyordu.
3. **Ceza sahasında adam paylaşımı yoktu.** Herkes topa bakıp kendi yerine dönüyordu.
4. **Kaleci kusursuz okuyor ama yerinden çıkmıyordu.** Topun nereye gideceğini vuruş anında biliyor, uzaktan gelen her topa yetişiyordu. Çizgide durduğu için de yakın köşe hep açıktı.
5. **Topuk pası.** 0.46.0'da topunu saklayan adam sırtını dönünce arkasındaki arkadaşı en kolay seçenek oluyordu. Şimdi önce döner; topuk yalnız dönecek yeri yokken seçilir.

## Şimdi nasıl çalışıyor

### Savunma

- **Tek hat.** Dördü aynı topu okur, birlikte çıkar ve iner. Topçu baskı altındaysa ya da sırtı dönükse bir buçuk metre kadar öne çıkarlar, başını kaldırmış ve boşsa üç metreye kadar geri çekilirler. Ofsayt tuzağı buradan doğar.
- **Biri basar, biri arkasında.** Topçunun önünü en erken kesecek olan gider, geçilmiş adam gitmez. İkincisi sekiz metre kadar arkasını kapatır. Kalanlar pas yolunda ve adamlarında durur.
- **Ceza sahasında paylaşım.** Her rakibe bir adam; adamla kale arasında ve ikisini de gören bir yerde durur. Orta beklenirken yakın direk, uzak direk ve penaltı noktası tutulur.
- **Top kaybı.** Yüksek pres yapan takım ilk saniyelerde topu avlar (4 saniye içinde geri kazanma %17'den %28'e çıktı), bekleyen takım hızla yerine döner (%14'ten %9'a indi). Yani takım tarzı artık belli oluyor.
- **Oyuncu modunda.** Sen basarken biri arkanı kapatır; sen gitmezsen başkası gider. **Değiştir** düğmesi topçunun önünü en erken kesecek adamı verir, en yakını değil.

### Kaleci

- **Çıkma.** Ara pasında topa ondan önce yetişecekse çıkar, yetişemeyecekse çıkmaz. Karşısında kimse yoksa şuttan önce çıkar, durur ve açıyı kapatır. Bire birlerin %16'sında yarı yoldan döner; baktığım 16 dönüşün 13'ünde araya bir savunmacı girmişti.
- **İnsan gibi okur.** Falsolu topu, önünde adam varken gelen şutu ve uzak şutun köşesini biraz geç görür. Yakından bazen görmeden atlar: doğru tahminde 17 şutun 2'si, yanlışta 10 şutun 7'si gol.
- **Yön değiştiren top.** Atladıysa dönemez. Atlamadıysa yeniden okur.
- **Orta.** Rakipten önce yetişeceği topa çıkar. Yanında kimse yoksa tutar, bir hücumcu yanındaysa çoğu kaleci yumruklar, elleri çok güvenli olan tutar. Kaleden 3,5 metreye düşen ortaları alma payı %12'den %23'e çıktı.
- **Elden başlatma.** Önü açıksa bir saniye içinde elle atar; değilse beş saniye kadar bekler ve boş birine verir. Topun arkadaşına ulaşması %33'ten %70'e çıktı (52 ve 30 top; hızlı atılan yalnız 6).

## Denge

1.200 tam maç, iki sürümde aynı tohumlar (10000-11199), iki takım birlikte. Kalın satırlar %10'u geçenler.

| Maç başına | 0.46.0 | 0.47.0 | Fark |
|---|---|---|---|
| Gol | 1,66 | 1,52 | −8,4 % (± 6) |
| **Şut** | 9,74 | 7,06 | **−27,5 % (± 3)** |
| **İsabetli şut** | 4,61 | 4,12 | **−10,7 % (± 4)** |
| **Gol beklentisi** | 1,73 | 0,99 | **−42,9 % (± 4)** |
| **Kurtarış** | 2,96 | 2,60 | **−11,9 % (± 5)** |
| **Şut kesme** | 2,79 | 1,37 | **−51,0 % (± 6)** |
| **Dışarı giden şut** | 1,78 | 1,97 | **+11,1 % (± 6)** |
| **Direk** | 0,22 | 0,30 | **+35,0 % (± 19)** |
| Pas | 57,8 | 53,7 | −7,1 % (± 1) |
| Tamamlanan pas | 47,1 | 43,9 | −6,9 % (± 1) |
| **Pasların toplam mesafesi** | 917 | 798 | **−13,0 % (± 1)** |
| **Ofsayt** | 1,22 | 1,39 | **+14,3 % (± 7)** |
| **Faul** | 5,39 | 4,71 | **−12,6 % (± 3)** |
| **Penaltı** | 0,87 | 0,41 | **−52,6 % (± 7)** |
| **Sarı kart** | 0,35 | 0,20 | **−44,3 % (± 12)** |
| **Kırmızı kart** | 0,03 | 0,03 | **+25,8 % (± 56)** |
| **Avantaj** | 1,26 | 1,81 | **+44,2 % (± 8)** |
| Top kazanma | 24,7 | 22,5 | −8,9 % (± 2) |
| Müdahale | 26,7 | 28,4 | +6,3 % (± 2) |
| **Kazanılan müdahale** | 11,74 | 13,12 | **+11,7 % (± 4)** |
| **Araya girme** | 4,08 | 2,90 | **−28,8 % (± 4)** |
| **Sahipsiz top** | 4,56 | 4,04 | **−11,3 % (± 4)** |
| **İkili mücadele** | 44,2 | 34,8 | **−21,3 % (± 2)** |
| **Top sürme** | 50,8 | 56,8 | **+11,8 % (± 1)** |
| **Çalımla geçme** | 8,18 | 13,22 | **+61,6 % (± 4)** |
| **Orta** | 2,08 | 1,56 | **−25,1 % (± 5)** |
| **Korner** | 1,40 | 1,24 | **−12,0 % (± 7)** |
| **Kafa** | 0,55 | 0,47 | **−13,9 % (± 10)** |
| **Kaleci topu aldı** | 1,12 | 0,87 | **−22,1 % (± 7)** |
| **Topuk pası** | 3,71 | 1,47 | **−60,4 % (± 3)** |

%10'u geçenlerin sebebi, yeni kuralları tek tek kapatarak bulundu (260'şar maç; "yokken → varken"):

- **Hat birlikte durunca şut azalıyor.** Şut 9,4 → 7,0, gol beklentisi 1,51 → 0,98, şut kesme 2,39 → 1,35, penaltı 0,60 → 0,40, kalecinin aldığı top 1,30 → 0,82, pas mesafesi 946 → 806 metre, ofsayt 1,23 → 1,44. Hat artık ortalama 5-6 metre daha önde; rakip ceza sahasına daha az giriyor, girmeyen de şut, kesme ve penaltı üretmiyor.
- **Pas yolunda duranlar.** Şut 9,0 → 7,0, orta 1,88 → 1,50, korner 1,46 → 1,17, ikili mücadele 39 → 34. Kanattaki ve ceza sahasındaki adama top daha zor gidiyor.
- **Alıcının önce yetişeceği pasa kimse koşmuyor.** 0.46.0'da savunmacı yerini bırakıp o topu kovalıyordu. Araya girme 4,7 → 2,9, faul 6,1 → 4,7, ikili mücadele 43 → 34, top kazanma 28 → 22, kafa 0,59 → 0,45. Yerinde kalan adam daha az top çalıyor ama arkasını açmıyor.
- **Basan adam önden geliyor.** Eskiden en yakındaki, çoğu kez arkadan gidiyordu. Çalımla geçme 8,7 → 13,4 (artık geçilecek biri var), sarı kart 0,44 → 0,20 (baktığım 90 maçta 41 sarının 41'i arkadan fauldü), avantaj 1,17 → 1,80, şut kesme 2,1 → 1,35.
- **Kaleci çıkıyor.** Korner 1,48 → 1,17, kurtarış 3,0 → 2,5, şut kesme 1,61 → 1,35, direk 0,20 → 0,32, gol 1,07 → 1,49. Çeldiği top azaldı, yediği arttı: gol düşüşünün %8'de kalması bu sayede.
- **Top saklama.** Topuk pasını azaltan düzeltmeyle birlikte sırtı dönük adam dönüyor; şut kesme 1,80 → 1,35, gol beklentisi 0,78 → 0,98.
- **Dışarı giden şut** biraz arttı: savunmacıya çarpan şutların payı %29'dan %19'a indi, çarpmayanların bir kısmı dışarı gidiyor.
- **Kırmızı kart** 1.200 maçta 30 civarında, değişim şans aralığının içinde.

Gol beklentisi göründüğü kadar düşmedi: formül kalecinin çıktığını biliyor ama bire biri bilmiyor (aşağıda).

Denge sayılarına dokunulmadı; son ayar 7. aşamada.

## Taktikler

Menajer kararları hâlâ fark yaratıyor, çoğu eskisinden fazla. Her satır 40 maç, yalnız senin takımının talimatı değişiyor:

| | 0.46.0 | 0.47.0 |
|---|---|---|
| Hat önde / geride: savunma hattının yeri | 7,7 m fark | **11,1 m fark** |
| Pres yüksek / düşük: topa ve pas yoluna giden adam | 0,74 / 0,65 | **1,08 / 0,79** |
| Pres yüksek / düşük: maç başına gol farkı | 0,00 / −0,23 | **+0,35 / −0,20** |
| Zihniyet cesur / temkinli: şut | 4,3 / 4,9 | **4,9 / 3,2** |

40 maç gol farkı için az; hattın yeri, basan adam ve şut güvenilir. Top kaybından sonraki fark yukarıda.

## Değişmeyenler

Aynı anlardan, iki sürüm yan yana:

| | 0.46.0 | 0.47.0 |
|---|---|---|
| Pas gösterdiğin adama gitti | %96,9 | %97,0 |
| Pası arkadaşın aldı | %78,4 | %75,8 |
| 20 metreden yakın boş arkadaş aldı | %88,1 | %84,5 |
| Tuştan vuruşa (pas) | 0,06 sn | 0,06 sn |
| Geriye / yana dönüş, eski hızının %70'ine | 0,98 / 0,50 sn | 0,99 / 0,49 sn |
| İlk dokunuştan sonra gösterdiğin yöne koşmak | 0,4 sn | 0,4 sn |
| Makas, doğru anda geçti | %90,6 | %94,0 |
| Makas, geç kalınca top rakipte | %81 | %77 |
| Şut nişanı iki direğin arasında | %100 | %100 |
| Top uçuşu, falso, sürtünme | aynı | aynı |
| Kaleci topa 90°'den fazla yan dönük | %0,12 | %0,12 |
| Topu izleyen savunmacının sırtı dönük | %17 | **%27** |
| Eklemler | aynı | aynı |
| Yere basan ayağın kaymadığı süre | %99,89 | %99,89 |
| Birbirinin içine giren gövde | 0 | 0 |
| Joystick boşta, baskı altında topu kaybetme | 30'da 28; 5,1 sn | 30'da 30; 5,1 sn |
| Çizim, kare başına | 2,5-2,6 ms | 2,5-3,0 ms |
| Motor, maç adımı başına (0,1 sn'de bir) | 0,45 ms | **0,58 ms** |
| Pas ya da ara pası tuşu basılıyken | 0,9 / 3,4 ms | 1,0 / 4,4 ms |

- **Motorun işi biraz arttı:** adım başına 0,13 ms, bütün bir maçta %19. Savunmanın ortak planı ve kalecinin çıkma kararı bu. Çizim karesinin yanında küçük, ama "aynı kaldı" diyemem.
- **Pasın yüzde 2-4 azalması beklenen sonuç:** pas yolunda artık daha çok adam duruyor. Pasın nişanı, hızı ve tuş tepkisi aynı.
- **Savunmacının sırtı daha çok dönük,** çünkü adamını topla arasında tutuyor. Başı yine topta: başı 90°'den fazla dönük olma payı %2,8'den %3'e çıktı.

## Film şeritleri ve kuşbakışı çizimler

15 an yakından çizildi ve kare kare incelendi:

![Savunma ve kaleci anları](measurements/defence-and-keeper-strips.jpg)

Aynı an iki sürümde, yukarıdan:

![Savunma hattı yukarıdan](measurements/defence-from-above.jpg)

Düzelttiklerim: serbest vuruş barajında zıplayan adamlar havada asılı kalıyordu (eski bir hata); yere kapanan kaleci topu alınca iki kez çiziliyordu; kale çizgisinin dibinde kendini yere atan kaleci çizginin 20 santim arkasına düşebiliyordu.

## Kendi fikirlerim

1. **Çizgideki stoper.** Kaleci kalesini bırakınca en yakın savunmacı çizgiye koşar ve kaleciyi geçen topu oradan çıkarabilir. Boş kaleye vurmadan önce bir kez bakmak gerekir.
2. **Ayağa kapanan kaleci.** Top ayağından açılırsa ya da onu yanından geçirmeye çalışırsan kaleci topun üstüne atlar. O anda topu öbür yana alırsan yerde kalır ve kale boştur.

## Değişen testler

Eski davranışı sayıyla sabitleyen birkaç test yeni davranışa göre güncellendi: baskı altında boşa giden vuruş payı (%15 → %20), top bir alıcıya giderken en çok kıvrılma (1 → 2) ve plase sahnesinin gol sayıları. Bazı testlerin kurulu anı da değişti, çünkü savunmacı artık başka yerde duruyor. Altın kayıtlara dokunulmadı.

## Kalanlar

- Fiziksel telefonda henüz denenmedi.
- Gol beklentisi adamın kaleciyle yalnız kaldığını bilmiyor. Bire birler bu yüzden az, kapanan ceza sahası da olduğundan daha az görünüyor (`docs/architecture.md`, "Kalan borçlar").
- Bilgisayar köşe vuruşlarını hep penaltı noktasına atıyor. Kaleci oraya haklı olarak çıkmıyor; çıkıp almasını ve yumruğunu en çok senin ortalarında göreceksin.
- Bilgisayarın maçları daha az şutlu oldu (yukarıda). 7. aşamanın ilk işi bu olmalı.
