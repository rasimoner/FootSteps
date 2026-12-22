# V1 testlerinin güncel V2 karşılıkları

V1'i kaldırma öncesinde tarihî testlerin niyeti korunur; eski motorun 2B koordinatı, olasılık dağılımları, gol sayısı eşikleri ve saniye başına eski olay sayıları yeni fizik için doğrudan hedef değildir. Aşağıdaki harita dosya/grup seviyesinde kaynak incelemesidir; her bir eski iddianın birebir yeni karşılığı olduğu iddiası değildir.

| V1 test grubu | Güncel V2 mevcut kapsamı / ek kapsam |
| --- | --- |
| phase1: pasın takım izolasyonu, kimlik, yön, sahiplik, ikinci top, bitiş | `match-sim-passing`, `match-sim-ball`, `match-sim-shooting`, `career-control`, `career-final-whistle`; yeni `career-engine-invariants` tam maç kontrolü |
| phase1: pres, boş alan, takım şekli | `match-sim` eski senaryoları; `career-team-tactics`, `career-offball-positioning-parity`, `career-manager-tactical-parity` güncel taktik ve koşu davranışları |
| phase2: yaş, mevki, kondisyon, hız, teknik, kaleci kimliği | `career-attribute-realism`, `career-position-suitability`, `career-emergency-keeper`, `career-parity-integration`; `match-sim-shooting`, `match-sim-duels`, `match-sim-passing` fizik testleri |
| phase3: pres, tempo, savunma çizgisi, genişlik, pas, talimatlar | `career-team-tactics`, `career-tempo`, `career-manager-tactics-movement`, `career-manager-tactical-parity`, `career-v2-individual-instructions`, `career-live-assistant`, `career-pass-intelligence`; kalan pres/mentalite/orta etkileri aşağıda |
| phase3-restarts: santra, kale vuruşu, taç, korner, penaltı, direk ve devam, oyuncu değişikliği | `career-match-flow-fixes`, `career-goal-kick-variety`, `career-corner-target`, `career-penalty-freekick`, `career-substitute-instructions`, `career-shared-v1-extraction`, `match-sim-restart-layout`, `match-sim-shooting`, `match-sim-throw-in-hands` |
| match-clock / fixture / characterization | `match-sim-duration-career`, `match-sim-duration-playback`, `career-control`, `career-render-save-isolation`, `career-parity-integration`, `career-engine-entry`; eski kayıt ve altın dosyalar tarihî referans kalır |
| stress: uç özellikler, bozuk sahiplik, NaN, maç bitişi, yön değişimi | Yeni `career-engine-invariants`: güncel kariyer girişi, 12 kısa tam maç, iki ev sahibi yönü, farklı diziliş/taktik ve uç özelliklerle her adımda kontrol. V1'in eski minimum oyuncu aralığını veya gol aralığını V2'ye körlemesine zorlamaz. |
| tarihî radar laboratuvarı | `match-sim-current-lab`: aynı girdiyle gerçek kariyer motoru durumuyla birebir karşılaştırma, farklı çizim hızları, duraklama, taktik izolasyonu, tamamlanma ve kondisyon; eski fikstürler de çalışmaya devam eder. |

## Henüz kapanmayan davranışlar (0.34.0 incelemesi)

1. Mentalitenin topsuz hatlara ve otonom pas riskine etkisi (eski phase3 beklentisi). Şut tercihi etkisi var; hareket ve pas riskinde kontrollü durumda fark bulunmadı.
2. Yüksek presin gerçekten yapılan pres koşusuna bağlı ek kondisyon maliyeti. Koordine pres var; maliyet farkı yeterince belirgin değil.
3. Kanat/Merkez yaklaşımının uygun açık oyun ortası seçimine etkisi. Genişlik ve hedef koridoru var; açık oyun orta tercihi yeterince ayrışmıyor.
4. Gerçek ilk kontrol, topla ilerleme ve sahipsiz top olaylarının seçici maç anlatımına yansıması. Ham olaylar var; kariyer anlatımına her önemli olay henüz taşınmıyor.

Bu dört madde ayrı değişiklik/test/denge doğrulaması ister; bu belge veya laboratuvar güncellemesi bunların onarıldığı anlamına gelmez. V1 uyumluluk paketi kaldırılmadı.

## Birleşik adayın doğrulaması

Dört değişiklik ayrı 0.34.0 çalışma dallarında test edildi, daha sonra tek adayda birleştirildi. Mentalite için iki farklı kuvvet, düşük/yüksek pres için iki farklı maliyet ve kanat/merkez için iki farklı tercih katsayısı ölçüldü. Eski davranışı birebir kopyalamak yerine güncel fizik ve güvenli pas şartları korundu. Canlı sürüm veya V1 dosyaları değiştirilmemiştir.

- Mentalite: kontrollü durumda savunma çizgisi değişmeden orta saha/hücum hedefleri 1,25 m ileri/geri; gerçek güvenli pas seçimi değişir, elle istenen pas değişmez.
- Pres: 24 eşleştirilmiş maçta düşük/yüksek kondisyon kaybı 16,60/17,48; 0.34.0'da 16,30/16,49. İki 12-maç grubunda da yüksek presin maliyeti daha yüksek.
- Kanatlar/Merkez: 24 eşleştirilmiş maçta açık oyun ortası 0,46/0,29; iki bağımsız grupta da Kanatlar daha sık. Toplam gol 1,63/1,63.
- Anlatım: 12 eşleştirilmiş tam kariyer maçında ham motor durum/olay özetleri ve istatistikler birebir aynı. Kayıt dönüşü ve taktik tavsiyesi penceresi korunur.
- Birleşik denge: üç bağımsız tohum grubunda 72 eşleştirilmiş maçın (her adayda 72, toplam 144) tamamı bitmiştir. İlk grupta düşüş görüldüğü için iki ayrı grup daha ölçülmüştür. Toplam gol ortalaması 1,68 → 1,67; toplam şut yaklaşık 9,31 → 8,92. Kendi takımımızın gol ortalaması 0,61 → 0,65. Örneklem denge eşitliğinin matematiksel kanıtı değildir; sonuç, ilk gruptaki düşüşün diğer gruplarda tekrarlanmadığını gösterir. Üçüncü grup bağımsız doğrulama: 24 maç, gol 1,42 → 1,75, şut 8,17 → 9,00, kondisyon kaybı 16,77 → 17,56.
