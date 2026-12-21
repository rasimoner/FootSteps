# V2 rakip teknik direktör davranışı

Temel: FootSteps 0.30.0, `f28a6a8`. V1 kaynakları ve kayıt referansları korunur.
Yeni kariyer karşılaşmasında kulübün mevcut taktik karakteri simülasyona aktarılır;
rakibin takımına ait baskı ve risk ayarı gerçek maç skoruna ve maç saatine göre
değişir. Menajer ve Oyuncu modu aynı motor komutunu kullanır. Kullanıcı
talimatlarına, oyuncu özelliklerine, fizik ve kontrol koduna dokunulmaz.

## Doğrulama

16 hedefli test: altı karakter, 55/70/72 dakika eşikleri, yeniden eşitlik,
iç saha/deplasman, Menajer/Oyuncu, değişmeyen kullanıcı taktikleri, gereksiz
tekrar komutu oluşmaması ve checkpoint kaydı/göçü.

12 gerçek kariyer kadrosu (fikstürler 0, 2, 5, 11, 13, 15, 1, 7, 9, 19, 12, 32);
her biri için aynı tohum, yedi dakika ve kondisyon açık. Karşılaştırma,
rakip teknik direktör politikası olmadan ve politikayla tam maçtır.
Bu küçük örnek geniş kapsamlı denge kalibrasyonu değildir.

| Maç başına | Önce | Sonra |
| --- | ---: | ---: |
| Gol | 1,50 | 1,50 |
| Şut | 9,67 | 10,08 |
| Pas | 64,67 | 64,25 |
| Müdahale | 25,67 | 26,00 |
| Faul | 5,33 | 5,58 |
| Rakip taktik değişikliği | 0 | 1,58 |

12 maçta bizim gollerimiz 6 → 5, rakip golleri 12 → 13; 0-0 sonuçları 2 → 3.
Takım karakteri/skor tepkisi değiştiği için tekil maç sonuçlarının değişmesi
beklenir. Fiziksel iPhone Safari testi yapılmamıştır.

Kayıt biçimi 14 yalnız yeni aktif rakip kimliğini ekler; geçmiş V1 altın
kayıtlarını yeniden yazmak yerine mevcut biçim normalizasyonuna 14 dahil
edilir. Böylece eski maçlar aynı skor, olay ve kariyer hash'leriyle sınanır.
