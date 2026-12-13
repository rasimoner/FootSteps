# Santra 26 tek hücum denemesi

Node 22 ile depo kökünde `npm run dev` çalıştırıp yerel sunucunun `/ManagerStory/santra.html` yolunu aç. Çevrimdışı tek dosya için `node tools/build-santra.mjs` çalıştır. Çıktı `test-results/Santra26-Pilot.html` konumundadır. Normal kariyer ve yayın girişlerine bağlantı eklenmez.

Her başlangıçta iki takım da aynı düzende. Galatasaray sağa hücum eder. Sarı ok kontrol edilen futbolcuyu, beyaz ok pas adayını gösterir. Soldaki çubuğu sağa sürükle, yaklaşık yarım saniye içinde diğer parmağınla PAS'a dokun. Deniz topu kontrol ettiğinde sarı ok ona geçer. Çubuğu hareket ettirerek devam et. Yön vermeden PAS'a basarsan motorun önündeki takım arkadaşlarından birini seçmesi için adaylar konumlarına göre sıralanır. Bilgisayarda yön tuşları veya WASD, boşluk veya Z ve yeniden başlatmak için R kullanılabilir.

Top kaybı, oyun durması veya 20 saniyenin dolması hücumu bitirir. Sağ üstteki düğme her an aynı hücumu başlatır. Deneme saati geçen fizik süresidir. Seçim değişimi saati ve pozisyonu korur.

## Doğrulama

```sh
node --experimental-vm-modules --disable-warning=ExperimentalWarning --test tests/santra-pilot.test.cjs
npm run lint
npm run test:fast
node tools/build-santra.mjs
node tests/smoke/santra-pilot.mjs
```

Son komut Playwright Chromium gerektirir. Yerel yürütülebilir dosya yolu `SMOKE_CHROMIUM` ile verilebilir. Duman testi çevrimdışı çalışır. İki parmakla hareket ve pas, seçim değişimi, pas sayısı, sıfırlama ve boş yerel depolama denetlenir.

## PAS ölçümü

844 × 390 dokunmatik Chromium 158 emülasyonunda yazılımsal WebGL (SwiftShader) kullanıldı. İlk geri bildirim PAS düğmesinin sarıya dönmesidir. Test ilk animasyon karesinde düğme rengini kontrol eder. Performance Event Timing ile `pointerdown` olayından sonraki görüntü sunumuna kadar geçen süreyi okur. Tarayıcı bu değeri 8 ms aralıklarla yuvarlar. Topun çıkışı için motorun `pass` olayının işlendiği karedeki `data-release` değişimi gözlenir. Bu ikinci değer fiziksel ekranda topun görünme anını ölçmez.

| Senaryo | İlk görsel tepki | Motorun pas olayı |
| --- | --- | --- |
| Başlangıçta beş dokunuş | 40, 80, 96, 128, 96 ms | Medyan 149,5 ms, birinci adım |
| Sürerken tek dokunuş | 264 ms | 813 ms, üçüncü adımdan on birinciye |

Fizik adımı 100 ms kaldı. Top iki dokunuş arasında ayaktan uzaktayken komut en çok 1,2 saniye bekler. İlk pas fırsatı top tekrar kontrol edildiğinde gelir. Bu ölçümler iPhone Safari'deki tepki süresini göstermez.
