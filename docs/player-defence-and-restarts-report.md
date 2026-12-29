# Bireysel savunma ve duran toplar raporu (0.47.0 → 0.48.0)

Oyuncu modunda topu doğru anda ve önden alan müdahale artık %79 temiz, %5 faul (0.47.0'da %68 ve %13). Yanlış anda ya da arkadan basınca %23 kazanıyorsun. Rakibin pasından 0,3 saniye sonra en uygun adam %89 elinde (%37'ydi). Taç 5,1 saniyeden 2,2 saniyeye, tehlikesiz serbest vuruş 4,9'dan 2,6'ya, aut 5,6'dan 2,9'a indi. Bilgisayarın müdahale ve faul oranı değişmedi.

Ölçüm araçları:

- `npm run sim:player-defence-report -- [çıktı.json] [--fixtures=8] [--first=0] [--view=<başka sürüm>] [--played=<başka sürüm>]`: kariyer maçında top rakipteyken seçili oyuncuyu gerçek joystick ve tuşlarla oynatır. Alışkanlıkları, tek basışlık müdahale ve kaymaları, rakip pasından sonra seçimi ve top kazanılınca ilk hareketi sayar.
- `npm run sim:restart-report -- …`: duran topta atıcının yerini alması, topun oyuna girmesi ve arada kimsenin bir şey yapmadığı süre.
- `npm run sim:balance-report -- … [--before=<önceki.json>]`: tam maçlarda denge, ± ile.

Ayarı 0-47 numaralı maçlarda yaptım. Aşağıdaki sayılar, yazmıyorsa, hiç kullanmadığım 400-431 numaralı maçlardandır; iki sürüm de aynı anlardan (0.47.0'ın oynadığı maçlardan) başlar. Ham sonuçlar: [savunma önce](measurements/player-defence-before.json), [sonra](measurements/player-defence-after.json); [duran top önce](measurements/restarts-before.json), [sonra](measurements/restarts-after.json); [denge önce](measurements/v2-balance-0.47.0.json), [sonra](measurements/v2-balance-0.48.0.json). `tests/player-defence-goals.test.cjs` hedefleri bu dosyalarda her koşuda yeniden sorar.

## Senin ölçümün doğru muydu?

| 0.47.0 | Senin ölçümün | Benim ölçümüm |
|---|---|---|
| Topa koş ve müdahale: kazanma / faul | %52 / %37 | %49 / %44 |
| Takip Et ve müdahale | %43 / %25 | %37 / %27 |
| Topa Kay | %23 / %44 | %23 / %52 |
| Depar ve Baskı basılı | %38 / %14 | %42 / %18 |
| Joystick itiliyken pastan sonra seçimin değişmesi | 107 pasta 0 | 215 pasta 0 |
| Taç: atıcı yerinde / top oyunda (en yavaş onda bir) | 3,2 / 4,4 (5,7) | 3,0 / 5,1 (5,7) sn |
| Serbest vuruş | 1,2 / 5,0 (8,2) | 2,8 / 4,9 (6,9) sn |
| Kaleci autu | 1,8 / 5,0 (5,5) | 2,6 / 5,6 (5,8) sn |
| Korner | 5,8 | 5,7 (7,3) sn |
| Penaltı | 7,1 | 6,0 (6,6) sn |

Resim aynı. Ben 32 maçın ilk yarısından 879 savunma anı aldım, sen 113; faulüm biraz daha yüksek. Atıcının yerini almasını ben geç sayıyorum: topun başında ve durmuş olmasını bekliyorum. Kazanma sütununda arkadaşının aldıkları da var; aşağıdaki tablo bu kısmı ayrıca gösterir.

## Hedefler

| | 0.47.0 | 0.48.0 | Hedef |
|---|---|---|---|
| Doğru anda, önden müdahale: temiz kazanma | %67,9 | **%79,1** | en az %65 |
| Aynısı, faul | %13,2 | **%4,6** | < %10 |
| Yanlış anda ya da arkadan: kazanma | %25,6 | **%22,9** | en çok %25 |
| Yanlış anda, faul | %57,3 | %43,6 | |
| Pastan 0,3 sn sonra en uygun adam elinde | %36,7 | **%89,4** | en az %85 |
| Taç, ortanca | 5,1 sn | **2,2 sn** | < 2,5 |
| Taç, atıcı 6 metreden yakın; sen basınca | 2,3 sn | **1,35 sn** | 1,5 |
| Aynısı, bilgisayar | 5,3 sn | 1,9 sn | 1,5 |
| Tehlikesiz serbest vuruş | 4,9 sn | **2,55 sn** | < 3 |
| Kaleci autu | 5,6 sn | **2,9 sn** | < 3 |
| Atıcı hazır, rakip uzakta, hiçbir şey olmuyor: taç | 1,5 sn | **0 sn** | en çok 0,3 |
| Aynısı, serbest vuruş | 0,9 sn | **0 sn** | en çok 0,3 |
| Aynısı, aut | 1,75 sn | **0,2 sn** | en çok 0,3 |

Doğru an 872, yanlış an 3.849 müdahaleden; pas 216 tane. Yanlış anların dağılımı: arkadan %20,9, bacak aradayken %26,9, uzaktan %24,3 kazanma.

Bir satır tam tutmadı: **bilgisayarın yakındaki atıcısı 1,9 saniyede atıyor.** O ölçümde yalnız beş taç var ve dördünde atıcı 5,6-5,9 metre uzaktaydı; 4,5 metreden gelen 1,2 saniyede attı. Yani beş metreye kadar 1,5 saniye tutuyor, altı metrede koşunun kendisi yetmiyor.

## Savunma, alışkanlık alışkanlık

Top rakipteyken 8 saniye, 879 an, iki sürüm aynı anlardan:

| Ne yapıyorsun | Takım kazandı | Bunun arkadaşının aldığı kısmı | Faul | Top onlarda kaldı |
|---|---|---|---|---|
| Halka yeşilken basmak | %31,5 → **%45,4** | %10,7 → %11,5 | %10,1 → %9,3 | %46 → %34 |
| Takip Et, sonra müdahale | %37,1 → **%48,7** | %6,0 → %6,5 | %26,7 → %27,8 | %25 → %15 |
| Topa koşup müdahale | %48,6 → %47,2 | %5,2 → %4,1 | %43,9 → %44,4 | %3 → %3 |
| Topa koşup kaymak | %23,4 → %26,2 | %17,1 → %23,0 | %52,0 → %43,9 | %15 → %18 |
| Depar ve Baskı basılı | %42,2 → %42,9 | %11,4 → %11,5 | %18,2 → %18,8 | %31 → %30 |
| İkinci adamı çağırmak | yoktu → %25,5 | yoktu → %21,3 | yoktu → %4,8 | %57 |
| Hiçbir şeye basmamak | %24,9 → %18,0 | %14,4 → %10,2 | %2,7 → %2,8 | %56 → **%70** |

Buradan çıkanlar:

- **Beklemek artık en iyi savunma.** Halkayı bekleyen, topa koşup dalan kadar kazanıyor ama beşte bir faul yapıyor.
- **Gözü kapalı dalmak ödüllendirilmedi:** kazanması da faulü de aynı kaldı.
- **Düzeltme (0.48.1).** Bu raporda önce "ikinci adamı çağıran takım topu %47 geri alıyor, hiçbir şeye basmayan %28" yazıyordu. Yanlıştı: "kazandı" sütunu arkadaşının aldıklarını zaten içeriyor, ben ikisini bir daha toplamıştım. Doğrusu **%25,5** ve **%18,0** (0.47.0'da %24,9). İkinci adam bu sürümde az işe yarıyordu; 0.48.1'de değişti: [savunma düzeltmeleri raporu](defending-fixes-report.md).
- **Hiçbir şeye basmamak eskisinden zayıf.** Bu isteğinin sonucu: joystick boşken adamın karşılıyor ama topu senin yerine kazanmıyor. Eskiden bilgisayar o adamla da topu alıyordu.

Topa Kay, topa göre (0.47.0 → 0.48.0):

| | Ayak topa değdi | Faul |
|---|---|---|
| Önden, açılmış topa | %12 → **%67** | %42 → %24 |
| Yoldaki pasa | hiç → **%42** | %0 → %6 |
| Arkadan, açılmış topa | %3 → %17 | %37 → **%72** |

Top kazanınca ilk pas 0,1 saniyede, ilk koşu 0,6 saniyede çıkıyor; iki sürümde de aynı. Yeni olan, topu kazanmadan hemen önce basılan pasın ve basılı duran Depar'ın kaybolmaması.

## Duran toplar

Bilgisayar atarken, düdükten topun oyuna girmesine kadar, ortanca (parantezde en yavaş onda bir):

| | 0.47.0 | 0.48.0 | Hazırken boş geçen, önce → sonra |
|---|---|---|---|
| Taç | 5,1 (5,7) sn | **2,2 (2,8) sn** | 1,5 → 0 sn |
| Serbest vuruş | 4,9 (6,9) sn | **2,6 (3,8) sn** | 0,9 → 0 sn |
| Kaleci autu | 5,6 (5,8) sn | **2,9 (3,4) sn** | 1,8 → 0,2 sn |
| Kaleye yakın serbest vuruş | 5,6 (9,1) sn | 3,9 (4,7) sn | 0,4 → 0 sn |
| Korner | 5,7 (7,3) sn | 4,9 (6,0) sn | 0,4 → 0,1 sn |
| Penaltı | 6,0 (6,6) sn | 3,4 (3,9) sn | 0,6 → 0 sn |

Sen tuşa hemen basınca: taç 3,9 → 2,2, serbest vuruş 5,0 → 2,6, aut 4,8 → 2,8, korner 5,8 → 4,8, kaleye yakın serbest vuruş 6,1 → 3,5, penaltı 6,2 → 4,0 saniye. Maç başına az duran top var: 32 yarıda 5 penaltı, 7 yakın serbest vuruş ve elle kullanılan 3 aut çıktı; o satırlar kabaca doğrudur. Ayar maçlarında (32 yarı daha) taç, serbest vuruş, aut ve korner 0,3 saniye içinde aynı çıktı; kaleye yakın serbest vuruş 4,8, penaltı 4,3 saniyeydi.

Serbest vuruşun altına inemediği süre, rakibin 9,15 metreye çekilmesi: ortanca 2,2 saniye. O kuralı istediğin gibi korudum.

## Sebepler

Senin iki tespitin de doğru çıktı, yanına üç sebep daha buldum:

1. **Joystick itiliyken seçim kapalıydı** (`team-control.js`). Rakip pas atınca topa koşan adam değil, eski adam elde kalıyordu.
2. **Duran topta en az iki saniye ve herkesin yerleşmesi bekleniyordu** (`restart-step.js`). Taçta atıcının çizgiye tam oturup durması da gerekiyordu.
3. **Ayak topa değil adama gidiyordu.** Müdahale, basıldığı andaki yere doğru sabit uzunlukta bir ayaktı. Top o arada yer değiştirince ayak topun ötesine geçip bacağı buluyordu; önden ve zamanında basmak bile bu yüzden sık sık fauldü.
4. **Ne zaman basılacağı görünmüyordu.** Topun açık mı, bacağın arkasında mı olduğunu oyuncuya söyleyen bir şey yoktu.
5. **Atıcı topun önünden geçip geri dönüyordu.** Koşarak gelen adam yavaş fren yapıyordu; yerini alması bir saniye kadar uzuyordu.

## Şimdi nasıl çalışıyor

### Savunma

- **Müdahale anı.** Topun çevresindeki halka anı gösterir: ince sarı uzak, kesik kırmızı arkadasın ya da bacak arada, kalın yeşil top açık. Yeşilken basınca ayak topun varacağı yere gider ve orada durur. Yanlış anda ayak körlemesine gider; boşa giden müdahaleden sonra 1,2 saniye yeniden basılamaz.
- **Topa Kay.** Pas yolundaysan ayağını topun geçeceği yere koyar, önündeki boş topa uzanır ve topu iter. Arkadan dalmak çoğunlukla faul.
- **İkinci adam.** Değiştir basılıyken en uygun arkadaşın topa basar ve topu önünde açık gördüğü an ayağını uzatır. Sen pas yolunda ya da arkasında durursun. Bırakınca yerine döner, baskı sana geçer. Kısa dokunuş oyuncu değiştirir.
- **Pastan sonra seçim.** Topu en iyi karşılayacak adam eline gelir. Başparmağın eski yönü yeni adamı ters yöne koşturmaz: önce doğru yere gider, yönü değiştirdiğin an sana uyar. Topa basarken ya da adamı kendin seçtikten hemen sonra değişmez.
- **Joystick boşken** adamın topla kale arasına girer, rakibin karşısında durur. Topu senin yerine kazanmaz.
- **Yakından Takip Et.** Rakibe yan dönük, dizleri kırık, küçük adımlarla eşlik eder; rakip dönünce döner.
- **Top kazanınca** tuşlar aynı anda hücuma döner. Biraz erken basılmış pas da kaybolmaz; Depar basılıysa koşu sürer.

### Duran toplar

- **Atıcı hazırsa top oyunda.** Uzaktakiler beklenmez. Rakip mesafesi (9,15 m, taçta 2 m), baraj, ofsayt, düdük, kart ve penaltıda ceza sahasının boşalması korunur.
- **Taç.** Topa en yakın uygun oyuncu koşar, eğilip topu çimden alır ve atar. İki arkadaşı yaklaşıp ister. Kime atacağını yay gösterir, joystick'le seçersin.
- **Önceden basmak.** Tuş saklanır, hazır olur olmaz oynanır.
- **Hızlı kullanmak.** Serbest vuruşta ve autta Pas'a hazır olmadan basarsan oyuncu koşup durmadan yakındaki arkadaşına oynar. Hiçbir şeye basmazsan takımın yerleşmeyi sürdürür ve maç seni bekler.
- **Heyecanlı duran toplar.** Kaleye yakın serbest vuruşta baraj ve nişan, kornerde ceza sahasının dolması, penaltıda kalecinin hazırlığı duruyor; yalnız boş süre kısaldı. Kaleye yakın serbest vuruşta önceden basılan Şut bilerek kullanılmaz: nişan alamadan vurmuş olurdun.

## Kendi fikirlerim

1. **"Temiz aldın!"** Temiz kazandığın her top kısa bir yazıyla söylenir: "Temiz aldın!", "Kayarak aldın!", "Pası kestin!". Arada boşa giden müdahale ya da faul yoksa "2 temiz top üst üste!" diye sayar. Hücumda gol neyse savunmada bu olsun istedim.
2. **Kapattığın pas yolları.** İkinci adamı çağırdığında senin kapattığın pas çimde kesik çizgiyle, durduğun yer üstünde yeşil çubukla görünür. İkinci adam basarken nerede durman gerektiğini böyle görürsün.

## Denge

1.200 tam maç, iki sürümde aynı tohumlar (10000-11199), iki takım birlikte ve bilgisayar oynuyor. **Hiçbir sayı %10'dan fazla kaymadı.**

| Maç başına | 0.47.0 | 0.48.0 | Fark |
|---|---|---|---|
| Gol | 1,52 | 1,55 | +2,3 % (± 6) |
| Şut | 7,06 | 7,36 | +4,2 % (± 4) |
| İsabetli şut | 4,12 | 4,22 | +2,4 % (± 4) |
| Gol beklentisi | 0,99 | 1,03 | +4,7 % (± 6) |
| Kurtarış | 2,60 | 2,67 | +2,6 % (± 5) |
| Şut kesme | 1,37 | 1,42 | +4,1 % (± 9) |
| Dışarı giden şut | 1,97 | 2,10 | +6,7 % (± 6) |
| Direk | 0,30 | 0,28 | −6,2 % (± 15) |
| Pas | 53,7 | 56,2 | +4,8 % (± 1) |
| Tamamlanan pas | 43,9 | 46,2 | +5,4 % (± 1) |
| Pasların toplam mesafesi | 798 | 842 | +5,6 % (± 1) |
| Araya girme | 2,90 | 2,75 | −5,5 % (± 5) |
| Ofsayt | 1,39 | 1,51 | +8,0 % (± 7) |
| Faul | 4,71 | 4,97 | +5,6 % (± 4) |
| Penaltı | 0,41 | 0,42 | +2,2 % (± 13) |
| Sarı kart | 0,20 | 0,20 | +0,9 % (± 18) |
| Kırmızı kart | 0,03 | 0,03 | −7,7 % (± 45) |
| Avantaj | 1,81 | 1,91 | +5,6 % (± 6) |
| Top kazanma | 22,5 | 22,8 | +1,6 % (± 3) |
| Müdahale | 28,4 | 29,3 | +3,3 % (± 2) |
| Kazanılan müdahale | 13,12 | 13,59 | +3,6 % (± 4) |
| Sahipsiz top | 4,04 | 4,19 | +3,5 % (± 4) |
| İkili mücadele | 34,8 | 36,0 | +3,6 % (± 2) |
| Top sürme | 56,8 | 59,2 | +4,3 % (± 1) |
| Çalımla geçme | 13,22 | 13,56 | +2,6 % (± 3) |
| Orta | 1,56 | 1,61 | +3,5 % (± 7) |
| Korner | 1,24 | 1,31 | +5,7 % (± 8) |
| Kafa | 0,47 | 0,45 | −4,4 % (± 11) |
| Kaleci topu aldı | 0,87 | 0,90 | +3,2 % (± 8) |
| Topuk pası | 1,47 | 1,54 | +4,7 % (± 6) |
| Topun bir takımda olduğu süre (sn) | 367 | 384 | +4,5 % (± 0) |

Küçük artışların tek ortak sebebi var: duran toplar kısaldığı için top %4,5 daha uzun oyunda kalıyor, pas, şut, faul ve müdahale de aşağı yukarı o kadar artıyor. Bilgisayarın müdahalesi değişmedi: kazandığı müdahale %46,2 → %46,4, müdahale başına faul 0,166 → 0,170 (fark şans aralığında). Araya girmenin %5,5 azalması da şans sınırında (± 5).

## Değişmeyenler

Ayarda kullanılmayan maçlarda, iki sürüm yan yana:

| | 0.47.0 | 0.48.0 |
|---|---|---|
| Pas (1.060 pas): gösterdiğin adama / takımda kaldı | %97,3 / %75,8 | aynı, pas pas birebir |
| Tuştan vuruşa (pas) | 0,06 sn | 0,06 sn |
| Top sürme, dönüş, çalım | | aynı (tek bir ayak kayması 0,1 sn uzun) |
| Şut nişanı (872 şut) | | aynı, şut şut birebir |
| Top uçuşu: sekme / düşüş, havada kalan hız | 0,338 / 0,980 | 0,339 / 0,980 |
| Hattın derinlik farkı, ortanca / en kötü onda bir | 3,8 / 11,0 m | 4,0 / 11,4 m |
| Ceza sahasında boş rakip | %27 | %28 |
| Topçunun yanında kimse yok | %7,0 | %6,9 |
| Baskı yapanın arkası boş | %19 | %20 |
| Kaleciyle bire bir: gol / kurtardı | %15 / %45 | %14 / %48 |
| Kurtarışta eldivenle top arası 6 santimden açık | 125'te 2 | 129'da 2 |
| Kaleci topa 90°'den fazla yan dönük | %0,12 | %0,16 |
| Eklemler | aynı | aynı |
| Yere basan ayağın kaymadığı süre | %99,89 | %99,87 |
| Birbirinin içine giren gövde | 0 | 0 |
| Joystick boşta, baskı altında topu kaybetme | 30'da 30; 5,3 sn | 30'da 30; 4,7 sn |
| Çizim, kare başına | 2,4-2,6 ms | 2,3-2,5 ms |
| Motor, maç adımı başına (0,1 sn'de bir) | 0,96 ms | 1,02 ms |
| Motor, sen savunurken | 0,24-0,33 ms | 0,22-0,29 ms |

- **Savunma hattı aynı, maçlar farklı.** On maçı adım adım yan yana oynattım: ilk duran topa kadar iki sürüm birebir aynı, ondan sonra top erken oyuna girdiği için maçlar ayrılıyor. Hattaki 0,2 metrelik fark şans aralığında (−0,0 ile +0,5 m).
- **Motorun işi** izlenen maçta adım başına 0,06 ms fazla ölçüldü (%5); sen oynarken fark yok.
- Kaleci satırlarındaki küçük farklar da başka anlardan geliyor. Kalecide değişen tek şey aşağıdaki takılma düzeltmesi.

## Film şeritleri

14 an yakından çizildi, kare kare incelendi:

![Bireysel savunma ve duran top anları](measurements/player-defence-and-restarts-strips.jpg)

Düzelttiklerim: taçta top çimden bir metre öteden atıcının eline uçuyordu; artık son adımlarında eğiliyor, topu kavrıyor ve kalkarken başının üstüne götürüyor. Topa koşan adam topun ilerisine geçip geri dönüyordu; artık topun yanında duruyor. Çağırdığın ikinci adam topçunun yanında üç saniye bekleyip ayağını uzatmıyordu; artık top önünde açılınca uzatıyor.

## Yolda bulunan eski hata

Tam maç ölçümünde yaklaşık 260 maçta bir, maç gol sonrası santrada donuyordu. Kalecinin yanından geçen şut bir savunmacıya çarpıp gol olursa, yerdeki kalecinin nasıl düştüğü unutuluyordu ve santraya kaldırılamıyordu. Kod 0.47.0'da aynı. Düzeltildi, testi eklendi.

## Değişen testler

Yeni davranışa göre güncellenenler:

- Duran topta "hazır" demek artık "herkes yerinde" demek değil. Bunu bekleyen beş test, takım yerleşene kadar bekler ya da atıcının topu eline almış olabileceğini kabul eder.
- Çizgiye koşan adamı izleyen test, top çizgiyi geçene kadarki son ana bakar; oyun artık hemen devam ettiği için "tam durdu" anı kalmadı (sınır 0,6 m/sn yerine 2 m/sn).
- Joystick boşken uzakta duran savunmacı artık donmuyor, yerine gidiyor. Takip Et'te rakibe tam karşıdan değil yarı yan bakıyor.

Şut nişanı testi 24 yerine 36 maça bakıyor: aynı 24 maçta bu kez 600'den az şut çıktı (464), sınırlar değişmedi.

Kuralı aynı kalan ama izlediği maç değişenler: maçlar başka aktığı için basan ayak (iki test), dönüş, saklanan oyuncular, kaleci bakışı ve çalım testlerinde başka bir an ya da birkaç maç daha izleniyor. Bunların hiçbirinde eşik gevşetilmedi. Basan ayak bu yüzden ayrıca sayıldı: ayağın 2 santimden fazla oynadığı ya da yerden kalktığı müdahale 0.47.0'da 501'de 8, şimdi 530'da 12; fark şans aralığında.

Altın kayıtlarda yalnız kayıt biçiminin numarası değişti (`tests/golden/README.md`). 7.15.0'dan kalma açık maçın beklenen sonucu yenilendi, çünkü duran toplar artık daha erken oynanıyor.

## Kalanlar

- Fiziksel telefonda henüz denenmedi.
- Hiçbir şeye basmayan oyuncunun takımı topu eskisinden az geri alıyor (yukarıda).
- Gözü kapalı topa koşup basan biri hâlâ her iki denemede bir kazanıyor, ama neredeyse o kadar da faul yapıyor.
- Kaleye yakın serbest vuruşta önceden basılan Şut bilerek kullanılmıyor; nişan aldıktan sonra basman gerekiyor.
- Bilgisayarın yakın taçları 1,9 saniye (yukarıda).
