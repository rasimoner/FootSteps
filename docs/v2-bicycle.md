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
