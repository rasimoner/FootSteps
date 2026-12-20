# V1 emekliliği öncesi V2 taktik eşitliği

V1'in dosyalarını ve tarihî testlerini kaldırmadan önce Menajer ekranından verilen kararların
V2'nin gerçek maç durumuna, oyuncu hedeflerine ve futbol kararlarına ulaştığını kanıtlamak gerekir.
V1'deki davranış bu kapsamda referanstır; onaylanmış V2 Oyuncu kontrolü, fizik ve sunum korunur.

## Başlangıç incelemesi (21 Aralık)

| Özellik | V2 bağlantısı | Durum |
|---|---|---|
| Maç öncesi pres, mentalite, tempo, savunma hattı, pas stili, genişlik | Kariyer planı → maç → V2 takım taktikleri | Kontrollü test geçti |
| Maç öncesi kadro ve özel pozisyon | Oyuncu kimliği ve özel koordinat → V2 diziliş çapası | Kontrollü test geçti |
| Takım talimatları: alanı daralt, topu dolaştır, hızlı geçiş | Genişlik, tempo, pas stili | Bağlı; etkileri ayrıca ölçülecek |
| Maç içi taktik, rakip takımın korunması | Takım komutu | Bağlı; pres ve diğer seçenekler doğrulandı |
| Hücum yaklaşımı (Kanatlar, Merkez, Kontra) | Önce sadece kariyer/maç kaydı | V2 genişlik, pas kanalı ve geçişe bağlandı; iki mod ve ev/deplasman hareket testi geçti |
| Hızlı menajer kararı: Cesur, Temkinli, Pres | Önce yalnız M alanları | Ortak taktik komutuna bağlandı; regresyon testi geçti |
| Oyuncu değişikliği | V2 duruşta uygulama | Var; mevcut sakatlık/normal değişiklik testleri korunacak |
| Bireysel talimat: topu sakla, daha fazla şut, kısa/uzun kaleci dağıtımı | V2 eylem puanı ve dağıtım mesafesi | Var |
| 12 bireysel talimat (koşu, ceza sahası, pres, yaratıcı, riskli pas, serbest, geniş, içe kat, bindirme, geride kal, öne çık, süpürücü) | Olay günlüğü ve oyuncu talimatı | Yeni hedef/karar etkileri eklendi; dört yönde/mode testleri ve odaklı kontroller geçti |
| Kenardan sesleniş ve devre arası konuşması | Kariyer moral değişimi; V2 olayında effective=false | Kariyer moral farkına bağlı 10 maç dakikalık AI tepki etkisi eklendi; kayıt ve süre sonu testi geçti |
| Maç içi diziliş değişikliği | V2 takım komutu yeni çapaları destekler | Maç öncesi özel koordinatlar doğrulandı; doğrudan maç içi diziliş seçici ayrı UI konusu |

## Kabul

- Her değişiklik aynı pozisyondan, aynı tohumla karşılaştırılmalı. Sadece ekranda seçili etiket yeterli değil.
- Takımın taktiği rakibe geçmemeli; duraklama sırasında saat ve skor değişmemeli.
- Maç öncesi seçim, maç içi değişim, devre arası ve kaydet/aç akışı test edilmeli.
- Oyuncu modunda manuel kontrolü ele geçiren futbolcunun hareketi taktik AI tarafından zorlanmamalı;
  diğer oyuncular aynı takımı ve taktikleri kullanmaya devam etmeli.
- V1 fiziksel silme adımı bu tablodaki eksikler tamamlanmadan birleştirilmemeli.
- Varsayılan Dengeli yaklaşımın davranışı ve V2'nin mevcut oynanışı değişmemeli; yeni talimatların etkisi
  ayrıca dengelenmeli. iPhone için hazır pozisyonlu özel önizleme sunulmalı.

Maç öncesi eski Türkçe etiketler (`Ceza sahasında kal`, `Merkeze yaklaş ve oyunu kur`, `Daha ileri çık`, `Pozisyonunu kor`) daha önce Dengeli'ye düşebiliyordu; V2 komutuna açık eşleme sağlandı. Hızlı kararların ortak taktik komutundan geçmesi skor, saat, top ve seçili kontrol durumunu korur. V1'in çizici silme adımı ayrı bekletilir.

## V1 topsuz yerleşim incelemesi

V7.6.0 raporu: takım bloğu topa göre kaydırılmış, kısaltılmış; ortalama pas 31,4 → 24,9 m, takım derinliği 56 → 51 m. V1 ayrıca oyuncu mevki çapası etrafında kişisel sınır, rakibin boş koridorlarını arama ve ofsayt çizgisinde bekleme hedefi uygular. V2'nin ortak dinamik zarfı, pas destekleri, baskı/örtme/markaj ve ivmeli fizik daha gelişmiş; kişisel sabit kafes yerine bu hareketli zarf korunur.

Kontrollü sahne: rakip çizgisi yaklaşık 10,1 m iken eski V2 derin koşu hedefi 21 m; Menajer ve Oyuncu'da aynı. Yeni ortak V2 kariyer planında rakip ikinci-son oyuncusu/top çizgisi fiziksel ofsayt kararında kullanılan hesapla aynı; yüksek pozisyon alma özelliği çizgiye kadar bekler, düşük özellik küçük zamanlama hatası yapabilir. Pas bırakıldıktan sonra gerçek kovalama devam eder. Derin koşu için yakın üç koridor taranır, rakipten açık alan ve mevki sapması birlikte değerlendirilir. Manüel oyuncunun yönlendirmesi değişmez. Altı hedef/hareket testi geçti; denge ve performans ayrıca doğrulanacak.

Arşiv görsel referansı: 6 Ekim tarihli ManagerStory Oyuncu denemesi (koşu, top sürme, pas; motor bağımsız) ve Yeni Oyuncu Modeli Önizleme. Eski sayfa açıldı, bulut tarayıcı 3D gösteremedi; başarılı hareketlerin görsel doğrulaması donanım destekli tarayıcıda ayrıca yapılmalı.

## Sonraki inceleme: sunum ve ortak görünüm

- 2D ve 3D aynı V2 maç nesnesini okur; görünüm değiştirildiğinde top, saat, skor, seçili taktik ve
  çekirdek değişmez. 2D'de manuel oyuncu kontrolü kapatılır. Uçtan uca motor testi eklendi.
- Mevcut Maç Laboratuvarı (`/FootSteps/lab.html`) hız okları, mevkilerin çapaları ve takım bloklarını
  görünür kılar. 90 dakikalık referans profili kariyerin doğal saat/iş yükü kurallarını otomatik açmaz.
  Bu yüzden tek başına V1/V2 eşitlik kanıtı değildir; aynı tohum ve başlangıç şartlarıyla ölçüm aracıdır.
- Akrep ve röveşata koreografileri `newview/beats` içinde korunur. Eski maç yönetmeni bu hareketleri
  üretebiliyor; V2'nin canlı olay akışında fiziksel karşılıkları ayrıca incelenecek.
- V2 kaynakları doğrudan eski koreografileri kullandığı için `newview` klasörünün tamamını V1 sayarak
  silmek hatalıdır. Öncelik gerçek animasyon/fizik eşitliği; ardından yalnız kullanılmayan V1 girişlerini kaldırmak.
- Eski yıldız hareketleri kataloğunda ayrıca Flair bacak arası, Gökkuşağı, Sektirip geçme ve Bergkamp dönüşü
  bulunur. Yeni motorun zemin/hava beceri sözlüğü ile hareket bazında karşılaştırılmalıdır; yalnız arşiv
  sahnesinin varlığı gerçek maçta çalıştığının kanıtı değildir. Bu adaylar gerçek top-temas kuralı ve
  kullanıcı kontrolüyle ayrı doğrulanır; kararı olmayan eski görsel animasyon motora dayatılmaz.
