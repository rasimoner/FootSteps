# Açık oyun gol beklentisi — kalibrasyon

Bu çalışma maç motorunun şut ve pas kararını, fizik zincirini,
rastgeleliğini, hakem kararını ve oyuncu puanını değiştirmez. Sadece
istatistikte görülen vuruş öncesi gol beklentisini ayırır. Penaltı
düzeltmesiyle aynı raporlama girişini paylaşır; penaltı 0,75,
direkt frikik kendi mevcut hesabında kalır.

## Gözlem ve yöntem

Mevcut karar puanı mesafe, açı, bloklanan kale açıklığı, baskı,
vücut yönü/koşu ve kaleci konumunu hesaba katıyor. Ancak 0.35.1'de
yakın açık oyun şutları, gerçekleşen sonuçlarına göre düşük xG
gösteriyordu. Penaltı ve diğer duran top şutları ayrı tutuldu;
gol, olay günlüğündeki gerçek `shotId` ile eşlendi.

7 dakikalık 98 laboratuvar maçı (tohum 1–98) ile kalibrasyon;
99–196 tohumları bağımsız doğrulama, 34 gerçek kariyer fikstürü
(0–33, tohum 301 + fikstür × 43) ek doğrulama. Yalnız eğitim
maçları ile katsayılar belirlendi; grup bazında beş parçalı çapraz
doğrulama uygulandı. Yeni model:

- Eski xG'nin log-odds değerine en az 0,20 pozitif ağırlık
  (açı, vücut ve kaleci etkilerinin tamamen kaybolmaması için).
- Mesafe, blok ve baskı için negatif katsayılar.
- Lojistik olasılık, mevcut minimum/maksimum sınırlarına oturtulur.

Katsayılar `match-sim.json` içinde `openPlayReporting` altında.
Eski karar puanı (0,35.1) farklı bir amaç taşır; yeni değer karar
ve fizik hesabına geri beslenmez. Kaleci daha açık konumda
veya kale açısı daha genişken aynı mesafede xG artışı korunur.
Bu bir gerçek dünya futbol veri kümesi kalibrasyonu değil;
FootSteps maç motorunun ürettiği sonuçlarla ölçüm uyumudur.

| Örneklem | Açık oyun şutu | Gol | Eski xG | Yeni xG | Eski/yeni Brier |
| --- | ---: | ---: | ---: | ---: | ---: |
| 98 eğitim maçı | 641 | 87 | 53,58 | 87,00 | 0,11186 / 0,10500 |
| 98 bağımsız lab | 632 | 97 | 55,89 | 88,71 | 0,12612 / 0,11636 |
| 34 kariyer | 257 | 30 | 22,93 | 34,99 | 0,10254 / 0,09835 |

Brier skoru şut başına olasılık hatasının karesi ortalamasıdır;
düşük olması daha iyidir. Bağımsız örneklerde hata azaldı.
Kariyer örneğinde toplam tahmin biraz yüksek; bunu yeni
maçlarda izlemek gerekir, tek örneğe aşırı uydurma yapılmadı.

## Entegrasyon

Açık oyun, penaltı ve doğrudan frikik yolunu ayıran ortak raporlama
girişi manuel ve otomatik şutları kapsar. Olaydaki isteğe bağlı
`evaluationXg` eski karar puanını korur; eski kayıtlar ve oyuncu
puanları değişmez. Penaltı değişikliğiyle çakışmayı önlemek için
bu aday #87 üzerine ayrı geliştirme dalı olarak hazırlanmıştır.
Eski motor kurulmaz; mevcut referans senaryoları değişmez.

Özel vuruş örneklemi azdır: 1.530 açık oyun şutunda 12 havadan
temas ve 7 aşırtma var. Bu türlere ayrı katsayı uydurulmadı;
normal şutlarla ortak pre-shot kalite değerlendirmesi uygulanır,
vuruşun türü/fiziği değiştirilmez. Manuel nişan eğrisi de bu
raporlama değişikliğinin kapsamı dışındadır.

230 eşleştirilmiş maçın tamamında normalleştirilmiş motor durumunun
ve oyuncu puanlarının SHA-256 imzası birebir eşitti. Yalnız xG
istatistiği ve isteğe bağlı eski değerlendirme alanı normalleştirildi.
Toplam 1.530 açık oyun şutunda 214 gol ve 132,40 → 210,70 xG;
şut ve gol sayıları değişmedi. #87 ile birleşik adayda ayrıca 18
laboratuvar (99–116) ve 12 kariyer (0–11) maçında aynı tam durum
ve puan imzaları doğrulandı; penaltılar 0,75 xG olarak kaldı.
Birleşik 52 hedefli test, lint ve derleme başarılı.

Genel test (Node 22.24.0): ilk aday 1.375 başarılı ve iki atlama,
birleşik aday 1.388 başarılı ve bir atlama (telefon kayıt örneği yok);
iki çalıştırmada sıfır işlevsel hata. İki yerel 2 saniye
performans sınırı birleşik adayda ve aynı #87 bazında da aşıldı.
Şut/kaleci medyanı #87 2.549,9 ms, birleşik 2.872,3 ms; kariyer
yükü #87 3.363,7 / 2.976,5 / 2.257,4 ms, birleşik
3.181,0 / 2.511,6 / 2.311,4 ms. Eşikler değiştirilmedi;
GitHub tam doğrulaması gerekir.
