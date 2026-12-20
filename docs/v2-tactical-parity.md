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
