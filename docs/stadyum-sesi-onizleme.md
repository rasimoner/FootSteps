# Stadyum sesi

3D kariyer ekranındaki “Ses kapalı” düğmesi sesi bir dokunuşla başlatır; varsayılan sessizdir. 2D, hızlı simülasyon ve tekrarlar maç sesini yeniden tetiklemez. Motorun kararları ve kayıt formatı değişmez.

Ev sahibi ve deplasman tribünü ayrı konumlardan gelir. Skor ve saha baskısı, aynı tribün hareketi ve ses seviyesine yumuşak uygulanır. Yıldız transferi gösterisindeki kol, atkı ve bayrak hareketleri maçta gol dalgasında ve daha kısa olarak zor kurtarış ya da direk anında ilgili tribünde kullanılır. Yakın aut ve direk aynı şutta tekrarlanmaz. Gol örnekleri aynı lisanslı E kaydından gelir; konum, süre ve hafif hız değişimi maçtaki ana göre farklılaşır. Kurtarış teması onaylı %35 denemesinden ayrıştırılmıştır.

`src/data/match-sim-view.json` içindeki `stadiumAudio` ses tonu, perde, konum ve eşikleri tutar.

## Ses kaynakları

- [BeeProductive — Football stadium.wav](https://freesound.org/people/BeeProductive/sounds/395592/): E'nin uzaktan ambiyansı, çapraz geçişli döngü. CC0.
- [D.jones — 19 Football Crowd - Reaction To Goal.flac](https://freesound.org/people/D.jones/sounds/528799/): E'nin gol tepkisi ve aut önizlemesinde kullanılan kalabalık katmanı. CC0.
- [martinimeniscus — Glove Catch 8 FF007.aif](https://freesound.org/people/martinimeniscus/sounds/164532/): %35 seviyesinde eldiven dokunuşu, önizlemeden ayrıştırılmış. CC0. Önizlemede özgün düşük frekans gövdesiyle düzenlendi.
- [hanasmusic — Pipe_Hit_6_Tone](https://freesound.org/people/hanasmusic/sounds/841476/): Son onaylı direk sesi. Tek vuruşa kısaltıldı. CC0.
- Şut vuruşu ve aut vokal katmanının kalanı bu proje için üretilmiştir. Quistard, ZapSplat ve yayın kayıtları kullanılmadı.

[Lisans: CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Kaynak kayıtlar oyun için düzenlenmiş ve MP3 olarak kodlanmıştır.

### Tribün uğultusunda çeşitlilik

E tabanı ve %35 eldiven vuruşu değişmedi. Normal oyunda aralıklı olarak iki ayrı kısa tribün kaydı dönüşümlü olarak girip kaybolur; yükselen baskıda üçüncü, daha dolgun bir kesit devreye girer. Bunlar aynı iki CC0 kaydın farklı bölümleridir. En canlı tribün öne çıkar; sönük tribünler, duran top ve gol kutlamasında yeni uğultu katmanı başlatılmaz. Gol, direk, kurtarış ve kıl payı aut sesleri önceki uğultu katmanını bastırır. Bekleme aralıkları belirli sırayla değişir; rastgele bir maç olayı eklenmez.

Arka plan kaydını maçın ev sahibi skoru seçer. Beraberlikte E, ev sahibi gerideyken daha sönük ve uzak uğultu, ev sahibi öndeyken daha canlı tribün devrededir. Kayıtlar yalnızca skor durumu değişince yumuşak geçiş yapar; biri çalarken E alttan devam etmez. Önde olan ev tribünü normal oyun esnasında da daha hareketlidir. Golün anlık kutlaması bu davranıştan ayrıdır: ev sahibi hâlâ önde olsa bile gol yiyince yalnız golü atan deplasman tribünü kutlar.

Önde olan ev tribünü, yıldız transferi gösterisindeki hareketi aynı koddan ve aynı hızda kullanır. Üstüne ikinci bir kol, atkı veya bayrak dalgası bindirilmez. Bu değişiklik yalnızca tribün hareketine aittir; arka plan ve olay sesleri önceki ayarda kalır. Gol anında mevcut taraf ve kutlama kuralları her zaman önceliklidir.
