# V2 maç motoruna geçiş ve doğrulama süresi

## Durum (0.29.0 tabanı)

Kullanıcı arayüzü zaten yeni kariyer maçlarını V2 ile açıyordu. Ancak eski testler, `startMatch()` fonksiyonunun kayıt içindeki tarihî `experimentalMatchEngine` tercihine göre V1 başlatabilmesinden yararlanıyordu. Bu durum yeni testlerin yanlışlıkla eski motorda çalışmasına neden olabilirdi.

Yeni kariyer maçının tek giriş noktası `startMatch()` artık her zaman V2'dir. `startLegacyMatch()` yalnız tarihî V1 regresyon senaryolarına açıkça isimlendirilmiş giriş olarak ayrıldı; menü/aksiyon kullanmaz. V1 aktif maç kayıtlarını okuyan uyumluluk yoluna, fizik kurallarına ve kayıt şemasına bu aşamada dokunulmadı. Ayarlar V2'yi doğru adıyla gösterir; artık işlevsiz olan motor seçme setter'ı kaldırıldı. V1'in 3D görünümü sadece eski aktif maçta 3D istendiğinde yüklenir; V2 maçında bu modül istenmez. Tarihî saat ve kayıt adaptörleri şimdilik korunur.

## V1 testlerinin ayrıştırılması

`tests/suite-plan.cjs`:
- `npm run test:current`: V2 ve ortak kariyer, veri, kayıt, UI, renderer ve performans testleri.
- `npm run test:legacy`: sadece V1 olay/maç/clock algoritmalarını ölçen sekiz bağımsız dosya.
- `npm test`: ikisinin tamamı, performans ölçümü bir kere ve izole.
- `npm run test:fast`: commit öncesindeki mevcut hızlı kontrol; PR doğrulamasında tam paketin üstüne tekrar çalıştırılmaz.

Paylaşılan 3D rig/animasyon, menajer kariyeri ve kayıt testleri isimleri eski görünse bile otomatik olarak taşınmaz veya silinmez. Test planı, iki ayrı grubun birleşiminde her test dosyasının tam bir kez bulunmasını denetler. Golden kayıtların beklenen içerikleri değiştirilmedi.

## CI

PR #38, 0.29.0 onaylı temel çalışma (run 50680978889):
| Seri adım | Süre |
| --- | ---: |
| Hızlı test | 2 dk 18 sn |
| Tam test | 9 dk 08 sn |
| Tarayıcı smoke | 4 dk 39 sn |
| 50 maç ve güç ölçümleri | 8 dk 24 sn |
| Beş süre için 50 maç ölçümleri | 1 dk 22 sn |
| Toplam verify işi (kurulumlar dahil) | 26 dk 31 sn |

Yeni PR iş akışında güncel test, tarihî V1 test, tarayıcı smoke, denge, süre, gerçek zamanlı 7 dakikalık maç ve WebGL animasyon işleri bağımsız runner'larda paraleldir. Denge karşılaştırması, gerçek zamanlı maç ve tüm tarayıcı kontrolleri korunur. Önceki özel dal istisnaları yeni işler için gerekli değildir. Eski `verify` onay adı, bütün bağımsız işlerin sonucunu denetleyen son birleşme bariyeri olarak korunur; bir iptal, hata veya eksik sonuç başarılı sayılmaz (taslak PR gerçek süre izlemesinin tek istisnasıdır). PR süresi kabaca en uzun işin süresine yaklaşacaktır; GitHub kuyruk ve runner sürelerine bağlıdır. 9–12 dakika bir tahmindir, hedef dalda yeni CI ölçümü gerekir.

Pages de güncel test, tarihî test ve smoke ile doğrulanan build işlerini paralel yapar. Yayın yalnızca üçünün başarısından sonra açılır. Ana dalın tam doğrulaması kaldırılmadı.

## Sonraki temizlik

V1'in tamamen kaldırılması için eski aktif maç kayıt okuma/finish yolları, `core/engine/live-match.js` ve `match-minute.js` içindeki eski akış, eski 3D adaptörü ve sunum bağımlılıkları tek tek ayrıştırılmalıdır. V2'nin eski isimli ortak roster, istatistik, animasyon, sahne ve taktik işlevlerine bağımlılığı var. Ortak fonksiyonlara dokunmadan, V1 uyumluluk girişinin ve buna özel testlerin kaldırılması ayrı adımda gerçekleştirilir; bu aşama fiziksel V1 silme işlemi değildir.
