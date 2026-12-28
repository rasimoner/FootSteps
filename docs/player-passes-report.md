# Oyuncunun pasları raporu (0.44.0 → 0.45.0)

Oyuncu modunda pas artık parmağının ekranda gösterdiği arkadaşa gidiyor (%71 → **%97**) ve yolu açıksa takımda kalıyor (%57 → **%92**). Joystick boştayken her on pastan dokuzu takımda (%40 → **%90**). Kapalı yola atılan pas hâlâ kesilebiliyor; kalan farkın sebebi bu.

Ölçüm: `npm run sim:pass-report -- [çıktı.json] [--fixtures=8] [--first=0] [--kinds=pass,idle,through,through-idle,cross,one-touch] [--view=<başka sürüm>] [--played=<başka sürüm>]`. Kariyer maçının ilk yarısında oyuncunun topu ayağında tuttuğu anlar seçilir. Başparmak, oyunun gerçek kamerasıyla telefonda (dik ve yatay) görünen rastgele bir arkadaşı gösterir, gerçek Pas düğmesi 0,1 ya da 0,4 saniye basılır. Aynı andan takım kendi pasını da verir. İki sürüm aynı anlardan oynar (0.44.0 maçları). Ham sonuçlar: [önce](measurements/player-passes-before.json), [sonra](measurements/player-passes-after.json).

## Senin ölçümün doğru muydu?

Evet; küçük farklarla aynı sonucu buldum. Ayarda kullanmadığım 20 maçta 0.44.0:

- Gösterdiğin arkadaşa atılan %71 (sen %67). 5-12 m'de %85, 12-20 m'de %79, 20-30 m'de %41.
- Yolu açık, 20 m'den yakın: %57 takımda, %27 rakipte (sen %63 ve %29).
- Rakip 2 m'den yakınken: %48 rakipte (sen %42).
- 12-20 m'lik pasın hızı: kısa basış 8,9, uzun basış 10,3 m/sn (sen 8,8 ve 10,2).
- Kısa basışta ayak topa, düğme bırakıldıktan 0,06 sn sonra değiyor. 0,3 saniyelik gecikme 0.44.0'da yoktu; bu yüzden vuruş süresine dokunmadım.

## Önce / sonra

Ayarda kullanılmayan 20 maç (300-319), 2.166 pas. "Takımda": pasın sonunda top bizde.

| | Pas | Gösterdiğin adama | Takımda | Rakibe |
|---|---|---|---|---|
| **Hepsi** | 2.166 | %71 → **%97** | %53 → **%79** | %42 → **%19** |
| Dik telefon | 1.082 | %74 → %97 | %55 → %80 | %41 → %18 |
| Yatay telefon | 1.084 | %69 → %97 | %50 → %78 | %44 → %20 |
| **Yolu açık, 20 m'den yakın** | 383 | %85 → %97 | %57 → **%92** | %27 → %5 |
| Yolu açık, 20 m'den uzak | 228 | %52 → %100 | %78 → %96 | %20 → %4 |
| Yolu kapalı | 1.555 | %71 → %96 | %48 → %73 | %50 → %25 |
| 5-12 m | 857 | %85 → %95 | %48 → %81 | %44 → %16 |
| 12-20 m | 743 | %79 → %98 | %50 → %76 | %46 → %23 |
| 20-30 m | 566 | %41 → %99 | %62 → %78 | %35 → %19 |
| 0,1 sn basış | 1.100 | %71 → %98 | %49 → %77 | %46 → %21 |
| 0,4 sn basış | 1.066 | %71 → %96 | %56 → %81 | %38 → %17 |
| Rakip 2 m'den yakın | 1.088 | %73 → %96 | %50 → %76 | %48 → %22 |
| Rakip daha uzak | 1.078 | %69 → %97 | %56 → %81 | %37 → %16 |
| **Joystick boşta** | 2.170 | — | %40 → **%90** | %56 → %9 |

Ara pası, orta ve tek pas, aynı 20 maçtan:

| | Pas | Gösterdiğin adama | Takımda | Rakibe | Savunmanın arkasına | Şuta dönen |
|---|---|---|---|---|---|---|
| Ara pası, birini göstererek | 2.161 | %71 → %91 | %51 → **%66** | %43 → %30 | %7 → %20 | %3 → %8 |
| Ara pası, joystick boşta | 2.163 | — | %39 → **%71** | %55 → %26 | %19 → %33 | %5 → %13 |
| Orta | 134 | — | %19 → **%69** | %46 → %22 | — | %2 → %21 |
| Tek pas (yeni) | 1.844 | %95 | **%67** | %28 | — | — |

Ara pasında aynı yöne yakın duranlar arasından (6 derece) koşusu en iyi olan seçilir; yalnız yönü sayan pastan bu yüzden biraz geride. Savunmanın arkasına giden her iki ara pasından birine koşucu yetişiyor (%46).

## Yapay zekâ ile yan yana

Aynı anlardan takımın kendi verdiği 296 pas: %90 takımda, %5 rakipte (iki sürümde de aynı).

| | Takımda | Rakibe |
|---|---|---|
| Yapay zekâ, kendi seçtiği adam | %90 | %5 |
| Sen, joystick boşta | %90 | %9 |
| Sen, yay yeşilken | %93 | %6 |
| Sen, rastgele bir arkadaş | %79 | %19 |

**Kalan farkın sebebi seçim.** Ölçüm arkadaşı rastgele seçiyor, yapay zekâ en iyisini. Yayın rengine göre: yeşil %93, sarı %83, pembe %55 takımda kalıyor. 5-12 metrede gösterilen adama %95, çünkü bazen iki arkadaş ekranda 1,5 dereceden yakın, neredeyse üst üste duruyor; o zaman açık olana gidiyor.

## Sebepler

1. **Pas ekrandaki yönü değil, joystickin ham yönünü kullanıyordu.** Kamera sahayı eğik gösterdiği için parmağın gösterdiği yerle topun gittiği yön ayrılıyordu. Şutta düzelmişti, pasta düzelmemişti. Dediğin gibi.
2. **Yön yeterince ağır basmıyordu** (`santraReceiver`). 11 metreye yakın arkadaş kayrılıyor, uzaktakini gösterince yakındakine gidiyordu. 20-30 metrede on pasın altısı yanlış adama. Dediğin gibi.
3. **Paslar yavaştı.** 12-20 metrede 8,9 m/sn; rakip araya giriyordu. Dediğin gibi.
4. **Yolu açık paslar neden kayboluyordu?** Üç sebep birlikte:
   - Alıcı topa gelmiyordu; durup bekliyor ya da frene basıyordu, rakip ondan önce varıyordu.
   - Hedef, arkadaşın o an durduğu yerdi; koşan arkadaşın arkasına düşüyordu.
   - Rakip topu fazla erken alıyordu: ilk metrede kaybedilen üç pastan ikisi, yalnızca yakında duran rakibin ayağına takılıyordu. Artık top ayaktan çıktıktan sonraki 0,15 saniyede kimse bacağını uzatamaz; top ona çarparsa keser. Kural herkes için aynı.

## Şimdi nasıl çalışıyor

- **Kime.** Ekranda gösterdiğin arkadaş, mesafesi ne olursa olsun. Neredeyse aynı çizgide iki kişi varsa yolu açık olan. Boştayken yolu açık, topa rakipten önce yetişen ve takımı ileri taşıyan.
- **Yay.** Pas basılıyken alıcının ayağının önünde bir yay çıkar ve top ona varana kadar kalır. Alıcı ekranda değilse kenarda bekler.
- **İki başparmak birlikte kalkınca** joysticki bırakan parmak 0,15 saniye daha sayılır; pas yayın gösterdiği adama gider. Telefon ölçüsündeki denemede bulundu.
- **Hız.** 12-20 metrede kısa basış 12,5, uzun basış 14,0 m/sn. Top alıcının ayağına ortanca 10 m/sn ile varır ve kontrol edilir.
- **Koşu yoluna.** Top, arkadaşın koşusuyla yetişeceği yere gider; o da topu ilk yetişebileceği yerde karşılar.
- **Tek pas.** Pas gelirken Pas'a basarsan top durmadan çevrilir. Hata payı 1,4 kattır. Top yüksekse ya da hedef vücudun arkasındaysa önce alır.
- **Ara pası.** Yerden, daha sert ya da savunmanın üstünden; hangisi savunmacıları geride bırakıyor ve koşucuyu durdurmuyorsa. Koşucu koşusunu bozmaz, yalnız rakip yetişecekse topa döner.
- **Orta.** Ceza sahasında, ofsaytta olmayan ve topa ilk yetişecek arkadaşa.

## Frikik

Yapay zekâ topa ortasının 3 mm altından vuruyor; top daha düz gidiyor ve baraj yetişebiliyor. Senin kendi frikiğin değişmedi.

| 1.200 maç | 0.43.1 | 0.44.0 | 0.45.0 |
|---|---|---|---|
| Frikik golü | 33 / 469 (%7,0) | 159 / 1.055 (%15,1) | 74 / 1.056 (**%7,0**) |
| Barajdan ve savunmadan dönen | yaklaşık %31 | 165 (%16) | 302 (**%29**) |

0.43.1 sütunu 600 maçtan.

## Değişmeyenler

**Yapay zekânın maçları.** 12 maçta her karenin bütün yerleri karşılaştırıldı: ilk doğrudan frikiğe kadar iki sürüm birebir aynı, frikik olmayan iki maç baştan sona aynı. 1.200 maçta (ayrı tohumlar, 10000-11199):

| | 0.44.0 | 0.45.0 | Fark |
|---|---|---|---|
| Gol | 2.127 | 1.998 | −%6,1 (85'i frikikten) |
| Frikik dışında gol | 1.968 | 1.924 | −%2,2 |
| Şut | 11.201 | 11.141 | −%0,5 |
| Pas / tamamlanan | 69.146 / 56.414 | 69.052 / 56.285 | −%0,1 / −%0,2 |
| Kurtarış | 3.396 | 3.470 | +%2,2 |
| Müdahale | 39.289 | 39.497 | +%0,5 |
| Faul / sarı kart | 8.255 / 942 | 8.266 / 966 | +%0,1 / +%2,5 |
| Korner / taç | 1.738 / 2.110 | 1.725 / 2.086 | −%0,7 / −%1,1 |
| Ofsayt | 1.206 | 1.274 | +%5,6 |

Frikik dışındaki farkların hepsi şans payı içinde.

**Diğer her şey.** Aynı anlar iki sürümde yeniden oynatıldı:

| Ölçüm | Karşılaştırılan sayı | Farklı |
|---|---|---|
| Şut nişanı (`sim:aim-report`, 3 maç) | 119 | 0 |
| Falsolu plase (`sim:finesse-report`) | 218 | 0 |
| Top fiziği (`sim:flight-report`) | 345 | 0 |
| Kaleciler ve topa bakış (`sim:watch-report`) | 60 | 0 |
| Topla dönüş (`sim:turn-report`, 125 koşu) | hepsi | 0 |
| Baskı ve ikili mücadele (`sim:pressure-report`) | 616 | 0 |
| İç içe geçme (`sim:body-report`) | 39 | 0 |
| Eklemler (`sim:joint-report`) | 90 | 0 |
| Basan ayaklar (`sim:foot-report`) | 80 | 0 |
| Ayakla top (`sim:ball-report`) | 70 | 0 |
| Şutta bırakma-temas, 200 vuruş (`sim:strike-report`) | ortanca 0,284 / %90 0,340 sn | aynı |

**Kare başına iş.** Çizim 2,7-3,2 ms, iki sürümde aynı. Motor adımı düğme basılı değilken 0,23 ms, aynı. Pas basılıyken her adımda alıcı yeniden seçildiği için iş artıyor: 0,32 → 0,79 ms, ara pasında 1,5 ms (adım saniyede on kez). İlk hâlinde bu 6 ve 54 ms'ydi, telefonu durdururdu; şimdi yalnız en iyi olabilecek yerlerin yolu hesaplanıyor. Sınırı bir süre testi koruyor.

## Film şeritleri

15 pas yakından film şeridi yapıldı: dört pas, dört tek pas, beş ara pası, iki orta. Vuruş, topun yolu ve alıcının kontrolü kare kare incelendi.

![Pas, tek pas ve ara pası](measurements/player-passes-strips.jpg)

Düzelttiğim: ara pasında koşucu topu görünce koşusunu kesip geri dönüyordu. Şimdi topla aynı anda varacağı yere atılıyor ve koşusuna devam ediyor. Üç ara pası düzeltmeden sonra yeniden çekildi. Başka tuhaf kare görmedim.

## Kendi fikirlerim

1. **Yayın rengi pasın akıbetini söyler.** Yeşil: yol açık. Sarı: dar. Kesik çizgili pembe: kapalı ya da ofsayt. Kesik çizgi, renkleri ayırt edemeyen için. Ölçümde renk tutuyor: %93, %83, %55.
2. **Tribün paslaşmaya cevap verir.** Dördüncü pastan sonra ses her pasta yükselir; 5, 8, 12, 16 ve 20. pasta "5 pas üst üste" gibi kısa bir yazı çıkar. Oyunun gidişini değiştirmez.

## Kalanlar

- Fiziksel telefonda henüz denenmedi.
- Ara pası ve orta, doğası gereği risklidir: ara paslarının üçte biri hâlâ takımda kalmıyor. Yarım sahadan uzağa atılanların yarısından çoğu kayboluyor; boştaki joystickle artık yirmide bir seçiliyor.
- Şutta iki başparmak birlikte kalkınca 0.44.0'daki davranış duruyor (joystick boşta sayılır); şut nişanına dokunmamamı istediğin için değiştirmedim.
