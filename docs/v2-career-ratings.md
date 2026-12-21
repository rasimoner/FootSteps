# V2 kariyer: çalım ve net pozisyon puanı

- **Gerçekten geçilen rakip:** Motor başarılı `beat` olayı üretirse oyuncuya **+0,035**. Sadece çalım düğmesine basmak, bir özel hareketin animasyonunun oynaması veya başarısız deneme puan kazandırmaz.
- **Net fırsat (xG ≥ 0,18):** Şut sürerken yalnızca şut sayısı artar. Dışarı çıkan veya direkten/savunmadan dönüp sonuçsuz kalan net fırsat **−0,11** getirir; eskisi gibi sırf şut çekildi diye artı puan verilmez. İstatistik ekranının mevcut büyük şans eşiği ve istatistik sayımı değiştirilmedi.
- **Gol ve kaleci kurtarışı:** Golün ve isabetli kurtarılan şutun mevcut puanları korunur. Direk, rakip veya kaleci teması sonrasında aynı şut gol olursa kaçan fırsat cezası yazılmaz. Sonucu belirsiz bir şutu son düdük veya başka duruş tek başına kaçan fırsata çevirmez.

Bunlar doğal saatli V2 kariyer olaylarından hesaplanır. Topa, şut seçimine, kontrol moduna veya maç fiziğine yazılmaz. Olaylar ekranda görülen ana kadar okunur. Kayıt biçimi değişmedi; yükleme veya yenileme aynı puanı yeniden hesaplar, tekrar eklemez. V1 ve referans maçlar eski hesabı kullanmaya devam eder.

## Doğrulama

Gerçek motor olaylarıyla iki takım, iki kontrol modu, çalım tekrarı ve gerçek aut şutu; ayrıca kaleci kurtarışı, direkten/savunmadan sekip gol, son düdükte yarım kalan şut ve kaydı tekrar açma denendi. Şut sonuçlanmadan önceki görüntü karesi gelecekteki sonuçtan puan almıyor.

57e3188 ile iki başlangıç grubunda 68 eşleştirilmiş yedi dakikalık kariyer maçı çalıştırıldı. Maç olay dizileri 68'inde de birebir aynı kaldı: 105 gol, 630 şut, 3572 tamamlanan pas ve 435 faul. Adayın puan hesabına 533 gerçek rakip geçişi, 6 kaçan net fırsat, 45 kurtarılan net şut ve 49 gole dönüşen net fırsat girdi. Kalan yüksek xG girişimleri için belirsiz sonuçtan eksi puan çıkarılmadı.
