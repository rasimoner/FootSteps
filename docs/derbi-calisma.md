# Derbi çalışma notu · 13 Aralık 2026

Yerel dal `feat/santra-manual-control-pilot`, temel `7a19688`. Uzak işlem ve yayın yok. Önceki özel pilot korunuyor. Bu tur manuel devam talebiyle sürdürüldü.

1. Motor ve kumanda. Node 22 ile pilotun 6, derbinin 13 testi geçti. Çapraz sürüşte tekrar temas iznini elle sürüşte üç adıma kadar kısalttım. Her iki modda devre, maç sonu, taktik ayrımı, pas sırasında geçiş, kaleci, altı duran top senaryosu ve santra çalışıyor. Açık işler doğrudan oynanan ekranda denetimler, tam saha ve tekrar, lint, tarayıcı ve paket. Sonraki giriş `src/core/presentation/santra/match.js`.
2. Tam saha ve hareketler. Gol tekrarının maç durumunu koruduğu test geçti. Santra kamerası, iki kale, gerçek hareket iskeleti, ekran, menü ve dokunmatik giriş bağlandı. İlk çevrimdışı Chromium 158 denemesinde iki yön, taktik, mod ve hareketli pas geçti. Sonraki iş verkaç seçimi, dört lint bulgusu ve son paketin tam maç denemesi.
3. Sıfırdan santra, verkaç, kaleci dağıtımı, dört çalım, pas kesilmesi, temas öncesi şut yönü ve duran topta geçiş testleri geçti. İlk hızlı tur 650 + 5 geçti, gerçek telefon kaydı olmadığı için 1 atlandı. Standart derleme geçti. Chromium 158 çevrimdışı hızlandırılmış görüntü zamanıyla Menajer modunda 4230 fizik adımını tamamladı. 90.00, 2–1, gol tekrarı, tekrar çıkışı ve yeni maç başarılı. Sırada son dokunmatik ölçümü, kariyer 3D ve son doğrulama var.
4. Son uygulama. Endirekt frikikte hatalı şut seçeneği kapatıldı, taçta elde yükselme doğrulandı. Bekleyen santrada gereksiz WebGL çizimi kaldırıldı. Node 22.24.0 ile 28/28 odaklı, lint ve standart derleme geçti. Kariyer 3D denetiminde gol dönüşü ekran görüntüsü alınırken 30 saniye aşıldı. Kaydedilen hata durumu 22 oyuncu, 38. fizik adımı ve duraklatılmış maçı gösteriyor. Sırada son paketin dokunmatik denemesi ve kariyer 3D komutunun tek başına çalışması var.
5. Son paket. Node 22.24.0 ile `npm run test:fast` 654 + 5 geçti. Dışarıdan alınmış telefon kaydı gerektiren 1 test atlandı. `npm run build`, `npm run lint` ve `node tools/build-santra.mjs --derby ../ManagerStory-Santra26.html` geçti. `node tests/smoke/santra-derby.mjs ../ManagerStory-Santra26.html` çevrimdışı iki parmak, kaydırmalı şut, mod, taktik, ekran yönleri ve boş yerel depolama kontrollerinden geçti. Gerçek iPhone Safari denenmedi. Maçın otomatik oynatımında Node 1–1 ve Chromium 2–1 ile bitti. Çizim katmanı olmadan aynı pakette de bu ortam farkı var. Her ikisi 4230 adımda sona erdi.

## Hareketli pas

844 × 390 dokunmatik Chromium 158 ve yazılımsal WebGL ile üç ayrı santra sonrasında topu alan orta saha sürerken PAS kullanıldı. Bu ölçümlerde hızlandırma yok. Tuşun sarı olduğu ilk kare kontrol edildi. Event Timing ile dokunmadan sonraki sunum, motor olayıyla pasın bırakılması ve ilk pas sonrası WebGL çizim çağrısının bitişi ayrı gözlendi. Son sütun cihaz panelindeki görüntü zamanını ölçmez.

| Deneme | İlk sunum | Tuşu bırakmadan motor olayına | Dokunmadan pas sonrası çizime |
| --- | --- | --- | --- |
| 1 | 232 ms | 144 ms | 462 ms |
| 2 | 352 ms | 142 ms | 446 ms |
| 3 | 72 ms | 124 ms | 384 ms |

Üçünde de dokunma ile motor pası arasındaki fark üç fizik adımıydı. Motor hızını değiştirmedim. Güç için basılı tutma, topun tekrar ayağa gelmesi ve cihazın çizim süresi ayrı maliyetler. Duran topta komut beklerken aynı saha tekrar tekrar çizilmiyor.
## Teslim durumu

Tek başına çalıştırılan `npm run smoke:sim-3d` aynı test ve aynı zaman sınırıyla geçti. Gol sonrasında oyuna dönüş, devre, maç sonu, tekrar yükleme ve WebGL kaybında aynı maçın 2D görünümüne geçiş doğrulandı. Referans kayıtları ve sürüm değişmedi. Tek dosya `ManagerStory-Santra26.html` hazır. Harici Safari adresi için özel dağıtım gerektiğinden yayın yapılmadı. Bu turun otomatik denetimleri tamamlandı. Sonraki adım kullanıcının gerçek iPhone geri bildirimini almak. Yeniden başlatılacak yarım iş yok.
