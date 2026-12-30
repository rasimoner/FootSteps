# Halkaya insan parmağı yetişsin (0.48.1 → 0.48.2)

Halkayı görüp 0,35 saniye sonra basan ve joystick'i biraz şaşan el, 8 saniyede topu %56 yerine **%68** geri alıyor; faulü %5,2'den **%1,8**'e indi. Tam zamanında basan el %64'ten %68'e çıktı. Tuşa art arda basmak %51'den %30'a düştü. Hiçbir şeye basmayınca olan savunma ve bilgisayarın maçları birebir aynı.

Sayılar ayar yaparken kullanmadığım 732-795 numaralı 64 maçtan. İki sürüm de aynı 1.592 andan başlar (0.48.1'in oynadığı maçlarda topun rakipte olduğu anlar) ve 8 saniye sürer. Ham sonuçlar: [0.48.1](measurements/human-finger-0.48.1.json), [0.48.2](measurements/human-finger-0.48.2.json). `tests/human-finger-goals.test.cjs` hedefleri bu dosyalarda her koşuda yeniden sorar; ölçümü `npm run sim:player-defence-report -- --kinds=fingers` tekrarlar.

## Senin ölçümün, benim ölçümüm (0.48.1)

| | Senin (125 an) | Benim (1.592 an) |
|---|---|---|
| Tam zamanında basan: kazanma / faul | %68 / %3 | %64 / %4 |
| 0,35 sn geç, joystick biraz şaşan | %56 / %8 | %56 / %5 |
| Doğru anın ortancası | 0,2 sn | 0,3 sn (hiçbir şeye basmayınca), 0,8 sn (topa sürünce) |
| 0,4 sn ya da daha uzun | %34 | %50 / %71 |
| Halka, dik telefonda | 9 × 4 px | 8 × 4 px |

Kazanma ve faul aynı resmi veriyor. Doğru an bende daha uzun: topa süren oyuncu topun karşısında kaldığı için an da uzuyor. Hangi anları saydığımız farklı olabilir; sorun ve yönü aynı.

## Hedefler

| Hedef | 0.48.1 | 0.48.2 | |
|---|---|---|---|
| 0,35 sn geç basan el: en az %65 kazanma | %56,0 | **%68,1** | tuttu |
| Aynısı: en çok %5 faul | %5,2 | **%1,8** | tuttu |
| Tam zamanında basan 0.48.1'den kötü olmasın | %64,2 / %4,1 | %68,3 / %3,8 | tuttu |
| Tuşa 0,2 ve 0,3 saniyede bir basmak: en çok %35 | %50,8 / %51,2 | **%29,3 / %29,8** | tuttu |
| Yanlış anda tek basış, 0,3 saniye içinde de an gelmiyor: en çok %25 | %16,6 | **%17,5** | tuttu |
| Aynısı, affedilen erken basışlar da yanlış sayılırsa | %23,6 | %26,2 | 1 puan aşar |
| Halkanın boşuna yanması: en çok %15 | önceden yanmıyordu | %9,6-13,0 | tuttu |

**Yanlış an iki türlü sayılabilir.** Eski raporlarda doğru andan biraz önce basmak da "yanlış an"dı; o hesapla sayı %23,6'dan %26,2'ye çıktı. Artan kısım istediğin aftan geliyor: basıştan sonraki 0,3 saniyede an geldiği için sayılan basışlar. Onlar ayrılınca yanlış basış %17,5 kazanıyor, %36 faul oluyor.

## Ne değişti

- **Erken basış.** Doğru andan en çok 0,3 saniye önce basarsan ayak bekler ve tam o anda uzanır. An gelmezse ayak rakibin bacağına savrulmaz (halkayı görüp bastıysan) ya da eskisi gibi boşa gider (görmeden bastıysan). İkisi de 1,2 saniyelik beklemeye mal olur.
- **Geç basış.** An kapandıktan sonra 0,25 saniye içinde basarsan ve ayak topa bacaktan önce varıyorsa temiz müdahaledir. Rakip topu bacağının arkasına aldıysa sayılmaz.
- **Önceden yanan halka.** Topun açılacağı 0,1 ya da 0,2 saniye önceden belliyse halka o zaman yanar. 0,2 saniye için top bacaktan 40 cm açıkta olmalı; daha gevşek kurallar %15'i aşıyordu. 0.48.1'deki 0,1 saniyelik yanma gecikmesi kalktı.
- **Boyut.** Halka her telefonda, iki tutuluşta da 18 piksel genişlikte (yatayda 11, dikte 8'di). Çizgi 2 piksel ve yarı saydam; renk ve çizim eklenmedi.
- **Art arda basış.** Bir saniye içindeki üçüncü basıştan başlayarak ayak gitmez, halka yanmaz, oyuncun yanlış ayakta kalıp sendeler. Bir saniye bırakınca düzelir. Çift dokunuş tek basış sayılır, cezası yok.
- **Titreşim.** Halka yanınca 12 milisaniye. Ayarlar'da ve maçı durdurunca "Titreşim: açık/kapalı". Desteklemeyen telefonda hiçbir şey olmaz.

**Senin istemediğin bir ek:** joystick'i topa doğru itiyorsan (12 dereceye kadar şaşman sayılmaz) oyuncun topun 0,2 saniye sonra olacağı yere koşuyor. Yalnız şaşmayı affeden ilk hâliyle insan eli, ayarda kullanmadığım ilk 32 maçta (700-731) %64,2'de kaldı: topun o anki yerine koşan oyuncu, yana koşan rakibin arkasında kalıyordu. O maçlara bakıp düzelttiğim için sonuçları burada saymadım; tablodakiler sonradan açtığım 64 maç. Yan etkisi: hiç basmadan yalnız joystick'i topa itmek de %33,5'ten %35,2'ye çıktı.

## Alışkanlık alışkanlık

| Ne yapıyorsun | Takım kazandı (0.48.1 → 0.48.2) | Faul |
|---|---|---|
| Tam zamanında basmak | %64,2 → **%68,3** | %4,1 → %3,8 |
| 0,35 sn geç, joystick biraz şaşar | %56,0 → **%68,1** | %5,2 → **%1,8** |
| Aynısı, çift dokunarak | %56,2 → **%68,2** | %5,2 → **%1,8** |
| Tuşa 0,2 saniyede bir basmak | %50,8 → **%29,3** | %32,9 → %8,0 |
| Tuşa 0,3 saniyede bir basmak | %51,2 → **%29,8** | %32,0 → %7,9 |
| Tuşa 0,7 saniyede bir basmak | %50,8 → %57,1 | %32,2 → %26,9 |
| Topa koşup hemen müdahale | %48,2 → %55,1 | %42,9 → %37,4 |
| Halkada bas, ikinci adam açık | %73,7 → %76,1 | %5,3 → %5,1 |
| Yalnız joystick'i topa itmek | %33,5 → %35,2 | %2,4 → %2,3 |
| İkinci adam, başka bir şey yok | %47,0 → %47,0 | %5,2 → %5,2 |
| Depar ve Baskı basılı | %38,9 → %38,9 | %18,2 → %18,2 |
| Hiçbir şeye basmamak | %27,0 → %27,0 | %3,4 → %3,4 |

Son üç satır tek tek aynı sonuçlar: orada hiçbir kural değişmedi.

## Halka ne zaman yanıyor

| Topa sürerken | 0.48.1 | 0.48.2 |
|---|---|---|
| Doğru andan önce yanmış | %0 | %47 |
| En az 0,2 saniye önce yanmış | %0 | %26 |
| Boşuna yanmış | yok | %13,0 |

Anların yarısından çoğu 0,1 saniye önceden bile belli olmuyor; rakip topu o adımda açıyor. Onlarda halka anla birlikte yanar, parmağa yeten süreyi geç basışın affı verir.

## Korunanlar

- **Bilgisayarın maçları:** 1.200 tam maçın (10000-11199) sonuç dosyaları 0.48.1 ile **bayt bayt aynı**.
- **Duran toplar, paslar, şut nişanı, kaleci, takım savunması, top uçuşu, top sürme, gövde teması, baskı altında top kaybı:** aynı maçlarda iki sürümün rapor dosyaları **harfi harfine aynı**.
- **Otomatik duruş, ikinci adam, boş joystick:** kodları değişmedi. Hiçbir şeye basmayınca, ikinci adam açıkken ve Depar ve Baskı basılıyken aynı 1.592 an aynı bitti.
- **Kaymak:** doğru anda %36,6 → %36,5, yanlış anda %11,2 → %11,1.
- **İş:** elinde bir adam varken maçın bir adımı (saniyede on tane) 0,28 yerine 0,32 milisaniye. Bir karenin çizimi aynı (2,1 ms).
- **Ayaklar:** oyuncunun savunma yaptığı karşılaştırmada yere basan ayağın kaymadığı süre %99,8 → %100; dakikada kayma 1 → 0.

## Bilmen gereken

- **0,7 saniyede bir ağır ağır basmak %57 kazandırıyor** (0.48.1'de %51) ve dört anın birinde faul oluyor. Art arda basma kuralı onu yakalamıyor: aynı aralıkla iki kez deneyen dürüst bir parmaktan ayırt edemedim. Halkayı beklemek yine 11 puan önde ve faulü on beşte biri.
- Halkanın 0,2-0,3 saniye önceden yanması anların ancak dörtte birinde oluyor; fazlası %15 sınırını aşıyor.
- iPhone'da tarayıcı titreşime izin vermiyor; orada yalnız halka var.
- Fiziksel telefonda denenmedi.
