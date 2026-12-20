# FootSteps buton tasarım sistemi
## Standart ölçek
Boyutlar CSS pikselidir; sabit yükseklik değil minimum yüksekliktir, uzun etiketlerde satır genişleyebilir. Renk ve durum sınıfları (`secondary`, `ghost`, `warn`, `goldbtn`) boyuttan bağımsızdır.

| Boyut | Min. yükseklik | Yazı | Dikey/yatay padding | Kullanım |
|---|---:|---:|---:|---|
| SM | 36 | 13 | 6 / 10 | Varsayılan kariyer listesi, filtre, Gündem, profil, ikincil kararlar |
| MD | 44 | 14 | 8 / 12 | İlerleme (Günü Tamamla, Maça Başlat/Geç, Maç Önü), üst/alt navigasyon ve maç ana kontrolleri |
| LG | 48 | 15 | 10 / 16 | Bir ekranda vurgulu ana eylem gerektiğinde |
| XL | 56 | 16 | 12 / 20 | Açılış veya tek bir büyük çağrı gerektiğinde; kullanılmadığı yerde eklenmez |

```html
<button class="secondary" data-size="sm">Profil</button>
<button data-size="md">Oyuncuyla görüş</button>
<button data-size="lg">Devam</button>
<button data-size="xl">Yeni kariyer</button>
```

`src/ui/button-sizes.css` tek ölçü kaynağıdır. Tema renkleri `color.css`'te tutulur. Aynı işlev grubunda eşit ölçü kullanılır. Başlık ve navigasyon gibi kritik dokunma alanlarında MD'nin 44 px hedefi korunur. Kariyer ekranlarında SM varsayılandır; giriş/maç ve navigasyon MD kalır. Eski şablonlar boyutu bağlamdan alır; açık `data-size` tercihi bağlamın önüne geçer.

## Mevcut boyut envanteri / eşleştirme
Depodaki kariyer, maç, laboratuvar ve Santra/Derbi CSS girişleri incelendi. Önceki kuralların piksel değerleri gerçek cihaz ölçümü değil CSS değerleridir; padding ve satır sarılması gerçek yüksekliği artırabilir.

| Grup | Önceki yükseklik / yazı | Yeni yaklaşım |
|---|---|---|
| Genel menü ve kart aksiyonları | otomatik; 14 px metin, 12/14 px padding | Kariyerde SM, giriş menüsünde MD ve ortak token'lar |
| Akademi adayları, transfer oyuncu satırları | 44 px; 14 px | SM, aynı satırda eşit yükseklik |
| Kadro kartı, filtre / sıralama, taktik / diziliş, karar kutusu | 44 px; bağlama göre 12–14 px | SM, ilerleme eylemleri MD; dar gruplar metni sarabilir |
| Gelen kutusu, Gündem, geri ve ayarlar ikonları | 44 px (eski ikon kuralı 42) | Kart eylemleri SM, üst menü ikonları MD ve kare |
| Alt navigasyon | çerçeve yatay 48 / dikey 68 px, etiket 10–12 px | Sabit navigasyon yuvaları; dokunma hedefi MD |
| Formation saha oyuncu işareti | min. genişlik 52–58 px, yazı 10 px | Saha sunum geometrisi, normal buton değildir |
| Maç ana duraklat/başlat, hız ve 2D/3D | 44 px, 14–16 px | MD yükseklik token'ı; mevcut saha HUD metni/padding korunur |
| Maç sekmeleri ve devre aksiyonları | 30/32/44 px, 10–14 px | Özel segment/HUD token'ları |
| Otomatik tekrar, atla, maç girişi | 44 px, tekrar açıları 38 px | MD / HUD kamera token'ı |
| 3D maç araçları, kamera, ses | 36/40/44 px, 11–14 px | SM / HUD araç token'ları; geometri aynı |
| Maç duraklatma seçenekleri | 42 px, dar yatay 34 px | HUD ikon / duraklatma token'ları |
| Frikik şut tipi | 38 px, 11–12 px | HUD kamera token'ı |
| Laboratuvar kontrolleri | 38 px, 10–11 px | Aynı HUD token'ı |
| Santra/Derbi araçları | 32/38/42 px, 15–17 px | Aynı HUD token'ları |
| Joystick, analog, yön kontrollü saha butonları | ekran ve `--size` ile ölçeklenir | İstisna; normal dört boyuta zorlanmaz, işlev ve dokunma geometrisi korunur |

Özel HUD ölçüleri dört standart boyutun dışında tutulur ve yeni normal butonlar için önerilmez. Eski CSS'in rol bazlı font/padding ayarları saha sunumunu bozmayacak şekilde korunur. Standart boyutları değiştirmek için tek dosyadaki token'ları güncelle; yerel sabit boyut ekleme.

Duraklatma maç merkezinde ana dönüş eylemi MD, ikincil menü ve maç ayarı eylemleri SM'dir. İstatistik özeti maçın gerçek skor, şut, isabetli şut ve topa sahip olma verilerini kullanır. Ayrıntılı istatistik ve taktik ekranları mevcut maç sekmelerine gider; ayarlar kamera, ses ve hız kontrollerini yeniden kullanır.

Maç merkezindeki istatistiklerin tamamı kendi kaydırılabilir alanında gösterilir. Skor, kulüp kimlikleri ve alt detay düğmesi alanın dışında sabittir. Açık cam modal, sayfanın arka planındaki kaydırmayı geçici olarak kilitler.
