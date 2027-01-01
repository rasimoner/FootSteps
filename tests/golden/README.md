# Altın kayıtlar (golden master)

Oyunun bugün ürettiği sonuçlar; yeniden yapılanma bunları değiştirmemeli. Kaydedildiği sürüm: V7.9.13.

Yenilemeler:
- Refactor C2 (satır içi işleyiciler → `data-action`): 17 ekranın hepsi yenilendi. Olay öznitelikleri ve `data-*` çıkarılınca eski ve yeni ekranlar birebir aynı; her ekranda kaldırılan `onclick`/`onchange` sayısı eklenen `data-action` sayısına eşit (toplam 435). Yeni değer öznitelikleri: `data-id`, `data-section`, `data-to`, `data-choice`, `data-index`, `data-focus`, `data-topic`, `data-sort`, `data-pos`, `data-key`, `data-scope`, `data-value`, `data-view`, `data-step`, `data-years`; kalkan tek öznitelik geri düğmesinin `data-target`'ı (yerine `data-to`). `matches.json`, `seasons.json`, `saves.json` değişmedi.
- Refactor B4 (sürümlü kayıt): kariyer hash'leri (`careerAfterHash`, `careerHash`, `afterSummerHash`) kayda eklenen `schemaVersion` alanı için yenilendi. Bu alan çıkarılınca eski değerlerin hepsi birebir tuttu; olay günlükleri, skorlar, maç özetleri ve ekranlar değişmedi.

- V7.13.2 (maaş alanı ve forma numarası, kayıt formatı 2): kariyer hash'leri (`matches.json`'da 34 `careerAfterHash`, `seasons.json`'da 3 `careerHash` ve 3 `afterSummerHash`, `saves.json`'da 9 `careerHash`) ve dört ekran yenilendi. Değişen sadece iki konu: oyunculara eklenen `number` alanı ve kayıttan çıkan `v6.wageBudget` (formatla birlikte `schemaVersion` 1 → 2). Kontrol: hash alınmadan önce `number` silinip `wageBudget: 24000000` ve `schemaVersion: 1` geri konunca 34 fikstürün, 3 sezonun ve 9 kaydın eski hash'lerinin hepsi birebir tuttu. `eventsHash`, `statsHash`, skorlar, maç özetleri ve olay sayıları hiç değişmedi. Ekranlar: `squad.html` (16 satırda `<span class=shirtno>` ve "Yıllık maaş ₺70.3M / ₺24.0M" → "/ ₺97.0M"), `profile-squad.html` (başlıkta numara), `transfer.html` ("Maaş alanı ₺0.0M/yıl" → "₺26.7M/yıl"), `season-end-03-contracts.html` (yeni "Maaş alanı ₺97.0M" satırı; uyarı yok). Bunların dışında ekranlar birebir aynı.
- V7.14.0 (highlight arşivi, kayıt formatı 3): kariyer hash'leri (`matches.json`'da 34 `careerAfterHash`, `seasons.json`'da 3 `careerHash` ve 3 `afterSummerHash`, `saves.json`'da 9 `careerHash`) yenilendi. Değişen sadece kayıt biçimi: `schemaVersion` 2 → 3 ve her kariyerde `highlights` alanı (bu senaryolarda yıldız transferi ve 3D maç olmadığından boş liste `[]`). Kontrol: hash alınmadan önce `schemaVersion: 3` → `2` yapılıp boş `highlights` silinince 34 fikstürün, 3 sezonun ve 9 kaydın eski hash'lerinin hepsi birebir tuttu. `eventsHash`, `statsHash`, skorlar, maç özetleri, olay sayıları ve ekranlar bu adımda değişmedi.
- V7.14.0 (highlight yakalama ve ekranları): `seasons.json`'da 3 `careerHash` ve 3 `afterSummerHash`, `saves.json`'da 2 `careerHash` ve üç ekran yenilendi. Değişen sadece highlight: antrenmanda açılan hareketler artık `highlights`'a `newMove` tarifi olarak giriyor ve "yeni hareket öğrendi" notu tarifin kimliğini (`highlight`) taşıyor. Kontrol: hash alınmadan önce `highlights: []` yapılıp gelen kutusu notlarından `highlight` silinince 3 sezonun ve 9 kaydın hash'lerinin hepsi bir önceki kayıtla birebir tuttu; `matches.json` (34 fikstür) hiç değişmedi. Ekranlar: `squad.html` (Diziliş düğmesinden sonra "🎬 Highlight arşivi (3)" düğmesi), `profile-squad.html` (yeni "Highlight'lar" kartı: Bergkamp dönüşü, yeni hareket, ▶ İzle), `inbox.html` ("yeni hareket öğrendi" notunda ▶ İzle düğmesi). Bunların dışında ekranlar birebir aynı.

| Dosya | Testi | Ne |
|---|---|---|
| `matches.json` | `characterization-matches.test.cjs` | 34 fikstürün her biri yeni kariyerle sonuna kadar: olay günlüğünün tamamı (hash), skor, istatistik, maç sonrası kariyer (hash), okunur maç özeti, olay türü sayıları |
| `seasons.json` | `characterization-career.test.cjs` | 3 sezon üst üste: final tablo, kadro, rakip kadrolar, pazar, akademi, harika çocuklar, kariyer kaydı (hash) |
| `screens/*.html` | `characterization-career.test.cjs` | Ana ekranlar, profiller, gelen kutusu, canlı maç ekranı ve her sezon sonu ekranı (HTML, birebir) |
| `beats/*.json` | `newview-beats.test.cjs` | 3D görünümün sahnelediği her özel hareket ve kaleci senaryosu (`director.stage`), sabit adımla: her karede oyuncuların yeri, yönü ve kemik pozları, top (hash), kare sayısı, kaydedilen yıldız anları, kamera ve ağır çekim çağrıları (hash). Beat'ler dosya değiştirirken birebir aynı kalmalı (V7.14.0'da kaydedildi) |
| `saves.json` | `saves.test.cjs` | `tests/fixtures/saves/generated` ve `legacy` kayıtları yüklenip oynanınca çıkan sonuç |

- Hash'ler anahtarları sıralanmış JSON üzerinden alınır; alanın nerede kurulduğu fark etmez, değeri veya sırası değişirse yakalanır.
- Oyunun sürüm numarası kayıtlardan ve ekranlardan çıkarılır (`<VERSION>`); sürüm artışı altın kaydı bozmaz.
- Bilerek değişen bir davranışta yeniden üret: `UPDATE_GOLDEN=1 node --test tests/<dosya>` ve farkı commit'te gözden geçir.
- Satır içi `onclick`'ler `data-action`'a çevrilirken: `GOLDEN_SCREENS=structure` ekranları olay öznitelikleri olmadan karşılaştırır.
- Tek fikstür denemek için: `GOLDEN_FIXTURES=3,7 node --test tests/characterization-matches.test.cjs`.
- Kayıt örnekleri `node tests/support/make-saves.cjs` ile üretilir (eski sürümler git geçmişinden alınır).

- V0.28.0: Yalnızca Ayarlar ekranındaki marka adı FootSteps oldu. Maç, sezon, kayıt ve animasyon referansları değişmedi.

- Yatay kariyer iletişim sütunu: yalnızca `screens/home.html` ve `screens/season-start.html` yeniden üretildi. Karar paneli, takım tepkisi ve gelen kutusu aynı iletişim grubuna taşındı; veri, eylemler, maç ve kayıt referansları değişmedi.

- Kompakt kariyer tasarımı: ana sayfa ve sezon başlangıcı ekranlarında maç gününe kalan kariyer günü etiketi eklendi. Yalnızca bu iki HTML referansı yenilendi; motor ve kayıt referansları değişmedi.

- Kompakt kariyer alt ekranları: kadro özet ve kısayolları, taktik plan alanı ve diziliş/yedekler için yalnız sunum grupları eklendi. `screens/squad.html`, `screens/plan.html`, `screens/formation.html` bu bilinçli HTML kapsayıcı değişikliğini yansıtır; oyun durumu ve simülasyon referansları değişmedi.

- Kariyer başlığı: mevcut hafta çubuğu, ayrı panel yerine aynı `.hisarhead` içine taşındı. Ana kariyer ve sezon sonu ekranlarının HTML referansları yalnız bu bilinçli yerleşim değişimini kaydeder; maç ekranı ve kayıt verisi değişmez.

- Ana sayfa sadeleştirmesi: yinelenen menü kısayolları kaldırıldı ve Gündem düğmesi gazetenin üst satırına taşındı. Yalnızca ana sayfa ve sezon başlangıcı HTML referansları değişti.

- V2 gerçek yıldız arşivi: yalnızca `screens/profile-squad.html` içindeki eski yeni-hareket tariflerine "Hareket gösterimi" etiketi eklendi. Maç/skor/kariyer hash ve animasyon referansları değişmedi.

- 0.35.0: Ayarlar ekranındaki motor etiketi kaldırılıp maç süresi, yedek ve sıfırlama alanları sadeleştirildi; yalnız ayarlar ekranı HTML kaydı güncellendi. V1 maçına özgü `matches.json`, `saves.json` ve `screens/match.html` referansları önceki aday commit'inde korunur (`9dda7b011c557d3deab879292af266bd974cc67e`). Güncel kariyer yükleme/içe aktarma testi aynı kariyer ve V2 sonucu karşılaştırır; canlı V2 maç ekranını mevcut V2 UI testleri sınar.

- Oyuncu yüzleri ve portreleri (kayıt formatı 16): `seasons.json`'da rakip kadro, pazar ve kariyer hash'leri (3'er `rivals`, `market`, `careerHash`, `afterSummerHash`) ile yedi ekran (`squad`, `academy`, `transfer`, `formation`, `profile-squad`, `profile-market`, `profile-academy`) yenilendi. Oyunculara eklenen `face` alanı çıkarılınca eski hash'lerin on ikisi de birebir tuttu. Ekranlarda yalnız portreler, onları saran kapsayıcılar ve saha çizgileri eklendi; bütün yazılar ve `data-action` düğmeleri aynı kaldı (dizilişte oyuncu adı, mevkisi ve kondisyonu yeni sırada).

- Oyuncu bedenleri (kayıt formatı 17): `seasons.json`'da rakip kadro, pazar ve kariyer hash'leri (3'er `rivals`, `market`, `careerHash`, `afterSummerHash`) ile üç profil ekranı (`profile-squad`, `profile-market`, `profile-academy`) yenilendi. Oyunculara eklenen `body` alanı çıkarılınca eski hash'lerin on ikisi de birebir tuttu; profillerde tek fark boy, kilo ve yapı satırı (`bodyline`).

- Oyuncu düzenleyici: yalnız `screens/settings.html` yenilendi; Maç ve Kariyer kartlarının arasına Oyuncular kartı ("Oyuncu düzenle", "Yeni oyuncu") eklendi. Sezon, kariyer ve diğer ekran kayıtları değişmedi.

- Herkesin kendi yüzü (kayıt formatı 18): `seasons.json`'da rakip kadro, pazar ve kariyer hash'leri (3'er `rivals`, `market`, `careerHash`, `afterSummerHash`) ile yedi ekran (`squad`, `academy`, `transfer`, `formation`, `profile-squad`, `profile-market`, `profile-academy`) yenilendi. Değişen yalnız `face` alanının içeriği ve portrenin `<img>` yerine `<face-picture>` öğesi olmasıdır: `face`, `simulationFaces` ve `schemaVersion` çıkarılınca bir sezon ve yaz sonrasındaki kariyer eskisiyle birebir aynıdır, ekranlarda da portre dışında tek harf değişmez. Puan durumları ve maçlar değişmedi.

- Saha & Diziliş ekranı: yalnız `screens/formation.html` yenilendi. Ekran maçtaki oyuncu değişikliği ekranı gibi çizilir: aynı 11 oyuncu aynı yerlerinde ve aynı yedekler; oyuncular düğme oldu (`pickStarter`, `pickReserve`), kime uyduklarını `data-suits` söyler, yedeklerde kondisyon da yazar, saha da üstüne talimat bölümünün gelebildiği bir kapsayıcının içindedir (`pitchstage`). Sezon, kariyer ve diğer ekran kayıtları değişmedi.

- Vuruş süreci (kayıt formatı 19): yalnızca `seasons.json` içindeki 3 `careerHash` ve 3 `afterSummerHash` yenilendi. Değişen sadece `schemaVersion` 18 → 19. Kontrol: sürüm geçici olarak 18 yapılınca eski altı hash birebir tuttu; tablolar, kadrolar, pazar, akademi, ekranlar ve maç referansları değişmedi.

- Yerde duran ayak: `beats/` içinde 12 özel hareket (`nutmeg`, `stepover`, `elastico`, `cruyff`, `croqueta`, `flairnutmeg`, `flairpass`, `rainbow`, `sombrero`, `juggle`, `backheel`, `rabona`) yenilendi. Değişen sadece `poses`: üstünde durulan ayağın tabanı artık yaklaşık 3 cm havada değil çimde, gövde de o ayağın üstüne iniyor. Kontrol: kemikler kayıttan çıkarılınca oyuncu yerleri, yönleri, top, kare sayısı, kamera ve ağır çekim çağrıları 37 sahnede de eskisiyle birebir aynı.

- Bacağın eklemleri: `beats/` içindeki 37 sahnenin hepsi yenilendi. Çizilen bacaklar artık kalça, diz ve bilek sınırlarından geçiyor. 35 sahnede değişen sadece `poses`; kontrol: kemikler kayıttan çıkarılınca oyuncu yerleri, yönleri, top, kare sayısı, kamera ve ağır çekim çağrıları eskisiyle birebir aynı. `scorpion` ve `bicycle` sahnelerinde top, ayağın yeni yerinden çıktığı için 1 kare geç ve yaklaşık 3 cm farklı yerde bitiyor.
- Kalçası geride biten bacak: `beats/` içinde `backheel`, `bicycle`, `gkvolley`, `pirouette`, `rabona`, `scorpion` yenilendi. Değişen yalnız `poses`: uyluk geriye gidebileceği yerde durunca bacak artık iki çözüm arasında gidip gelmiyor, diz bükülüp ayağı istenen yükseklikte tutuyor.

- Pil dostu: yalnız `screens/settings.html` yenilendi. Maç kartına "Pil dostu" düğmesi ve açıklaması eklendi; sezon, kariyer ve diğer ekran kayıtları değişmedi.

- Vücut teması (kayıt formatı 20): yalnızca `seasons.json` içindeki 3 `careerHash` ve 3 `afterSummerHash` yenilendi. Değişen sadece `schemaVersion` 19 → 20. Kontrol: sürüm ve yeni göç adımı geçici olarak geri alınınca eski altı hash birebir tuttu; tablolar, kadrolar, pazar, akademi ve ekranlar değişmedi.

- İkili mücadele (kayıt formatı 21): yalnızca `seasons.json` içindeki 3 `careerHash` ve 3 `afterSummerHash` yenilendi. Değişen sadece `schemaVersion` 20 → 21. Kontrol: sürüm ve yeni göç adımı geçici olarak geri alınınca eski altı hash birebir tuttu; tablolar, kadrolar, pazar, akademi ve ekranlar değişmedi.

- Topa bakan kaleciler (kayıt formatı 22): yalnızca `seasons.json` içindeki 3 `careerHash` ve 3 `afterSummerHash` yenilendi. Değişen sadece `schemaVersion` 21 → 22. Kontrol: sürüm ve yeni göç adımı geçici olarak geri alınınca eski altı hash birebir tuttu; tablolar, kadrolar, pazar, akademi, ekranlar ve maç referansları değişmedi.

- Gerçek top fiziği (kayıt formatı 23): yalnızca `seasons.json` içindeki 3 `careerHash` ve 3 `afterSummerHash` yenilendi. Değişen sadece `schemaVersion` 22 → 23. Kontrol: sürüm geçici olarak 22 yapılınca eski altı hash birebir tuttu; tablolar, kadrolar, pazar, akademi ve ekranlar değişmedi.

- Koşarken çalım (kayıt formatı 24): yalnızca `seasons.json` içindeki 3 `careerHash` ve 3 `afterSummerHash` yenilendi. Değişen sadece `schemaVersion` 23 → 24. Kontrol: sürüm ve yeni göç adımı geçici olarak geri alınınca eski altı hash birebir tuttu; tablolar, kadrolar, pazar, akademi ve ekranlar değişmedi.

- Oyuncunun savunması ve beklemeyen duran toplar (kayıt formatı 25): yalnızca `seasons.json` içindeki 3 `careerHash` ve 3 `afterSummerHash` yenilendi. Değişen sadece `schemaVersion` 24 → 25. Kontrol: sürüm ve yeni göç adımı geçici olarak geri alınınca eski altı hash birebir tuttu; tablolar, kadrolar, pazar, akademi ve ekranlar değişmedi.

- Çimin altına inen bot: `beats/` içinde `gkfoot`, `gkrush`, `gkrushgoal`, `gkcatch`, `gkmove` yenilendi. Kalça sınırı bacağı aşağı çevirdiğinde diz artık bükülüyor ve ayak istenen yükseklikte kalıyor. Kontrol: kareler tek tek karşılaştırıldı; her sahnede yalnızca bir karede bir oyuncunun tek bacağı değişti, oyuncu yerleri, yönleri, top ve kare sayısı birebir aynı.

- Titreşim ayarı: yalnız `screens/settings.html` yenilendi. Maç kartına "Pil dostu"nun altına "Titreşim" düğmesi ve açıklaması eklendi; sezon, kariyer ve diğer ekran kayıtları değişmedi.

- Hava topu (kayıt formatı 26): yalnızca `seasons.json` içindeki 3 `careerHash` ve 3 `afterSummerHash` yenilendi. Değişen sadece `schemaVersion` 25 → 26. Kontrol: sürüm ve yeni göç adımı geçici olarak geri alınınca eski altı hash birebir tuttu; tablolar, kadrolar, pazar, akademi ve ekranlar değişmedi.

- Bacak hesabının hızlandırılması (0.50.2): `beats/` içinde `panenka` dışındaki 36 sahne yenilendi. Değişen yalnız `poses`. Kontrol: kareler tek tek karşılaştırıldı; 1.572.648 kemik dönüşünün 454'ünde son basamak (0,0001) yuvarlamadan değişti. Oyuncu yerleri, yönleri, top ve kare sayısı birebir aynı.

- Maç hızları (0.50.2): yalnız `screens/settings.html` yenilendi. "Maç süresi"nin altındaki yazı artık seçilen sürenin 0,5× hızda geçerli olduğunu ve 1× hızda kaç dakika süreceğini söylüyor; sezon, kariyer ve diğer ekran kayıtları değişmedi.
