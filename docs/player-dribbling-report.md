# Oyuncunun top sürmesi, dönüşü ve çalımı raporu (0.45.0 → 0.46.0)

Koşarken geriye dönmek 1,68 saniyeden 0,97 saniyeye, yana dönmek 0,86 saniyeden 0,49 saniyeye indi (eski hızının %70'ine, ortanca). Yeni yöne bakarken eski yöne kayma neredeyse bitti. Doğru anda yapılan çalım rakibi %69-85 geçiyor, 0.45.0'da %24-46'ydı; geç kalınca top çoğunlukla rakipte.

Ölçüm: `npm run sim:dribble-report -- [çıktı.json] [--fixtures=8] [--first=0] [--kinds=turns,touches,moves] [--view=<başka sürüm>] [--played=<başka sürüm>]`. Kariyer maçının ilk yarısından anlar seçilir ve oyuncu gerçek joystick ve düğmelerle oynatılır. Üç soru sorulur:

- **Dönüş:** topla 0,9 saniye koş, sonra düz, 90° ya da 180° dön; 3,5 saniye izle.
- **İlk dokunuş:** pas gelirken joystick bir yönü gösteriyor.
- **Çalım:** önündeki rakibe koş, o 5 / 4 / 3,1 / 2,4 / 1,7 / 1,1 metredeyken çalım yap; 3 saniye izle.

İki sürüm aynı anlardan oynar (0.45.0 maçları). Ham sonuçlar: [önce](measurements/player-dribbling-before.json), [sonra](measurements/player-dribbling-after.json).

## Senin ölçümün doğru muydu?

Evet. Ayarda kullanmadığım 24 maçta 0.45.0:

| | Senin ölçümün | Benim ölçümüm |
|---|---|---|
| 90° dönüş, eski hızının %70'ine | 0,7 sn; en yavaş onda bir 1,6 | 0,86 sn; en yavaş onda bir 1,53 |
| 180° dönüş | 1,5 sn; en yavaş onda bir 2,5'ten uzun | 1,68 sn; en yavaş onda bir 2,61 |
| 180° dönüşte yeni yöne bakarken eski yöne kayma, en kötü onda bir | 0,5 sn | 0,7 sn |
| Topu 2 saniye tutma | 45-48 anın 10-18'i | dönmeye başlayanların %63'ü |

Fark son satırda: ben koşunun ilk 0,9 saniyesinde topu kaybedenleri dönüşe saymadım, sen saydın. 90° dönüşte ise ben daha uzun kayma buldum: en kötü onda birde 1,7 saniye. İlk dokunuş ve çalım ölçümleri aşağıda.

## Önce / sonra

Ayarda hiç kullanılmayan 24 maç (420-443).

### Dönüş

| | 0.45.0 | 0.46.0 | Hedef |
|---|---|---|---|
| 180°, %70 hıza ortanca | 1,68 sn | **0,97 sn** | < 1,1 |
| 180°, en yavaş onda bir | 2,61 sn | 1,54 sn | |
| 90°, %70 hıza ortanca | 0,86 sn | **0,49 sn** | < 0,6 |
| 90°, en yavaş onda bir | 1,53 sn | 0,82 sn | |
| Eski yöne 1 m/sn'den hızlı kayma, 180°, en kötü onda bir | 0,7 sn | **0 sn** | ≤ 0,2 |
| Eski yöne kayma, 90°, en kötü onda bir | 1,7 sn | **0,1 sn** | ≤ 0,2 |
| 180° sonrası top rakipte (3,5 sn içinde) | %28,5 | %16,6 | |
| 90° sonrası top rakipte | %20,0 | %17,8 | |
| 180° sonrası topu 2 saniye tutma | %63 | %82 | |
| Çizilen topun arkada kaldığı en uzun süre, 360 dönüş | 1,0 sn (11 dönüşte 0,5'ten uzun) | **0,48 sn** (hiçbirinde uzun değil) | ≤ 0,5 |

180° için 1.030 → 1.242, 90° için 2.060 → 2.484 dönüş. Sayı arttı, çünkü artık daha çok oyuncu koşunun ilk 0,9 saniyesinde topunu tutuyor. İstisna kaldı: 3.726 dönüşün 58'inde (%1,6) kayma 0,2 saniyeyi geçti, en uzunu 1,3 saniye. 0.45.0'da 3.090 dönüşün 2.287'siydi, en uzunu 2,8. Kalan 58'in 54'ünde 3 metre içinde bir rakip vardı.

Hedeflerin ikisi de tutuyor. Koşu hızından (5,2 m/sn) tam geriye dönüş 1,4 saniye, depardan (6,8 m/sn) 1,8 saniye sürer; yavaşken (2,5 m/sn) 0,6 saniye. Yani hızlıyken dönmek hâlâ zordur.

**Gerçekçi ivme sınırı aşılmadı.** Fren çevikliğe göre 4,9-8,8 m/sn², yeni yöne itiş 4,2-7,4 m/sn². Çevikliği 75 olan oyuncuda 7,8 ve 6,6. Gerçek futbolda ölçülen: en büyük fren genç elit oyuncularda ortalama 7,6 ± 0,9 m/sn² ([Jones ve ark.](https://knowledge.lancashire.ac.uk/id/eprint/55083/8/55083%20Jones%20et%20al.%20AAM.pdf)), duruştan en büyük hızlanma 6,2-7,1 m/sn² ([Applied Sciences 2022](https://doaj.org/article/5a330c62187f431b8d51ae1e9eca156f)).

### Yakın sürüş ve depar

| | 0.45.0 yakın / Depar | 0.46.0 yakın / Depar |
|---|---|---|
| Topun adama uzaklığı, genellikle | 0,52 / 0,52 m | **0,36 / 0,79 m** |
| Saniyede dokunuş | 2,6 / 2,6 | **2,6 / 1,1** |
| Düz koşuda top 3,5 saniye içinde rakipte | %20,1 / %11,8 | %19,7 / %15,4 |
| 180° dönüşten sonra rakipte | %26,0 / %30,9 | %14,9 / %18,3 |

En yüksek hız yakın sürüşte 5,0, Deparda 6,4 m/sn. Depar daha hızlı ama kapılması kolaylaştı: düz koşuda top kaybı %11,8'den %15,4'e çıktı.

### İlk dokunuş

Pas gelirken joystick bir yönü gösteriyor (510 pas).

| | 0.45.0 | 0.46.0 |
|---|---|---|
| O yöne koşmaya başlama | 0,8 sn | **0,4 sn** |
| Topun gösterilen yönden sapması | 35° | 18° |
| İlk 0,4 saniyede topun o yöne gittiği yol | 0,40 m | 0,89 m |
| Temiz dokunuş | %93,7 | %92,7 |
| 2 saniye içinde rakipte | %14,9 | %11,8 |
| Rakip 2 metreden yakınken temiz | %78,9 | **%65,8** |
| Rakip 2 metreden yakınken rakipte | %36,8 | **%52,6** |

Baskı artık gerçekten cezalandırıyor. Baskılı an az (38). Sert pas maçta çok az çıktı (4), bu yüzden sert pasın ve düşük yeteneğin etkisini kurulu sahnede test ediyorum (`tests/first-touch.test.cjs`).

### Çalımlar

"Geçti": topu kaybetmeden rakibin yarım metre arkasına geçti (şut çalımında topu geri çekip ondan uzaklaşmak da sayılır). "Kaptırdı": geçemeden top 3 saniye içinde rakibe gitti. Erken, doğru ve geç, rakibin topa uzaklığına göre ayrılır; iki sürümde aynı sınırlar kullanıldı.

| Çalım | Doğru anda geçti | Doğru anda kaptırdı | Geç: geçti | Geç: kaptırdı | Erken: geçti | Erken: kaptırdı |
|---|---|---|---|---|---|---|
| Makas (Depar + aşağı) | %44,7 → **%84,8** | %39,3 → %8,2 | %22,0 → %24,4 | %67,2 → %73,2 | %37,0 → %56,7 | %44,5 → %34,1 |
| Şut çalımı | %45,9 → **%77,1** | %37,7 → %17,4 | %24,4 → %8,0 | %59,4 → %88,4 | %48,0 → %48,8 | %37,4 → %39,0 |
| Dönüş (Depar + sola) | %35,0 → **%79,5** | %50,6 → %16,8 | %17,3 → %21,4 | %76,9 → %75,7 | %34,2 → %48,5 | %45,6 → %41,2 |
| Gökkuşağı (Depar + yukarı) | %30,3 → **%68,5** | %51,1 → %23,4 | %27,1 → %32,5 | %64,0 → %61,4 | %14,6 → %20,3 | %58,5 → %60,9 |
| Topu açıp depar (Depar + sağa) | %24,0 → **%71,2** | %63,5 → %24,2 | %10,6 → %9,2 | %82,4 → %87,7 | %25,2 → %26,0 | %52,9 → %61,9 |
| Çalımsız düz koşu | %33,5 → %39,2 | %51,6 → %39,0 | %19,3 → %44,7 | %72,6 → %51,4 | %28,8 → %26,6 | %54,2 → %38,7 |

Dürüst olmak gerekirse erken çalımın cezası geç kalmanınkinden hafif: makas, şut çalımı ve dönüşte erken davranan oyuncu yarı yarıya yine geçiyor, çünkü mücadele sürüyor. Çalımın verdiği kolay geçiş yok, ama top da hemen kaybolmuyor.

## Sebepler

1. **Dönüş hızlanma kuralıyla yapılıyordu.** Adam freni ve yeni yöne itişi aynı zayıf ivmeyle (3-5 m/sn²) yapıyor, gövdesi ise bacaklarından önce dönüyordu. Kayma buradan geliyordu.
2. **Top hep aynı uzaklıktaydı.** Depar tuşu yalnız hızı değiştiriyordu.
3. **İlk dokunuş topu durduruyordu.** Yön ancak top kontrol edildikten sonra okunuyordu.
4. **Çalımlar durarak yapılıyordu.** Koşarken basınca oyuncu önce duruyor, rakip o sırada topa yetişiyordu. Gökkuşağı koşarken hiç yapılamıyordu. Rakip çalıma kanmıyordu; doğru an diye bir şey yoktu.

## Şimdi nasıl çalışıyor

- **Dönüş.** Yön birden değişince ayağını basar, frenler, aynı ayakla yeni yöne iter. Gövde, eski yöne kayma bitmeden yeni yöne bakmaz. Çeviklik ve yorgunluk hem freni hem itişi değiştirir.
- **Yakın sürüş.** Top yarım metreden yakın, her adımda oynanır. **Açık koşu:** Depar basılıyken ve önün boşken top öne açılır; o sırada sahipsizdir, yetişen alır.
- **İlk dokunuş.** Top, joystickin gösterdiği yöne alınır. Baskı (3 metreden yakın rakip), sert pas ve düşük yetenek hatayı büyütür. Kaçan top gösterdiğin yönün çevresine gider.
- **Çalım.** Her çalımın bir karar anı var. O anda rakip topa doğru uzaklıktaysa (makasta 0,9-2,6 metre) ters ayakta kalır: 0,6-1 saniye üçte bir hızla, gönderdiğin yana gider. Daha yakınsa topu alır. Daha uzaksa çalımı okur, ayağını basar ve topu yolunda keser. Zar yok; usta çalımcı biraz daha erken başlayabilir.
- **Çizgi boyunca.** Çizgiye doğru sürünce adam çizgi boyunca gider ve gittiği yöne bakar. 0.45.0'da dışarı bakıp yan yan kayıyordu.
- **Pas oku ve başparmaklar.** Alıcı ekranda değilken yay yerine kenarda küçük, aynı renkte bir ok durur. Şutta da iki başparmak birlikte kalkınca joystickin son yönü sayılır.

## Yapay zekâ

Dönüş, yakın sürüş ve top alma kuralı iki takım için de aynı, bu yüzden bilgisayarın maçları da değişti. 1.200 maç, ayrı tohumlar (10000-11199):

| Maç başına | 0.45.0 | 0.46.0 | Fark |
|---|---|---|---|
| Gol | 1,62 | 1,56 | −3,6 % (± 6,1) |
| Şut / isabetli | 9,69 / 4,92 | 9,61 / 4,60 | −0,7 % / −6,5 % |
| Gol beklentisi | 1,70 | 1,66 | −2,3 % |
| Pas / isabet | 57,6 / %81,6 | 58,0 / %81,2 | +0,8 % / −0,4 puan |
| Uzun pas, baskı, koşu mesafesi | | | −0,1 / −0,8 / −1,1 % |
| Top sürme | 52,2 | 50,8 | −2,8 % |
| Çalımla geçme | 7,71 | 7,96 | +3,2 % |
| **Top sürme mesafesi** | 303 m | 348 m | **+14,8 %** |
| **İkili mücadele** | 34,3 | 43,7 | **+27,5 %** |
| **Müdahale / kazanılan** | 29,7 / 13,3 | 26,4 / 11,6 | **−11,4 % / −12,8 %** |
| **Sahipsiz top** | 2,81 | 2,11 | **−24,9 %** |
| **Top kazanma** | 28,5 | 24,5 | **−14,1 %** |
| **Topa sahip olma sayısı** | 34,6 | 30,7 | **−11,3 %** |
| **Araya girme** | 4,58 | 4,12 | **−10,0 %** |
| **Faul / sarı kart** | 5,91 / 0,59 | 5,17 / 0,37 | **−12,6 % / −37,9 %** |
| **Kırmızı kart** | 0,04 | 0,02 | **−47 %** (± 36) |
| **Avantaj** | 0,88 | 1,22 | **+38,3 %** |
| **Şut kesme** | 2,34 | 2,71 | **+16 %** (± 7) |
| **Kafa** | 0,56 | 0,49 | **−13,7 %** (± 10) |
| **Direk** | 0,23 | 0,18 | **−20 %** (± 16) |

Çalımla geçmenin toplamı aynı, dağılımı değişti: forvetler %14 daha çok, orta saha %20, savunma %17 daha az geçiyor.

%10'u geçenlerin sebebi tek tek kapatılarak bulundu (300 maç); denge sayılarıyla kapatılmadı:

- **Topu süren daha çabuk dönüyor.** Yalnız dönüş eklenince sürüş mesafesi 313 metreden 390'a çıkıyor, top kazanma 28,3'ten 24,6'ya, sahip olma sayısı 34,4'ten 31,4'e iniyor. Uzayan sürüş, azalan top kazanma, araya girme ve el değiştirme buradan. Şut kesme de bu adımda artıyor (2,60 → 2,98), ama 300 maç bunu kesin söylemeye yetmez.
- **Savunmacı da ayağını basıp frenleyebiliyor.** Bu yüzden yanından kayıp gitmiyor, karşısında kalıyor. Bunu kapatınca geçme 8,0'dan 11,7'ye, şut 9,7'den 12,1'e çıkıyor; ikili mücadele 43'ten 37'ye, avantaj 1,20'den 0,91'e iniyor, kafa 0,47'den 0,57'ye çıkıyor. İkili mücadele, avantaj, azalan kafa ve orta sahayla savunmanın daha az geçmesi buradan.
- **Top ayağa yakın.** Eski uzaklıkla faul 5,1'den 7,0'a, müdahale 26'dan 31'e, sahipsiz top 2,14'ten 2,43'e çıkıyor. Azalan faul, müdahale ve sahipsiz top buradan.
- **Kartlar.** Bütün sarılar arkadan yapılan faullerdendi. Yukarıdaki iki sebeple kayarak faul 60 maçta 40'tan 22'ye indi.
- **Direk** şans aralığının kenarında; ayrı bir sebep bulamadım.

Bir yan etki daha: bilgisayarın oyuncusu topunu saklarken topuk pasını daha sık kullanıyor (20 kısa maçta 29 → 66, bütün pasların %4'ünden %8'ine). Sebep aynı iki değişiklik: savunmacının freni kapatılınca 48'e, top eski uzaklığa alınınca 54'e iniyor. Pas isabeti ve senin pasların aynı (geriye pas 21 → 19).

## Değişmeyenler

| | 0.45.0 | 0.46.0 |
|---|---|---|
| Pas gösterdiğin adama gitti | %96,8 | %96,7 |
| Pası arkadaşın aldı | %78,2 | %77,9 |
| 20 metreden yakın boş arkadaş aldı | %98,1 | %96,8 |
| Şut nişanı iki direğin arasında | %100 | %100 |
| Kaleciyle karşı karşıya, yakın köşeye plase gol | %49,4 | %50,6 |
| 12 metreden yakın, köşe seçerek plase, yakın köşe gol | %58,3 | %68,2 |
| Top uçuş tablosu, falso | aynı | aynı |
| Kaleci top ona gelirken 90°'den fazla yan dönük | %0,09 | %0 |
| Topu izleyen savunmacının sırtı dönük | %15,5 | %16,9 |
| Joystick boşta, baskı altında topu kaybetme | 30'da 27; 4,7 sn | 30'da 27; 4,6 sn |
| Vuruşta ayak-top uzaklığı (ortanca, pas / şut) | 0,12 / 0,13 m | 0,12 / 0,13 m |
| Tuştan vuruşa (pas / şut, kurulu sahne) | 0,13 / 0,28 sn | 0,13 / 0,27 sn |
| Sınırı aşan eklem | %0 | %0 |
| Yere basan ayağın kaymadığı süre (menajer / oyuncu) | %99,86 / %99,92 | %99,85 / %99,88 |
| Basan ayağın en uzun kayması (oyuncu) | 9 cm | 9 cm |
| Birbirinin içine giren gövde | 0 | 0 |
| Çizim, kare başına | 1,8 ms | 1,6-2,0 ms |
| Motor, 90 dakikalık maç | 1.059 ms | 1.105 ms (+%4) |

Pas raporunda ayağın iki kare arasında 40 santimden fazla gittiği paslar 9'dan 20'ye çıktı. Bu ölçüm hatası: rapor her vuruşu ayrı çizer ve adam bir önceki vuruştan kalan duruşla başlar. Sekiz maçı kesintisiz 60 kareyle çizince iki sürümde de topu sürenin gerçek sıçraması aynı (28 dakikada 2 ve 29 dakikada 3 kare).

## Film şeritleri

17 an yakından film şeridi yapıldı: beş dönüş, yakın sürüş, depar, üç ilk dokunuş, beş çalım, erken ve geç makas ve çizgi boyunca sürüş. Kare kare incelendi.

![Dönüşler, sürüş, ilk dokunuş ve çalımlar](measurements/player-dribbling-strips.jpg)

Düzelttiklerim: gökkuşağında top havada duruyordu; dönüşte basan ayak kayıyordu (gövde fazla yatıyordu); dokunuş anında top ayağa uğramadan yön değiştiriyordu; çizgide adam yan yan kayıyordu.

## Kendi fikirlerim

1. **Aynı numara iki kez tutmaz.** Bir rakibe yaptığın çalımı o rakip hatırlar; ikinci kez yarım metre daha yakına gelmesini beklemen gerekir. Çalımları değiştirmek işe yarar.
2. **"Ters ayak!"** Rakip kanınca ekranda yazar. Aynı atakta ikinci adamdan sonra "2 adam geçildi!" çıkar ve tribün her adamda yükselir. Oyunun gidişini değiştirmez.

## Kalanlar

- Fiziksel telefonda henüz denenmedi.
- Bilgisayarın oyuncuları koşarken çalıma başlamaz, duran çalımları yapar. Rakip bu yüzden sana koşarken çalım atmaz.
- Erken yapılan makas, şut çalımı ve dönüş yarı yarıya yine geçiyor (yukarıda).
- Bilgisayarın topuk pası arttı (yukarıda). Göze batarsa söyle, sakladığı topla arkadaşına dönmesini ayrı iş yaparım.
