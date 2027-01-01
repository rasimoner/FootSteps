# FootSteps kayıt biçimi

Kod: `src/core/save.js` (yükleme, kaydetme, dışa/içe aktarma, taşıma zinciri); kayda yazılan oyun sürümü `src/core/version.js` (`GAME_VERSION`). Testler: `tests/save-format.test.cjs`, `tests/saves.test.cjs`.

Yeniden yapılanma C, D ve E kayıt biçimini değiştirmedi (biçim 1). V7.13.2 biçimi 2'ye taşıdı (maaş alanı ve forma numarası); V7.9.13'ten bu yana her kayıt (ve daha eskiler zincirle) açılır.

## Kayıt nedir
- Kariyer durumu `S`'nin JSON'u. Tarayıcıda `localStorage["msv4"]` içinde durur; dışa aktarılan dosya aynı JSON'dur (girintili).
- Yedekler:
  - `msv4-v70-backup` … `msv4-v733-backup`: eski bir sürümün kaydı ilk açıldığında, değiştirilmeden önceki hali (sürüm başına bir kez).
  - `msv4-before-import`: içe aktarmadan önce açık olan kariyer.
  - Önizleme derlemesinde (`npm run build:preview`) bütün bu adların başına `onizleme:` gelir (`core/storage-names.js`): aynı adreste açılan başka bir sürümün kayıtlarına dokunamaz.
- Maç ortasında kaydedilirse maç da kayıttadır: `activeMatchV71` (maç durumu ve zarın konumu `rngState`).

V2 maç içi diziliş, mevcut maçın checkpoint takım dizilişi, oyuncu yuvası/çapası ve bekleyen değişiklik kuyruğunda saklanır. Kariyerin başlangıç dizilişi değişmez. Mevcut maç içi rol/konum alanları aynalanır; yeni kayıt alanı veya biçim göçü gerektirmez.

## İki farklı sürüm alanı
| Alan | Ne | Ne zaman değişir |
|---|---|---|
| `schemaVersion` | Kaydın **biçimi**. Taşıma zinciri buna bakar. | Biçim değişince (yeni taşıma adımıyla). V7.9.13 öncesi kayıtlarda yok = biçim 0. |
| `version` | Kaydı en son yazan **oyun sürümü** (ör. `"7.9.13"`). | Her yüklemede güncel sürüme yazılır. Yedek anahtarları buna göre. |

Şu anki biçim: **26** (`SAVE_SCHEMA`).

## Taşıma kuralları
- Tüm taşımalar tek yerde: `SAVE_MIGRATIONS` (`src/core/save.js`). Her adım `{from, to, about, run(state)}`; sadece bir biçimden bir sonrakine geçirir ve sadece kendi işine dokunur.
- `migrateSave(state)` kaydın biçiminden başlayıp adımları sırayla çalıştırır, sonra `schemaVersion` ve `version` yazar.
- Nerede çalışır:
  - tarayıcı kaydı açılırken (`loadCareer`);
  - içe aktarmada (`importCareer`);
  - yeni kariyerde (`fresh()`): yeni kariyer biçim 0'da kurulur ve aynı zincirden geçer. Böylece "güncel biçim ne içerir" sorusunun cevabı tek yerde.
- Oyundan **daha yeni** bir biçim (`schemaVersion > SAVE_SCHEMA`):
  - açılmaz; kayıt silinmez, ekranda sebep yazar;
  - içe aktarma da reddedilir.
- Yeni bir biçim değişikliği:
  1. `SAVE_SCHEMA`'yı bir artır.
  2. Zincire `{from: n, to: n+1}` adımını ekle.
  3. Bu belgeyi güncelle.
  4. Altın kayıtları (`tests/golden`) bilerek yenile; farkın sadece yeni alan olduğunu göster.
- Zincirin dışında kalan: `init()` her açılışta eksik olan **içeriği** üretir veya tamamlar. Bunlar biçim taşıması değil, kariyerin her an sağlaması gereken koşullar:
  - pazar, akademi, rakip kadrolar, fikstür, oyuncu profilleri, sezon alanları, sıradaki olay;
  - sonradan gelen oyuncuların varsayılanları: gol/kart sayıları, mutluluk, maaş, güven, özgüven, baskı, motivasyon.

### Biçimler
| Biçim | Oyun sürümleri | Adım (`from → to`) |
|---|---|---|
| 0 | V7.0 – V7.9.13 (schemaVersion yok) | — |
| 1 | V7.9.13 (yeniden yapılanma B) – V7.13.1 | 0 → 1 |
| 2 | V7.13.2 | 1 → 2 |
| 3 | V7.14.0 sonrası | 2 → 3 |
| 4 | V7.15.0 | 3 → 4 |
| 5 | V7.16.0 sonrası | 4 → 5 |

**4 → 5:** `matchDurationMinutes` 3/5/7/10 seçeneklerinden biridir; eksik veya geçersiz kayıtta 7 olur. Çalışan maçın kaydı değiştirilmez. Yeni deneysel maçın `simulationCheckpoint.state.clock` nesnesi `model:"natural"`, `durationSeconds`, `totalTicks` ve gerçek faaliyet adımlarını içerir; `time`/`physicsTime` fizik, `matchTime` 0–5.400 maç saniyesidir. Süre aktif maç başlangıcında kopyalanır. Daha sonra tercih değişikliği aktif maçı ve geri yüklemesini değiştirmez. Saat modeli bulunmayan V7.15.0 checkpoint’i `restoreSimulation` içinde `reference`/5.400 fizik saniyesi olarak açılır; eski değişken hızlı gösterimiyle tamamlanır. Eski dakika/3D kayıtlarının alanlarına dokunulmaz.

**3 → 4:** `experimentalMatchEngine` yoksa `false` eklenir. Eski tercih korunur. Devam eden maçın motoru değiştirilmez. Eski maç kayıtlarının dakika motoru, RNG ve 3D durumu korunur.

Deneysel `activeMatchV71` ek alanları: `experimental:true`, `fieldView:"2d"`, `simulationCheckpoint`, `simulationCursor`, `simulationNames`, `simulationTeams`, `simulationPendingPasses`. Çalışma sırasında `M.simulation` saf çekirdek nesnesidir; kayda onun yerine `snapshotSimulation` format 1 JSON nesnesi yazılır. RNG, kesirli saat, geçici duruş/avantaj, bekleyen değişiklikler, ayrılan oyuncular, kondisyon/sakatlık, tüm günlük ve karar/kovalama önbelleği içindedir. Ortak referans ve JSON'da kaybolan skaler yan tabloları yeniden kurulur. Kariyere aktarılmış olay cursor'ı ve oyuncu dakika sayaçları çift gol/kart/dakika yazılmasını önler. Detay: `docs/match-sim.md`.

Son biçimde ağır alanlar (`simulationCheckpoint`, `simulationPlayback`, `simulationDisplayFrame`, `events`, `story`, `minuteEvents`) cihazda `simulationArchive:{encoding:"lzw-varint-utf16",data}` içinde kayıpsız sıkıştırılır; yüklemede düz alanlara açılır. Aynı nesneleri kullanan `minuteEvents`, arşivde `minuteEventIds` ile tam olaylara bağlanır; açıldığında referansları geri kurulur. Ön adayın `lzw-varint-base64` arşivi de okunur. `simulationPlayback` artık yalnız anlık/önceki görünüm ve yumuşak hız integrali taşır; önden hesaplanmış maç veya halka tampon yoktur. `M.matchElapsedSeconds` maç saatidir (`matchTime`); çekirdeğin `time`/`physicsTime` alanları fizik saniyesidir. Referans modelde hazırlık duruşları dışında iki değer aynıdır. Çekirdeğin kamuya açık `snapshotSimulation` sözleşmesi sıkıştırılmamış düz nesne kalır.

Tamamlanmış deneysel `matchSummary` kayıtları `engine:"continuous"` işaretlidir; yeni özetler `timeModel` ve `durationSeconds` ile oynanan aktif süresini taşır. `results` ve `v71.lastMatch` özetleri cihazda ayrı kayıpsız arşivlerdir, açılınca mevcut ekranların beklediği tam nesneler olur. Normal maçın özet/kayıt yolu değişmez. Otomatik aktif-maç sıkıştırması Worker'da, açık kaydetme/duraklatma/ihracat eşzamanlıdır; sıra numarası eski asenkron işin yeni kayıt üzerine yazmasını önler. Hızlı sonuna-geç sırasında ara otomatik kayıt yığılmaz; kullanıcı durdurursa, sakatlıkta ve maç bitiminde kayıt alınır. Testte 33 maç arşivi + aktif tam maç 5 MiB UTF-16 bütçesinde korunur.

**0 → 1** (eski `migrateV71`'in yaptığı, artık tek seferlik):
- `currentClubId` yoksa başlangıç kulübü (`data/clubs.json` `startingClub`).
- `v71`: basın ve görüşme durumu (`preUsed`, `postUsed`, `conversations`, `serial`, `meetingClock`, `playerMeetings`, `categoryMeetings`).
- `plan`: her taktik ayarı geçerli bir değere (`mentality`, `approach`, `passingStyle` için "Dengeli", diğerleri "Normal"); `teamInstructions` boşsa `[]`.
- `form`: V7.0'ın İngilizce harfleri (W/D/L) Türkçeye (G/B/M).
- `promises`: dakika sözlerinde başlangıç dakikası (`atMinutes`).
- `v72`, `v73`, `v731` (`lastEvolvedFixture`), `v732` (`conversationHistory`, `feedback`), `v733`: sürüm blokları.

**1 → 2** (V7.13.2):
- `v6.wageBudget` silinir. Maaş alanı artık kayıtta durmaz; her an kulübün seviyesinden hesaplanır (`modes/manager/wages.js`, kural `data/balance.json` `contracts.wageBudget`). Eski değer sabit 24M'di ve kadronun gerçek maaş toplamının altında kalıyordu.
- Her oyuncuya kendi forma numarası (`number`): kulüpten ayrılmamış her oyuncu (`status` "Transfer oldu" değil) o güne kadar maçta gördüğü numarayı alır, yani seçtiği numarayı, yoksa kadro listesindeki sırasını (`indexOf + 1`). Önce seçilmiş numaralar, sonra sıralar yerleşir; bir numarayı başkası zaten giyiyorsa sadece o oyuncu en küçük boş numarayı alır, kimsenin numarası kaymaz. Yeni kariyerde başlangıç kadrosu bu adımla 1–16 alır.

**2 → 3** (V7.14.0, highlight arşivi):
- `highlights` artık tarif listesi (aşağıda "Highlight tarifi"). V7.9.7'den beri yazılan yıldız transfer kayıtları (`kind: "star-transfer"`) `type: "starTransfer"` tarifine döner: `id`, `playerId`, `playerName`, `pos`, `move`, `stars`, `season`, `week`, `fee`, `fromClub` aynen kalır; `seed: -1` (transfer sahnesinin varsayılanı) eklenir; `keeper` (artık `pos`'tan çıkar) ve `matchday` düşer. Başka türde kayıt hiç yazılmadığı için tanınmayan kayıt bırakılmaz.
- Arşivi olmayan kayıt boş arşiv (`[]`) alır.

Ayrıca yükleyici (zincirden önce): zar tuzu (`matchSalt`) olmayan kariyere cihazdan bir tuz verir (V7.8 öncesi). Bu adım cihaza bağlı olduğu için zincirde değil; yeni kariyerin tuzunu çağıran taraf verir.

## Alanlar (biçim 5)
Kayıt alan adları "kayıt sözleşmesi"dir: kodda anlamlı adlar kullanılabilir ama kayıttaki ad değişirse zincire bir adım yazılır.

### Kariyer
| Alan | Tür | Ne |
|---|---|---|
| `schemaVersion` | sayı | Kayıt biçimi (yukarıda). |
| `matchDurationMinutes` | sayı | Yeni deneysel maçın 0,5× tuşundaki toplam süresi: 3/5/7/10, varsayılan 7; aktif maç kendi süresini korur. |
| `experimentalMatchEngine` | boolean | Eski motor tercihinin uyumluluk alanı. Yeni kariyer maçları bu alandan bağımsız olarak ortak motorla açılır. |
| `version` | metin | Son yazan oyun sürümü. |
| `currentClubId` | metin | Yönetilen kulüp (`managedClubName()`). Lig şimdilik başlangıç kulübünün etrafında kurulu; rakip bir kulüp adı yazılmışsa başlangıç kulübüne düşer. |
| `matchSalt` | sayı | Maç zarlarının tuzu; her başlama vuruşunda cihazdan yenilenir. Yoksa (testler) fikstürün kendi tohumu. |
| `week`, `day`, `fixture`, `clock` | sayı / metin | Takvim: hafta (1…), gün (1–7), lig turu (0–33), saat. |
| `season`, `seasonIndex` | metin / sayı | "2025/26", 0'dan başlayan sezon sırası. |
| `budget`, `board`, `fans`, `rep` | sayı | Transfer bütçesi, yönetim, taraftar, itibar. |
| `players` | dizi | Kadro (aşağıda). Ayrılanlar silinmez: `status: "Transfer oldu"`. Kimlikler tekrar kullanılmaz; 0–15 başlangıç kadrosu. |
| `xi`, `bench` | dizi | İlk 11 ve yedekler (oyuncu kimlikleri). |
| `positions` | nesne | Kimlik → saha noktası `[x, y]` (0–100). |
| `plan` | nesne | Taktik ayarları (`mentality`, `press`, `tempo`, `line`, `approach`, `passingStyle`, `width`), `teamInstructions`, `aras` (oyun kurucunun rolü). |
| `instructions` | nesne | Oyuncuya özel talimatlar. |
| `schedule` | dizi[34] | Bizim fikstür: `{opp, home}` (`opp`: `OPP` sırası). |
| `leagueSchedule` | dizi[34] | Tüm lig: tur başına 9 maç `{home, away, played, hg, ag}`. |
| `table` | dizi[18] | Puan durumu `{n, p, gf, ga, pts}`. |
| `form` | nesne | Kulüp → son sonuçlar (G/B/M). |
| `results` | dizi | Oynanan maçlarımız; eski sezonların özetleri sıkıştırılır. |
| `opponentSquads` | nesne | Rakip kulüp → oyuncular (`'o0'` biçiminde kimlik). |
| `event` | nesne | Bekleyen karar: `kind`, `title`, `text`, `choices` (`[metin, anahtar]`). Anahtarlar `choose()` dallarına bağlı, kayıt sözleşmesi. |
| `inbox`, `history`, `news` | dizi | Gelen kutusu, kariyer geçmişi, haberler. Gelen kutusu notu bir highlight'a bağlıysa `highlight` (tarifin `id`'si) taşır: "yeni hareket öğrendi" notunda ▶ İzle. |
| `promises`, `scheduled`, `events` | dizi | Verilen sözler, planlı olaylar, geçmiş olaylar. |
| `objectives` | dizi | Sezon hedefleri. |
| `pressUsed`, `sundayEvents`, `cooldowns` | dizi / nesne | Kullanılmış basın soruları, pazar olayları, bekleme süreleri. |
| `clubMood` | nesne | Başkan, ekip ve soyunma odası durumu (metin). |
| `transferList` | dizi | Eski (V5) transfer listesi. |
| `v6` | nesne | Pazar (`transferPool`), akademi, kupa durumu, yönetim bütçe talebi haftası. Maaş alanı kayıtta değil (biçim 2'den beri hesaplanır). |
| `v71`, `v72`, `v73`, `v731`, `v732`, `v733` | nesne | Sürüm blokları: görüşmeler, basın, oyuncu gelişimi işaretleri. |
| `v795` | nesne | Harika çocuklar (`wonderkids`) ve sezon planları. |
| `v796` | nesne | Sezon geçişi: ayrılanlar (`former`), sezon özetleri, kimlik sayaçları, kaptan. |
| `seasonEnd` | nesne | Yarım kalmış sezon sonu: `steps` (adım kimlikleri, kayıt sözleşmesi), `at`, `data`. |
| `highlights` | dizi | Highlight arşivi: her an onu yeniden oynatacak küçük bir tarif (aşağıda "Highlight tarifi"). Oyuncu başına en iyi 10 an. |
| `activeMatchV71` | nesne | Yarım kalmış maç (yukarıda). |
| `ui` | nesne | Arayüz tercihleri (karar çekmecesi). |

### Oyuncu (`players[]`)
| Alan | Ne |
|---|---|
| `id`, `name`, `age`, `pos` | Kimlik, ad, yaş, mevki (`"RW/LW"` gibi birden çok olabilir). |
| `overall`, `potential` | Genel güç ve potansiyel. |
| `pace`, `finishing`, `passing`, `dribbling`, `defending`, `physical`, `stamina`, `shooting`, `gk` | Temel değerler. |
| `acceleration`, `technique`, `vision`, `composure`, `tackling`, `positioning`, `offBall`, `strength` | Profilden gelen ayrıntılı özellikler. |
| `profile` | Oyuncu tipi, tohum, özel oyuncu işareti, antrenman katkıları. |
| `fitness`, `morale`, `form`, `relation`, `happiness`, `managerTrust`, `confidence`, `pressure`, `motivation` | Durum ve ilişki. |
| `minutes`, `goals`, `assists`, `yellow`, `red`, `injury`, `careerGoals`, `careerApps` | İstatistik ve sakatlık. |
| `value`, `wage`, `contract`, `status` | Değer, yıllık maaş (imzada `OVR² × 900`, altyapıdan 480.000, yenilemede talep), kalan sözleşme yılı, durum (`"Takımın parçası"`, `"Kirada"`, `"Transfer oldu"`…). |
| `personality`, `growth`, `secondary`, `debutDone`, `number` | Kişilik, gelişim, ek mevkiler, ilk maç, forma numarası (biçim 2'den beri herkeste, kulüpteki oyuncular arasında benzersiz, 1–99; kadro, profil ve 3D maç bunu gösterir). |
| `face` | Oyuncunun yüzü: 65 harflik tarif (`data/face-recipe.json`; biçim 18'den beri herkeste ve herkesinki ayrı; pazar, akademi ve rakip kadrolardaki oyuncularda da). Bir kez verilir, transferde ve A takıma çıkışta oyuncuyla gelir. Yaşla değişen görünüm tariften ve `age`'den hesaplanır, ayrıca yazılmaz. Biçim 16–17'de hazır yüzün numarasıydı. |
| `body` | Oyuncunun bedeni (biçim 17'den beri herkeste): `height` santimetre, `weight` kilogram, `build` yapısı (`slim`, `athletic`, `strong`, `broad`; `data/player-bodies.json`). Yüz gibi bir kez verilir ve oyuncuyla gelir; yalnız 21 yaşın altındakiler her yaz biraz büyür. |
| `handmade` | Yalnız oyuncu düzenleyicinin dokunduğu oyuncularda (isteğe bağlı): lig kulüplerinde elle değiştirilen `"edited"`, elle oluşturulan `"created"`. İkisi de yaz döneminde satılmaz ve yerine başkası alınmaz; yalnız `"created"` olan silinebilir. |
| `newMoves` | Henüz duyurulmamış yeni özel hareketler (gelen kutusu notu için). |

### Highlight tarifi (`highlights[]`, biçim 3)
Bir highlight sahnenin kendisi değil, 3D görünümün aynı beat'i maç dışında yeniden oynatması için yeten tarif (`src/core/highlights.js`; sahne `newview/beats/staging.js`).

| Alan | Ne |
|---|---|
| `id` | `"hl<n>"`, artan; arşivde yeniden eskiye sıralar. |
| `type` | `starTransfer` (büyük transferin gösterisi), `skillMove` (maçta özel hareket), `keeperSave` (maçta yıldız kurtarış, penaltı kurtarışı ya da akrep), `newMove` (yeni açılan hareket). |
| `playerId`, `playerName`, `pos` | Oyuncu; ad ve mevki o anki hali (oyuncu ayrılsa da arşivde kalır). |
| `move` | Hareket kimliği (`data/moves.json`; kaleci için ayrıca `starsave`, `pensave`). Sahne: `stageKindFor` (`data/moves.json` `highlightStage`). |
| `stars` | O anki yetenek yıldızı (kalecide OVR'den gelen sınıf). "En iyi" kuralı buna bakar. |
| `season`, `week` | Ne zaman. |
| `opponent`, `minute` | Maçta: rakip ve dakika. Maç dışında yok. |
| `seed` | Hareketin dayandığı maç olayı (`eventId`); çalımda savunmacının hangi yanından geçtiğini belirler. Maç dışı anlarda `-1`. |
| `fee`, `fromClub` | Sadece `starTransfer`: bonservis ve önceki kulüp. |

Aynı an bir kez tutulur: bir hareket bir maçta (aynı hafta) bir kez; yeni hareket ve büyük transfer oyuncu başına bir kez. Oyuncu başına en iyi `highlights.perPlayer` (10) an kalır; kural `data/balance.json` `highlights`: önce tür önceliği (`typeRank`), sonra yıldız, ama aynı düzeyde oyuncunun henüz arşivde olmayan bir hareketi tekrarından önce gelir; sonra en yenisi.

## Godot ve diğer motorlar için
- Kayıt düz JSON'dur; fonksiyon veya döngüsel referans yok.
- Biçim numarası ve bu belge, başka bir motorun kaydı okuyup aynı zinciri uygulaması için yeterli olmalı.


## V7.18.0: çizim önbelleklerini yenileme

Kariyer ve simülasyon checkpoint'inin kalıcı alanları, komutlar/RNG ve biçim 5 değişmez; yeni kayıt göçü yoktur. `fieldView` zaten kayıttadır ve deneysel maçta artık `3d` de olabilir. Eski `simulationPlayback.frame` / `simulationDisplayFrame` çizim önbelleklerinde yeni velocity/keeper/temas kopyaları bulunmayabilir. Yüklemede yalnız bu türetilmiş önbellekler mevcut fizik checkpoint'inden yeniden kurulur; kesirli birikim, cursor, fizik/maç saati, skor ve RNG korunur. 3D hata açıklaması WeakMap'tedir, kayda eklenmez. Eski motorun kayıt yolu değişmez.

V7.19.0: `keeperPresentation`, aynı türetilmiş çizim karesindeki gözlenmiş önceki kurtarış/tepki kopyasıdır. Kalıcı checkpoint'e yeni alan veya dalış fazı eklenmez; eski önbellek bu alanı içermese de yüklemede mevcut motor/olay durumundan yeniden kurulur. Bu nedenle kayıt biçimi 5 ve göç zinciri değişmez. Kaydet/devam kalecinin mutlak fizik zamanındaki pozunu yeniden örnekler.

**5 → 6:** `simulationCheckpoint.state.clock.stoppedTicks`, oyun saatine sayılmayan fizik adımlarını tutar (devre hazırlığı ve doğal süreli maçlarda gol sunumu). Ham veya sıkıştırılmış eski aktif maçta alan sıfırla tamamlanır; yeni saatin `pauseHalfPreparation` işareti doğal kayıtlarda açılır, eski referans maçlarda önceki sonuç sözleşmesi için kapalı kalır; eski oynanmış süre geri alınmaz. Checkpoint yükleyicisi bağımsız eski laboratuvar kayıtlarını da kabul eder. Devre hazırlığında fizik/yerleşme ilerler; maç saati, top oyunu, yorgunluk ve sakatlık kontrolü durur. Santra fiziksel olarak hazır olduğunda 45:00’dan devam eder. Bitiş `tick - stoppedTicks === totalTicks` ile tam 90:00’dır; sona geçme aynı borcu hesaba katar.

Format 6 checkpoint’inde isteğe bağlı `ball.control`, gerçek ilk temas zamanı/ofseti/yüksekliği/dikey hızını saklar; kayıt havadan kontrolün ortasında da aynı fizik anından devam eder. Serbest bırakma veya yeni sahiplenmede temizlenir; eski kayıtta bulunması gerekmez.

Format 6 `ball.restart` için tür/takım/kullanan/alıcı, sabit top noktası, hazırlık başlangıcı, aşama, hazır anı, kadro ve oyuncu hedeflerini saklar. Yeniden yükleme hazırlığı baştan oynatmaz. Eski doğal checkpoint’in eksik konum/hedef bilgisi mevcut top ve kadrodan ilk fizik adımında tamamlanır.

Format 6 `defending.engagements` içinde isteğe bağlı `observedHeading`/`observedTurn`, gerçekleşmiş çalım gözleminin tekrar üretilmesini önler. Bunlar hareket/karar hesabına girmez; önceki kayıtta eksikse mevcut yönle başlatılır.

**6 → 7:** Eski ham/sıkıştırılmış deneysel aktif checkpoint'e isteğe bağlı `offside:null` eklenir; RNG, saat, kadro, olaylar ve sonuç yeniden hesaplanmaz. Yeni `ball.restart.delivery` karar türü ve hedefini, `stage:runup` yaklaşmayı; `duel.wallJump.start` barajın gerçek tepki zamanını saklar. Bunlar checkpoint'in normal düz nesne arşivinden kayıpsız geçer. Yeni format 7 kaydı format 6 uygulamada açılmaz. Tekrar görsel kayıtları kalıcı kariyer şemasına yazılmaz.

PR #16 sonrası: mevcut `ball.carry.touchTick` henüz topa dokunulmamış taşıma niyetinde null olabilir. Yeni alan veya göç yoktur; gerçek dokunuşta tam fizik adımı yazılır. Niyet/koruma bekleyişi ve RNG normal checkpoint ile kayıpsız devam eder.

**7 → 8:** Ortak fiziksel servis `ball.flight.cross` ve `crossEventIndex` ile gerçek orta olayını asıl pas sonucuna bağlar. Eski ham/sıkıştırılmış aktif uçuş bu alanları false/null alır; top, olaylar, saat veya RNG yeniden hesaplanmaz. Uçuş yoksa yeni nesne yaratılmaz. Kaydedilmiş restart.delivery mevcut genel nesnede servis hedefi/alıcı kimliğini korur. Görsel tekrar tamponu kalıcı kayda eklenmez. Eski golden karşılaştırmasında yalnız deneysel anahtar kapalıyken şema 8 meta verisi önceki şemaya indirgenir; hiçbir futbol/kariyer alanı silinmez ve golden dosyaları yenilenmez.

**8 → 9:** `ball.carry.skill` isteğe bağlı gerçek hareket niyetidir: kind, defenderId, startedAt, heading, side, phase, ilk top noktası ve son gerçek temas. Eski ham/sıkıştırılmış taşıma bu alanı null alır; mevcut fizik/RNG/kararlar değişmez. Yeni kayıt hareketin ortasından aynı temas dizisiyle devam eder. Tekrar tamponu kalıcı hale getirilmez.

Şema 9'daki hareket olayları, bakmadan pasta isteğe bağlı gazeTargetId/gazeTarget ile gerçek görünen oyuncuyu saklar. Pozlar ve tekrar tamponu kalıcı değildir; görsel hedef ek RNG tüketmez.

**9 → 10:** `passing.technique` isteğe bağlı özel pas hazırlığıdır: kind, ownerId/toId, gerçek sabit top noktası, gerçek yaklaşma/ayak duruşu, yüz yönü, hedef ve readyAt. Eski ham/sıkıştırılmış checkpoint null alır; fizik, olaylar, saat ve RNG değişmez. Hazırlığın ortasında kayıt aynı duruştan ve ayak temasından devam eder. Çizimdeki saf ayak eğrileri kayda girmez.

Gökkuşağı ve sektirmenin ayrı serbest temasları, aynı isteğe bağlı carry.skill kind/phase/startedAt alanını ve mevcut top konum/hızını kullanır. Yeni kayıt alanı ya da şema artışı gerekmez; hareket ortası JSON checkpoint testi temasları ve RNG durumunu korur.

Bu teslimde şema 10 son formattır. Servis (8), carry.skill (9) ve özel pas duruşu (10) göçleri ham/sıkıştırılmış testlerle korunur. Nutmeg ilerlemesi yeni kalıcı previousGap alanı yerine mevcut phase ve gerçek adım segmentini okur; trapIntent karede türetilir. Otomatik tekrar RAM'dedir, arşiv için yeni kalıcı kayıt alanı yoktur. Başarısız adaylar kayda alınmaz.

### 3D kumanda geçişi

Kayıt şeması değişmedi. Kumanda seçimi, dokunuşlar ve bekleyen komutlar kayıt dışında tutulur. Yeniden açılan maç kayıtlı konum ve zamanda Menajer biçiminde devam eder.

**10 → 11:** Devam eden V2 kariyer maçında önceden seçilmiş hücum yaklaşımı eksikse takım taktiğine aktarılır. Ham ve sıkıştırılmış kayıtlar korunur; saat, skor, top, oyuncu konumları ve RNG değişmez. Yeni bir yaklaşım etkinleştiğinde yalnız türetilmiş pas tarama önbelleği geçersiz kılınır. Oyuncunun isteğe bağlı `coachResponse` alanı tepki adımı farkı ve bitiş maç saniyesini saklar. Alan olmayan eski kayıt tarafsız tepkiyle devam eder; moral cevabı yüklemede yeniden uygulanmaz.

## Biçim 12: gerçek V2 yıldız anı kaydı (11 → 12)

Eski highlight tarifleri, transfer sahneleri ve antrenmanda öğrenilen hareketlerin
canlandırmaları aynen kalır; geçmiş maç tarifleri gerçek kayıtmış gibi gösterilmez.
Yeni V2 maçlarında tamamlanmış bir özel hareket veya gerçek kaleci kurtarışının
öncesi ve sonrasındaki motor kareleri kısa bir `recording` nesnesinde saklanabilir.

* `version:1`, `event:{index,kind,playerId,teamId,tick,time,matchTime}`: kaynak olay günlüğündeki sıra, gerçek temas/hareket zamanı ve kariyer maç dakikası.
* `roster:[[id,teamId,number],…]`: olay sırasındaki saha kadrosu. Oyuncu daha sonra transfer olsa da değişmez.
* `frames:[[tick,ballX,ballY,ballHeight,p0x,p0y,…],…]`: 10 Hz motor kareleri, santimetreye yuvarlanmış konumlar ve top yüksekliği. Her karenin oyuncu sırası aynı `roster` ile eşleşir. Olaydan 16 adım önce ve 12 adım sonra; kesintisiz 29 kare.
* Kayıt kapısı: kullanıcı takımından tamamlanmış isimli hareket, özel pas/şut/kontrol veya gerçek hedefe giden şutta yıldız/penaltı kurtarışı. Gözlem amaçlı genel çalım etiketleri kaydedilmez. Kamera, kontrol modu ve 2D/3D seçimi çekirdeğin gözlenmesini değiştirmez. Atlanan maç, eksik ön/son kare, yarı/kadro değişimi veya ara yükleme olduğunda eksik klip üretilmez.
* `data/star-recording.json`: en çok 20 gerçek klip, ayrıca 240.000 JSON karakteri toplam bütçe; oyuncu başına 10 an kuralı devam eder. Eski tarifler toplam klip kotası nedeniyle silinmez. Yeni olayların eklenmesinde eski gerçek klipler elenir; geçersiz/ileriki biçimdeki klip eski tarif olarak açılmaz. Aktif tampon geçicidir, tamamlanmış klip kariyer kaydını izler.
* Arşiv izleyicisi gerçek koordinatların 2D tekrarını, saniye seçimini ve top yüksekliğini gösterir. Bu biçim kemik/rig animasyonu kaydetmez; 3D koreografi veya video değildir. Canlı otomatik 3D tekrar tamponu değişmedi.

## Biçim 13: gerçek V2 yıldız anının 3D motor kaynağı (12 → 13)

Biçim 12'nin tüm kayıtları okunur. Yeni kayıtların isteğe bağlı `recording.scene`
alanı, aynı 29 motor karesinin yön, hız, rol, kaleci/temas/ayak hareketi verileriyle
birlikte gerçek V2 sunum girdisini LZW sıkıştırmasıyla saklar. Giriş verisi
`captureSimulationFrame` çağrısı ile gerçek motordan alınır; tekrar anında motor
çalıştırılmaz. Gerçek temas olayları ve kesirli temas zamanları kaynakta korunur.
Saha, top ve oyuncu rig'i canlı maçın mevcut sunum kodundan yeniden çizilir;
bu, geçmiş bir 3D görüntünün piksel/kemik kaydı değildir. Aynı motor kareleriyle
oluşturulan rig tamponu ileri-geri sarılır ve üç kamera seçilebilir.

Klip başına en çok 140.000 sıkıştırılmış karakter, açılmış veri için 1.000.000
karakter sınırı, toplam 560.000 sıkıştırılmış karakterlik 3D bütçesi vardır.
Kota dolarsa en eski 3D yan veri elenir, gerçek 2D klibi silinmez. Geçersiz/eksik
3D yan veri veya WebGL hatasında gerçek 2D tekrar kalır. Kulüp ve forma adları
olayın gerçekleştiği maçtan saklanır. Eski canlandırma tarifleri değişmez.

Tamamlanmış uzun çalımlar için (ör. Bergkamp ve Flair bacak arası)
`event.startedAt` varsa klip, olaydan 16 adım önceye ek olarak başlangıçtan
iki gerçek motor adımı öncesine kadar genişler. En çok 50 gerçek kare ve yine
12 son kare saklanır; eski 29 karelik kayıtlar değişmeden geçerlidir. Başlangıç
eksik veya sınır dışında ise tam hareket kaydı üretilmez. İlk Bergkamp dokunuşu
tek başına başarı değildir; yalnız motorun tamamlanan `skill` olayı arşivlenir.
3D tekrar, normal canlı tekrar süresini değiştirmeden kaydın tam süresini açar.

## Biçim 14: V2 kariyer eşitliği (13 → 14)

Bu dört isteğe bağlı alan tek göç adımında tamamlanır.

### Rakip teknik direktör kimliği

Yeni V2 kariyer maçında rakip takımın `coachStyle` alanı, kulübün başlangıç
taktik karakterini ve skor/dakika tepkisini taşır. Aktif maç checkpoint'inde
kaydedilir. Önceki aktif maçlar `null` ile göç eder ve başladıkları taktik
davranışı, skor, saat, fizik ve RNG durumunu korur. Yeni maçlarda etkinleşir;
V1 kayıtları ve bağımsız laboratuvar senaryoları değişmez.

### V2 doğal mevki profili

Yeni kariyer maçında her oyuncunun `positionProfile` alanı doğal mevkiyi,
etkilenebilen temel becerileri ve kaleci değerlerini taşır. `positionSuitability`
mevcut rolün uyumudur. Aktif maçta değişen kondisyon temel profile geri
yazılmaz. Eski aktif checkpoint'teki profil bulunmadığında `null` ile
göç edilir, mevcut fizik, RNG ve beceriler korunur. V1 kayıtları değişmez.

### V2 kariyer oyuncusu maç özellikleri

Yeni kariyer maçında `attributes.careerTraits` içinde yaş, moral, özgüven,
motivasyon ve baskı; `attributes.offBall` içinde topsuz oyun yeteneği taşınır.
Maç içi moral değişimi bu kopyadadır; kariyer kaydı doğrudan değiştirilmez.
Önceki aktif kariyer maçlarında `careerTraits: null` ile eski fizik ve beceri
davranışı aynen korunur. Laboratuvar ve V1 kayıtları değişmez.

V2 yedek oyuncu talimatı: mevcut oyuncu `instruction` anahtarı, bekleyen oyuncu değişikliğinin oyuncu verisinde isteğe bağlı taşınır; ilk yasal duruşta sahadaki oyuncuya aktarılır. Komut ve oyuncu checkpoint'leri zaten düz nesne olarak saklanır. Talimatı olmayan veya eski bekleyen değişiklik dengeli davranışı korur; yeni zorunlu alan ya da şema göçü yoktur.

Canlı V2 yardımcı antrenör, tarihî `assistantNote` ve `assistantCooldown` alanlarını yeniden kullanır. Aynı cooldown haritasında `liveScan` ve `liveNote` maç dakikası anahtarları tutulur; eksik anahtar bir sonraki uygun canlı aralıkta normal şekilde tamamlanır. Kayıt şeması, motor checkpoint'i ve RNG değişmez.

### V2 maç istatistikleri

Doğal saatli aktif kariyer checkpoint'indeki oyuncunun `workload.offBallRun` alanı isteğe bağlı koşu başlangıcı, son adım ve bir kez sayılmış olma bilgisidir. 13 → 14 geçişinde devam eden doğal kariyere boş gözlem eklenir; tarihî referans ve V1 kayıtları değişmez. `offBallRun` yalnız gözlem olayıdır. Yeni pas olayındaki `direction` ve şut olayındaki `assistId` gerçek ilerletici/kilit pası hesaplamak için kullanılır. Önceki şutlarda bu kaynak yoksa yalnız gerçek gol asistleri sayılır. Eski paslara yön/ilerleme uydurulmaz. Aktif kariyerde eski korner/orta/ofsayt toplamları saklanmış motor olaylarından yeniden hesaplanır; kaydedilmiş tarihî sonuçlar değiştirilmez. Yeni takım istatistikleri ve oyuncu `progressivePasses` değeri mevcut istatistik nesnesindedir; arşiv sıkıştırma biçimi korunur.

### Şema 14 → 15: kaleci volesi hazırlığı

V2 aktif maçının motor kontrol noktası, yalnızca elden vole hazırlanırken isteğe bağlı `ball.keeperPunt` taşır. Alıcı, bırakma ve vuruş adımları ve varsa bırakma konumu kaydedilir. Eski kayıtta bu alanın olmaması hazırlık yok demektir; skor, fizik saati ve diğer veriler değişmez.

Vuruş sonrası denge adımı sürüyorsa kalecinin isteğe bağlı `keeper.puntRecoveryUntilTick` alanı normal konumlanmanın ne zaman geri döneceğini saklar.

### Şema 15 → 16: oyuncu yüzleri

Her oyuncuya kalıcı bir `face` verilir (`core/players/player-faces.js` `giveCareerFaces`). Başlangıç kadrosundaki oyuncular `data/squad.json`'daki kendi yüzünü alır; diğerleri kendi yüzünü alır (biçim 18'e kadar hazır yüzlerden, takımında en az kullanılanı). Sonuç yalnız kayda bağlıdır: aynı kayıt her açılışta aynı yüzleri verir. Satışa çıkmış harika çocuk, kulübündeki kaydıyla aynı yüzü taşır.

Aktif maç `simulationFaces` alanında oyuncu kimliği → yüz eşlemesini `simulationNames` yanında taşır; yıldız anı kayıtlarının `scene.match` bilgisi de onu saklar. Alanı olmayan eski maç ve kayıtlarda yüz, iki kulübün oyuncularından isimle bulunur (`core/match/match-looks.js`); göç gerekmez.

### Şema 16 → 17: oyuncu bedenleri

Her oyuncuya kalıcı bir `body` verilir (`core/players/player-body.js` `giveCareerBodies`): boy, kilo ve yapı. Başlangıç kadrosundaki oyuncular `data/squad.json`'daki kendi bedenini alır; diğerlerininki kimliğinden, isminden, mevkisinden, oyuncu tipinden ve yaşından hesaplanır, bu yüzden aynı kayıt her açılışta aynı bedenleri verir. Satışa çıkmış harika çocuk, kulübündeki kaydıyla aynı bedendedir. Özellikler, OVR ve devam eden maç değişmez.

Aktif maç ve yıldız anı kaydı, yüzlerin yanında isteğe bağlı `simulationBodies` alanında oyuncu kimliği → beden eşlemesini taşır. Alan yoksa beden aynı yoldan, iki kulübün oyuncularından bulunur.

### Şema 17 → 18: herkesin kendi yüzü

`face` artık 48 hazır yüzden birinin numarası değil, yüzün metin olarak tarifidir (`core/players/player-faces.js` `partSharedFaces`). Kendi kadromuzdaki herkesin yüzü aynı kalır: numara, o yüzün tarifine çevrilir; bugünkü yaşında bugünkü gibi görünür, bundan sonra oyuncuyla yaşlanır. Rakip kulüplerde, akademide ve transfer listesinde bir yüzü ilk taşıyan oyuncu onu korur; aynı yüzü taşıyan diğerleri isminden, yaşından ve bedeninden üretilen kendi yüzünü alır. Sonuç yalnız kayda bağlıdır: aynı kayıt her açılışta aynı yüzleri verir. Satışa çıkmış harika çocuk, kulübündeki kaydıyla aynı yüzü taşır. Kayıt yaklaşık 26 KB büyür.

`simulationFaces` artık oyuncu kimliği → `tarif@yaş` eşlemesidir; tekrar, oyuncuyu o günkü haliyle gösterir. Eski maç ve kayıtlardaki numaralar olduğu gibi okunur.

### Şema 18 → 19: vuruş hazırlığı

V2 aktif maçının motor kontrol noktası, yalnızca bir vuruş hazırlanırken isteğe bağlı iki alan taşır:

- `ball.strike`: vuran oyuncu (`playerId`), eylem (`action`: `pass`/`shot`), hazırlığın başladığı an (`beganAt`), vuruşa karar verilen an (`committedAt`) ve temas anı (`contactAt`); tuş hâlâ basılıysa ikisi de `null`, ayak tekniği ve ayak (`technique`, `foot`), nişan (`target`, `lofted`, `style`), Oyuncu modunda istek (`request`, `receiverId`, `crossTarget`), santrada seçilen pas (`pass`).
- `ball.keeperThrow`: elle atan kaleci (`keeperId`), seçilen alıcı (`outlet`), topun elden çıkacağı adım (`releaseTick`).

Alanın olmaması hazırlık yok demektir; eski açık maçlar skor, fizik saati ve top konumu değişmeden devam eder. Vuran oyuncu topu kaybederse `strike` silinir, kayıtta asılı vuruş kalmaz.

### Şema 19 → 20: vücut teması

V2 aktif maçının motor kontrol noktası isteğe bağlı üç alan taşır:

- `player.weight`: oyuncunun kilosu (kg), bedeninden gelir. Rakibe karşı yerini koruma gücüne girer. Alan yoksa `match-sim-bodies.json` `hold.defaultWeight` kullanılır.
- `player.push`: onu son iten oyuncu (`byId`), itişin yönü ve hızı (`x`, `y`, m/sn), başladığı ve son sürdüğü adım (`sinceTick`, `lastTick`), sendeletip sendeletmediği (`staggers`). Yalnız çizim okur; bir sonraki itiş buna eklenir.
- `ball.taking`: rakibin topuna ayağıyla giden oyuncu (`playerId`) ve en geç varacağı adım (`untilTick`). Top el değiştirince silinir.

Bu alanların olmaması kilosu bilinmeyen, itilmemiş oyuncu ve kimsenin gitmediği top demektir. Eski açık maçlar skor, saat ve top konumu değişmeden devam eder.

### Şema 20 → 21: ikili mücadele

V2 aktif maçının motor kontrol noktası isteğe bağlı alanlar taşır:

- `player.duel.unsteady`: dengesini kaybetmiş oyuncu. Türü (`kind`: omuzda geçilen `outmuscled`, boşa müdahale eden `lunge`, tek dizi yerde `knee`, düşen `fall`), savrulduğu yön (`x`, `y`), başladığı ve biteceği adım (`sinceTick`, `untilTick`).
- `player.push.blow`, `player.push.punished`: itişin ne kadar sert geldiği (m/sn) ve bu itişe faul çalınıp çalınmadığı.
- `defending.shoulderRun`: omuz omuza koşan iki oyuncu (`defenderId`, `carrierId`), başladığı adım (`sinceTick`), kaç adım yaslanacakları (`lasts`) ve şimdiye dek yaslandıkları (`leant`), savunmacının birikmiş üstünlüğü (`gained`) ve mücadelenin küçük şans payı (`luck`).
- `defending.standing`: topla duran oyuncu (`playerId`), ne zamandır durduğu (`sinceTick`, `stoodTick`), baskının başladığı adım (`pressedSinceTick`), tek savunmacının denediği yan ve sıradaki yan değiştirme adımı (`way`, `feintTick`).

Bu alanların olmaması dengede oyuncu, mücadelesiz koşu ve duran kimsenin olmaması demektir. Eski açık maçlar skor, saat ve top konumu değişmeden devam eder.

### Şema 21 → 22: topa bakan kaleciler ve savunmacılar

V2 aktif maçının motor kontrol noktası isteğe bağlı alanlar taşır:

- Şut olayının `keeper.meeting` alanı: kalecinin topla nasıl buluşacağı. Tekniği (`technique`), anı (`time`), harekete başladığı an (`startsAt`), yanı (`side`, `forward`), yetişip yetişmediği (`reached`), durduğu yer (`from`), topa değdiği ya da parmaklarının bittiği yer (`point`, `lateral`, `height`); yere düştüyse indiği yer ve anlar (`landing`, `landsAt`, `risesAt`, `upAt`).
- Şut olayının `keeper.corner` alanı: şutun gittiği köşe (`left`, `right`), kaleden bakınca. Kaleci aynı köşeyi bundan hatırlar.
- `keeper.down`: kalecinin yere indiği yer ve oraya kaç adımda kayacağı (`x`, `y`, `slideTicks`). Kalkınca silinir.
- `keeper.asked`: yerde yatarken ondan istenen pas (`toId`, `kind`). Ayağa kalkınca oynar.
- `keeperClaim` olayında topun yüksekliği (`height`) ve kalecinin yeri (`keeperPosition`). Yalnız çizim okur.
- `motionMode: 'watch'` ve `facingTarget`: yer değiştirirken gözü topta olan oyuncu ve baktığı yer. Her adımda yeniden kurulur.

Bu alanların olmaması ayakta, topla henüz buluşmamış kaleci demektir. Eski açık maçlar skor, saat ve top konumu değişmeden devam eder.

### Şema 22 → 23: dönen top

V2 aktif maçının motor kontrol noktasında:

- `ball.spin` (`x`, `y`, `up`): topun dönüşü, saniyede radyan, motorun kendi eksenlerinde (saha boyu, saha eni, yukarı). Yerdeki top ilerlediği yöne yuvarlanır, havadaki eski top dönmez.
- `goal` olayının `ballOver` alanı: topun çizgiyi geçerkenki yeri, hızı ve dönüşü; ağa giden yolu çizim bundan bulur. `ballOut` olayının `ballExit.spin` alanı aynısını auta giden top için yapar. İkisi de isteğe bağlı.
- `ball.control.comesOn`: yüksek top oyuncunun olmuş ama henüz gövdesine varmamışsa, geldiği yolun başı; `firstTouch` olayının `met` alanı topun ona nerede ve ne zaman değdiğidir. İkisi de isteğe bağlı.
- `ball.shot.curveAcceleration` ve `ball.flight.landingSpeedFactor` kalktı: falso ve düşüşte yavaşlama artık topun dönüşünden çıkar.

Dönüştürme topu yerinden oynatmaz. Eski kayıtta havada olan top hava direncini bilmeden vurulmuştu; aynı yere, aynı sürede düşecek hıza çevrilir. Skor, saat, oyuncular ve rastgelelik değişmez.

### Şema 23 → 24: koşarken çalım

V2 aktif maçının motor kontrol noktası isteğe bağlı değerler taşır:

- `ball.carry.skill.onTheRun`: çalım koşarken yapılıyor. Olmaması, duran oyuncunun çalımı demektir.
- `ball.carry.skill.kind` artık `dash` da olabilir: topu rakibin yanından vurup koşmak.
- `player.duel.unsteady.kind` artık `wrongFooted` da olabilir: bir çalıma kanıp ağırlığı ters ayağında kalan savunmacı.
- `player.motionMode` artık `sharpTurn` da olabilir: topla dönmek için ayağını basmış oyuncu. Her adımda yeniden kurulur.

Eski açık maçlarda bunların hiçbiri yoktur; skor, saat ve top konumu değişmeden devam eder.

### Şema 24 → 25: oyuncunun savunması ve beklemeyen duran toplar

V2 aktif maçının motor kontrol noktası isteğe bağlı değerler taşır:

- `defending.called` (`playerId`, isteğe bağlı `openSinceTick`): oyuncunun topa çağırdığı ikinci adam ve topu önünde açık gördüğü an. `defending.sentBackTick`: geri gönderildiği an; baskı bir süre eldeki adama geçer.
- `player.duel.tackle.manual`: ayağı oyuncu uzattı. `pastAim`: ayağın hedeflediği topun kaç metre ötesinde durduğu; yokluğu eski davranıştır.
- `ball.restart.stage` artık `held` da olabilir: atıcı topu eline aldı, henüz atmıyor.
- `ball.restart.askers`: taçta yaklaşıp pas isteyen arkadaşlar. `isQuick`: oyuncu hızlı kullandı. `isAsked`: hazır olduğu oyuncuya söylendi.

Eski açık maçlarda bunların hiçbiri yoktur; skor, saat ve top konumu değişmeden devam eder. Duran topta kaydedilmiş maç, kaldığı yerden yeni kurallarla oynanır.

### Şema 25 → 26: hava topu

V2 aktif maçının motor kontrol noktası isteğe bağlı değerler taşır:

- `player.height`: oyuncunun boyu (cm), bedeninden gelir; alnının yüksekliğini belirler. Alan yoksa `aerial-play.json` `body.usualCentimetres` kullanılır.
- `player.duel.leap`: topa yükselen oyuncu. Yerden kesildiği, en yükseğe çıktığı, topa dokunmak istediği ve yere indiği an (`takeoffAt`, `apexAt`, `contactAt`, `landsAt`), ne kadar yükseldiği (`lift`), topu nerede ve hangi yükseklikte beklediği (`place`, `height`), baktığı yer (`face`), koşarak mı çıktığı (`runs`), mücadeleyi kaybedip kaybetmediği (`isLost`), temastan hemen önce belli olan kazananda yendiği rakip (`beats`). Akrobatik vuruşta ayrıca türü (`kind`: `bicycle`, `scissorVolley`, `divingHeader`), topa uzaklığı (`standsOffMetres`) ve vurup vurmadığı (`isStruck`). İnince silinir.
- `player.motionMode` artık `leap` da olabilir: sıçrayan oyuncu. Her adımda yeniden kurulur.
- `player.role` artık `aerial` da olabilir: havadaki topa giden oyuncu.
- `ball.restart.delivery.runs` ve `side`: kornerde ön direğe, ortaya ve arka direğe koşan oyuncular ve kornerin kullanıldığı yan.
- `ball.restart.delivery.shortId`: kısa korner için yaklaşan oyuncu. `delivery.served`: oyuncu korneri nereye kullandı (`nearPost`, `centre`, `farPost`, `short`).
- Olaylar: `aerialDuel`, `leap`, `aerialMiss`, `acrobaticPreparation`; `aerialContact` olayında `manner`, `quality` ve oyuncu bastıysa zamanlaması `timing` (0-1); `foul` olayında `inTheAir`.

Oyuncunun hava topu isteği (`airRequest`) kaydedilmez: basış, dokunma ekranının anlık durumudur.

Eski açık maçlarda bunların hiçbiri yoktur; skor, saat ve top konumu değişmeden devam eder.

### Oyuncunun pası (biçim değişmez)

`ball.flight.called`: pası oyuncu verdi, alıcı topu bekliyor ve vuruşla birlikte harekete geçer. `feet`: topu karşılamaya koşar. `run`: ara pası; koşusuna devam eder, rakip de yetişecekse topa döner. İsteğe bağlıdır; yokluğu takımın kendi pası demektir, bu yüzden göç yoktur.

### Parmağın payı (biçim değişmez)

`defending.finger`: Oyuncu modunda elindeki adam (`playerId`) için halkanın hesabı: topun en son açık olduğu adım (`openTick`), oyuncuya en son söylendiği adım (`toldTick`), bekleyen ayağın en geç adımı (`waitsUntilTick`), son basışlar (`presses`) ve tuşa art arda basmanın sayıldığı son adım (`hammersUntilTick`). İsteğe bağlıdır; yokluğu "henüz bakılmadı" demektir, bu yüzden göç yoktur. Bilgisayarın maçlarında hiç oluşmaz.

### Pil dostu ve Titreşim ayarları (kayda girmez)

"Pil dostu" ve "Titreşim" kariyere değil telefona aittir: tarayıcıda ayrı `footsteps-battery-saver` ve `footsteps-vibration` anahtarlarında durur, yedeğe ve içe aktarmaya girmez. Anahtar yoksa Pil dostu kapalı, Titreşim açıktır.

### Oyuncu düzenleyicinin yazdıkları (biçim değişmez)

Ayarlar altındaki düzenleyici (`modes/manager/player-editor`) yeni zorunlu alan eklemez, bu yüzden göç yoktur. Elle verilen özellikler `profile.adj` içinde sabit fark olarak durur: oyuncu oradan gelişmeye, yaşlanmaya ve antrenmana devam eder. Bir lig kulübünde ilk değişiklikte o kulübün bütün oyuncularına o güne kadar görünen forma numaraları (`number`) yazılır; böylece ilk on birde yer değişince kimsenin numarası kaymaz. Elle oluşturulan lig oyuncusunun kimliği `opp-own-<sıra>` biçimindedir. Akademideki adayda isteğe bağlı `adj` aynı farkları taşır ve A takıma çıkışta profiline geçer; düzenlenen aday `pinned` olur, yeni rapor onun yerini almaz. İsimlerde yalnız harf, rakam, boşluk, nokta, kesme ve tire bulunur.

## V2 üretim sınırı: açık V1 maçı

Kayıt şeması değişmedi. Tamamlanmış eski maçları olan kariyerler ve
V2 ile devam eden aktif maçlar mevcut kayıt yolu ile açılır.
V1 ile yarıda bırakılmış (veya sonucu henüz kariyere işlenmemiş) bir
aktif maç V2 fiziğine dönüştürülmez: eski motorun kariyere işlemiş
olabileceği kart, kondisyon ve süreleri ikinci kez yazma riski vardır.
Bu durumda oyun ayrı bir bilgilendirme ekranı gösterir; maç ilerlemez,
aktif kayıt silinmez ve kariyer yedeği indirilebilir. Kullanıcı ancak
kendi açık onayıyla kariyeri sıfırlayabilir veya başka bir yedek
yükleyebilir. Eski sürümde maç tamamlanmış yedek normal şekilde açılır.
Tarihî test fikstürleri eski motoru açıkça yüklemeye devam eder.

## Penaltı gol beklentisi

Yeni kariyer penaltılarının olay kaydında `xg` raporlama değeri 0,75,
`evaluationXg` ise oyuncu puanını değiştirmemek için mevcut vuruş
değerlendirmesidir. İsteğe bağlı alan mevcut olay günlüğü ile saklanır;
eski olaylarda puanlama `xg` alanını kullanmaya devam eder.
Eski kayıtların istatistikleri geriye dönük değiştirilmez.

Açık oyun şutları da kalibre edilen raporlama xG'sini `xg` alanında,
mevcut karar/puanlama değerini `evaluationXg` alanında saklar.
Doğrudan frikikler eski hesabı kullanır. Eski kayıtlar yeniden
kalibre edilmez; eski puan hesapları korunur.
