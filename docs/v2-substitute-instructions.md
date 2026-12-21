# V2 yedek oyuncu talimatları (V1 eşitliği, madde 6)

Temel 0.30.0 (f28a6a8). Kariyerde yedek oyuncuya önceden verilmiş talimat mevcut etiket/rol çözümleyicisinden geçirilir; uygun aktif talimat komuttaki oyuncu ile ilk yasal futbol duruşuna taşınır. Yeni oyuncu kendi talimatını alır; çıkan oyuncudan talimat kopyalanmaz. Talimatsız komut önceki biçimi ve dengeli davranışı korur. Aktif oyuncunun talimat alanı zaten vardır; bekleyen komutun oyuncu verisinde isteğe bağlı taşınır. Eski kayıtlar ve V1 dosyaları değiştirilmedi. Ortak hareket ve taktik mekanizması kullanılır; manuel hareket önceliği değiştirilmedi.

## Doğrulama

- Önceki kodda yeni ilk on testin dokuzu başarısızdı. Son 12 yeni test ve mevcut taktik/değişiklik/diziliş testlerinden toplam 42 hedefli test başarılı. İç saha/deplasman, iki yön, 2D Menajer, 3D Menajer ve Oyuncu; gerçek ekran değişikliği, saha hedefleri, bekleyen komutun kayıt/yüklemesi, sakatlık, geçersiz talimat, farklı mevki ve maç içi yeni talimat doğrulandı.
- Node 22: 1.052 hızlı test başarılı, mevcut gerçek telefon kaydı fikstürü yokluğu nedeniyle bir atlama. Lint ve build başarılı. Performans paketinde 4/5 başarılı; şut/kaleci süre sınırında ilk koşu 2369,8 ms, ayrı paket 2656,6 ms, dokunulmamış temel de 2091,6 ms ile 2000 ms eşiğini aştı. Tek testin son ayrı koşusu 1915,9 / 1513,5 / 1416,9 ms ile geçti. Eşikler değiştirilmedi. Gerçek kariyer arşivi salt 73 ile tick 1125'te üretildi. Fiziksel iPhone Safari denenmedi.
- Aynı 12 kadro/seed, iki talimat koşulu, 24 eşleştirilmiş 7 dakikalık maç (48 motor koşusu). Gerçek kariyer değişiklik komutu santra duruşunda Yasin'i (14) sağ kanada (9) aldı; sakatlıkta mevcut yedekler aynı politika ile kullanıldı. Dengeli komutta 12/12 skor, olaylar, oyuncu/top durumu, istatistik ve RNG özdeş. Geniş oyna talimatında önceki motor 12/12 dengeli davranıyordu, aday 12/12 wide aldı. [Ham ölçümler](measurements/v2-substitute-instructions.json).

| Senaryo | 0.30.0 | Aday |
|---|---:|---:|
| Dengeli: gol / şut / pas | 20 / 128 / 766 | 20 / 128 / 766 |
| Geniş oyna: gol / şut / pas | 20 / 128 / 766 | 20 / 118 / 779 |

Sonuç küçük örnekle sınırlıdır; talimat verildiğinde doğal davranış değişikliği beklenir. Birleşik adayda genel denge yeniden ölçülmelidir.
