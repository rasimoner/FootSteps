# V2 otomatik pas ve hücum kararları

Bu değişiklik yalnızca kariyer V2 otomatik kararında çalışır. Oyuncunun seçtiği pas, ver-kaç, duran top, pas fiziği ve V1 referansı değişmez. Menajer modunda iki takım, Oyuncu modunda ise bilgisayarın yönettiği oyuncular aynı kuralı kullanır.

- Son beş gerçek saniyedeki iki başarılı pas aynı iki oyuncu arasında ters yönlerde gerçekleşmişse üçüncü düşük ilerlemeli pası alternatifle karşılaştır. İlk dönüş pasını, kaleye doğru ilerleyen dönüşü ve top kaybıyla kesilen diziyi cezalandırma. Pasın hedeflenen değil gerçekten topu alan oyuncusunu kullan.
- Son üçte birden derine geri pas, önce benzer puanda ve güvenlikte kaleye ilerleten bir seçenekle karşılaştırılır. Böyle bir seçenek yoksa, topu en az altı metre daha az geriye taşıyan kısa ve güvenli pas tercih edilebilir.
- Alternatif pas görünür, erişilebilir ve güvenli olmalı; alıcının etrafında boşluk yoksa ya da topa baskı yüksekse mevcut seçimi koru. Pası yasaklama veya şut ya da pas zorunluluğu getirme.
- Pas geçmişi motorun kayıtta zaten bulunan olayları ve son başarılı pas bilgisinden okunur. Yeni kayıt alanı, rastgele seçim veya denge referansı değişikliği yok.

0.49.0'dan beri baskı altındaki çıkışlar, pas yolunun açıklığı ve kale önündeki seçimler `data/match-sim-attack.json` sayılarıyla verilir; [oyun kuralları](game-rules.md) ve [kod yerleşimi](code-layout.md) anlatır. Yukarıdaki kurallar onların üstüne çalışır.

## Doğrulama

57e3188 ana dalıyla iki ayrı başlangıç grubunda (161 ve 1029) 34'er fikstür, toplam 68 eşleştirilmiş tam yedi dakikalık kariyer maçı. İlk, yalnız ileri pas seçeneği olan taslakta ölçülen davranışlar birebir aynı kaldı. Karar incelemesinde derin geri pas tercihleri çoğunlukla yakın baskı altındaydı veya güvenli ilerleyen pas bulunmuyordu. İkinci taslak bu yüzden daha kısa ve güvenli bir pası da değerlendirdi; öndeki kapalı rotayı kullanmaya zorlamadı.

| Ölçüm | Ana dal | Aday |
| --- | ---: | ---: |
| Goller | 105 | 105 |
| Şutlar | 630 | 630 |
| Pas denemeleri | 4439 | 4437 |
| Tamamlanan paslar | 3572 | 3571 |
| Fauller | 435 | 433 |
| Son üçte birden en az 12 m geri tamamlanan pas | 45 | 45 |
| 5 saniyeye sığan A→B→A→B eşleşmesi (kaba olay sayımı) | 8 | 8 |

Gerçek maç grubunda pas döngülerinin azaldığı gösterilmedi. Olay sayımı, topun ilerlemediği bazı temasları da pas olarak içeriyor. Kontrollü testte üçüncü verimsiz pas güvenli üçüncü oyuncuya yöneldi; ilk dönüş ve oyuncunun istediği pas korundu.

Doğal maçtaki somut fark, 161 grubunun 32. fikstüründe görüldü: Aynı önceki pastan sonra aday, rakip orta sahanın ileri doğru yaklaşık 12,65 m eksen ilerlemesi sağlayan pasını tamamladı (4055. fizik adımı). Ana dalda bu pas oluşmadı; bir sonraki pas kullanıcı takımının başarısız denemesiydi. Bu tek örnek genel bir döngü azalmasının kanıtı değil.
