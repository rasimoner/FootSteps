# Bilgisayarın hücumu, kendi kendine savunma ve boştaki top (0.48.2 → 0.49.0)

**Kısaca:** Bilgisayar yeni savunmaya karşı paslaşarak çıkıyor. Orta sahada müdahaleyle biten atak 9,4'ten 2,0'a indi, şut 7,7'den 9,7'ye çıktı, karşı karşıya gol oranı %19'dan %39'a. Oyuncu modunda takımın sen dokunmasan da savunuyor ve boş topun yanından geçilmiyor. 11 hedeften 9'u tuttu; ikisi (25 metreye ulaşan atak 12,9, gol 2,31) hedefin hemen dışında.

Aşağıdaki hücum sayıları **ayarda hiç kullanmadığım 128 maçtan** (3000-3127), iki takımı da bilgisayar oynarken, iki takımın toplamıdır. Ayar 0-239 arasındaki 240 maçta yapıldı. Oyuncu modu sayıları yine kullanılmamış maçlardan gelir.

## Senin ölçümün, benim ölçümüm

64 maç, iki takım toplamı, senin tanımına en yakın saydığım biçimde:

| | Senin, 0.46.0 → 0.48.2 | Benim, 0.46.0 → 0.48.2 |
|---|---|---|
| 25 m'den yakına ulaşan atak | 15,9 → 9,5 | 12,8 → 8,9 |
| En ileri 35-70 m'de biten | 11,5 → 17,6 | 14,6 → 17,6 |
| Bunlardan müdahaleyle biten | 4,2 → 9,9 | 5,9 → 9,7 |
| Şut | 9,7 → 7,1 | 9,4 → 7,1 |
| 18 m'den uzak şut | → 0,3 | → 0,4 |
| Karşı karşıya gol oranı | %34 → %25 | %33 → %19 |

**0.48.2 sayıların doğru.** Fark 0.46.0'da: sende yakına ulaşan atak 15,9, bende 12,8. Ben top kapılınca, taç, korner ya da serbest vuruş olunca yeni bir atak başlatıyorum; sen aynı sürüşü iki atak sayıyor olabilirsin. Yönü ve nedeni aynı. Benim sayımımla **0.46.0 düzeyi 12,8**; "en az 13" hedefi bu sayımla 0.46.0'ın biraz üstüdür.

## Hedefler

| Maç başına, iki takım | 0.46.0 | 0.48.2 | 0.49.0 | Hedef | |
|---|---|---|---|---|---|
| 25 m'den yakına ulaşan atak | 12,8 | 9,3 | **12,9** | en az 13 | **tutmadı** |
| 35-70 m'de müdahaleyle biten | 5,2 | 9,4 | **2,0** | en çok 6,5 | **tuttu** |
| Şut | 9,7 | 7,7 | **9,7** | 9-11 | **tuttu** |
| 18 m'den uzak şut | 0,6 | 0,3 | **1,5** | 1-2 | **tuttu** |
| Karşı karşıya gol oranı | %31 | %19 | **%39** | %35-45 | **tuttu** |
| Gol | 1,62 | 1,61 | **2,31** | 1,6-2,3 | **tutmadı** |
| Penaltı | 0,88 | 0,41 | **0,44** | en çok 0,6 | **tuttu** |

| Oyuncu modu | 0.48.2 | 0.49.0 | Hedef | |
|---|---|---|---|---|
| Joystick boşken 8 sn'de topu geri alma | %24 | **%28** | %24-30 | **tuttu** |
| Aynısında faul | %3 | **%3** | en çok %6 | **tuttu** |
| Boş topun yanından geçme, hepsi (en kötü hız) | %3,1 | **%0,6** | en çok %2 | **tuttu** |
| Aynısı, 3-5 m/sn yuvarlanan top | %3,0 | **%0,0** | en çok %3 | **tuttu** |

## Tutmayanlar ve sınırda kalanlar

- **25 metreye ulaşan atak: 12,9 (hedef 13).** Atakların ulaşan payı %27'den %41'e çıktı ve 0.46.0'ı (%34) geçti. Sayı yine de 13'ün hemen altında, çünkü topu daha uzun tutan takımlar maçta daha az atak yapıyor (34,6 → 31,3). Yolda kalanları artık müdahale değil, kesilen pas (3,1 → 5,1) ve ofsayt (1,3 → 1,7) durduruyor.
- **Gol: 2,31 (hedef en çok 2,3).** Sınırda. Fazlası karşı karşıyadan: hem daha sık geliyor (1,4 → 1,8) hem senin istediğin oranda giriyor (%39). Kafa vuruşundan sonraki ayara bıraktım; şut puanına, gol olasılığına ve kaleciye dokunmadım.
- **En az iki pas seçeneği: kısmen.** Topçuya ilk adam geldiği anda kesilmeyecek en az iki pası olan anlar %50'den %61'e çıktı, hiç pası olmayan anlar %20'den %13'e indi. Önünde boş arkadaşı olan anlar %5'ten %12'ye çıktı. Her an iki seçenek demek değil: savunma da yolları kapatıyor.
- **Tempo zor fark ediliyor.** Düşük ile Yüksek arasında topu ayakta tutma farkı 0,1 saniyenin altında. Rakiplerin bir kısmı da bu ayarla oynadığı için şimdi değiştirmek bütün ölçümleri baştan aldırırdı; bıraktım.
- **Kazanılan müdahale fazla düştü.** Bütün sahada maç başına 12,9'dan 3,2'ye. Hedefin (35-70 m'de en çok 6,5) çok altında: 2,0. Savunma daha az deniyor (28,8 → 22,1), denediğinde de top çoğu zaman çoktan çıkmış oluyor (boşa giden 13,7 → 16,4).

## A. Bilgisayarın hücumu

- **Orta saha.** Topçu her pasın gerçekten ne kadar açık olduğunu görür: topun yolu ile rakip ayakların yetişeceği yer arasındaki metre. Üstüne 2,5 metreden yakına biri gelince kısa pas, duvar pası, boş kanada çevirme ve geriye çıkış arasından seçer. Önü açıksa sürer.
- **Yardım.** Topçuya her an üç arkadaşı farklı açılardan gelir; en az biri de ileri koşar.
- **Son 25 metre.** Top kapılınca, topun arkasında en çok yedi rakip varken 8 saniye boyunca üç hücumcu hemen koşar, topçu ileri oynar. Yerleşik savunmaya karşı kanattan orta, ara pası ve ceza sahası önüne dönüş arasında seçer.
- **Kale önü.** Arkadaşının gol beklentisi kendisininkinin 1,7 katından fazlaysa ona verir. Önü açıksa ve basan yoksa yaklaşır.
- **Uzaktan şut.** 18-28 metreden, önü açıksa ve bitiriciliği, tekniği ve gücü iyiyse (üçünün ortalaması 66 ve üstü) bazen dener.
- **Karşı karşıya.** 15 metreye kadar yaklaşır ve köşeye plase vurur. Kaleci çıkıp gelirse yanından geçer ya da üstünden aşırır. Soğukkanlı oyuncu direğe daha yakın ve daha az şaşarak vurur.
- **Dönüş ve topuk.** Pas vermeden önce adamına döner; topuk yalnız tam arkasındaki adam içindir.

Taktiklerin ve özelliklerin sahadaki farkı (senin takımın, maç başına; her seçenek 80, özellikler 160 maç):

| | | |
|---|---|---|
| Zihniyet | Temkinli: topu ayağında 2,2 sn tutuyor, pas isabeti %85 | Cesur: 1,7 sn, %78, 4 metre daha önde |
| Pas stili | Kısa: ortalama 9 m, 25 metreden uzun 2,2 pas | Direkt: 15 m, 6,1 uzun pas |
| Tempo | Düşük: 1,9 sn, top maçta 85 sn sende | Yüksek: 1,8 sn, 77 sn |
| Pas yeteneği 20 puan düşük / yüksek | 4,8 şut, 1,21 gol | 5,5 şut, 1,40 gol |
| Bitiricilik ve soğukkanlılık 20 puan düşük / yüksek | uzaktan 0,3 deneme, 1,21 gol | 1,7 deneme, 1,36 gol |

## B. Oyuncu modu

- **Kendi kendine savunma.** Joystick boşken elindeki adam, sen başkasını yönetirken topa en yakın arkadaşın: topla kale arasına girer, yan döner, iki metre önünde durur ve top 0,4 saniye açıkta kalınca ayağını uzatır. Joystick ya da tuş çalışıyorsa müdahale senin tuşunda.
- **Boştaki top.** Joystick topa doğruysa (20 dereceye kadar şaşman sayılmaz) oyuncun topla buluşacağı yere koşar, son adımda yavaşlar ve alır. Açıkça başka yöne bakıyorsa karışmaz. Rakip topu önce alacaksa yine alır.

Kullanılmamış 80 maçtan 1.906 an ve 522 boş top (149'u 3-5 m/sn). Ortadaki sütun yalnız A'yı, sağdaki A ile B'yi gösterir; B'nin etkisi ikisinin farkıdır.

| Rakibin topu var, 8 saniye | 0.48.2 | Yalnız A | A + B |
|---|---|---|---|
| Joystick boş: topu geri alma / faul | %24 / %3 | %19 / %6 | %28 / %3 |
| Başkasını yönetiyorsun: topu geri alma / faul | %27 / %8 | %18 / %9 | %24 / %5 |
| Bilgisayar kendi oynuyor: topu geri alma / faul | %30 / %8 | %23 / %11 | %23 / %11 |
| Joystick boş: müdahale | 0,30 | 0,23 | 0,31 |
| Başkasını yönetiyorsun: müdahale | 0,40 | 0,30 | 0,33 |

| Boş topun yanından geçme | 0.48.2 | Yalnız A | A + B |
|---|---|---|---|
| Yürürken: hepsi / 3-5 m/sn | %1,3 / %1,1 | %1,7 / %2,0 | %0,6 / %0,0 |
| Koşarken: hepsi / 3-5 m/sn | %1,8 / %1,1 | %1,7 / %2,7 | %0,6 / %0,0 |
| Deparda: hepsi / 3-5 m/sn | %3,1 / %3,0 | %2,7 / %2,7 | %0,6 / %0,0 |

Boş topta 0.48.2'nin sayısı maçtan maça çok oynuyor: başka 64 maçta (800-863) 3-5 m/sn'de yürürken, koşarken ve deparda %4, %5 ve %9 çıkmıştı, sen %13 ölçtün. 0.49.0 orada da hiçbir topun yanından geçmedi.

## C. Küçük hatalar

- **Yön tuşu.** Oyun durup devam edince parmağının o anki yerinden sürer. Görünmeyen dokunma alanı dörtte bir büyüdü ve hiçbir tuşa binmiyor.
- **Mod.** Yalnız sen değiştirirsin. Başka sekmede ve 2D'de adamını bilgisayar oynatır, 3D sahaya dönünce kumanda yine sende. **Tuşlar küçük ekrana sığsın diye** kartın boyuna göre küçülür; kart çok alçaksa (150 pikselden az) tek sıraya dizilir. Alternatifi tuşları gizlemekti; o zaman ekranı küçültünce adamını yönetemezdin.
- **Tam ekran.** Maç tam ekran açılır. İkinci yarı, sakatlık değişikliği ve duraklatma menüsü nasıl bıraktıysan öyle döner. Kayıttan açılan maç da tam ekran gelir.

Üçünü de derlenmiş oyunda, gerçek dokunuş olaylarıyla, telefon boyunda dik (390×844) ve yatay (844×390) denedim:

| | Dik | Yatay |
|---|---|---|
| Parmak basılı, oyun durup devam etti: tuş kaldığı yerden sürüyor | evet | evet |
| Dururken parmak başka yöne kaydı: devam edince yeni yön geçerli | evet | evet |
| Dairenin hemen dışına basınca çalışıyor | evet | evet |
| Ekranı küçültüp büyütünce, başka sekmeye ya da 2D'ye bakıp dönünce mod | Oyuncu kalıyor | Oyuncu kalıyor |
| Maç tam ekran açılıyor; ikinci yarı tam → tam, küçük → küçük | evet | evet |

Dar ekranlarda da (568×320 ve 667×331) dokunma alanı hiçbir tuşa binmiyor.

## Kendi fikirlerim

Üçünü ayrı ayrı 240'ar maçta açıp kapattım:

| Fikir | Açık / kapalı | Sonuç |
|---|---|---|
| **Kötü şutu bırakmak.** Beklentisi 0,07'nin altındaysa ve pası varsa vurmaz | 18 metreden yakın kötü şut 1,42 / 1,77; gol 2,42 / 2,24 (tek başına şanstan ayrılmaz) | **kaldı** |
| Ver-kaç: pası veren ileri koşar | 25 m'ye ulaşan 12,79 / 12,85; maçta 8 pas eksik | çıkarıldı |
| Bekin bindirmesi: kanatta topçunun dışından koşar | orta 3,60 / 3,65; 25 m'ye ulaşan 12,79 / 12,91 | çıkarıldı |

Son ikisi hiçbir sayıyı oynatmadı: yardıma gelen üç kişi ve ileri koşan adam bu işi zaten yapıyor. Kodları da silindi.

## Korunanlar

Rakip artık topu daha erken oynadığı için hepsi yeni hücuma karşı yeniden ölçüldü (64 maç, aynı anlar):

| 8 saniyede topu alma | 0.48.2 | Yalnız A | A + B |
|---|---|---|---|
| **Halkadan 0,35 sn sonra basan el** (sınır: en çok 4 puan) | %67,5 | %63,7 | %66,2 |
| Tam anında basan | %69,1 | %61,8 | %64,2 |
| Halka + ikinci adam | %76,2 | %74,3 | %75,2 |
| Yalnız ikinci adam | %45,3 | %31,7 | %39,3 |
| Tuşa art arda basan | %30,2 | %20,5 | %30,3 |

**Zorluk.** 160 tam maçta normal savunan bir el maç başına yediği gol: 0.48.2'de 0,44, yalnız A ile 0,32, 0.49.0'da **0,23** (sınır: en çok yarım gol fazlası). Hiç dokunmayan: 0,30 → 0,58.

**Süre ve tohum.** Boş makinede yan yana 28 maçta tam maç hesabı %1,8 uzadı (sınır %5). Altı maçı aynı tohumla ikişer kez oynattım: olaylar ve bütün oyuncuların yeri birebir aynı.

**Savunma hattı ve ceza sahası.** 0.47.0'ın savunma planına ve kalecinin kararlarına dokunmadım. Aynı 24 yarıda (3200-3223), 0.48.2 → 0.49.0: hattın derinlik farkı 4,2 → 4,2 m, ceza sahasında boş kalan rakip %28 → %25, topçunun yanında kimsenin olmadığı an %8 → %9, topu kaybedince iki saniyede baskıya giden %99 → %98.

Tek değişen, kanattan orta gelebilecekken direklerin tutulması (48 yarı): yakın direk %54 → %44, penaltı noktası %57 → %29, uzak direk %46 → %24. Direkler iki sürümde de ancak top kanatta bekleyince tutuluyor, ve top orada artık beklemiyor: 2,5 saniyeden uzun kaldığı anlar %40'tan %10'a indi. Savunmacılar da noktayı değil, koşan hücumcuyu tutuyor. Kafa vuruşunu ayarlarken buna birlikte bakmak iyi olur.

## Seçimlerim

- **Karşında sen varken topçu topu 0.48.2'deki kadar korur.** Yeni hücum topu çok erken oynadığı için geç basan parmağın kazanması %71'den %61'e düşmüştü. Topçu artık yalnız senin yönettiğin adam 4 metre içindeyken topu eskisi gibi saklıyor; bilgisayar bilgisayara karşı oynarken bu kural hiç çalışmaz.
- **Topçu bir pasın açık olup olmadığını sıradan bir pasçı gibi tartar, kendi pas yeteneğiyle değil.** Kendi ayağını bildiğinde kötü pasçılar riskli pası hiç vermiyor, topu sürüp daha çok şut atıyordu; iyi pasçılar yeteneğini daha dar yollarda harcıyordu. Pas yeteneğini 20 puan düşürünce takım 6,2, 20 puan artırınca 5,0 şut atıyordu. Şimdi 240 yeni maçta 4,9'a 5,6, başka 320 maçta 4,8'e 5,5: iyi pasçı takımına yarıyor. (Daha küçük 160 maçlık bir örnekte tersi çıktı; hepsinin toplamında fark 0,4 şut.)
- **Hızlı çıkış** top kapıldıktan sonraki 8 saniyeyi kapsar; savunma ondan önce yerleşirse biter.
- **Uzaktan vuran** oyuncuyu bitiricilik, teknik ve gücün ortalamasıyla seçtim; ayrı bir "uzaktan şut" özelliği yok.

## Bilmen gereken

- **Maçın havası değişti** (1.200'er maç, iki takım toplamı):

  | | 0.48.2 | 0.49.0 |
  |---|---|---|
  | Pas / isabet | 56 / %82 | 87 / %83 |
  | Şut / isabetli | 7,4 / 4,2 | 9,8 / 5,8 |
  | Gol / gol beklentisi | 1,55 / 1,03 | 2,35 / 1,39 |
  | Orta / kafa vuruşu | 1,6 / 0,5 | 3,6 / 0,9 |
  | Korner / ofsayt | 1,3 / 1,5 | 2,1 / 1,9 |
  | Faul / penaltı | 5,0 / 0,42 | 6,5 / 0,49 |
  | Sarı / kırmızı kart | 0,20 / 0,03 | 0,39 / 0,09 |
  | Kazanılan müdahale / kesilen pas | 13,6 / 2,7 | 3,3 / 5,1 |

- **Gol beklentisi golün gerisinde kalıyor** (2,35 gole karşı 1,39). 0.48.2'de de öyleydi. Karşı karşıya kalınca yaklaşıp köşeye vuran oyuncuyu hesap henüz bilmiyor. Gol olasılığına dokunma dediğin için bıraktım.
- **Senin takımın daha çok gol atıyor** (1.200 maçta 1,32'ye karşı 1,03; 0.48.2'de 0,80'e karşı 0,76). Kural iki takımda aynı: rakibe senin oyuncularını verince 120 maçta fark kayboluyor (şut 5,3'e 5,0, gol 1,4'e 1,5). Kadron ortalamada daha zayıf ama hücumcuların daha hızlı (85'e 77); canlanan hücum bunu gole daha çok çeviriyor.
- **Oyuncu modu, topu iyi kazanan için kolaylaştı.** Normal savunan el artık daha az gol yiyor (0,44 → 0,23), takımı da daha çok atıyor (1,38 → 2,66), çünkü kazandığı topu bilgisayar daha iyi değerlendiriyor. Hiç dokunmayan ise daha çok yiyor (0,30 → 0,58). Hücumu sen oynarsan ikinci sayı senin elinde olur; zorluğu yükseltmek istersen buradan başlarım.
- **İyi bitiricinin takımına faydası zor görülüyor.** Bütün takımın bitiriciliğini ve soğukkanlılığını 20 puan düşürüp artırınca gol 1,21 ve 1,36 (160 maç), ama 80 maçlık başka bir örnekte tersi çıktı: fark şansın içinde. 0.48.2'de de yoktu (0,86 ve 0,86). İyi vuran uzaktan daha sık deniyor ve oradan az gol geliyor; gerisi şut hesabında, ona dokunma dediğin için bıraktım.
- **İkinci Adam tek başına daha az işe yarıyor** (%45 → %39), çünkü rakip topu daha erken veriyor. Kendin de halkada basarsan fark küçük: %76 → %75.
- **Tam anında basan** 0.48.2'de %69 kazanıyordu, şimdi %64. Sınırı geç basan el için koymuştun, o %67,5'ten %66,2'ye indi.
- **Topla dönüş çizimi.** 25 saniyelik yaklaşık 15 parçanın birinde top, ayak değmeden dönüyor; 0.48.2'de 44 parçada hiç görmemiştim. Yeni animasyon istemediğin için bıraktım.
- **Çökme düzeltildi.** Yere yatmış kaleci, gol sonrası santrada maçı çökertebiliyordu. 0.48.2'de de vardı.
- **Kendine asist düzeltildi.** Golcünün pası sekip kendine dönünce, golün asisti de ona yazılıyordu; maç puanı ve maç istatistiği bunu sayıyordu. 0.48.2'de de vardı. Maçın gidişini değiştirmiyor.
- **"Maçı sonuna geç"** tam ekranda görünmüyor; önce ekranı küçültmen gerekir.
- **GitHub'daki `simulation-balance` kontrolü düşecek.** Karşılaştırdığı kayıt eski: 90 dakikalık referans maçlar 0.48.2 ile bu dalda birebir aynı, kayıtlı dosya ikisine de uymuyor. Kaydı yenilemek istersen ayrı ve küçük bir iş.
- **Eski iki tarayıcı denemesi bozuk.** `career-keyboard` ve `career-goal-celebrations` 0.48.2'de de geçmiyordu ve otomatik kontrolde yok. Bu işte ellemedim.
