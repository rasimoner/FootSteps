# Bilgisayarın savunması yeni hücuma yetişiyor (0.49.0 → 0.49.1)

**Kısaca:** Müdahale başarısı %14'ten %46'ya çıktı, kayarak boşa giden 4,6'dan 0,25'e indi, bilgisayar topu yine 0.48.2'deki kadar sık geri alıyor. Hücum ayakta: şut 9,1, gol 2,2. Hedeflerin hepsi tuttu; yalnız kazanılan müdahale tam sınırda (128 maçta 9,2, 1.200 maçta 8,97; hedef 6-9).

Aşağıdaki savunma ve hücum sayıları **ayarda hiç kullanmadığım 128 maçtan** (3000-3127), iki takımı da bilgisayar oynarken, iki takımın toplamıdır; üç sürüm de aynı maçları oynadı. Ayar 5000-5191 arasındaki 192 maçta yapıldı. Oyuncu modu sayıları da kullanılmamış maçlardan gelir.

## Senin ölçümün, benim ölçümüm

| 0.48.2 → 0.49.0 | Senin | Benim |
|---|---|---|
| Müdahale | 29,0 → 21,3 | 28,8 → 22,1 |
| Topu kazanan | 13,3 → 2,9 | 12,9 → 3,2 |
| Boşa giden | 13,0 → 16,0 | 13,7 → 16,4 |
| Başarı | %46 → %14 | %45 → %14 |
| Kayarak boşa giden | 1,8 → 4,8 | 1,5 → 4,6 |
| 8 saniyede topu geri alma | %26 → %14 | %36 → %24 |
| Kırmızı kart | 0,03 → 0,09 | 0,02 → 0,13 |

**Sayıların doğru.** Tek fark 8 saniyelik geri almada: düşüş aynı (11-12 puan), ama benim sayım baştan 10 puan yüksek. Ben rakibin topu olduğu her saniyeyi sayıyorum; sen büyük olasılıkla daha dar bir an seçiyorsun. Hedefini buna göre çevirdim: senin **%20-26'n benim sayımla yaklaşık %30-36**. Bu bir çeviri; kendi ölçünle bakınca %26 dolayında bir sayı bekliyorum, biraz üstü de çıkabilir.

## Hedefler

| Maç başına, iki takım | 0.48.2 | 0.49.0 | 0.49.1 | Hedef | |
|---|---|---|---|---|---|
| Müdahale başarısı | %45 | %14 | **%46** | %35-50 | **tuttu** |
| Kazanılan müdahale | 12,9 | 3,2 | **9,2** | 6-9 | **sınırda** |
| Kayarak boşa giden | 1,5 | 4,6 | **0,25** | en çok 2 | **tuttu** |
| 8 saniyede topu geri alma (benim sayımla) | %36 | %24 | **%35** | %30-36 (senin %20-26'n) | **tuttu** |
| Kırmızı kart | 0,02 | 0,13 | **0,00** | en çok 0,05 | **tuttu** |
| Faul | 5,1 | 6,7 | **3,5** | en çok 6,5 | **tuttu** |
| 25 m'den yakına ulaşan atak | 9,3 | 12,9 | **12,0** | en az 11 | **tuttu** |
| Şut | 7,7 | 9,7 | **9,1** | en az 8,5 | **tuttu** |
| Pas | 56,6 | 86,4 | **86,8** | 70-90 | **tuttu** |
| Gol | 1,61 | 2,31 | **2,22** | 1,6-2,3 | **tuttu** |

| Oyuncu modu | 0.49.0 | 0.49.1 | Sınır | |
|---|---|---|---|---|
| Geç basan el (halkadan 0,35 sn sonra) | %66,2 | **%66,4** | en çok 3 puan düşsün | **tuttu** |
| Tuşa her 0,2 / 0,3 / 0,5 saniyede basan | %30 / %30 / %39 | **%30 / %29 / %31** | en çok %35 | **tuttu** |
| Senin pas isabetin | %81,3 | **%79,9** | en çok 3 puan düşsün | **tuttu** |
| Joystick boşken savunma: topu alma / faul | %27,6 / %2,7 | **%27,4 / %1,8** | aynı kalsın | **tuttu** |

**Topu iyi kazanan elin takımı artık maçta 1,84 gol atıyor** (0.49.0'da 2,66; 160 tam maç, halkadan 0,35 saniye sonra basan el). Aynı el 0,23 yerine 0,36 gol yiyor. Hiç dokunmayan 1,56 yerine 1,19 atıyor, 0,58 yerine 0,61 yiyor.

## Ne değişti

- **Boşa uzanmıyor.** Savunmacı topu önünde açık görünce hemen uzanmaz; emin olana kadar karşısında durur. Topçunun bacağı pas ya da şut için savrulduysa ve top ayağından önce çıkacaksa hiç uzanmaz. Boşa giden müdahale 16,4'ten 6,0'a indi.
- **Pası alana basıyor.** Bacak pas için savrulunca kime gideceğini okur ve top daha yoldayken alıcıya koşar. İlk dokunuşta 4 metre içinde bir savunmacı olan paslar %30'dan %35'e çıktı. Müdahale topun alıcının ayağından açıldığı anda gelir.
- **Pas yolunu kapatıyor.** Biri topçuya giderken bir orta saha en tehlikeli kısa pasın yoluna girer. Kesilen pas 5,1'den 6,5'e çıktı. Boşluk bırakmamak için yerinden en çok 6 metre çıkar.
- **Kayma son çare.** Yalnız bacağı topa kesin yetişecekse kayar. Rakip kaleyle baş başaysa ya da vurmak üzereyse biraz daha kolay. Kayma 5,5'ten 0,4'e indi.
- **Yetenek fark yaratıyor.** Müdahale, yer tutma ve soğukkanlılık birlikte sayılır:

| Topçunun önünde geçen dakika başına | Müdahale: 0.49.0 → 0.49.1 | Kazanılan: 0.49.0 → 0.49.1 | Başarı |
|---|---|---|---|
| İyi savunmacı (müdahalesi 75 ve üstü) | 9,5 → **4,1** | 1,4 → **2,7** | %15 → **%67** |
| Orta (60-75) | 6,7 → **5,4** | 1,0 → **2,8** | %15 → **%51** |
| Zayıf (60'ın altı) | 5,1 → **5,4** | 0,7 → **2,0** | %14 → **%38** |

0.49.0'ın pas, koşu ve şut kararlarına dokunmadım. Karşı karşıya gol oranı aynı: %39 → %39.

## Oyuncu modunda korunanlar

0.49.0 ile aynı 1.529 andan (Oyuncu modu, 64 maç) ve aynı 522 boştaki toptan:

| 8 saniyede topu alma | 0.49.0 | 0.49.1 |
|---|---|---|
| Tam anında basan | %64,2 | %64,4 |
| Geç basan, joystick biraz yanlış | %66,2 | %66,4 |
| Aynısı, iki kez dokunan | %66,3 | %66,5 |
| Yalnız İkinci Adam | %39,3 | %40,2 |
| Halka + İkinci Adam | %75,2 | %75,6 |
| Joystick boş / başkasını yönetirken | %27,6 / %24,4 | %27,4 / %23,8 |

- **Topla çalımların** (32 maç, aynı anlar), tam zamanında yapılınca adamı geçme: Makas %84 → %84, Dönüş %87 → %88, şut çalımı %87 → %88, Gökkuşağı %80 → %81, Depar %76 → %74. Çalımsız koşu %53 → %52.
- **Boştaki top:** her hızda, her satırda birebir aynı.
- **Halka:** yanışından önce haber verme payı aynı (%58), boşa yanan %19 → %19.
- **Savunma hattı:** kodu değişmedi. Yine de 24 yarıda (3200-3223) hattın derinlik farkı 4,2 → 4,6 m, basanın arkasında kimsenin olmadığı an %22 → %27. Biri pası alana daha erken çıktığı ve top daha sık el değiştirdiği için. Topu kapan ya da basan adam sayılmazsa fark 3,5 → 3,6 m. Ceza sahasında boş kalan rakip %25 → %27.
- **Tohum:** aynı tohumla ikişer kez oynatılan altı maç birebir aynı.
- **Süre:** boş makinede yan yana 216 maçta tam maç hesabı %3,4 uzadı (sınır %5).

## Küçük işler

- **Topla dönüş.** Bacağın topa kıl payı yetiştiği ya da uzanarak yetiştiği anlarda çizilen top, ayağa varmadan dönüyordu. Şimdi önce ayakkabıya yuvarlanıyor, orada dönüyor. 25 saniyelik 108 parçada ayak değmeyen dönüş 8'den 4'e indi. Kalan dördün üçü kalecinin ayağına dönen top; o başka kurallarla çiziliyor, dokunmadım.
- **"Maçı sonuna geç"** tam ekrandaki duraklatma menüsünde de var. Dik ekranda ve 740×340'a kadar yatay ekranda menüye sığıyor.
- **`simulation-balance` kaydı yenilendi.** Farkı 0.49.0 getirmemiş: 90 dakikalık referans maçlar 0.48.2, 0.49.0 ve 0.49.1'de birebir aynı. Kayıt 25 Aralık'tan kalma. O günden sonraki on değişiklik (top fiziği, göğüsle alma, takım serbest vuruşları, taç ve duran toplar) maçları değiştirmiş; listesi commit mesajında.
- **İki tarayıcı denemesi onarıldı.** İkisi de sabit bir maçta artık olmayan bir anı bekliyordu. Şimdi uygun anı kendileri kuruyor ya da arıyor. Bir daha sessizce bozulmasınlar diye otomatik kontrole ekledim.

## Seçimlerim

- **Sürekli basmayı ucuzlatan şey ikinci basışmış.** Her yarım saniyede basan el %39 kazanıyordu, çünkü 0,4 saniye sonraki basış yeni bir deneme sayılıyordu. Şimdi 0,7 saniyeye kadar aynı deneme sayılıyor ve 1,4 saniyede üç basış "sürekli basmak" oluyor. Affetme süreleri (0,3 sn erken, 0,25 sn geç) aynı. Bir kez basan bunu hiç fark etmez; ilk basışı boşa giden ise yeniden denemek için 0,3 saniye daha bekler.
- **Pası önceden okuma ve ikinci adam, senin yönettiğin takımda kapalı.** Açıkken joystick boşken savunma %29'dan %37'ye çıkıyordu (12 ayar maçı); aynı kalsın dediğin için böyle bıraktım. Pas yoluna girmek orada İkinci Adam tuşunun işi.
- **Sarı kartı olan ve kendi ceza sahasında olan** topa biraz daha temkinli gider. Boşa uzanmanın azalmasıyla birlikte penaltı 0,44'ten 0,13'e indi.

## Bilmen gereken

- **Sarı kart neredeyse yok oldu** (1.200 maçta, maç başına 0,39 → 0,01). Kartların neredeyse hepsi arkadan yapılan müdahaleden çıkıyordu (0.49.0'da 24 maçtaki 14 kartın 13'ü); savunmacı artık topu açık görmeden uzanmadığı için arkadan yapılan faul 24 maçta 137'den 43'e indi. Gol tehlikesinde daha gözü kara kaymayı denedim: sarı ancak 0,05'e çıktı, kırmızı 0,04'e, penaltı iki katına gitti. Bu yüzden geri aldım; hakemin kart kuralına da dokunmadım. İstersen ayrı bir iş olarak zayıf savunmacının çekme ve taktik faulünü eklerim.
- **Pası alana basmanın bir sınırı var.** Kısa pas 0,9 saniye yolda; savunmacı bu sürede ancak 2,5 metre kapatabiliyor. Bu yüzden ilk dokunuşta en yakın rakip (ortanca) 5,4 metreden 4,8'e indi, daha fazlasına değil. Daha yakın durması için savunma hattının önceden daha yukarıda ve dar durması gerekir; hattı korumamı istedin.
- **0,7 saniyede bir basmak hâlâ %41 kazandırıyor** (0.49.0'da %52, 0.48.2'de %56) ve faulü %29'dan %10'a indi. Bunu "sürekli basmak" saymadım: her basış ayrı bir deneme.
- **Geç kalan çalım artık daha pahalı.** Topu kaybetme Dönüş'te %67'den %86'ya, Gökkuşağı'nda %52'den %71'e, Depar'da %80'den %90'a çıktı: rakip açılan topu artık gerçekten alıyor. Depar, yeni sürümün kendi anlarında tam zamanında da daha az geçiyor (%68), çünkü rakip karşında daha iyi duruyor. Topla hareketinin kodu değişmedi.
- **Senin takımın yine daha çok gol atıyor** (1.200 maçta 1,25'e 0,83; 0.49.0'da 1,32'ye 1,03). Kurallar iki takımda aynı; nedeni 0.49.0 raporundaki gibi hızlı hücumcuların.

## 1.200 maç

Aynı 1.200 maç (10000-11199), iki takım toplamı:

| | 0.48.2 | 0.49.0 | 0.49.1 |
|---|---|---|---|
| Müdahale: kazanılan / seken / boşa giden | 13,6 / 2,2 / 13,5 | 3,3 / 2,5 / 16,4 | 9,0 / 5,2 / 5,7 |
| Müdahale başarısı | %46 | %15 | %45 |
| Pas / kesilen pas | 56 / 2,7 | 87 / 5,1 | 86 / 6,4 |
| Şut / isabetli | 7,4 / 4,2 | 9,8 / 5,8 | 8,8 / 5,1 |
| Gol / gol beklentisi | 1,55 / 1,03 | 2,35 / 1,39 | 2,08 / 1,22 |
| Faul / penaltı | 5,0 / 0,42 | 6,5 / 0,49 | 3,3 / 0,11 |
| Sarı / kırmızı kart | 0,20 / 0,03 | 0,39 / 0,09 | 0,01 / 0,01 |
| Orta / korner / ofsayt | 1,6 / 1,3 / 1,5 | 3,6 / 2,1 / 1,9 | 3,4 / 1,8 / 1,8 |

## Tekrar ölçmek için

- `npm run sim:attack-report`: müdahale başarısı (hepsi, kayma, savunmacının yeteneğine göre), 8 saniyede topu geri alma, ilk dokunuşta en yakın rakip.
- `npm run sim:balance-report`: 1.200 maç; müdahale başarısı artık burada da bir satır.
- `npm run sim:player-defence-report` ve `npm run sim:pass-report`: Oyuncu modu ve senin pasların.
- Hedefler `tests/computer-defence-goals.test.cjs` testinde kalıcı. Sayılar `docs/measurements/` içinde, adlarının sonunda `0.49.1` olan dosyalarda.
