# V1 kaldırılmadan önce son işlev ve bağımlılık incelemesi

İnceleme tabanı: 0.33.0 ve PR #73'ün birlikte doğrulanmış adayı `64beb2a`.
V1 silinmedi; oyun motoru ve kayıt biçimi değişmedi. Bu inceleme, V1'in sayısal
sonuçlarını birebir kopyalamak değil, kullanıcıya görünen işlevlerin korunmasını
ve V2'den V1'e bağımlılıkların ayrılmasını amaçlar.

## Korunan davranışlar

| V1 davranış ailesi | V2 karşılığı ve doğrulama kaynakları |
| --- | --- |
| Pas/şut yönü, top sahipliği, boş top, ilk temas | `match-sim-ball`, `match-sim-passing`, `career-start-run-contact`, `match-sim-shooting` |
| Saha yerleşimi, rakip baskısı, pas desteği, ofsayt | `career-offball-positioning-parity`, `career-team-tactics`, `career-pass-intelligence`, `match-sim-offside` |
| Mevki, hız/ivme, kondisyon, yaş, moral ve oyuncu talimatı | `career-position-suitability`, `career-attribute-realism`, `career-manager-tactical-parity`, `career-v2-individual-instructions` |
| Duran toplar, hava topu, kaleci hareketleri ve son düdük | `career-goal-kick-variety`, `career-set-piece-specialists`, `career-corner-target`, `career-keeper-cross`, `career-final-whistle` |
| Kartlar, sakatlık, yedek ve acil kaleci | `career-card-attribution`, `career-substitute-instructions`, `career-emergency-keeper`, `match-sim-career` |
| Maç saati, devre, 2D/3D süreklilik, tekrar ve arşiv | `match-sim-continuous`, `match-sim-duration-career`, `match-sim-3d`, `match-sim-replay`, `career-parity-integration` |
| Canlı ve devre arası yardımcı antrenör, bireysel/takım taktiği, zamanlanmış plan | `career-live-assistant`, `career-manager-tactical-parity`, `career-scheduled-plan` ve aşağıdaki ortak işlev senaryoları |

Bu eşleştirme mevcut testlerin konu kapsamıdır; V1'e özgü sekiz test dosyasının
her bir iddiasının ayrı V2 regresyonu olduğu anlamına gelmez. Eşikler ve tarihî
referanslar aceleyle silinmemelidir.

## Ortak işlevlerin ilk ayrımı

- `assistantAdvice`, yönetilen takımın plan seçimi ve takım adlandırması V1 taktik
  modülünden ortak kariyer modüllerine taşındı. 432 farklı skor, dakika, kondisyon,
  pres ve pas stili birleşiminde önceki 0.33.0 V2 çıktısı ile yeni çıktı birebir eşleşti.
- Rakip oyuncu bilgi ekranı sunum modülüne taşındı. V1 ve V2'de taktik önerisinin
  uygulama düğmesi ve 2D rakip bilgisi aynı şekilde açılıyor.
- Uygun yedek seçimi ve yedek yokken sakatlığın çözümü ortak kariyer modülüne taşındı.
  Her iki V2 kumanda modunda gerçek sakatlık sonrası 10 kişiyle maç devam etti.
  Tarihî V1 devam dalı şimdilik korundu.
- `career-shared-v1-extraction.test.cjs` bu davranışları ve ayrımı kilitler.

## V1 dosyaları henüz silinmemeli

1. `paintLivePitch` V2 çiziminin de giriş noktası; V2 tarafının çağrısı ortak
   sunum katmanına aktarılmalı. `live-match` hâlâ tarihî `pitchState` geçişlerine
   ve eski maç sonu/duraklatma yoluna bağlı. Aktif V2 maç akışı ile eski kayıt
   uyumluluğu ayrı tutulmalı.
2. `ensureMatchState` eski `eventPoint` başlangıç değerini ve V1 geri dönüşlerini
   kullanıyor. V2 için gerekli kariyer alanları korunup sadece tarihî çizim
   durumları adaydan ayrılmalı. `startLegacyMatch`, eski maç 3D adaptörü, V1-only
   sekiz test ve tarihî kayıt davranışları bu ayrımdan sonra ele alınmalı.
3. **Tempo farkı (denge incelemesi):** V1 yüksek tempo için karar sıklığı, baskı
   altında pas hatası ve doğrudan taktiksel kondisyon maliyeti uygular. V2 temponun
   pas karar ağırlığını kullanır; kondisyon fiziksel mesafe, sprint ve temasla
   ölçülür. 6 fikstür × düşük/yüksek tempo 12 eşleştirilmiş kariyer maçında düşük
   tempo 208 pas/167 başarılı ve ortalama bitiş kondisyonu %82,98; yüksek tempo
   212 pas/170 başarılı ve %84,18 oldu. Küçük örneklemle yüksek tempo için beklenen
   ek yorgunluk farkı doğrulanmadı. Bunu doğrudan motor katsayısı kopyalamadan daha
   büyük örneklem ve kontrollü koşullarla doğrulamak, gerekiyorsa ayrı denge işi
   olarak düzenlemek gerekir. Bu refaktör tempo fiziğini değiştirmez.
4. Uzak kamera görsel boşluk bildirimi ve yüksek penaltı sıklığı V1 kaldırma
   refaktörüyle birleştirilmemeli; ayrı görsel/denge kontrolleri olarak tutulmalı.

## Ortak çizim ve kayıt bağlantılarının ayrımı

- `match-pitch-render.js`, kariyer çiziminin motor seçimini açıkça yapar. V2
  `paintExperimentalPitch` girişini kullanır; tarihî çizici yalnız eski maçta çağrılır.
- `career-pitch-positions.js`, yüzdelik kariyer koordinatlarını aynı hesapla üretir;
  bunlar V2 motorunun metre cinsinden fizik konumlarını değiştirmez.
- `career-match-state.js`, ortak maç başlangıç/default alanlarını, tohumunu ve
  açık kayıt geri yüklemesini taşır. `SAVE_SCHEMA`, arşiv kodlaması, olaylar ve
  motor checkpoint'i aynıdır; tarihî kayıt kendi motoruyla devam eder.
- V2 duraklatma, devam, son düdük ve tanılama tarihî çizicinin saatine veya olay
  kuyruğuna artık yazmaz/okumaz. `career-render-save-isolation.test.cjs` eski
  çizim kuyruğunun korunmasını ve V2 açık kaydının her iki görünümde saat, skor,
  top, konum, kondisyon ve RNG tutarlılığını doğrular. Eski açık V1 kayıt ve
  sonraki beş rastgele değer de aynıdır.
- Bu adımın ardından yukarıdaki 1–2 maddelerdeki ortak çağrılar ayrılmıştır;
  tarihî motorun kendisi, eski kayıtların tamamlanma yolu ve V1-only testler
  sonraki kaldırma kararına kadar korunur. Tempo farkı bu işte değiştirilmedi.
