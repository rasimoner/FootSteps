# Responsive tasarım sistemi

FootSteps ekranları cihaz modeline veya fiziksel ekran inçlerine değil, tarayıcının kullanılabilir CSS piksel genişliğine göre düzenlenir. Temel kurallar küçük ekran için yazılır; genişlik arttıkça ek düzenler devreye girer. Sabit 844px gibi bir telefon genişliği kullanılmaz.

| Eşik | Başlangıç | Kullanım |
| --- | ---: | --- |
| Temel (XS) | 0 | Dar telefon, tek sütun, dokunmatik kullanım |
| SM | 540px | Geniş telefon / kompakt yatay düzen |
| MD | 740px | Geniş yatay düzen, birden fazla sütun |
| LG | 1024px | Geniş tablet ve dizüstü için sonraki düzen seviyesi |
| XL | 1280px | Geniş masaüstü için sonraki düzen seviyesi |

LG ve XL ortak sözleşmede hazırdır; mevcut onaylı arayüzde yeni bir görsel düzen zorunlu kılmaz. Eşikleri cihaz sınıfı garantisi olarak değil, içeriğin sığdığı genişlik olarak kullan.

## Kullanım

```css
.panel { display: grid; grid-template-columns: 1fr; }

@media (--bp-sm) {
  .panel { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (orientation: landscape) and (--bp-md) {
  .panel { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
```

- Tek kaynak: `src/ui/responsive-breakpoints.json`. Vite ve bağımsız Santra HTML üretimi PostCSS üzerinden takma adları normal CSS sorgularına çevirir. Tarayıcı özel medya sorgusu desteğine ihtiyaç duymaz.
- Butonların `data-size="sm|md|lg|xl"` sistemi **ayrıdır**: ekran SM değerindeyken butonların SM olması zorunlu değildir.
- Yatay/dikey yön, kullanılabilir yükseklik ve bileşenin kendi genişliği ayrı koşullardır. Örneğin `@container career-header (--career-header-compact)` takvim başlığının gerçek alanını ölçer. Küçük maç kartındaki saha tuşları da kartın kendi boyuna göre küçülür (`career-pad.css`, `sim-pad` kabı); kart `--low-pad` kadar alçaksa tek sıraya dizilir.
- Mevcut özel HUD, duraklatma, giriş, laboratuvar ve eski Santra eşikleri isimlendirilerek kendi amaçlarıyla ayrı tutuldu; sırf standartlaştırmak için 360/370/520/650 gibi görsel sınırlar değiştirilmedi. `--bp-below-md` önceki 739px üst sınırını MD değerinden türetir. Yeni genel ekranlar önce SM/MD/LG/XL kullanmalıdır.
- `dvh`, yüzdeler, esnek grid ve güvenli alanlar gerektiğinde kullanılmaya devam eder. Maç motoru ve oyun kuralları bu sistemin dışında kalır.

## Doğrulama

`tests/responsive-breakpoints.test.cjs` eşikleri, dönüşüm ve bilinmeyen takma ad hatasını, kaynakta yeni sayısal medya sorgusu bulunmamasını, yayınlanan CSS'de takma ad kalmamasını kontrol eder. Kariyer ve maç tarayıcı testleri hem yön değişimini hem farklı ekran genişliklerini ölçer.
