# V2 kariyer: penaltı, avantaj ve özel hareket anlatımı

- **Penaltı** satırı, gerçek penaltı kararıyla (`restartPosition: penalty`) doğru ev sahibi/deplasman tarafına bir ekler. Vuruş, gol ya da kurtarış ikinci bir penaltı sayılmaz. Ceza alanında faul yapılıp avantaj oynatılması da tek başına penaltı değildir.
- Avantaj oynatıldığında ve hakem ilk faule döndüğünde ayrı anlatım satırları görünür. Penaltı açıklaması, faulün `penaltyPending` ipucundan değil, verilen kararın olayından gelir.
- Gökkuşağı, Top sektirme, Flair bacak arası ve Bergkamp dönüşü gibi hareketler kendi adlarıyla görünür. Bilinen pas/şut stilleri maç anlatımında adlandırılır. Altyazı mevcut hareket olayından okunur; animasyon, gol ve tekrar önceliği değiştirilmez.

Penaltı sayısı maç motorunun mevcut olaylarından yeniden hesaplanır ve ikinci bir kayıt alanına yazılmaz. Maçın duraklatma paneli ile tam istatistik ekranı aynı sayımı kullanır. Menajer ve Oyuncu modu aynı kaynağı okur. V1 ve tarihî referans maçların sayımı ve anlatımı korunur.

## Doğrulama

Ev/deplasman ve Menajer/Oyuncu örneklerinde ceza alanı faulü, oynanan avantaj, geri çağrılan avantaj, penaltı vuruşu ve yeniden yükleme gerçek motor olaylarıyla denendi. Tam istatistik ve maç ayrıntıları, mobil Chromium'da yatay/dikey görünümde gerçek penaltı sayısı ve avantaj satırlarıyla doğrulandı. 3D duraklatma panelinde tüm 19 satırın kaydırılabildiği ve sahaya dönüş kontrolleri de geçti. Fiziksel iPhone Safari denenmedi.

68 eşleştirilmiş yedi dakikalık kariyer maçında 57 penaltı kararı, 52 penaltı vuruşu, 159 oynanan avantaj ve 88 geri çağrılan avantaj olayı vardı. Oyun motorunun olay dizileri 57e3188 ile 68 maçın tamamında birebir aynı kaldı (105 gol, 630 şut, 3572 tamamlanan pas, 435 faul). Bu iş penaltı sıklığını değiştirmedi; yalnızca mevcut kararları görünür kıldı.
