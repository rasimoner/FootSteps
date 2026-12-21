# V2 doğal mevki uyumu

Temel: 0.30.0 (`f28a6a8`). Bu paket, rakip teknik direktör paketinden
bağımsız sınanır. İlk paketle beraber yayımlanacaksa iki yeni isteğe bağlı
checkpoint alanının biçim göçü birlikte birleştirilmelidir; yayımlanmış
biçim 14'ten sonra gelirse yeni bir göç adımı açılır.

V1 `positionPenalty` ve `balance.engine.misfitWeight` değerleri benimsendi.
Doğal veya belirtilen ikincil mevki 1, yakın mevki 0,72, ilgisiz mevki
0,45 uyuma sahiptir. Bu değer bütün özellikleri aynı oranda düşürmez.
Örneğin doğal ST'nin CB rolündeki 31 müdahalesi 20,77; 62 pozisyon
alması 41,54 olur. Hız 92 olarak kalır. Zorunlu kaleci için ayrı 0,30
kaleci becerisi katsayısı vardır. Maç içi diziliş ve yedek değişiminde
yeniden hesaplanır; ceza birikmez. Kariyerin ham özellikleri ve mevcut
kondisyon aynen korunur. V1 kaynakları değiştirilmedi.

## Karşılaştırma

12 fikstür (0, 1, 2, 5, 7, 11, 13, 15, 17, 19, 28, 32), yedi dakikalık
gerçek kariyer kadroları, aynı tohum, kondisyon açıktır. Doğal yerleşim ve
ST/CB takası için ayrı ayrı önce/sonra eşleştirmesi (48 tam maç).
Doğal yerleşimde **12/12 maçın skor, şut, pas, müdahale, faul ve RNG
sonucu birebir aynıdır**. Yanlış mevki senaryosunda 12/12 maçın en az bir
sonucu değişti; bu örnek küçük olduğu için genel denge kalibrasyonu değildir.

| Maç başına | Doğal önce ve sonra | ST/CB takası önce | ST/CB takası sonra |
| --- | ---: | ---: | ---: |
| Gol | 1,75 | 2,25 | 1,25 |
| Şut | 10,50 | 9,83 | 9,42 |
| Pas | 64,42 | 66,25 | 63,75 |
| Müdahale | 25,83 | 32,83 | 30,08 |
| Faul | 5,92 | 6,33 | 6,33 |

Bizim gollerimiz doğal dizilişte 6 → 6, ST/CB takasında 12 → 8;
rakip golleri doğal dizilişte 15 → 15, ST/CB takasında 15 → 7.
Tek tek maç sonuçları beceri etkisiyle değişebilir; yanlış mevkinin
her maçta kayıp garantisi olduğu söylenemez.

10 yeni hedefli test, iki kontrol modu, iç saha/deplasman, ikinci mevki,
dizilişe dönüş, yedek, zorunlu kaleci, checkpoint ve göç. Fiziksel
iPhone Safari testi yapılmadı.
