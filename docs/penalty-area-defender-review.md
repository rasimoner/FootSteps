# Ceza sahasında otonom savunma kararı — 0.35.0 tabanı

Kapsam: yalnız güncel kariyer kurallarında, kendi ceza alanında rakibin
arkasındaki AI savunmacısının topa müdahale kararı. Topa rakibin bacağından önce
erişim payı yoksa mevcut jokey/pres hedefini sürdürür. Ön/yan temiz müdahaleler,
oyuncunun elle verdiği ayakta ve kayma hamleleri, fiziksel temas, hakem kararı,
penaltı vuruşu ve xG hesabı değişmez. Tarihî referans modu değişmez.

## Eşleştirilmiş ölçümler

Aynı güncel kariyer motoru, 7 dk, laboratuvar tohumları 1–49 ve bağımsız 50–98;
kariyer ilk 34 fikstürü, `seed = 301 + fixture * 43`. Her sürümde aynı başlangıç
kadroları ve ayarlar. İlk yalnız süpürülen temas çizgisini denetleyen aday
istenen düşüşü sağlamadı (35 → 36 penaltı); tutulmadı. Son aday aşağıdadır.

| Ölçüm | Lab 1–49 | Lab 50–98 | Kariyer 34 |
|---|---:|---:|---:|
| Penaltı şutu | 35 → 30 | 38 → 20 | 37 → 22 |
| Ceza sahası arkadan faul | 36 → 27 | 42 → 22 | 32 → 15 |
| Ceza sahası tüm faul | 49 → 38 | 49 → 30 | 41 → 24 |
| Temiz top kazanma (tackle won) | 195 → 205 | 201 → 207 | 99 → 114 |
| Şut | 398 → 385 | 394 → 376 | 321 → 276 |
| Gol | 72 → 68 | 78 → 67 | 55 → 42 |
| Pas | 3100 → 3134 | 3147 → 3200 | 2260 → 2281 |
| Tamamlanan pas | 2526 → 2539 | 2524 → 2571 | 1842 → 1865 |
| Sarı kart | 50 → 54 | 46 → 35 | 19 → 20 |
| Kırmızı kart | 0 → 1 | 2 → 1 | 3 → 1 |

Penaltı sayısı iki bağımsız laboratuvar grubunda toplam 73 → 50 (%31,5 azalma),
gerçek kariyer fikstürlerinde 37 → 22 (%40,5 azalma). Daha az penaltı toplam gol
ve şut sayısını da düşürüyor; bu örnekte şut/maç farkını takip etmek gerekir.
Penaltı başarısı veya hakem kararlarına müdahale edilmedi, belirli bir skor
hedeflenmedi. Çalışma fiziksel iPhone testi değildir.

Doğrulama: iki yönlü 16 kontrollü regresyon senaryosunda eski karar iki yönde
hatalı, yeni durumda 16/16 geçiyor; manuel arkadan hamlenin ayakta veya kayarak
başlaması ve oyuncuya önce temas halinde penaltı adayı olması korunuyor.
76 ilgili test, lint ve derleme geçti. Geniş testler ayrıca değerlendirilir.

Geniş işlevsel paket: 1.378 başarılı, iki mevcut atlama, sıfır hata (0.35.0
üzerindeki aday). 0.35.1 ile birleştirilmiş yerel dalda izole Node 22.24.0
performans karşılaştırması 3/5 başarılıdır; aynı iki 2 saniyelik süre sınırı
hem değiştirilmemiş 0.35.1 hem adayda aşıldı. Şut/kaleci medyanı tabanda
3191,3 ms, adayda 2751,9 ms; kondisyon/yaralanma üç koşusu tabanda
3825,8 / 3021,0 / 2260,6 ms, adayda 2666,9 / 2733,3 / 2048,9 ms.
Eşikleri değiştirmedik. Bunlar yerel süre ölçümleridir; yayın öncesi tam
GitHub kontrolleri gereklidir.
