# V2 röveşata adayı (R7)

Eski R7 raporlarındaki 0,934 m krampon–top boşluğu, geriye dönen modelin kökü ile V2'nin gerçek konumu arasındaki uyuşmazlıktan kaynaklanıyordu. Bu aday eski animasyonun kök hareketlerini taşımadı.

- İki modda aynı V2 fizik ve temas yolu kullanılır. Düşen ortanın gerçek uçuşu, hedef oyuncunun becerisi, kaleye ters yönü, mesafe, hız, savunmacı baskısı ve erişilebilir temas penceresi, kalkışın mümkün olup olmadığını belirler. Rakip araya girebilir. Joystick/komut ile yönetilen oyuncuya otomatik kalkış dayatılmaz.
- Gerçek temasta normal şut değerlendirmesi ve kesirli fizik zamanı kullanılır; başarılı sonuç veya gol garanti edilmez. Kafa, vole ve kalecinin normal yolları korunur.
- `bicyclePreparation` mevcut olay dizisine tahminî temas zamanı ve noktası ekler. Gerçek temas normal `aerialContact` ve `shot` olaylarıyla gelir; saklama şeması değişmedi. Karşılaşma kaydı gerçek simülasyon ve RNG ile devam eder.
- 3D hareket, kemik-yerel kalça dönüşü, makas, yükselen krampon, gerçek temas ve yere düşüp kalkma evrelerinden oluşur. Kökün yatay koordinatları ve fizik topu değiştirilmez. Gerçek temas anında iki yönde krampon–top merkezi uzaklığı 0,110 m, top yarıçapına eşittir.
- Ölçümler özel, gerçek motorla yürüyen ortadan elde edilmiştir; doğal maçlardaki sıklık için bir iddia değildir. Three.js sahnesinde iskelet matrisleri ve gerçek kariyer girişi doğrulandı; fiziksel Safari ve gerçek GPU/WebGL görüntüsü henüz doğrulanmadı.

Eski başarısız denemelerin tarihî raporları değiştirilmedi.

## Görsel inceleme sonrası ikinci aday

İlk özel önizlemede oyuncunun hareketi tamamlanmamış göründü. Bu sorun gerçek
Chromium/SwiftShader WebGL2 kaydının tüm karelerinde görüldü: oyuncu erkenden
yataylaşıyor, vuruş bacağı fazla bükülü kalıyor ve yerde düz bacaklı gövde
yükselerek ayağa dönüyordu. Sadece topa temas ölçüsü yeterli değildi.

Yeni yalnızca görsel profil, sırayla dizleri bükerek hazırlanma ve yere basma,
sol dizin önden yükselmesi, sağ ayağın sol ayağı geçip gerçek topa vurması,
vuruşun devamı, destekli ve dizleri bükülü iniş, gövdenin oturuşa doğru
kıvrılması ve yerdeki ayaklardan güç alarak kalkmayı gösterir. Topun gerçek
teması, motor durumu, kökün yatay koordinatları, gerçek şut ve toparlanma süresi
değişmedi. Diğer becerilerin/kaleci kurtarışlarının animasyonları değiştirilmedi.

Aynı gerçek kariyer uçuşunun 24 kare/saniye profilden WebGL2 karşılaştırması:
0,083 s'de pelvis 0,874 m ve iki burun 0,034 m; 0,250 s'de sol burun sağdan
0,842 m yukarıda; 0,375 s'de sağ vuruş diz açısı yaklaşık 85° yerine 123°.
0,833 s'de iki el 0,090 m, iki ayak 0,070 m, pelvis 0,316 m.
1,250 s'de ayaklar hâlâ yerdeyken baş 0,903 m'ye yükselmiştir.
Yeni kabul testleri gerçek kariyer kaydını iki yönde örnekler. Önceki görünüm
bu iki hareket testi için başarısız, yeni görünüm başarılı.
Gerçek WebGL2 temas kontrolü iki yönde 0,077 m en yakın ayak noktası,
üç boyutlu burun–top merkezi 0,110 m (top yarıçapına eşit).
Fiziksel iPhone Safari görünümü hâlâ kullanıcı doğrulaması gerektirir.

## Canlı kariyer entegrasyon düzeltmesi

Özel testte kayıttan açılan gerçek maç röveşata olayını doğru üretiyordu,
fakat canlı kamera oyuncuyu sıradan vuruşla gösteriyordu. Neden:
kariyer sunumu normal maç karelerine de `goalScene: true` işareti
ekleyerek eski gol sevinci yöneticisini devre dışı bırakıyordu. Röveşata
işareti ise bunun gerçek kutlama karesi olduğunu varsayarak tüm canlı
animasyonu atlıyordu.

Canlı kare ve gerçekten gösterilen kutlama artık ayrı işaretlenir.
Sıradan kariyer karesinde röveşata mevcut kalır, gerçek kutlama karesinde
bastırılır. Önceki gerçek kayıt açma testinde iki yön başarısızdı;
düzeltmeden sonra ikisi de gerçek kariyer döngüsünden olay ve kemik
konumunu doğrular. Vuruş ve fizik kuralları değiştirilmedi.

## Bacak anatomisi ve süreklilik incelemesi

Gerçek kariyer kaydı (aynı ortanın fiziksel yörüngesinde 0,15 sn önceki
nokta, iki yön, 60 Hz örnekleme) önceki adayda gözle görülen ters ayak
dönüşlerini doğruladı. Sol ayak bir karede 175,99°, sağ ayak 135,30°;
sağ diz ise 139,20° dönüyordu. Diz eksen dışı burulması 121,09° idi.
Genel ayak IK'si havadaki tüm ayakları dünya-yatay yönüne zorlayıp
dünya-ileri vektöründen diz bükme düzlemi türetiyordu. Takla sırasında
bu düzlem değişiyor ve bacak yapay biçimde buruluyordu.

Sadece röveşatada, oyuncunun anatomik sağ-sol eksenine bağlı iki kemik
çözümü kullanılır. Ayak bileği ve ayak ucunun oluşturduğu alt segment
doğrudan çözülür; ayak bileği ile diz aynı düzlemde ve anatomik açı
aralığında kalır. Vuruş ayağı pelvisin içinden doğrusal geçmek yerine
pelvis çevresindeki yayda önce toplanır sonra açılır; inişte de yere
doğru yay çizer. Kalçanın havadaki dengeleme hareketi kemik yerelinde
gerçekleşir, oyuncunun dünya kökü/topu değişmez.

Hareketin hazırlık, yükselip makasla vurma ve parça parça yükü paylaştıran
iniş evreleri için referans: Shan ve ark. (2015), *Bicycle kick in soccer:
is the virtuosity systematically entrainable?*, üç boyutlu hareket
yakalama çalışması, https://doi.org/10.1007/s11434-015-0777-0.
Bu çalışma animasyon için nitel referanstır; oyuna fizik sonucu
veya ölçülmemiş başarı kuralı taşınmadı.

Son gerçek kariyer kaydında iki yönde eşdeğer değerler:
- Diz ve bilek eksen dışı burulması sayısal hassasiyet sınırında (0,00°).
- 60 Hz'de sol/sağ ayak en fazla 10,54°/19,50° ve sağ diz 19,22° döner.
- Sağ diz bükülmesi 20,3–129,1°, sağ ayak bileği −29,7–27,9° aralığındadır.
- Krampon ucu–top merkezi 0,113 m (0,11 m top yarıçapı); gerçek şut
  ve fiziksel olay zamanı değişmez.
- Hareket boyunca kemik dönüşlerinin sürekliliği ve tam ağırlıklı
  evrelerdeki diz/bilek sınırları iki gerçek kayıt için regresyon
  testine alındı. Önceki kod bu iki testi geçemedi.

Higuita, diğer beceriler, top fiziği, şut dengesi, kamera ve maç kuralları
değiştirilmedi.
