# V2 takım taktikleri

## Karar ve hareket

- Düşük preste tek oyuncu topa yaklaşır. Normal pres, top kaybından sonraki kısa pencerede en fazla bir ek oyuncuya pas kanalı görevi verir. Yüksek pres bu pencereyi ve rakip yarı sahadaki yerleşik baskıyı kullanır ve iki ek oyuncuya kadar çıkar. Top rakibin kontrolünde olmalı. Kalecinin elindeki top ve ceza alanı savunması kapsama girmez.
- Destek, topa ikinci bir müdahale komutu değil, farklı bir pas kanalı hedefidir. Uygun oyuncu yoksa yeni görev açılmaz. Savunma hattı, elle yönlendirilen oyuncu, oyun dışı oyuncular ve “Pozisyonunu kor” talimatı olanlar ek pres görevi almaz.
- **Daral**, mevcut dar genişliğe ek olarak savunmada hatlar arasını kısaltır. Hücum şeklini veya mevcut ceza sahası savunması kuralını yeniden ölçeklemez.
- **Hızlı çık**, top kazanıldıktan sonraki geçişte ileri pas desteğini derinleştirir. **Sabırlı oyna**, oturmuş hücumda gerideki pas desteğini topa yaklaştırır. Tempo veya pas stili menüsünü tek başına değiştirmek bu faza özel davranışları üretmez. İki zıt talimat açıksa son etkinleştirilen geçerlidir.
- Motor bağlantısı 2D ve 3D Menajer ile 3D Oyuncu moduna ortaktır. Oyuncunun kontrolü, top fiziği, müdahale ve faul kuralları değişmedi. V1 ve tarihî referans maçları korunuyor.
- Yeni kayıt alanı yok. Başlangıç, canlı taktik değişikliği ve yükleme, kariyerin zaten kaydettiği takım talimatlarını motora aktarır.

## Doğrulama

57e3188 ile aynı başlangıç koşullarında 102 eşleştirilmiş yedi dakikalık kariyer maçı. Her satır 34 lig fikstürü; ikinci satırda kullanıcı yüksek pres ve Daral ile, fikstüre göre Hızlı çık/Sabırlı oyna talimatıyla oynuyor. İki sürümde aynı başlangıç talimatları kullanıldı.

| Grup | Goller | Golsüz maç | Şut | Tamamlanan pas | Faul | Yeni pres görevi görülen maç |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Normal kariyer, 161 | 47 → 60 | 9 → 8 | 307 → 329 | 1795 → 1814 | 222 → 211 | 33/34 |
| Yüksek pres ve talimatlar, 827 | 50 → 49 | 10 → 10 | 293 → 273 | 1804 → 1892 | 233 → 251 | 34/34 |
| Bağımsız normal kariyer, 1029 | 58 → 55 | 3 → 8 | 323 → 317 | 1777 → 1759 | 213 → 231 | 33/34 |
| Toplam | 155 → 164 | 22 → 26 | 923 → 919 | 5376 → 5465 | 668 → 693 | 100/102 |

İlk daha serbest ayar, 161 grubunda golü 47 → 70 artırdı. Son ayar normal presi top kaybı penceresiyle sınırlıyor, yüksek presin takım desteğini de yakın ve boşta oyuncularla kısıtlıyor. Normal kariyer grupları aynı yönde değişmedi; tablodan gol dengesinin değişmediği sonucu çıkarılamaz.

41 hedefli kontrolde iki takım ve iki kontrol modu, çıkış pası, savunma aralığı, kayıt ve manuel öncelik doğrulandı. Mobil Chromium'da taktik değişikliği ve yeniden yüklemede korunması, ayrıca kariyer kontrolleri geçti. Ayrı `smoke:career-control` koşusu ana dalda da adayda da son istatistik satırını “Kırmızı kart” bekliyor; son satır “İlerletici pas”. Bu iş istatistik arayüzünü veya testi değiştirmedi. Fiziksel iPhone Safari denenmedi.
