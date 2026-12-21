# V2 görsel inceleme — 21 Aralık 2026

Bir önceki birleşik QA adayında (f263365) CI 8/8 başarılıydı, ancak kullanıcı altı özel hareketten yalnız Higuita kurtarışını kabul etti ve yıldız arşivi sunumunu reddetti. Bu yüzden temas mesafesi tek başına görsel kabul kriteri değildir.

## Görsel hedefler

- Gökkuşağı: tabanla çekiş, topun arkadan kaldırılması, topuk ve belirgin devam pozu.
- Sektirme: iki temasın ayrı bir hareket olarak okunması ve aralarında denge/toparlanma.
- Flair bacak arası: ileri pas klibi yerine gerçek topuk vuruşu, destek ayağı ve gövde aldatması.
- Bergkamp: uygun gelen pasın okunması, ağırlık aktarımı ve ilk temas çevresinde dönüş; kuvvetli rakip yine topu kazanabilir.
- Röveşata: toplanma ve kalkış, makas şeklinde bacak değişimi, gerçek vuruş, yere destekli iniş ve kademeli kalkış.
- Higuita: daha önce beğenilen hareketin fiziği ve sunumu korunur.

## Doğrulama

Node 22 ile aynı kontrollü başlangıçlardan önceki birleşik aday ve bu görsel adayın 6 hareketi iki hücum yönünde karşılaştırıldı. 12/12 senaryoda kaydedilen fizik zamanı, top konumu/hızı/sahibi, oyuncu konumu/hızı/yönü ve gerçek olay/temas verileri birebir eşittir. Bu kontrollü sonuç normal maçta hareket görülme sıklığına ilişkin bir kanıt değildir.

Aynı kameradan gerçek WebGL2 oyuncu ve top geometrisi ardışık kareleri 20 fps olarak örneklendi. Kullanıcıya eski ve yeni hareketleri aynı testte karşılaştırma olanağı verilir. Gerçek iPhone Safari görsel kabulü halen gereklidir; 8/8 önceki CI başarısı kullanıcının görsel kabulünün yerine geçmez.

## Yıldız arşivi

Kariyerin normal arayüz kartından küçük bir 2D şema açıp ayrıca 3D düğmesine basmak, maç içindeki gerçek tekrar deneyimini vermiyordu. Arşiv kendi tam ekran maç tekrarında, gerçek kayıtlı karelerden yeniden çizilen 3D'yi ilk seçenek yapar; WebGL elverişsizse 2D'ye geçer. Kullanıcı geri dönene kadar kayıt açık kalır. Canlı maç tekrarının mevcut davranışı değişmez.

Bu dal sadece inceleme içindir; kullanıcının onayı olmadan ana dal, V1 kaynakları, sürüm veya canlı oyun değiştirilmez.
