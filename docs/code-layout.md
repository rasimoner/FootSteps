# Kod düzeni

Ortak saat: `core/sim/simulation-clock.js` sabit fizik adımından fizik ve maç saatini üretir; `data/match-duration.json` süre seçeneklerini, `core/match/duration-setting.js` saf tercih doğrulamasını ve hız tuşlarının gerçek hızını tutar. Süresiz girdi laboratuvarın 5.400 fizik saniyelik referansını korur.

Kariyer bağlantısı: `core/match/career-input.js` gerçek kadro/yuva/özellik/taktik girdisi; `career-events.js` metre → saha yüzdesi ve Türkçe olay; `career-ratings.js` olaydan oyuncu sayaçları/reyting. `core/engine/experimental-input.js`, `experimental-match.js`, `experimental-events.js`, `experimental-players.js` mevcut `M` ile komut/olay/kariyer köprüsü. `modes/manager/experimental-settings.js` maç süresini yönetir. `core/presentation/sim/career-pitch.js` numaralı/renkli 2D saha.

Duran top sunumu: `core/presentation/sim/scene-restart-feet.js` duran topa yapılan her vuruşta (frikik şutu ve pası, korner, penaltı) destek ayağını son adımda çime yerleştirir ve vuruş boyunca aynı noktada tutar; koşusu olmayan oyuncu durduğu yerden vurur. Vuran ayak havalanan topu değil kaydedilmiş vuruş noktasını esas alır. Maç motoru ve tekrar verisinin kaynağı değişmez.

Yere basan ayak: `core/presentation/sim/scene-boot.js` ayakkabıyı çime koyan tek yerdir (taban düz, topuk kalkık veya dönük; vücut ayağın üstüne iner). Vuruş, duran top, rabona, kaleci degajı, ayakta müdahale, alma dönüşü ve beceriler bunu kullanır. `newview/standing-foot.js` aynı işi sahnelenmiş hareketler için yapar; yere basan parmak ucu yüksekliği (`STANDING_TOE`) yalnız orada tanımlıdır. Bütün maçta basan ayağın tek sorumlusu `scene-footing.js`'tir: ayak ya çimdedir ve kalkana kadar yerinden oynamaz, ya havadadır (`scene-footing-step.js`), ya da topa, vuruşa veya beceriye verilmiştir (`scene-boot-claims.js`). `newview/gait.js` adım ritmini gerçek hızdan bulur, `scene-stride-fit.js` adımı gidilen yöne ve uzunluğa uydurur, `scene-balance.js` gövdeyi frene ve dönüşe yatırır. Ayağın ve dizin kareden kareye hızını `scene-boot-pace.js` ve `scene-knee-pace.js` tutar (titremeyi bunlar önler), ayağın çime inişini `scene-plant.js`, bacağın ne kadar gerildiğini `scene-leg-stretch.js` hesaplar. `newview/leg-reach.js` bacağı istenen noktaya büker, `newview/leg-joints.js` kalça, diz ve bileğin insan sınırlarını tutar (`data/match-sim-leg-joints.json`), `scene-off-feet.js` ayakta olunmayan pozları tanır (kayma, düşme, dalış), `scene-last-pose.js` oyuncuyu o poza son çizilen duruşundan geçirir. Kayan oyuncunun ayağını topa `scene-slide-feet.js` uzatır; topa uzanmanın ortak hesabı `scene-ball-reach.js`'tedir. Ağır çekim tekrarda iki kayıt arasındaki ayağı `newview/replay-boots.js` yerinde tutar. Kaleciler aynı yoldan geçer. Değerler `data/match-sim-footing.json`. Testler: `steady-legs` (titreme), `replay-contact`, `planted-feet`, `standing-foot`, `strike-support-foot`, `running-steps`; ölçü `tests/support/boot-sole.cjs`'teki gerçek ayakkabı tabanıdır.

Top sürerken ayak ve top: motorun topu değişmez, çizim kendi topunu yuvarlar (`core/presentation/sim/scene-dribble-ball.js`). `scene-carrier-path.js` oyuncunun az sonraki yolunu, `scene-touch-plan.js` sıradaki dokunuşu (hangi ayak, ne zaman, nasıl) bulur, `scene-touch-reach.js` hangi dokunuşun rahat olduğunu söyler, `scene-body-heading.js` topla dönenin gövdesini çevirir, `scene-dribble-feet.js` ayağı topa götürür, `scene-ball-clearance.js` topa değmeyen bacağı etrafından dolandırır, `scene-leg-shape.js` bacağın biçimini, `scene-ball-return.js` topun motorun topuna dönüşünü, `scene-rolling-ball.js` kendi hâline bırakılan topun yuvarlanmasını tutar. `scene-actors.js`'in `apply` işlevi çizilen kareyi döndürür: gölge, kamera ve tekrar topu oradan alır. Testler: `ball-at-feet`, `ball-at-feet-moves`, `turn-with-ball`, `turn-with-ball-in-play`, `touch-reach`, `carrier-path`, `carrier-heading`, `leg-shape`; ölçüm: `npm run sim:ball-report`, dönüşlerde topun arkada kalması `npm run sim:turn-report` (`tools/turn-report/`: `breakaway.cjs` önizleme kayıtlarından çıkışlar, `sudden-turns.cjs` izlenen maçlardaki ani dönüşler, `left-behind.cjs` sonucun okunması).

Eklemler ve geçişler: `scene-thigh-control.js` uyluğa inen topta dizi topun altına kaldırır; `scene-action-entry.js` çalıma, kafaya ve müdahaleye son karedeki pozdan geçirir, `scene-ankle-pace.js` havadaki ayağın bileğini yavaşlatır. Testler: `leg-joints`, `human-legs`, `action-entry`; ölçüm: `npm run sim:joint-report` (`tools/joint-report/`).

Vücut teması: `core/sim/body-contact.js` iki gövdeyi ayırır (hızları değiştirir, yerleri değil), `body-hold.js` kimin yerini koruduğunu kilo, güç, yön ve top saklamadan bulur, `body-push.js` itişi oyuncunun üstüne yazar (`player.push`), `body-paths.js` yoldaki oyuncunun etrafından dolaştırır ve takım arkadaşlarına yol verdirir. `ball-taking.js` rakibin topunun ancak ayak değince alınmasını ve o ayağın çizime önceden haber verilmesini tutar. `standing-pressure.js` topla duran oyuncuya baskıyı, `owned-ball-shoulder.js` omuz omuza koşuyu, `unsteady.js` denge kaybını, `push-consequences.js` itilenin sendelemesini ve arkadan itme faulünü, `lost-ball.js` yerdeki oyuncunun bıraktığı topu tutar. Çizimde `core/presentation/sim/scene-jostle.js` omuz, kol, gövde ve denge adımını itişten ve iki oyuncunun arasındaki yerden çizer, düşüşler `scene-falls.js`'te (pozları `match3d/newview/fall-actions.js`); topa uzanan ayak `scene-dribble-feet.js` ve `scene-dribble-ball.js`'tedir. Değerler `data/match-sim-bodies.json` ve `data/match-sim-bodies-view.json`. Testler: `body-contact`, `body-paths`, `ball-taking`, `standing-pressure`, `career-running-shoulder`, `losing-balance`, `shielding`, `body-contact-view`, `tackled-player-view`, `body-contact-save`; ölçüm: `npm run sim:body-report` (`tools/body-report/`: `meetings.cjs` yaklaşmalar, `changed-hands.cjs` ve `boot-on-ball.cjs` el değiştiren top, `drawn-bodies.cjs` çizilen gövdeler, `career-half.cjs` oynatılan maç) ve `npm run sim:pressure-report` (`tools/pressure-report/standing-carrier.cjs`: boş joystickle duran oyuncunun topu ne kadar sakladığı).

Takım savunması (kariyer kuralları): `core/sim/team-defence.js` topu olmayan takımın işlerini sırayla dağıtır: basan, pas yolunu kesenler, örten, adam tutanlar, orta beklenirken direkler ve penaltı noktası, dönen top; kalanlar pas yolunda durur. `press-choice.js` topçunun önünü ilk kimin keseceğini bulur ve pas daha yoldayken alıcıyı okur; `lane-shutting.js` biri topçuya giderken en tehlikeli kısa pasın yoluna girecek ikinci adamı seçer; `challenge-judgement.js` kimsenin yönetmediği savunmacının ne zaman ayağını uzatacağına, ne zaman kayacağına, ne zaman yalnız karşısında duracağına karar verir; Değiştir düğmesi de (`core/match/team-control.js`) aynı sıralamayı kullanır. `back-line.js` dörtlü çizginin yerini, `defensive-marking.js` ceza sahasındaki rakiplerin paylaşımını, `loss-reaction.js` top kaybından sonraki ilk saniyeleri, `own-goal.js` kendi kalesine göre yer hesabını tutar. Hücumda `timed-run.js` çizginin arkasına zamanlanmış koşuyu verir. Hiçbiri kayda yeni alan eklemez. Değerler `data/match-sim-team-defence.json`. Testler: `team-defence`, `computer-challenge`, `best-defender`, `loss-reaction`, `timed-run`; ölçüm: `npm run sim:defence-report`, müdahalelerin başarısı ve topu geri alma `npm run sim:attack-report`.

Takım hücumu (kariyer kuralları): sayılar `data/match-sim-attack.json`'da. `core/sim/pass-room.js` ve `pass-lane.js` bir pas yolunun kaç metre boş olduğunu topun ve ayakların gerçek yolundan hesaplar; `pressed-outlet.js` baskı altındaki çıkışları (kısa, duvar, geri, boş kanat), `pressing-distance.js` baskının uzaklığını, `holder-choice.js` baskının koruma ve sürmeye bedelini verir. Topsuz arkadaşlar: `career-helpers.js` işleri sırayla dağıtır; `support-spots.js` ayağa gelenler, `fast-break.js` top kapılınca koşanlar. Kale önü: `keeper-duel.js` kaleciyle baş başa, `chance-choice.js` daha iyi yerdeki arkadaş, yaklaşma, uzaktan şut ve kötü şansı bırakma. `team-character.js` zihniyet, tempo ve pas stilini bu kararlara katar. Karar sırası `owner-options.js`'te: önce kale önü planı, yoksa en yüksek puan. Test: `computer-attack`; ölçüm: `npm run sim:attack-report` (`tools/attack-report/`: `attacks.cjs` ataklar nereye varıyor ve neyle bitiyor, `shots.cjs` şutlar ve bire birler, `helpers.cjs` baskı altındaki topçunun seçenekleri, `defenders.cjs` savunma: müdahalelerin sonucu iyi ve zayıf savunmacıya göre, kaymalar, topu 8 saniyede geri alma, ilk dokunuşta en yakın rakip).

Hava topu (kariyer kuralları): bütün sayılar `data/aerial-play.json`'da. `core/sim/leap-body.js` bir oyuncunun alnını boyu, gücü ve koşusuyla ne kadar yükseğe çıkardığını, `head-meeting.js` topla nerede ve ne zaman buluşacağını, `leap.js` sıçramanın kendisini (çömelme, kalkış, tepe, iniş), `paced-run.js` topun düşeceği yere erken varmadan koşmayı hesaplar. `aerial-challenge.js` havadaki her topta her takımdan kimin çıkacağını seçer (`ball-in-the-air.js` topun ortada olup olmadığını söyler), `aerial-duel.js` iki rakipten kimin kazandığına ve itme fauluna karar verir. `leap-foresight.js` sıçrayanın topa gerçekten yetişip yetişmeyeceğini önceden hesaplar, `leap-room.js` aynı topa çıkan iki rakibe birbirini itmeyecekleri kalkış yerlerini verir; yetişmeyecek olan sıçramaz. `header-choice.js` şut, indirme, aktarma ya da uzaklaştırmayı seçer, `header-flight.js` topun alından çıkış yönünü ve hızını gelen toptan bulur. `cross-spots.js` ön direk, penaltı noktası ve arka direği, `corner-plan.js` kornerde kimin nereye koştuğunu ve kimin kimi tuttuğunu, `corner-second-ball.js` her takımdan ceza sahası dışında bekleyen birer oyuncuyu, `cross-runs.js` oyun içi ortadaki koşuları verir. `acrobatics.js` röveşata, uçarak kafa ve yan makas volenin koşullarını, `acrobatic-strike.js` vuruşu, ıskayı ve tehlikeli ayağı işler. Testler: `aerial-leap`, `aerial-reach`, `aerial-challenge`, `aerial-acrobatics`; ölçüm: `npm run sim:aerial-report` (`tools/aerial-report/`).

Oyuncunun hava topu (yalnız eylem kararı; fizik yukarıdakiyle aynı): `core/presentation/santra/tap-count.js` tuşa kaç kez üst üste basıldığını sayar, `core/match/air-request.js` bunu havadaki top için isteğe (`airRequest`) çevirir ve top birinin olunca siler, `core/match/high-ball-man.js` yüksek topa çıkacak oyuncuyu seçili yapar. Motor tarafında `core/sim/steered-man.js` yönetilen oyuncuyu ve isteğini adım boyunca tutar (kaydedilmez), `press-timing.js` basışın zamanlamasını 0-1 arası puanlar, `coming-in-the-air.js` topun kime havadan geldiğini, `asked-header.js` istenen ya da basılmayınca yapılan kafa vuruşunu, `under-the-ball.js` topun altına koşu yardımını, `served-corner.js` joystickin gösterdiği korner yerini hesaplar. Testler: `player-air-ball`, `player-air-ball-pad`, `career-corner-target`; ölçüm: `npm run sim:aerial-report -- --player`.

Hava topunun çizimi: `core/presentation/sim/scene-leap.js` motorun sıçrama kaydını okuyup hangi hareketin ne zaman oynanacağını, `scene-leap-body.js` bedenin çömelip kalkmasını ve düşen bir taş gibi inip çıkmasını, `scene-forehead.js` alnın tam topa gelmesini sağlar. Pozlar `match3d/newview/leap-actions.js`'te (yerinde, koşarak, yükselmeden, uzaklaştırma, sıyırma, yere çakma, mücadeleyi kaybeden). `scene-acrobatics.js` uçarak kafa ile yan makas voleyi, `scene-bicycle.js` röveşatayı çizer; yere iniş ve kalkış pozları `newview/acrobatic-actions.js`'te, bedeni yatıran `scene-lay-over.js`, pozu önceden deneyen `scene-tried-pose.js`. Bütün hareketler elle yazılmış anahtar pozlardır, dışarıdan kayıt alınmadı. Değerler `data/match-sim-leap-view.json` ve `data/match-sim-acrobatics-view.json`. Testler: `leap-picture`, `acrobatic-picture`, `match-sim-bicycle`.

Topa bakmak: `core/sim/ball-watching.js` topu olmayan oyuncunun nereye baktığını ve ayaklarının hızını (yan adım, geri adım, dönüp koşma) söyler. Çizimde `core/presentation/sim/scene-gaze.js` başı ve göğsü boyun sınırı içinde topa çevirir. Değerler `data/match-sim-watching.json` ve `data/match-sim-gaze.json`. Testler: `ball-watching`, `keepers-watch-the-ball`; ölçüm: `npm run sim:watch-report` (`tools/watch-report/`: `facing.cjs` motorda kim topa ters, `drawn-watchers.cjs` çizilen göğüs, baş ve eldiven, `recorded-shots.cjs` film şeridi için şut kayıtları).

Kaleci kararları (kariyer kuralları): `core/sim/keeper-coming-out.js` çizgisini ne zaman bıraktığını (kimsede olmayan top, tek başına gelen adam), `keeper-smother.js` ayağa yatmayı, `keeper-reading.js` şutu ne kadar geç gördüğünü (falso, önündeki adamlar), `keeper-early-dive.js` görmeden atlamayı ve ters köşede kalmayı, `keeper-high-ball.js` ortada çıkmayı ve tutmakla yumruklamak arasındaki seçimi, `keeper-outlet.js` topu tutunca kime verdiğini söyler. Çarpıp yön değiştiren şutu `shot-blocks.js` ve `keeper-reaction.js`, kaleci çıkınca çizgiye koşan savunmacıyı `goal-line-cover.js` tutar. Hiçbiri kayda yeni alan eklemez; bir şutta ne gördüğü şut olayının `keeper` alanındadır. Değerler `data/match-sim-keeper-decisions.json`. Testler: `keeper-decisions`, `career-keeper-cross`; ölçüm: `npm run sim:keeper-report` (`tools/keeper-report/`: `duels.cjs` bire birler, `deeds.cjs` ortalar, şutlar ve attığı toplar).

Kaleci ve şut: `core/sim/keeper-stance.js` şut öncesi ayakları yere bastırır, `keeper-reach.js` neye ne kadar yetiştiğini, `keeper-meeting.js` topla nerede ve ne zaman buluşacağını önceden söyler, `keeper-save-technique.js` kurtarış biçimini seçer, `keeper-saves.js` sonucunu yazar, `keeper-fall.js` düşüşü, yatışı ve kalkışı, `keeper-memory.js` aynı köşeye vuranı hatırlamayı tutar. Değerler `data/match-sim-keeper-saves.json`. Çizim bu buluşmayı okur: `core/presentation/sim/keeper-save-timing.js` ne zaman ne yaptığını, `keeper-save-pose.js` gövdeyi, `keeper-take-off.js` çimden ayrılışı, `keeper-gloves.js` ve `glove-on-ball.js` avucu topun üstüne getirir; `scene-keeper-stance.js` hazır ve büyüyen duruşu, `scene-keeper-throw.js` elle atışı, `scene-keeper-gestures.js` oyun durunca yaptıklarını çizer (pozları `match3d/newview/keeper-actions.js`). Değerler `data/match-sim-keeper-view.json`. Laboratuvar maçının kalecisi eski yoldan (`keeper-animation.js`) çizilir. Testler: `keeper-saves`, `keeper-poses`, `keeper-on-the-ground`.

Kare başına iş: `core/presentation/sim/scene-in-picture.js` kimin karede olabileceğini söyler; kare dışında kalanın ayak, eklem ve top hesabı yapılmaz (`scene-actors.js`). `newview/body-matrices.js` iskeletin yalnız değişen kısmını yeniden hesaplar. `core/presentation/frame-pace.js` ve `data/frame-pace.json` saniyedeki kare sayısını, `core/device-settings.js` telefona ait "Pil dostu" ve "Titreşim" ayarlarını tutar. Testler: `unseen-players`, `battery-saver`, `vibration-setting`.

Film şeridi: `tools/film-strip/draw-film.mjs` seçilen anları oyunun kendi çizimiyle yakından yan yana koyar (`film-page.js` tarayıcıdaki sayfası). `FILM_VIEW=<başka sürümün klasörü>` aynı anları başka sürümle çizer.

Oyunun bıraktığı izler: `core/presentation/sim/scene-play-marks.js` ofsayt çizgisini (`scene-offside.js`), sert şutta kopan çimi (`scene-turf-spray.js`) ve top çarpınca esneyen ağları (`scene-goal-nets.js`) çizer. Kopan çim yalnız temasın kaydından ve zamandan hesaplanır; tekrar aynı parçaları gösterir (`tests/turf-spray.test.cjs`).

Kesintisiz gösterim (yeni doğal / eski referans): `core/match/continuous-playback.js`, `view-tempo.js`, `playback-frames.js`; anlık durum; yeni kısa maçlarda sabit doğal tempo, eski referansta yumuşak değişken hız. Gelecek tamponu yok. `core/engine/live-match.js` mevcut saat sürücüsünden motoru ilerletir; `core/presentation/sim/frame-clock.js` yalnız kare bütçesi ve maliyet ölçümü; `archive-persistence.js` ve `archive-worker.js` arka plan kayıt sıkıştırması. `core/match/archive-codec.js`, `match-storage.js`, `history-storage.js` aktif maç/sezon özetlerini kayıpsız saklar. `tests/match-sim-continuous.test.cjs`, `match-sim-storage.test.cjs` zaman/komut/RNG/kayıt sınırını; `tests/smoke/career-sim.mjs` gerçek 1× maç süresini ve telefon boyutlu akışı korur.

Maç içi diziliş: `core/sim/team-commands.js` mevcut takımın çapa/yuva geçişini ve değişiklik kuyruğunu yönetir; `core/match/career-formation.js` aynı V2 durumunu kariyer maçı için rol/konum görünümüne aktarır. `data/match-sim.json` desteklenen iki dizilişin geçiş tablosudur. `modes/manager/match-panel.js` seçimi ve duraklama akışını sağlar.

Kariyer komut arayüzleri: `core/sim/substitutions.js` duruşta uygulanan kadro kuyruğu; `team-commands.js` tek takım taktik/diziliş ve bireysel talimat; `player-workload.js` gerçek mesafeden kondisyon/seyrek sakatlık; `player-injuries.js` oyuncuyu çıkaran hakem duruşu; `simulation-checkpoint.js` ve `checkpoint-values.js` RNG/önbellek/ortak referansları JSON'da koruyan kayıt. Motor kariyer veya DOM tanımaz.

Refactor C (V7.9.13 üzerinde), D (V7.10.0 üzerinde), E1/E7/E8 (V7.11.0 üzerinde), E2–E6 (V7.12.0 üzerinde: Vite). Kaynak `src/`'te, olduğu gibi yayınlananlar `public/`'te; `dist/` sadece build çıktısı (`npm run build`), depoda değil. Katmanlar ve akışlar: `docs/architecture.md`.
Kural: çekirdek modları tanımaz; bağımlılık sadece moddan çekirdeğe akar. D'den beri bu bir test (`tests/structure.test.cjs`): hiçbir `core/` modülü `modes/`'tan bir şey almaz. Çekirdeğin bir modun yapmasını istediği şey `core/hooks.js` üzerinden söylenir, `main.js` modu bağlar (aşağıda "Çekirdeğin söyledikleri"). Hangi dosyanın nerede olduğu bu tabloda; yeri değişen dosyada bu tablo da güncellenir.

## src/core — ortak çekirdek (her mod kullanır)

| Dosya | Önceki yer | Ne | Neden burada |
|---|---|---|---|
| `core/state.js` | (yeni, C3) | Paylaşılan durum: `S` (kariyer), `M` (canlı maç), `modal` (açık ekran), `loadError`; sadece `setCareer`/`setMatch`/`setModal`/`setLoadError` ile değişir | Herkesin okuduğu durum tek yerde |
| `core/presentation/registry.js` | (yeni, C3) | Sunum parçaları için yuvalar: `presentation.live3d`, `.view`, `.newView`, `.career3d`, `.starScene` (eskiden `window.FootSteps…`) | Oyun sunuma `window` yerine buradan ulaşır |
| `core/hooks.js` | (yeni, C3) | Genişletme noktaları: `onHook`/`runHooks`; D4'ten beri çekirdeğin moda söyledikleri de (`changed`, `careerOpened`, `seasonStarted`…) | Ortak altyapı; çekirdek modu çağırmaz, söyler |
| `core/random.js` | `random.js` | Tohumlanabilir tek rastgele üretici (`R`) | Motorun ve kariyerin tek rastgelelik kaynağı |
| `core/save.js` | `save.js` | Kayıt yükleme/kaydetme, dışa/içe aktarma, taşıma zinciri; `save()` (D4.1, `app.js`'ten) | Kayıt ortak; mod alanları zamanla ayrı bölüme |
| `core/inbox.js` | `app.js` (D5) | Kariyerin gelen kutusu (`pushInbox`) | Her kariyerin mesajları olur; çizimi modda |
| `core/engine/match-minute.js` | `app.js` (D1) | Motorun kalbi: maçın bir dakikası (`tick`), atak (`chance`, `seqText`), sahadaki gücü (`strength`), şansı kimin bulacağı (`attacker`), topun kimde olduğu (`setUserOwner`/`setOppOwner`), rakip diziliş noktaları (`oppRadarPos`), oyuncunun oynadığı role uyumu (`positionPenalty`) | Gövdeler aynen; aynı tohumlu çekilişler aynı sırada |
| `core/engine/match-support.js` | `match-support.js` | Maç durumu, maç olayları, faul/kart, taktik etkileri, maç özeti, oyuncu talimatı seçenekleri (`matchOrderOptions`, D4; maçtan önce Saha & Diziliş'te de aynı liste) ve bir talimat adının karşılığı (`orderBehind`) | Motorun durum ve olay tarafı. Maç paneli arayüzü ve ana ekran kabuğu D4'te moda gitti |
| `core/engine/user-team.js` | (yeni, D4) | Maçta kullanıcının takımı hangisi: `userClub()`, `userSquad()`, `userOpponent()`; mod `setUserTeam()` ile söyler. Varsayılan: yönetilen kulüp ve kariyerin kadrosu | Motor "bizim takım = yönetilen takım" varsaymaz |
| `core/engine/tactics.js` | `match-support.js`, `match-panel.js` (E1) | Taktiklerin dili: ayarlar (`MATCH_TACTICS`), adları (`TACTIC_LABELS`), takım talimatları (`TEAM_ORDERS`) | Sadece veriden; oyun modülü almaz, döngüde hangi modül önce çalışırsa çalışsın hazır |
| `core/engine/live-match.js` | `live-match.js` | Maç saati, canlı döngü, maç bitişi | Motorun zaman tarafı. Bağırma (`shoutLive`) D4'te moda gitti; asistan metinleri hâlâ burada |
| `core/engine/pitch-v73.js` | `pitch-v73.js` | Dakika eylemleri: pas, çalım, orta, ofsayt, şut | Motorun ~900 satırı. D'de ayrılacak: baştaki 2D saha çizimi → `core/presentation/match2d` |
| `core/engine/pitch-v731.js` | `pitch-v731.js` | Özellik modeli, yorgunluk, ikili mücadele, duran toplar, serbest top | Motorun ikinci yarısı |
| `core/players/moves.js` | `app.js` (D5) | Oyuncunun şu an açık hareketleri (`movesNow`) | Oyuncu modeli |
| `core/players/move-names.js` | `core/players/moves.js` (E1) | Özel hareketlerin adları (`SKILL_NAMES`) | Sadece veriden (döngüden bağımsız) |
| `core/players/player-profiles.js` | `player-profiles.js` | Oyuncu tipi, özellik profili, antrenman odağı; başlangıç kadrosundaki oyuncu ve onun rakip stiline göre avantajı (`startingPlayer`, `styleEdge`, D1) | Oyuncu modeli; DOM ve kayıt bilgisi yok |
| `core/players/shirt-numbers.js` | (yeni, V7.13.2) | Forma numaraları: kadroda alınmış ve boş numaralar, yeni gelene boş numara (`giveShirtNumber`), numarasız bir kadroyu görünen numaralarıyla numaralandırma (`numberSquadKeepingShown`, kayıt taşıması) | Saf, kadro parametre; kayıt zinciri de kullandığı için sadece veriyi alır |
| `core/players/player-faces.js`, `core/match/match-looks.js` | (yeni) | Oyuncunun kalıcı ve yalnız ona ait yüzü (`player.face`): `giveFaces` verir, `giveCareerFaces` ve `partSharedFaces` eski kaydı tamamlar; maçtaki her oyuncunun yüzü ve bedeni (`matchFace`, `matchBody`) | Portreler ve 3D maç aynı yüzü gösterir; saf, oyuncular parametre |
| `core/players/player-body.js` | (yeni) | Oyuncunun kalıcı bedeni (`player.body`): mevkisine ve tipine göre boy, kilo, yapı (`giveBody`), gençlerin büyümesi (`growBody`), eski kaydı tamamlama (`giveCareerBodies`), profildeki yazısı (`bodyLabel`) | Gücüyle ilgisi yok; saf |
| `core/players/face-recipe.js`, `face-look.js`, `face-maker.js`, `face-edit.js` | (yeni) | Yüzün metin tarifi; bir yaştaki görünümü; kimseye benzemeyen yeni yüz üretimi; düzenleyicinin tek tek parça değiştirmesi | Çizimden bağımsız ve saf: aynı tarif portrede, maçta ve tekrarda aynı yüzü verir |
| `core/players/player-identity.js`, `career-records.js` | (yeni) | Kariyere giren herkesin geçtiği tek kapı: yüz ve beden birlikte verilir (`giveIdentities`), kulüp değiştiren oyuncuyla birlikte gider (`identityOf`); aynı adamın iki kaydını eşleştirme | Yeni oyuncu üreten kod yüzü ve bedeni ayrı ayrı düşünmez |
| `core/players/player-abilities.js` | (yeni) | Elle verilebilen güç, potansiyel ve özellikler: OVR mevkinin asıl özelliklerini izler, OVR değişince hepsi birlikte kayar, sonuç profile yazılır | Saf; düzenleyicinin hesabı ekrandan ayrı |
| `core/league/rival-squad.js` | (yeni) | Lig kulübünün ilk on birinde yer: kadroya giren, mevkisi ya da gücü değişen, ayrılan oyuncu (`joinSquad`, `settleInSquad`, `leaveSquad`) | Saf, kadro parametre |
| `modes/manager/player-editor/` | (yeni) | Ayarlar altındaki oyuncu düzenleyici: `list.js` kulüp ve isimle arama, `draft.js` kaydedilmemiş değişiklikler, `form.js` form, `face-tab.js` yüz sekmesi, `figure.js` formun yanındaki canlı 3D oyuncu, `career.js` kariyere yazma ve yeni oyuncu, `editor.js` ekran akışı ve eylemler | Kariyer yalnız kaydedince değişir |
| `core/league/league.js` | `app.js` (D2–D3) | Lig: takımlar, çift devreli fikstür, bu turun maçı ve rakibi (`currentFixture`, `currentOpponent`), turun diğer maçları (`simAIGame`, `simulateRoundOthers`), puan tablosu ve form | Her mod aynı ligi oynar |
| `core/league/rivals.js` | `league.js`, `opponents-v731.js` (E1) | Rakip kulüp satırları (`OPP`), lig seviyesi (`LEAGUE_LIFT`), rakip kadro rolleri ve isimleri | Sadece veriden; lig ↔ kulüp ↔ sezon döngüsünde hangi modül önce çalışırsa çalışsın hazır |
| `core/clubs/clubs.js` | `app.js` (D2) | Kulüp kimliği: arma, taraftar fotoğrafı, kariyerin kulübü (`managedClubName`), ekranın ve maçın gösterdiği kimlik (`resolveClubIdentity`) | `data/clubs.json`'dan; mod bilmez |
| `core/clubs/club-style.js` | `core/clubs/clubs.js` (E1) | Kulüp renkleri ve desen (`CLUBSTYLE`) | Sadece veriden (döngüden bağımsız) |
| `core/version.js` | `match-support.js` (E1) | Kodun sürümü (`GAME_VERSION`, kayda yazılır, başlangıç ve ayarlar ekranında): `package.json`'ın `version`'ı (E2) | Sadece `package.json`'ı alır |
| `core/storage-names.js` | (yeni) | Tarayıcıda saklanan her şeyin adı (`storedName`): yayında ad olduğu gibi, önizlemede `onizleme:` önekiyle | Kayıt (`save.js`) ve portre arşivi (`ui/portrait-store.js`) aynı kuralı kullansın; başka yerde ad yazılmaz (`tests/preview-storage.test.cjs`) |
| `core/league/opponents-v731.js` | `opponents-v731.js` | Rakip kadroları (lig seviyesi E1'den beri `rivals.js`'te) | Lig |
| `core/season/season.js` | `season.js` | Sezon sonu adım hattı, kurallar (yaşlanma, emeklilik, gelişim, kulüpten ayrılma), sezon özeti verisi, rakip kadroların yenilenmesi, yeni sezon | Sezon hattı ortak. Teknik direktör adımları ve ekranları D5'te moda gitti; `summary` adımı `screen: true` (ekranı mod çizer) |
| `core/presentation/match3d/match3d-newview.js` | `match3d-newview.js` | 3D maç görünümü ile oyun arasındaki köprü, HUD, tekrar | Sunum |
| `core/presentation/match3d/match3d-live-clock.js` | `match3d-live-clock.js` | Sunum saati, 2D/3D akış zamanlaması | Sunum (`data-layer="clock"`) |
| `core/presentation/match3d/match-view-adapter.js` | `match-view-adapter.js` | Motor durumunun salt-okunur kopyası | Sunumun motoru okuduğu sınır (`data-layer="view"`) |
| `core/presentation/match3d/match3d-career.css` | `match3d-career.css` | 3D maç stilleri | Köprü modülü CSS import ile yükler (responsive dönüşümü ve hash'li CSS) |
| `core/presentation/match3d/newview/*.js` | `newview/*.js` | 3D: iskelet, mesh, hareketler, stadyum, kamera, yönetmen, tekrar | Sunum; kariyerden habersiz |
| `core/presentation/match3d/newview/director.js` | `newview/director.js` | Yönetmen: motorun olay günlüğünü sahada oynatır (pas, şut, ikili mücadele, duran toplar); özel hareketleri `beats/`'e bir bağlamla (`beatContext`) devreder; `stage(kind, { seed })` bir hareketi maç dışında sahneler | V7.14.0'da 2654 → ~1550 satır |
| `core/presentation/match3d/newview/motion-curves.js`, `facing.js`, `stage-roster.js` | `director.js`, `star-transfer-scene.js` (V7.14.0) | Zamanlama eğrileri (`smooth01`, `ramp`, `spline`); oyuncunun yönleri (`forwardOf`, `rightOf`, `headingOf`); maç dışı sahnenin kadrosu (`stageRoster`) | Yönetmen, beat'ler ve sahneler ortak kullanır |
| `core/presentation/match3d/newview/beats/*.js` | `director.js` (V7.14.0) | Özel hareketlerin koreografisi, sorumluluğa göre: `feints` (makas, elastico, croqueta), `turns` (Cruyff, Marsilya), `through-the-legs` (bacak arası, flair bacak arası), `over-the-top` (gökkuşağı, aşırtma, sektirme), `flair-passes` (topuk, rabona), `first-touch` (ayakla öldürme, göğüs, Bergkamp), `bicycle-kick`, `keeper-hands` (yumruk, havada tutma), `keeper-volley`, `scorpion`; paylaşılanlar `footwork`, `duel-exit`; tablolar `skill-beats` ve maç dışı sahneleme `staging`, `staging-keeper`, `stage-pitch` | Beat, sahada ne olacağını değil nasıl görüneceğini söyler; sabit girdiyle anlık görüntüsü `tests/golden/beats/`'te. Bu klasörde bir fonksiyon 40 deyime kadar çıkabilir (gerekçe `eslint.config.js`'te) |
| `core/presentation/scenes/star-transfer-scene.js` | `star-transfer-scene.js` | 3D yıldız transfer sahnesi (tünel, gösteri) | Sahne ortak; tetikleyici modda |
| `core/presentation/scenes/show-stage.js` | `star-transfer-scene.js` (V7.14.0) | Maç dışı gösteri sahnesi: kendi WebGL'i, stadyum, tribün, top, küçük kadro ve hareketi sahneleyen yönetmen; bitince GPU'yu bırakır | Yıldız transfer sahnesi ve "İzle" ortak kullanır |
| `core/presentation/portraits/portrait-studio.js` | (yeni) | Portre stüdyosu: maçtaki futbolcuyu oturtur, yalnız yüzünü değiştirerek fotoğraflar | Gerektiğinde yüklenen ayrı parça; hazır portre aracı da bunu kullanır |
| `core/presentation/scenes/player-mirror.js` | (yeni) | Tek futbolcu, maçtaki çizimle ve şeffaf zeminde: yüz, forma, isim, numara ve beden anında değişir; tuval görünmüyorsa çizmez, sayfadan ayrılınca GPU'yu bırakır | Oyuncu düzenleyicide canlı görünüm; gerektiğinde yüklenen ayrı parça |
| `core/presentation/scenes/highlight-scene.js` | (yeni, V7.14.0) | "İzle": tariften beat'i sabit adımla oynatır (her kare hızında aynı), ~10 sn, Kapat düğmesi | Gerektiğinde yüklenen ayrı parça |
| `core/highlights.js` | `star-transfer.js` (V7.14.0) | Highlight arşivi: tarif biçimi, aynı anın tek tutulması, oyuncu başına en iyi 10 kuralı (`balance.json` `highlights`), arşiv görünümü, tarifin sahnesi (`stageKindFor`) | Saf; kaydı mod yazar |

## src/modes/manager — teknik direktör modu

| Dosya | Önceki yer | Ne | Neden burada |
|---|---|---|---|
| `modes/manager/app.js` | `app.js` | Kariyer döngüsü, transfer, akademi, kadro/taktik/diziliş ekranları, gelen kutusu ekranı, `choose`, ekran yönlendirme ve ana ekran kabuğu (`goMain`, `setScreenMode`, `decorateMainScreen`, D4); kariyer soruları alt gezinmenin üstündeki panelde (`questionTray`: günün kararı, altyapı ve transfer görüşmesi) | Çoğu teknik direktöre özgü. Motor kalbi, lig ve kulüp kimliği D1–D3'te çekirdeğe taşındı. Kalan: gelişim → `core/players`, header ve alt menü → `ui` |
| `modes/manager/market-names.js` | `app.js` (E1) | Transfer piyasasının isimleri ve mevkileri (`MARKET_FIRST_NAMES`, `MARKET_LAST_NAMES`, `MARKET_POSITIONS`) | Sadece veriden; app ↔ season-end döngüsünden bağımsız |
| `modes/manager/lineup-slots.js` | `app.js` (E1) | Diziliş sahasında her yerin konumu (`SLOT_POS`) ve boş kalanlar (`openSlots`) | İmportsuz |
| `modes/manager/lineup-pitch.js` | `app.js` | Diziliş sahası ve altındaki yedekler: saha çizgileri, oyuncunun portresi, mevkisi ve kondisyonu, sürüklenebildiğini ve kime uyduğunu söyleyen işaretler (`pitchPlayer`, `benchPlayer`, `lineupPitch`, `lineupBench`, `carriedFrom`, `fitnessMark`, `shirtName`) | Diziliş ve oyuncu değişikliği ekranı aynı sahayı ve yedekleri çizer |
| `modes/manager/formation-screen.js` | `app.js` | Saha & Diziliş ekranı: ilk 11 sahada, yedekler altında; yedek oyuncunun üstüne sürüklenir ya da ikisine sırayla dokunulur ve değişiklik hemen olur. Seçilen oyuncunun talimatları aynı ekranda açılır (`formationScreen`, `beginFormationVisit`) | Maçtaki değişiklik ekranıyla aynı kullanım; seçim durumu ve eylemleri kendi içinde |
| `modes/manager/lineup-orders.js` | `app.js` | Sahada seçilen oyuncuya verilen talimat: oynadığı mevkinin seçenekleri, sahanın onun durmadığı yarısında açılan bölüm ve adının altındaki not (`playerSheet`, `orderChoices`, `orderNote`) | Diziliş ve oyuncu değişikliği ekranı aynısını çizer |
| `modes/manager/substitution-screen.js` | `app.js` | Oyuncu değişikliği ekranı: ilk 11 dizilişiyle sahada, yedekler altında; oyuncu diğer tarafa sürüklenir ya da ikisine sırayla dokunulur; biri seçilince mevkiye uyanlar işaretlenir. Duruşu bekleyen değişiklik iki oyuncuda da görünür ve geri alınabilir; ekran açık kalır. Seçilen oyuncunun talimatı aynı yerde verilir (`subUI`, `doSub`, `setSubOut`, `beginSubstitutionVisit`) | Saha & Diziliş ile aynı kullanım; seçim durumu ve komut akışı kendi içinde |
| `modes/manager/match-orders.js` | `app.js` | Maçta bireysel talimat verme (`orderInMatch`): oyuncunun sayfasından, değişiklik ekranından ve menajer kararlarından. Maç dururken aynı oyuncuya denenen talimatların yalnız sonuncusu anlatıma yazılır | Motora `order` olayıyla ulaşır |
| `modes/manager/lineup-drag.js` | `main.js` | İki ekranda da oyuncuyu sürükleyerek değiştirme: portre parmağı ya da fareyi izler, uyanlar halkalanır, bırakınca ekranın `data-drop` ile adını verdiği eylem çalışır; kıpırdamayan basış dokunuş sayılır. Yedekler ekrana sığmıyorsa sayfa, sürüklenen oyuncu kenara yaklaşınca kendiliğinden kayar (`playerUnder`, `pullOf`, `installLineupDrag`) | Değişikliğin kendisini yapmaz; kimin nereye sürüklenebileceğini ekrandaki `data-carry` ve `data-suits`, çubukların örttüğü payı `scroll-padding` söyler |
| `modes/manager/match-panel.js` | `match-support.js`, `live-match.js` (D4) | Maç paneli: istatistik, ayrıntı ve kondisyon sekmeleri, maçta ve planda taktik ile takım talimatları, asistan önerileri, bağırma, düğmeleri | Teknik direktörün maç ekranı; motor sadece seçimin sonucunu (taktik olayı, maç durumu) alır |
| `modes/manager/match-career.js` | (yeni, D4) | Maçın kariyerdeki karşılığı: sezon golleri, kartlar, dakikalar, ilk maç; golün ve ilk maçın moral/formu. Motorun olaylarından (`matchEvent` kancası) ve `minutePlayed`'den, aynı anda yazar | Motor kariyere yazmaz, ne olduğunu söyler |
| `modes/manager/season-end.js` | `season.js` (D5) | Teknik direktörün sezon sonu adımları (`report`, `contracts`, `academy`, `market`, `cleanup`; hatta id ile eski yerlerine), yeni sezonun onun için anlamı (ödül, başkan, yönetim, saat), sezon sonu ekranları | Adımların id'si ve sırası aynı: yarıda kalmış kayıt aynı adımdan devam eder |
| `modes/manager/career-events.js` | `career-events.js` | Basın soruları, oyuncu görüşmeleri, konuşmanın etkisi (`applyConversationEffect`, D4) | Teknik direktöre özgü |
| `modes/manager/star-transfer.js` | `star-transfer.js` | Yıldız transfer akışı (duyuru, imza, forma); gösterisini `starTransfer` tarifi olarak arşive yazar (`core/highlights`) | Akış teknik direktöre özgü |
| `modes/manager/highlight-recorder.js` | (yeni, V7.14.0) | Arşive ne girer: 3D maçtaki yıldız anları (`starMoment`), antrenmanda (`announceNewMoves`, gelen kutusu notu ▶ İzle ile) ve yazın (`movesLearned`) açılan hareketler | Neyin "an" olduğu moda özgü |
| `modes/manager/highlight-screens.js` | (yeni, V7.14.0) | Arşiv ekranı (Kadro sekmesinin detay ekranı; oyuncu/tür/sezon filtresi, yeniden eskiye), profilde "Highlight'lar", gelen kutusunda ▶ İzle, "İzle"yi başlatma | Teknik direktörün ekranları |
| `modes/manager/wages.js` | `app.js`, `season-end.js` (V7.13.2) | Maaş: yeni sözleşme maaşı (`baseWage`), altyapı maaşı, maaş alanı (`wageBudget`, kulüp seviyesinden), maaş gideri (`wageBill`), kalan alan (`wageRoom`, `wageFits`) | Transfer ve sözleşme kararları teknik direktöre özgü; alan kayıtta durmaz |

## src/ui — ortak arayüz

| Dosya | Önceki yer | Ne |
|---|---|---|
| `ui/actions.js` | (yeni, C2) | Tek olay dağıtıcı: `data-action` ile isimli eylemler, değerler `data-*` özniteliklerinde |
| `ui/nav.js` | `nav.js` | Gezinme: geri, kaydırma konumu, sekme |
| `ui/webmcp.js` | `webmcp.js` | Tarayıcı model bağlamına salt-okunur kariyer aracı |
| `ui/updates.js` | `index.html` (E3) | Service worker'ı kaydeder (sadece build'de) ve yeni sürüm açık sayfayı devralınca "Yeni sürüm hazır" bildirimi |

Header (`header`), alt menü (`bottomNav`), ekran kabuğu (`render`) ve listeler bugün `app.js` içinde; D'de buraya gelir.

## Modül sırası (E1)

Paketleyici modülleri tarayıcıdan farklı sırayla çalıştırabilir (3D'yi ayrı parçaya da böler). Bu yüzden:
- Veriden hesaplanan sabitler (`OPP`, `CLUBSTYLE`, `SKILL_NAMES`, taktik dili, `GAME_VERSION`, piyasa isimleri, diziliş yerleri) sadece veri alan küçük modüllerde. Döngüdeki bir modül başkasının sabitini yükleme anında okursa, o modül henüz çalışmamışsa hata olur; bu sabitler döngüde değil.
- `tests/module-order.test.cjs`: her modül ilk çalışan olabilir (hiçbir değer modülü çalışmadan okunmaz); sezon sonu adımları, eylemler ve kancalar modüller hangi sırayla çalışırsa çalışsın aynı (main.js'in importları ters, alfabetik ve önce mod sırasıyla denenir). Yükleyicinin `first` seçeneği modülleri istenen sırayla çalıştırır.

## Giriş noktası (C3)

`src/main.js`: sayfa açılınca olan her şey burada, bu sırayla: kariyeri yükle, olay dağıtıcısını, arka plan duraklatmasını, yıldız transferini ve gezinmeyi kur, ilk ekranı çiz, tarayıcı aracını ve (build'de) service worker'ı kaydet. Diğer dosyalar sadece tanımlar (ve eylemlerini, sezon sonu adımlarını, kancalarını kaydeder). `tests/structure.test.cjs` bunu ve hiçbir dosyanın başka dosyanın fonksiyonunu çalışma anında değiştirmediğini denetler.

## Çekirdeğin söyledikleri (D4–D5)

Çekirdek bir modun fonksiyonunu çağırmaz; olan şeyi söyler. `main.js` teknik direktör modunu bağlar (kariyeri açmadan önce). Her biri tek işleyiciyle, eski çağrının durduğu anda çalışır; bu yüzden hiçbir şey başka bir anda çizilmez ya da yazılmaz.

| Söylenen | Kim söyler | Teknik direktör modunda |
|---|---|---|
| `changed()` | maç saati, maç kontrolleri, 2D/3D sunum, kayıt içe aktarma, sezon sonu "devam" | `render` |
| `careerOpened()` | kayıt içe aktarma | `init` |
| `decisionsRequested()` | 3D görünümün "Değiştir" düğmesi | `openDecisionSheet` |
| `opponentsEvolved()` | rakip kadroların haftalık gelişimi, sezon sonu yenilemesi | `syncWonderOffers` |
| `seasonStarted(summary)` | sezon sonunun `newSeason` adımı | `managerSeasonStarted` (lig ödülü, başkanın mektubu, yönetimin sorusu, saat) |
| `minutePlayed(player)` | maçın her dakikası, sahadaki her oyuncumuz için | `recordMinutePlayed` (sezon dakikası) |
| `matchEvent` kancası | her maç olayı, yapılırken | `recordMatchEvent` (gol, kart, ilk maç) |
| `starMoment(moment)` | 3D maç: bizim oyuncunun özel hareketi ya da yıldız/penaltı kurtarışı, akrep (`match3d-newview.js`, yönetmenin `noteSkill`'inden; `seed` maç olayının kimliği) | `recordStarMoment` (highlight arşivi, `highlight-recorder.js`) |
| `movesLearned(player, moves)` | sezon sonunun `aging` adımı | `recordNewMoves` (highlight arşivi) |

Motorun kariyerde kendisinin yazdığı ve maç içinde geri okuduğu iki şey kaldı: kondisyon (her dakika düşer, `strength` ve özellikler okur) ve sakatlık (değişiklik uygunluğu okur). Bunlar oyuncunun maçtaki fiziksel durumu; ayrılmaları maça özel bir kadro kopyası ister (oyuncu kariyeri moduyla).

Genişletme noktaları (`core/hooks.js`):

| An | Kim çalıştırır | Kim kaydolur |
|---|---|---|
| `beforeSigning(x)`, `afterSigning(player, x, fee)` | `signTransfer` (app.js) | yıldız transfer sahnesi (star-transfer.js) |
| `goMain(section)` → `true`: işlendi | `goMain` (match-support.js) | aktif sekmeye dokunma (nav.js) |
| `navBack()` | geri düğmesi eylemi (app.js) | kaydırma konumuna dönüş (nav.js) |
| `screenDrawn()` | `header` (app.js) | ekran yerleşince kaydırma ve ↑ düğmesi (nav.js) |

## Dışarıdakiler

- `src/data/*.json`: oyun verisi (E4); her dosyanın ne tuttuğu `src/data/README.md`'de.
- `src/index.html` (sayfa), `src/style.css`, `src/sw.js` (service worker şablonu), `src/assets/models/footballer-rig.json` (3D iskelet; build hash'li yayınlar).
- `public/`: olduğu gibi yayınlananlar: `assets/atmosphere/` (ekranların yol ile andığı resimler), ikonlar, `manifest.json` (adındaki `%APP_VERSION%`'ı build doldurur), `.nojekyll`.
- `vite.config.js`: build. three.js npm'den (`three` 0.180.0; E5'te `vendor/` kalktı).
- Çalışma kuralları: `AGENTS.md` (tek kaynak; `CLAUDE.md` onu içe aktarır). Lint: `eslint.config.js` (eşikler ve gerekçeleri), `lint-baseline.json` (bugünkü ihlaller, sadece küçülür), `tools/lint/` (`lint.js` komut, `ratchet.js` taban mantığı, `no-commented-out-code.js` yorumdaki kod kuralı). Testleri: `tests/lint-ratchet.test.cjs`, `tests/lint-rules.test.cjs`.

## Ekrandaki düğmeler (C2)

- Satır içi `onclick`/`onchange` yok. Bir düğme yaptığı işi isimle, değerlerini `data-*` ile taşır: `<button data-action="showPlayerProfile" data-id="12">`.
- Eylemi ekranı çizen dosya kaydeder: `defineActions({ showPlayerProfile: d => showPlayerProfile(+d.id) })`. Değerler metin gelir; sayıya eylem çevirir.
- Düğmeler tıklamada, form öğeleri (select, input) değişimde çalışır. Tıklanan öğe ile sayfa arasındaki her eylem içten dışa çalışır (eski satır içi işleyiciler gibi).
- Geri düğmesi gittiği eylemi adlandırır: `header(['Kadro','openSquad'])`, değerleriyle `header(['Oyuncu profili','showMarketProfile',{id}])`.
- Testlerde: `loadGame().click('eylem', {değerler})` ekranda çizilmiş düğmeye basar; `tests/actions.test.cjs` her çizilen eylemin kayıtlı olduğunu ve hiç satır içi işleyici kalmadığını denetler.

## ES modülleri (C3)

- Sayfada klasik script yok. `src/index.html` dört modül girişi yükler: `main.js` (oyun) ve sunum katmanları `core/presentation/match3d/match3d-live-clock.js` (`data-layer="clock"`), `match-view-adapter.js` (`view`), `modes/manager/match-3d.js` (`3d`: 3D görünümü yükler, olmazsa 2D).
- Her dosya neyi nereden aldığını `import` ile söyler; üst düzey her tanım `export` edilir (dışa açık olanlar henüz daraltılmadı; `docs/architecture.md` "Kalan borçlar").
- Paylaşılan durum `core/state.js`'te; başka modülün değişkenine atama yapılamaz, ayarlayıcılar kullanılır. `window` üzerinde oyuna ait bir şey yok (E7'den beri istisnasız; yıldız sahnesinin otomasyon zaman ölçeği `window.__stsTimeScale` kalktı). three.js npm'den gelir (`import * as THREE from 'three'`, E5).
- `core/` `modes/`'tan hiçbir şey almaz (C sonunda 11 dosyada 63 ad, D'de 0); `tests/structure.test.cjs` kuralı denetler.
- Testler aynı modülleri `vm.SourceTextModule` ile yükler (`tests/support/game.cjs`); `npm test` gereken `--experimental-vm-modules` bayrağını verir. Tek dosya için: `NODE_OPTIONS=--experimental-vm-modules node --test tests/<dosya>`.

## Testlerin oyuna erişimi (D0)

- Testler oyuna tek erişim noktasından, adla ulaşır, dosyayla değil: `loadGame()` her modülün her export'unu tek nesnede toplar (`g.api.ad`; aynı adlar `run('…')` için bağlamın globalleri). Her ad, bugün hangi modüldeyse oradan canlı okunur; `g.owner(ad)` yerini söyler. Bir fonksiyon başka modüle taşınınca hiçbir test değişmez.
- Kod okuyan testler de adla bulur: `sourceDefining(ad)` adı tanımlayan modül, `scriptsDefining([...])`, `gameSources()`.
- `tests/structure.test.cjs` hiçbir testin oyun modülünü dosya adıyla (`readSource`/`locate`) okumadığını denetler. Sunum katmanının dosyaları (3D) istisna: kendi dosyaları konuları.
- Aynı adı iki modül export ederse yükleyici hata verir (erişim noktası hangisini kastettiğini bilemez).

## Build, sürüm ve önbellek (E2–E3)

- `npm run build`: Vite `src/`'i `dist/`'e paketler. Base `/ManagerStory/` (GitHub Pages yolu, büyük-küçük harf duyarlı). Betikler, stiller ve 3D model `dist/app/<ad>-<hash>.<uzantı>`: içerik değişince ad değişir, tarayıcı eski bir dosyayı yenisiyle karıştıramaz. Bu, D'deki `?v=<sürüm>` damgasının (`tools/stamp-version.cjs`) yerini aldı.
- Parçalar: oyun tek giriş betiği (`index-<hash>.js`; sayfanın dört modül girişi aynı sırayla tek girişte); gerektiğinde gelen 3D maç (`match3d-newview`), yıldız sahnesi (`star-transfer-scene`), "İzle" sahnesi (`highlight-scene`), paylaştıkları 3D görünüm (`newview`) ve three.js (`three`).
- Sürüm sadece `package.json`'da: oyun `core/version.js` ile alır; build sayfa başlığındaki ve manifestteki `%APP_VERSION%`'ı ve `sw.js`'in `RELEASE`'ini doldurur.
- `dist/sw.js` = `RELEASE`, `BUILD` (listenin hash'i), `ASSETS` (build'in yayınladığı her dosya, `NOT_CACHED` ve noktalı dosyalar hariç) + `src/sw.js`. Önbellek adı `footsteps-v<RELEASE>-<BUILD>`. Listede olmayan bir betik isteği (eski sürümün sekmesinden) başarısız sayılır. Test: `tests/service-worker.test.cjs` (gerçek bir build üzerinde).
- Stil sayfaları `public/` resimlerini kökten anar (`url('/assets/…')`): build onları base'in altına koyar. Göreli yazılsa build'deki stil sayfasının yanına (`app/`) çözülürdü. Aynı sebeple CSS değişkenine konan resim (`--fan-photo`, `--office-photo`) tam adresle verilir (`cssPicture`).

## Önizleme derlemesi

- `npm run build:preview` yayımlanmamış sürümü telefonda denemek için `dist-preview/`'e yazar (`tools/preview/preview-build.mjs`). Klasör claude.ai'de özel bir sayfa (artifact) olarak yayınlanır; canlı siteye konmaz. Bütün yollar görelidir.
- `index.html` sahne seçme ekranıdır (`tools/preview/page/`), oyunu (`game.html`) içeride açar ve üstte kare hızını yazar. Oyuncu sahneleri dokunmatik kontrollerle açılır, ilk dokunuşa kadar bekler.
- Sahneler kayıtlı maçlardır (`tools/preview/page/saves/`), her derlemeye olduğu gibi girer: aynı hata iki önizlemede aynı andan denenir, motor değişse de sahne kaybolmaz. Kayıt biçimi ilerlerse oyun onları kariyer kaydı gibi yükseltir. Şut sahnesi dikey telefonda iki direk de ekrandayken başlar; "Kaleciyle bire bir" ve "Uzaktan şut" kaleci ekrandayken. "Orta ve kafa" gerçek bir kariyer maçından alınmıştır ve orta havadayken başlar. `open-play.json` eski vuruşlu (0.36.0) sayfanın başladığı andır; iki sürüm aynı andan karşılaştırılır.
- Kart resimleri oyundan çekilir: `tools/preview/scene-pictures.mjs` (`tools/preview/page/pictures/`).
- Önizleme tarayıcıda kendi adlarını kullanır (`core/storage-names.js`), service worker üretmez ve kaydetmez, laboratuvarı içermez.
- Her ekranda "ÖNİZLEME <sürüm> · <commit>" şeridi durur (`ui/preview-badge.css`; dokunmayı geçirir). Commit'in sonundaki "+", commit'lenmemiş değişiklikle derlendiğini gösterir.
- Yayından önce `npm run smoke:preview`: telefon boyutunda dikey ve yatay, her sahne başlamalı; şut, pas ve topuk gerçek dokunuşla çıkmalı, orta kafayla kaleye gitmeli.

## Yolları etkileyen kurallar

- Test yükleyicisi modül listesini `src/index.html` girişlerinden ve importlardan çıkarır (`tests/support/game.cjs`); JSON modüllerini Vite gibi yükler (değer `default`, üst anahtarlar adlı export) ve her veri dosyasını alanların verdiği adla erişim noktasına koyar.
- ES modüllerinin importları ve `new URL(..., import.meta.url)` dosyanın kendi yerine göredir.
- Bir modüldeki `import('...')` o modülün adresine göre çözülür.
- Görsel yolları (`assets/...`) sayfaya göredir; scriptin yeri değişince değişmez (stil sayfalarında kökten: yukarıda).
- Testler tek dosya okurken `locate(ad)` / `readSource(ad)` kullanır (`tests/support/game.cjs`): dosya klasör değiştirince test değişmez.


## Faz 4 — saniyelik motor ve ayrı deney sayfası

| Dosya | Sorumluluk |
|---|---|
| `src/lab.html` | Oyunla bağlantısız ikinci Vite girişi; `/ManagerStory/lab.html` |
| `core/sim/simulation-state.js` | Girdi kopyası, takım/oyuncu durumu ve salt-okunur bağımsız çıktı kopyası |
| `core/sim/simulation-step.js` | 0,1 sn adım, kare zamanı birikimi, sahiplik geçişleri ve faz saati |
| `core/sim/player-movement.js`, `pitch-movement.js` | Özelliklerden kapasite, aciliyet/yürüyüş, ivme ve dönüş; çizgide vektör ivme bütçesiyle önceden frenleme, topu süren adamın çizgi boyunca dönmesi |
| `core/sim/team-shape.js` | Top/taktikten blok, hat çapaları, ortak hedef zarfı ve kaleci |
| `core/sim/off-ball-roles.js`, `off-ball-targets.js` | Ayrı karar saatleri; basan, örten, markaj, destek, derin koşu; gerçek rakip pas çizgisi |
| `core/sim/team-measurements.js` | Kaleci hariç, basan dahil gerçek boy/en; pres uzaklığı ve ilk tepki |
| `core/sim/tactic-settings.js`, `validation.js`, `geometry.js` | Canlı taktik API'si, açık girdi hataları, metre vektör işlemleri |
| `core/presentation/lab/main.js`, `controller.js`, `session.js` | Deneyi açma, dokunma/klavye/kontroller, sabit adım sürücüsü; kariyer durumuna erişim yok |
| `core/presentation/lab/scenario.js`, `automatic-ball.js` | Seed'li örnek takımlar; eski otomatik betik yalnız değişmemiş topsuz tekrar testleri için, canlı oturumda kullanılmaz |
| `core/presentation/lab/screen.js`, `field-view.js`, `field-layers.js`, `field-markings.js`, `laboratory.css` | Telefon arayüzü, SVG saha/22 oyuncu, rol/hat/hız/çapa katmanları, canlı ölçümler |
| `core/sim/ball-path.js`, `ball-physics.js`, `ball-motion.js` | Topun tek yolu: uçuş, sekme, kayma, yuvarlanma, duruş parçaları; bu yola sorulan her soru (nerede, ne zaman çizgide/yükseklikte/yerde); motorun topunu bu yolda ilerletme |
| `core/sim/ball-impact.js`, `ball-spin.js`, `ball-walls.js`, `goal-net.js` | Çim, direk, gövde, ağ ve panonun ortak çarpma hesabı; vuruştan ve yuvarlanmadan gelen dönüş; ağ ve panoya çarpan topun yolu |
| `core/sim/ball-launch.js`, `ball-rolling.js`, `ball-drop.js`, `pass-flight.js`, `throw-in.js`, `free-kick-path.js`, `known-lobs.js`, `ground-run.js` | Topu istenen noktaya istenen sürede götüren çıkış hızı; pası düşünen oyuncunun baktığı, önceden hesaplanmış havadan toplar ve yerdeki koşunun tek ölçüsü; yuvarlanma mesafeleri; elden bırakma; pas, taç ve frikik çıkışı |
| `core/sim/strike-contact.js`, `shot-contact.js`, `shot-curl.js` | Ayağın topa değdiği nokta (dönüşü o verir); şutun türüne göre temas; plasenin kalecinin hangi yanından dolanacağı |
| `core/sim/ball-relaunch.js` | Şema 22 ve öncesi kayıtta havada kalan topun yeni fizikle aynı yere, aynı anda inmesi |
| `core/sim/ball-state.js` | Top girdisi, hakem müdahalesi/erişim doğrulaması |
| `core/sim/player-arrival.js`, `pass-evaluation.js` | Fiziksel varış zamanları; alıcı/koşu alanı ve tüm pas yolunun rakip güvenliği; deterministik puan |
| `core/sim/owner-decision.js`, `pass-execution.js` | Tutma/baskı/dönüş, bırakırken yeniden değerlendirme, seed'li yön/hız uygulama hatası |
| `core/sim/ball-chasing.js`, `ball-contact.js`, `ball-possession.js` | Pas/bağımsız boş top karşılama hedefi (sürmede taktik rol korunur), süpürülmüş gerçek temas/erişilebilir yükseklik, ilk dokunuş ve sekme |
| `core/sim/ball-step.js`, `ball-restart.js`, `goal-line-restart.js` | Serbest top adımı ve temas/çizgi sırası; **geçici** taç, kalecinin elinden başlatma ve kısa korner |
| `core/sim/ball-events.js`, `simulation-runtime.js`, `simulation-phases.js` | Gerçek anlı olaylar/istatistikler, simülasyona özel dizin/zar, sahiplik faz geçişleri |
| `core/presentation/lab/pass-layers.js`, `stats-view.js` | Güvenli/riskli seçenekler, seçilen pas, alıcı/rakip saniyeleri, yol ve canlı pas/sahiplik sayıları |
| `tools/match-sim-report.cjs`, `tests/match-sim-performance.test.cjs` | Derlemeyi zaman dışına alan yerel Node 22 ölçümü; 3 sn topsuz / 2 sn şut ve kaleci dahil tam maç seri bütçesi (yavaş makinede aynı koşudaki topsuz maça göre uzar, en çok 3,5 sn); en az 50 tohum ölçümü, güç farkı ve koordinat özeti |
| `tests/match-sim-ball.test.cjs`, `tests/match-sim-passing.test.cjs`, `tests/smoke/lab-passing.mjs` | Sentetik kesme/yükseklik/ilk dokunuş/çizgi, deterministik maç/fizik, telefonda dokunarak pas ve hızlı 90 dk |
| `core/sim/owner-options.js`, `owner-pass-scan.js`, `dribble-evaluation.js`, `dribbling.js` | Tepki anında pas/sür/koru karşılaştırması, geçerli çıkış algısı, varış farkıyla sürme yönü, serbest dokunuş ve taşıma metriği |
| `core/sim/duel-state.js`, `defending.js`, `tackle-contact.js`, `tackle-resolution.js` | Uygunluk/kalkış, kale tarafı jokey, seed'li uygulama hatası, süpürülmüş ayak–top/bacak ilk teması ve kazanma/sekme/ıska |
| `core/sim/shoulder-duels.js`, `beat-tracking.js` | Güçten ivmeyle yavaşlama; gerçek birebirden çıkış kaydı, özel hareket seçimi yok |
| `core/sim/foul-severity.js`, `refereeing.js`, `foul-restart.js` | Temastan faul/kart/DOGSO adayı, avantaj ve geri çağırma; 7. işe kadar **geçici** 9,15 m ve ceza alanı dışı kısa pas |
| `core/presentation/lab/duel-layers.js`, `event-view.js`, `long-press.js` | Seçenek puanları/ok, savunmacı durumu/temas, son 10 olay ve işaret, telefonda native uzun basma |
| `tests/match-sim-duels.test.cjs`, `tests/smoke/lab-duels.mjs` | Önce kırmızı çalışan sentetik geometri/kart/avantaj/yeniden başlama senaryoları ve telefonda uzun basma; tam 90 dk deterministik koordinat/olay ve her faulün teması hız testinde |
| `docs/match-sim-duels-report.md` | 28 Ekim 2026 karşılaştırması, üç tohum, hedef dışı sayılar, hız ve doğrulama |
| `data/match-sim.json` | Yeni çekirdeğin tüm oyun değerleri, iki diziliş ve deney ayarları; `data/README.md` açıklar |
| `tests/support/lab.cjs`, `tests/match-sim*.test.cjs` | Sayfa grafiğinden adla API erişimi, davranış/saat/fizik/blok ve yayın sınırı testleri |
| `docs/match-sim.md` | Yeni motorun Türkçe şartnamesi, ölçümleri ve sonraki adımların açık soruları |

Build iki HTML girişini bağımsız grafiklerle paketler; laboratuvar için oyuna yeni ortak parça yükletilmez. Laboratuvarın `.mjs` girişi eski oyun worker'larıyla da doğrudan açılır; sabit ad alanı çevrimdışı listeden çıkarılır; HTML sorguları içerik hash'i taşır. Oyun paketinin import grafiğine deney girmez. `tests/support/game.cjs` varsayılan `index.html` dışında `page: 'lab.html'` de yükler; adla erişim kuralı her iki sayfada aynıdır. Veri testleri iki girişin JSON kullanımını denetler.

### Şut, kaleci ve maç akışı

| Dosya | Sorumluluk |
|---|---|
| `core/sim/shot-evaluation.js`, `shot-pass-value.js` | Mesafe/açı/örtülen açı/kaleci/baskı/vücut durumundan deterministik xG; daha iyi konumdaki pasın fırsat değeri |
| `core/sim/shot-execution.js`, `shot-trajectory.js` | Özelliklerden köşe, stil ve güç; seed'li uygulama sapması; topun gerçek yolundan kale varış noktası |
| `core/sim/shot-step.js`, `shot-blocks.js`, `goal-frame.js` | Adım içindeki en erken temas; gerçek blok/kaleci/direk sırası ve sekme; topun tamamının çizgi geçişi |
| `core/sim/keeper-positioning.js`, `keeper-reaction.js` | Açıortayda konum (dip çizgide direğin önüne çekilir), set, şuta tepki saati, adım/plonjon erişim zarfı ve gerçek temas |
| `core/sim/keeper-saves.js`, `keeper-possession.js`, `keeper-rushing.js` | Tutma/çelme/saptırma, zorluk/son an kaydı, elde dokunulmaz top/dağıtım, geri pas ve ceza alanı sınırı, birebir çıkış ve DOGSO'da erişim |
| `core/sim/match-lifecycle.js` | Skor, gerçek santra pası için fiziksel yerleşme, gol duruşu, devre/yön değişimi ve bitiş |
| `core/presentation/lab/shot-layers.js` | Görünen kale açısı, gerçek şut izi, kalecinin erişimi/tepki saati/kurtarış türü ve kısa gol işareti |
| `tests/match-sim-shooting.test.cjs`, `tests/smoke/lab-shooting.mjs` | Sentetik kabul sahneleri; telefonda çift dokunma, skor/istatistik, yön değişimi ve maç bitişi |
| `.github/workflows/match-sim-verify.yml` | Main'e birleşmeden önce Node 22, tam test, build ve değişmemiş 12 duman kontrolü + laboratuvar kontrolleri; 50 tohum/güç farkı ve telefon görüntüsü |
| `docs/match-sim-shooting-report.md` | Tarihli beş tohum, gerçek futbol hedefleriyle farklar, süre, doğrulama ve oyun bağlantısı için arayüz eksikleri |

### Denge 1

| Dosya | Sorumluluk |
|---|---|
| `core/sim/box-defending.js` | Canlı top son üçte birdeyken ortak bloğu derinleştirme/daraltma, iki kale tarafı markaj ve dönen top ekranı; eski topsuz tekrar değişmez |
| `core/sim/player-arrival.js`, `defending.js` | Pasın varış hesabıyla aynı hareket sınırları; müdahale anına kadar taşıyıcının ivme/fren/dönüş öngörüsü, gerçek çıkış noktasından ayak uzatma |
| `core/sim/ball-contact.js`, `shot-evaluation.js` | Şut kararında ve fiziksel blokta tek `shooting.blockRadius`; yavaş top/pas kontrolü `ball.controlRadius` olarak kalır |
| `core/sim/tackle-contact.js`, `tackle-resolution.js` | İlk top/bacak teması yanında gerçek devam bacak kesişimi; yüksek hızlı devam temasından faul, sonuç zarı yok |
| `core/presentation/lab/shot-map.js` | Olay cursor'ıyla maç boyunca şut konumu/xG/nihai sonucunu biriktirme; katmanın açılıp kapanması kaydı silmez |
| `tools/match-sim-report.cjs`, `tools/sim-report/` | En az 50 ayrı tohum, dağılım/yüzdelik/dilim/xG kalibrasyonu, güç farkı ve iki yön deneyi; pahalı deneyler arasında kısmi dosya checkpoint'i |
| `tests/match-sim-balance.test.cjs`, `tests/match-sim-report.test.cjs`, `tests/match-sim-shot-map.test.cjs`, `tests/smoke/lab-balance.mjs` | Önce kırmızı davranış/rapor/harita testleri, ortak blok geometrisi ve temas sonrası faul; telefonda harita/sayaç/katman/sıfırlama |
| `docs/match-sim-balance-report.md`, `docs/measurements/match-sim-balance-*.json` | Ayardan önce teşhis, aynı tohumlarla önce/sonra, yayılım, istisnalar ve tek özellik deneyleri |
| `tools/sim-report/finishing.cjs` | Aynı 50 tohum ve beş konumda eşlenmiş 250 şut: yalnız finishing / yalnız kaleci reflexes değişimi, stil/güç karışmasını ayıran gerçek uçuş deneyi |
| `tools/sim-report/compare.cjs` | CI’da kaydedilmiş 50 maç/güç/tek özellik sonuçlarını yeni koşuyla karşılaştırır; duvar süresi karşılaştırılmaz |
| `tests/match-sim-balance-metrics.test.cjs` | Futbol aralıkları, açıkça belirtilen istisnalar, kontrollü özellik etkisi ve bağımsız 100 maçtaki ilk 50’nin birebir tekrarı |

Şut nişanı ölçümü: `tools/aim-report.cjs`, `tools/aim-report/` (`--played` iki sürüme aynı maçın aynı anlarından şut attırır); kariyer maçlarında gerçek şut düğmesiyle, joystick kalenin solu, ortası, sağı ve boşta, üç basış süresiyle: hedef, sonuç ve gol/xG. `npm run sim:aim-report -- [çıktı.json] [--fixtures=12] [--first=0] [--view=<başka sürümün klasörü>] [--shots]`; her maç ayrı süreçte koşar.

Topun uçuşu ve falsolu plase ölçümü: `tools/flight-report.cjs`, `tools/flight-report/` (`npm run sim:flight-report`); kariyer maçlarında yere düşen boştaki topların sekmesini, havada ve sekerken kalan hızı ölçer. `tools/finesse-report.cjs`, `tools/finesse-report/` (`npm run sim:finesse-report`); önizlemenin bire bir ve "Köşeni seç" sahnelerinde plasenin ve düz şutun iki köşedeki golünü sayar. İkisi de `--view=<başka sürümün klasörü>` ile başka sürümü ölçer; işi `tools/match-processes.cjs` çekirdeklere böler. Test: `ball-reports`.

Savunma ölçümü: `tools/defence-report.cjs`, `tools/defence-report/` (`npm run sim:defence-report`); savunma hattının derinlik farkını, ceza sahasında boş kalan rakipleri, topa basanı, arkasını kollayanı orta gelebilecek anda ön direk, arka direk ve penaltı noktasını, top kaybından sonraki dört saniyeyi sayar. Denge ölçümü: `tools/balance-report.cjs`, `tools/balance-report/` (`npm run sim:balance-report`); bütün kariyer maçları, maç başına ortalamalar, `--before` ile iki sürümün farkı ve belirsizliği. Kaleci ölçümü: `tools/keeper-report.cjs` (`npm run sim:keeper-report`); bire birlerin sonu, ortanın kimde kaldığı, uzaklığa ve kalecinin görüşüne göre şutlar, attığı topların arkadaşına ulaşma payı. Test: `defence-report`, `balance-report`, `keeper-report`.

Vuruş ölçümü: `tools/strike-report.cjs`, `tools/strike-report/`; açı, bırakma-temas süresi, temasta ayak-top mesafesi ve denge. `npm run sim:strike-report -- [çıktı.json] [--balance-matches=50]`; dört bölüm ayrı süreçlerde koşar.

Süre ölçümü: `tools/match-sim-duration-report.cjs`, `tools/duration-report/measure.cjs`, `career.cjs`, `summary.cjs`; aynı 50 tohum/eşit kadro, beş süre, gerçek kariyer gol/kart/dakika/asist yazıcıları. `tests/match-sim-duration*.test.cjs` saat/fizik/ayar/eski kayıt/rapor; `tests/support/native.cjs` adla bulunan oyun API'sini yerel ölçüme paketler. Ham veriler `docs/measurements/match-sim-duration*.json`.

Doğal süreli maçın hücum alanı değeri: `core/sim/attacking-space.js` hücum kalesine mesafe kazancını hesaplar; `dribble-evaluation.js` ve `owner-options.js` aynı ölçeği okur. `off-ball-roles.js` ayrı taşıyıcı/derin koşu ve ileri/geri destek planlar. Katsayılar `data/balance.json.shortMatchFlow`; kabul testleri `tests/match-sim-short-flow.test.cjs`, küçük eşlenmiş ölçüm `docs/measurements/match-sim-short-flow.json`. Yeni rapor aracı yoktur.


### Yeni motorun kariyer 3D bağlantısı (V7.18.0)

- `presentation/sim/career-scene.js`, `career-scene.css`: sahne yaşam döngüsü, gerçek saat/skor, temel gol bildirimi, tam ekran ve 2D geri dönüşü. `fullscreen-return.js` maçın tam ekran mı küçük mü geri geleceğini aklında tutar. `scene-pause.js` ile `scene-pause.css`, 3D maçta duraklatma menüsünü sunar. Maç Günü’ndeki Maçı başlat düğmesi mevcut açılış akışını çalıştırır. Sahaya bakmak ve tekrar izlemek maçı başlatmaz; Maça dön aynı maçı sürdürür.
- `scene-frame.js`: metre/yükseklik/heading dönüşümü ve gözlenmiş fizik kareleri arasında salt çizim örneği (ara değerler `scene-interpolation.js`).
- `keeper-foresight.js`: kalecinin topla nerede buluşacağının en son bilinen hâli; ortaya sıçrarken iki adımın tahmini arasını yumuşatır. Buluşmayı `core/sim/keeper-cross.js` öngörür, `keeper-save-timing.js` sıçrayışı ondan başlatır.
- `scene-stage.js`, `scene-kits.js`: mevcut stadyum/rig/formalar; `scene-actors.js`: gerçek kökler ve mevcut animasyonlar, yerel fizik yok.
- `scene-camera.js`, `scene-radar.js`: yayın kamerası/top-kale-kaleci zarfı ve aynı konumların radarı. Yakın kamera şutla birlikte gider (`match-sim-view.json.camera.shotLeadSeconds`: kameranın geride kalma süresi kadar topun önüne bakar), kurtarış anında kaleciye varmış olur.
- `view-status.js`: geçici hata açıklaması; `data/match-sim-view.json`: yalnız çizim değerleri.
- `tests/match-sim-3d*.test.cjs`, `tests/support/simulation-scene.cjs`: gerçek rig/salt okuma/kadro/kamera ve iki görünümün aynı futbolu.
- `tests/smoke/career-sim-3d.mjs`, `tests/support/scene-careers.cjs`: 390×844 WebGL, gerçek kayıtlarla beş görüntü, kontroller/devre/bitiş ve bağlam kaybı. Test gol geometrisi ürün koduna girmez.

### Yeni motorun 3D kaleci zinciri (V7.19.0)

- `presentation/sim/keeper-animation.js`: yalnız fizik zamanından hazır/itiş/uzanma/iniş/destek/kalkış; yeni şut ve gerçek dağıtıma geçiş.
- `keeper-rig-pose.js`: mevcut klipleri mutlak zamanda örnekleme, yansıtma, kemik karışımı, gerçek krampon yüzeyinden zemin payı.
- `core/match/keeper-presentation.js`: gözlenmiş önceki kurtarışın bağımsız çizim kopyası; motora ve RNG'ye yazmaz.
- `data/match-sim-keeper-animation.json`: yalnız görsel süre ve poz değerleri.
- `tests/match-sim-keeper-{animation,boundary}.test.cjs`: gerçek rig, yüzey/zemin, süreklilik, aynı fizik anında eşit poz, çekirdeğin değişmemesi.
- `tests/smoke/keeper-animation.mjs`, `keeper-fixture.mjs`: ürüne bağlanmayan test sahnesi; iki telefon yönünde hareket videoları ve ayrı olağan kariyer UI kanıtı.
- `tests/smoke/scorpion.mjs`, `scorpion-page.mjs`: akrep kurtarışı, aynı sahnede ama oyundaki gövde ve yüzlerle; kaleci yerinde mi, kramponları çimde mi ve topuğu topa değiyor mu.

V7.19.1: `core/presentation/sim/scene-atmosphere.js` gözlenmiş gol ve tribün zamanını, `scene-goal-overlay.js` mevcut kulüp fotoğrafını, görsel ayak desteğini bugün `scene-footing.js` yönetir. `scene-camera.js` ortak eski yayın açılarını güncel salt okuma kareden seçer. Ayrıntı: [sunum raporu](match-sim-presentation-report.md).

## Eski/yeni 3D sunum uyarlaması

| Dosya | Sorumluluk |
|---|---|
| `core/match/presentation-contacts.js` | Gerçek olaylardan bağımsız çizim verisi; eski final üçüncü bölge/her ikinci mücadele kamera işareti. Motor günlüğüne yazmaz. |
| `core/presentation/match3d/newview/ball.js` | İki görünümün ortak eski top geometrisi, kaplaması ve temas gölgesi. |
| `core/presentation/match3d/newview/pose-base.js` | Klip örneğini IK'den önce geri kurma ve yeni sahnede sürekli dirsek bükülme yönü. |
| `core/presentation/sim/ball-sample.js`, `scene-ball.js`, `scene-grip.js` | İki motor adımı arasında top motorun kendi yolunda (`predictSimulationBall`) ilerler, sekmesi ve dönüşü de oradan; golden sonra ağdaki yol (`goal-net.js`). Çizimin ayrı top fiziği yok. |
| `core/presentation/sim/scene-actions.js`, `scene-contact-feet.js`, `scene-hands.js`, `scene-gait.js` | Gerçek eyleme eski poz/klip ve görsel temas; motor kökü/topu değişmez. |
| `core/presentation/sim/scene-pick-up.js` | Tacı atacak olan son adımlarında dizlerini kırıp eğilir, topu iki eliyle yerden alır ve doğrulurken başının üstüne kaldırır (`match-sim-view.json` `pose.pickUp`). |
| `core/presentation/sim/scene-hud.js`, `scene-status.js` | Kulüp/oyuncu bilgisi ve devre hazırlığının ortak görünür durumu. |

Özellik envanteri, kapsam ve açık Safari/motor sınırları: [3D restorasyon raporu](3d-restoration-report.md).

Faz 2 duran top modülleri: `core/sim/restart-state.js` yalnız hazırlık durumu/katılımcıları (kariyerde penaltı ve yakın frikik uzman seçimi; ağırlıklar `data/match-sim-restarts.json`); `restart-layout.js` yasal hedefler/baraj/penaltı düzeni; `restart-step.js` mevcut hareketle yerleşme ve aşamalar; `restart-readiness.js` topun ne zaman oynanabileceği (atıcı hazır, rakip uzakta, düdük, baraj); `restart-facing.js` kimin nereye baktığı; `throw-in.js` topu eline alma, pas isteyen iki arkadaş ve atışın yolu; `restart-release.js` gerçek olay ve mevcut pas/şut çıkışı. `first-control.js` gerçek temasın sürekliliğini taşır. Sunum bunları salt okur; ikinci top veya oyuncu fiziği kurmaz.

### 3D özellik eşitliği adayı (1 Kasım 2026)

- `core/sim/corner-runup.js`: korneri kullananın gerilip duracağı yer; bayrağın ve direğinin yanından, çizginin dışından topa gelir (`data/match-sim-restarts.json` → `runup.corner`). Çizgiyi aşma izni `player-movement.js`'te `mayLeavePitch`. Test: `corner-runup`.
- `core/sim/restart-decision.js`, `wall-reaction.js`, `penalty-decision.js`: saf duran top kararı, fiziksel baraj ve penaltı erken yönelimi/Panenka.
- `core/sim/offside.js`: konum kaydı, katılım, istisna ve düdük; ortak restart düzenini çağırır.
- `core/presentation/sim/scene-offside.js`, `scene-replay.js`, `scene-replay-panel.js`: eski sarı çizgi ve eski gerçek gövde/top kaydedicisine bağlı salt okuma görünümü.
- `tests/reproductions/`: varsayılan paketi kırmadan saklanan açık dönüş/orta regresyonları; ilerleme günlüğü hangi ürün yaklaşımının geri alındığını anlatır.
- `tools/match-sim-parity-report.cjs`: aynı 20 tohumda eşlenmiş kısa maç ölçümü; tarihli ham sonuçlar `docs/measurements/3d-feature-parity/`.

## PR #16 sonrası ortak servis

`core/sim/cross-delivery.js` servis seçimi, ortak pas uçuşu ve orta olayını; `cross-layout.js` gerçek koşucu/markajcı/kaleci yerleşim hedeflerini kurar. Eski director çalıştırılmaz. Kabul: `tests/match-sim-cross-delivery.test.cjs`.

`core/sim/aerial-choice.js` gerçek temas yüksekliği, mesafe/yön ve güvenli çıkışla kafa/vole/uzaklaştırma niyetini seçer. `aerial-contact.js` aynı topun gerçek temasını ve kalan fizik adımını yürütür. `first-time-strike.js` durdurmadan vurulacak topu önceden görür (kim, hangi ayak, ne zaman, nerede), `manual-half-volley.js` oyuncunun top gelmeden bıraktığı şutu yarım voleye çevirir. Motor sonucu animasyondan okunmaz. Kabul `match-sim-aerial-finishes.test.cjs`, `half-volley-on-demand.test.cjs`; başarısız röveşata ayrı `tests/reproductions/remaining-bicycle.cjs`.

`core/players/move-eligibility.js` eski movesFor kurallarının saf tek kaynağıdır; eski motor ve yeni fizik aynı yetenek listesini okur. `sim/ground-skill-choice.js` gerçek alan/baskı/hız ve beceriden seçim; `ground-skills.js` aynı taşıma içindeki fiziksel temas dizileri; `presentation/sim/scene-skill-feet.js` eski salt ayak eğrileriyle çizimdir. Eski beat jeneratörleri veya hareket/top çözücüleri çalışmaz.

`sim/no-look-pass.js` gerçek alternatif bakış hedefini saf olarak seçer; `presentation/sim/scene-pass-gaze.js` eski nolook pozunda yalnız baş kemiğini o oyuncuya çevirir.

`sim/pass-technique.js` topuk/rabona duruşunu gerçek integratörde hazırlar; top mevcut kontrollü yerinde dururken oyuncu ayağını fiziksel erişime getirir. `presentation/sim/scene-pass-feet.js` eski backheelFeet/rabonaFeet saf yollarını örnekler; director/ikinci fizik çağrısı yoktur.

Kalan özellikler: cross-delivery/cross-layout servis planını, aerial-choice/aerial-contact gerçek yüksek teması; ground-skill-choice/ground-skills ve nutmeg-choice/nutmeg-geometry gerçek taşıma/ayak boşluğunu; pass-technique/no-look-pass özel pasları; first-touch-technique özel trap'i taşır. scene-skill-feet/scene-pass-feet/scene-trap-feet/scene-pass-gaze yalnız rig sunumudur. scene-replay/panel mevcut sınırlı gerçek kaydı oynatır. remaining-parity smoke, izole çekirdek senaryolarını normal kariyer kaydından ayrı etiketler.

remaining-contact-frames yalnız duraklatılmış gerçek temas checkpoint'lerini WebGL'de gösterir; canlı hareket veya tekrar tamamlanması kabulü yerine geçmez. remaining-parity başarısızlıkları ve geçersiz eski tick ölçümlerini korur; statik görüntü bu kapıyı yeşile çevirmez.

## Santra tek hücum denemesi

`src/santra.html` ayrı giriş ekranıdır. `core/presentation/santra/pilot.js` sabit senaryoyu kurar, girdiyi komuta çevirir ve kumandayı gerçek top sahibine aktarır. `main.js` zamanı ve arayüzü yönetir. `controls.js` dokunma ve klavyeyi okur; yön dairesindeki parmağı oyun dururken de izler (`rest` / `goOn`), sayfa parmağı gözden kaybederse unutur (`forget`). `broadcast.js`, `pitch.js`, `footballer.js` ve `rig.json` yalnızca görüntüyü üretir. [Çalıştırma ve ölçüm](santra-pilot.md).

## Santra 26 derbisi

- `src/derbi.html` ayrı maç girişidir. `core/presentation/santra/derby.js` taktik seçimini, komut sırasını, pas sonrası kumandayı ve mod geçişini yönetir. `derby-input.js` dokunmayı ve klavyeyi okur. `match.js` çizimi ve sabit fizik adımlarını zamanlar.
- `core/sim/manual-owner.js` top sürme, verkaç, çalım ve savunma komutlarını alır. `core/sim/manual-strike.js` elle verilen yön ve gücü motorun pas ve duran top seçeneklerine, `manual-shot.js` açık oyundaki şuta çevirir; `manual-shot-aim.js` joystickin kalenin neresini gösterdiğini bulur. Değerler `data/santra.json` içinde tutulur.
- Vuruş süreci: `core/sim/strike-technique.js` açıya göre teknik ve ayak, `strike-process.js` hazırlık/temas kaydı, `strike-release.js` nişan ve topun çıkışı, `manual-held-strike.js` basılı tuş, `strike-run.js` koşunun vuruşa taşınması, `planned-strike.js` takımın kendi vuruşu, `dead-ball-pass.js` santra pası, `keeper-throw.js` kalecinin elle atışı. 3D: `presentation/sim/scene-strike-cue.js`, `scene-strike-swing.js` (bacağın saati), `scene-strike-entry.js` (başka pozdan geçiş), `scene-strike-feet.js` (vuran ayak), `scene-support-foot.js` (destek ayağı), `scene-boot-step.js` (bir adımın yolu), `scene-push-off.js` (vuran ayağın iterek kalkışı), `scene-stride-timing.js` (koşu döngüsünü topa ve vuruşa denk getirme), `scene-short-steps.js` (pas tuşu basılıyken kısa adımlar), `scene-boot.js` (`scene-strike.js` yalnız `strike` taşımayan eski kareler için); `scene-touch-cue.js` sıradaki top dokunuşu. Testler: `strike-technique`, `strike-process`, `strike-input`, `strike-hold` (dokunmatik ve klavyede 0–3 saniyelik basışlar), `strike-run`, `strike-planned`, `strike-restarts`, `strike-save`, `strike-picture`, `strike-swing-motion` ve `touch-boot-motion` (16 ms adımda iki kare arası ayak hareketi), `strike-support-foot` (iki mod ve ağır çekim tekrarında destek ayağının tabanı), `strike-on-the-run` (koşarken basışta iki ayağın adımları, kayması ve havada kalması; `tests/support/pressed-run.cjs`).
- `derby.js` dönen şutun olayını ve kayma korumasını izler. `core/sim/defending.js` kayma erişimini, `tackle-resolution.js` ilk ve sonraki teması, `restart-state.js` ile `restart-step.js` taççı seçimini ve hızlı atışı yönetir. Bunları `santra-rebound.test.cjs`, `santra-slide.test.cjs` ve `santra-throw.test.cjs` sınar.
- `tests/support/derby.cjs` ortak santra ve ikili mücadele konumlarını kurar. `tests/santra-defense.test.cjs` temas, hakem kararı ve topun kimde kaldığını, `tests/santra-response.test.cjs` ilk saniye ivmesini, pas sırasında şut isteğini ve farklı tohumlarda şut sonuçlarını denetler.
- `derby-pose.js` hareketleri oyuncu iskeletine, `film.js` geçmiş kareleri tekrara taşır. `derby-hud.js` ve `derby-menu.js` skor, kumanda, taktikler ve maç sonunu gösterir.
- Tek dosya için `node tools/build-santra.mjs --derby` kullanılır. Maç `test-results/Santra26-Derbi.html` konumuna yazılır. Ardından `node tests/smoke/santra-derby.mjs` dokunmayı, sonuna `--full --virtual` eklenmesi ise hızlandırılmış tarayıcıda maçın tamamını doğrular. Yatay ekran, iki parmak ve top kaybı/kazanımı denetimi için `node tests/smoke/santra-derby.mjs test-results/Santra26-Derbi.html --buttons` çalıştırılır. [Çalışma notu](derbi-calisma.md).

## Ortak 3D tribün

- `src/core/presentation/crowd/terraces.js` sıra ve sektörleri, `bowl.js` basamakları, korkulukları ve tribün arkalığını kurar. `src/data/match-sim-view.json` içindeki `crowd` alanı iki tribün düzeninin ölçülerini, deplasman sınırını ve ayrıntı eşiklerini taşır.
- `supporters.js` sahneye takılır. `supporter.js` yakın sıralardaki eklemli modeli, `wardrobe.js` uzak sıraların kıyafet ve poz dokusunu üretir. `choreography.js` hareketi, bayrak kumaşını ve atkı dalgasını aynı zamanla çizer.
- `reaction.js` tehlikeyi ve golü okur. `sim/scene-atmosphere.js` ile Santra ve deneysel kariyer aynı kareyi yorumlar. Eski 3D sunum kendi gol bildirimini ve top konumunu kullanır.
- `tests/match-sim-crowd.test.cjs` yerleşimi, taraf eşlemesini, geri sarmayı, takım değişimini ve görüş alanına göre ayrıntı seçimini denetler.

## Maçtaki futbolcu ve yakın çekim

- `src/core/presentation/footballer/` gövdeyi, 48 kafayı, formayı, yazıları, teni, saçı, ortak ışığı ve topu kurar. `footballer-model.js` bunları maçtaki oyuncuya giydirir. Kariyer maçı, yıldız transferi ve "İzle" aynı modeli kullanır.
- `sim/scene-picture.js` canlı maç, tekrar, arşiv ve transfer sahnesi için bir kareyi aynı şekilde hazırlar. `scene-close-ground.js` yakın çimi, `roster-model-detail.js` ayrıntı seviyesini yönetir. `santra/turf-picture.js` çim resmini bir kez yükler.
- `crowd/supporters.js` ve `match3d/newview/stadium.js` tribünü ve panoları kendi çizim katmanına koyar; arka plan resmi yalnız bu katmanı çizer.
- `tests/footballer-model.test.cjs` iskelet uyumunu, seviyeleri, kafaları, saçı ve yüz katmanlarını, yazı renklerini, çözünürlük korumasını ve tokalaşmayı denetler. Ayrıntılar: [footballer-model.md](footballer-model.md).

## Kariyer maçında oyuncu kontrolü

- `core/match/team-control.js` aynı simülasyondaki seçim, komut, pas devri ve duran top bekleyişini, `pass-aim.js` yön ve hedef hesabını yönetir.
- Oyuncunun pası: `core/match/pass-receiver.js` kime gideceğini, `core/sim/player-pass.js` nereye ve ne hızla gideceğini seçer; ara pasının yerleri `through-ball.js`, ortanınki `player-cross.js`, yolun açıklığı `pass-lane.js`, alıcının topu karşıladığı yer `pass-meeting.js`. `first-time-strike.js` tek pası ve gelişine şutu önceden bilir. `core/presentation/sim/pass-pointer.js` başparmağı ekrandaki arkadaşlara göre okur, `pass-mark.js` alıcının önündeki yayı ya da o görüntüde değilken kenardaki oku çizer. Değerler `data/player-passes.json`. Ölçüm: `npm run sim:pass-report` (`tools/pass-report/`).
- Taçta kime atılacağını `core/match/throw-receiver.js` joystick'e göre seçer; yayını `pass-mark.js` çizer. Bekleme ölçümü: `npm run sim:restart-report` (`tools/restart-report/`), testler `dead-ball-waiting`, `dead-ball-buttons`.
- Eldeki adamın savunması. Kararı mod verir, temas ve faul kuralları iki modda da aynıdır:
  - `core/sim/tackle-moment.js` o an ayağını uzatsa ne bulacağını söyler (açık, bacak arada, arkadan, uzak); `foot-timing.js` her adımdan sonra elindeki adam için bu ana bakar ve parmağın payını verir: açılacak anı önceden söyler, erken basışı bekletir, geç basışı sayar, art arda basışı saymaz. `core/presentation/sim/tackle-cue.js` onun söylediğini topun çevresindeki küçük halkayla, tuşun ışığıyla ve telefonun titremesiyle (`phone-buzz.js`) gösterir. `tackle-start.js` ayağın topa varacağı anda topun ve adamın nerede olacağını hesaplar.
  - `core/sim/steady-stick.js` topa doğru (az şaşarak da olsa) itilen adamı topun birazdan olacağı yere yöneltir. `manual-tackle.js` basılan müdahaleyi, `slide-at-ball.js` sahipsiz topun yoluna kaymayı yürütür.
  - `core/match/defender-selection.js` rakip pas atınca kimin ele geleceğini, eski joystick yönünün ne kadar bekleyeceğini ve İkinci Adam açıkken kimin çağrılacağını seçer. Açık mı, oturumdaki `callsHelp` bilir (`team-control.js`). `core/sim/second-man.js` çağrılan arkadaşı oynatır ve yorgunluğunu söyler; pas yolunu kapatanı `team-defence.js`, öne çıkan çizgiyi `back-line.js` verir.
  - `core/sim/led-man.js` oyuncunun joystick ya da tuşla yönettiği adamı topçuya bildirir; topçu onun karşısında topu daha uzun korur (`holder-choice.js`).
  - `core/sim/shadowing.js` kendi hâline bırakılan adamla (joystick boşken seçili oyuncu, başkası yönetilirken topa en yakın arkadaş) topla kale arasını tutar, önünde açık kalan topa ayağını uzatır ve yanından geçen pası keser. `loose-ball-run.js` joystick boştaki topa doğruysa oyuncuyu topla buluşacağı yere koşturur. `defensive-stance.js` topçunun yanında joystick'in yönünü yan duruşa çevirir, `jockeying.js` ikisinin yan duruşunu ve küçük adımlarını yapar.
  - Ölçüm: `npm run sim:player-defence-report` (`tools/player-defence-report/`: `fingers.cjs` geç kalan, titreyen ve art arda basan parmakları, `ring-watch.cjs` halkanın doğruluğunu, `hands-off.cjs` hiçbir şeye basmayan ya da başkasını yöneten oyuncuyu, `loose-balls.cjs` boştaki topa koşmayı, `whole-matches.cjs` bir insanın savunduğu tam maçta yenen golü ölçer); testler `player-tackle`, `foot-timing`, `steady-stick`, `human-finger-goals`, `computer-attack-goals` (0.49.0 hedefleri), `computer-defence-goals` (0.49.1 hedefleri), `player-selection`, `second-man`, `shadowing`, `loose-ball-run`, `defensive-stance`, `tackle-cue`, `player-defence-goals`.
- `core/match/won-balls.js` eldeki adamın temiz kazandığı topları bulur, `core/presentation/sim/won-ball-call.js` yazısını çizer. Değer `data/player-defence.json` (`wonInARow`).
- `core/match/pass-streak.js` üst üste pasları, `beaten-men.js` aynı atakta geçilen adamları sayar; `core/presentation/sim/pass-streak-call.js` ve `beaten-men-call.js` yazılarını, `scene-atmosphere.js` tribünün cevabını verir. Yazıları `call-board.js` gösterir: `core/match/strike-near.js` topa vurulduğunu söylerse övgüyü bekletir, yazıyı topu ve oyuncuyu kapatmayan yere koyar. Test: `call-board`.
- Oyuncunun kendi duran topunda kamera: `career-field-camera.js` hangi görünüşün geçerli olduğuna karar verir; `corner-camera.js`, `scene-camera.js` (penaltı) ve `free-kick-camera.js` yerini, `look-past-the-ball.js` topun tuşların üstünde kalacağı bakışı, `restart-camera-return.js` penaltı ve serbest vuruşta topun çevresinden dolanarak seçili kameraya dönüşü hesaplar. Kornerde `corner-flight.js` top havadayken kamerayı oyuncunun tarafında tutar, `frame-clear-of-buttons.js` top, adam ve kaleyi tuşsuz alana çerçeveler, `way-round-the-area.js` ilk temastan sonra saha içinden seçili kameraya dolaşır. Joystick'in kornerdeki anlamını `corner-thumb.js` tutar (yön hesabı `career-screen-direction.js`'te). Testler: `restart-camera`, `own-corner-visibility`, `corner-thumb`.
- Oyuncunun topla hareketi: `core/sim/sharp-turn.js` ani dönüşün fren ve itişini, `open-run.js` depardaki açık koşuyu, `first-touch-error.js` ilk dokunuşun yönünü ve hatasını, `running-moves.js` koşarken yapılan çalımların dokunuşlarını, `feints.js` rakibin çalıma ne zaman kandığını, `defender-footwork.js` ona çıkan savunmacının frenini tutar. Çizimi `core/presentation/sim/scene-running-moves.js`. Testler: `sharp-turn`, `open-run`, `first-touch`, `moves-on-the-run`, `drawn-moves`, `beaten-men`; ölçüm: `npm run sim:dribble-report` (`tools/dribble-report/`: `moments.cjs` kariyer maçından anlar, `hand.cjs` oyuncunun eli, `turns.cjs`, `first-touches.cjs`, `moves.cjs` üç ölçü, `summary.cjs` tablolar).
- `core/presentation/sim/shot-aim.js` başparmağı ekrandaki kaleye göre okur ve basılı tutulan şutu izler; `shot-aim-ring.js` hedefi kalede halka olarak çizer.
- `core/presentation/sim/career-pad.js` ve ilgili CSS, 3D maçın kendi alanında çalışır. `santra/derby-input.js`, `controls.js`, `action-labels.js`, `tv-camera.js` ve `grass.js` iki sahada ortaktır. Kariyerin sağdaki yönlü hareket düğmeleri, ilk seçilen hareketi bırakana kadar görsel olarak gösterir; yalnız görsel geri bildirimdir, komut eşlemesi değişmez.
- Maçtaki oyuncuları `footballer/footballer-model.js` giydirir. `sim/career-footballer.js` önceki gövdeyi yalnız geliştirme karşılaştırması için (`?stadium-model=original`) kurar. `santra/footballer-body.js` ve `santra/footballer-pose.js` derbiyle ortak gövdeyi ve iskelet uyarlamasını sağlar. Canlı görüntü ve tekrar aynı pozu kullanır. Kaleciler mevcut modeli korur.
- `data/santra.json` ortak oynanış ve görüntü ayarlarını tutar. `data/santra-demo.json` yalnız bağımsız örneklerin kadro ve senaryosudur.
- `tests/career-control.test.cjs` kayıtlı deplasman maçı, kontrol devri ve sonuç işlemesini denetler. Derlemeden sonra `npm run smoke:career-control` yatay dokunmatik Chromium ile normal maç günü girişini sınar.
- `santra/match-keyboard.js` derbi ve kariyer tuşlarını ortak kumandaya iletir. `derby-input.js` basışları, güç ölçerini ve kaydırma yönünü işler. `core/sim/cross-delivery.js` orta hedefini, `dribbling.js` ileri dokunuşu hesaplar.
- `tests/career-keyboard.test.cjs` tuş eşlemelerini ve duran topları sınar. Derlemeden sonra `node --experimental-vm-modules tests/smoke/career-keyboard.mjs` masaüstü Chromium’da kaydedilmiş bir kariyer maçını açıp hareketleri ve maç olaylarını denetler; `career-goal-celebrations.mjs` yenilen golün sevincini, kaydırarak seçilen sevinci ve Pas ile atlamayı. İkisi de otomatik kontrolde koşar.

### Kariyer 3D gol anı

Golden sonra ekranı `core/presentation/sim/goal-show/` çizer; maç bu sırada bekler (`career-scene.js` `blocksLive`), hiçbir şey motora ya da kayda yazılmaz. Bütün sayılar `data/goal-show.json`'da. Bitince `experimental-match.js` `finishGoalPause()` kalan gol beklemesini oynatır ve santra düzeni hazır olur.

- **Hikâye.** `core/match/goal-story.js` (saf) olay günlüğünden golün türünü, hazırlayan anı ve en çok üç adımı çıkarır.
- **Akış.** `goal-show-timeline.js` canlı an → sevinç → tribün → tekrar sırasını ve sürelerini, `goal-show-player.js` bütün gösteriyi yürütür. Devre sonu, maç sonu, zorunlu değişiklik, 2× hız ve sayfadan çıkmak gösteriyi hemen bitirir; duraklatma olduğu yerde tutar.
- **Sevinç.** `celebration-choice.js` oyunun seçimini (duruma ve tohuma göre, üst üste aynısı gelmez) ve kaydırma tablosunu tutar. `celebration-stage.js` golden sonra sahadaki herkesi yürütür: `celebration-way.js` golcünün yönünü, `player-steering.js` kimsenin iç içe geçmemesini ve golcünün önünün boşalmasını, `goal-obstacles.js` kaleyi, `ball-fetcher.js` topu fileden almayı bilir. `celebration-camera.js` golcünün baştan sona göründüğü yeri arar; kimin kimi örttüğünü `sight-lines.js` hesaplar. Pozlar `assets/models/goal-celebration-poses.json`, avuçtaki top `goal-ball-cradle.js`, çime basma ve zıplama `goal-celebration-shot.js`.
- **Seçim ve atlama.** `goal-show-controls.js` sağdaki tuşlardaki kaydırmayı ve Pas'ı dinler; yalnız gösteri başladıktan sonra basılan sayılır. `santra/swipe-direction.js` yönü maçtakiyle aynı ölçer.
- **Tekrar.** `goal-replay-shots.js` üç planın anlarını ve hızını, `goal-replay-cameras.js` her planın yerini (gol türüne göre) bulur, `goal-replay.js` oynatır, `goal-replay-picture.js` çizer. `goal-film.js` son tamamlanan pasın karelerini ayrıca saklar: pas çoğu zaman tekrar kaydından eskidir.
- **Ekran.** `goal-show-screen.js` ve `goal-show.css`: seçim ipucu, Atla, tekrarın altındaki ayak izi şeridi. Şerit resmin üstüne gelmez, resim onun üstünde biter.

`scene-replay.js` yıldız hareketi tekrarını (0,35) ve duraklatınca elle açılan tekrarı oynatır; zaman çizgisi ve kameraları onundur.

Ağlar: `sim/goal-net-catch.js` topun fileye nerede ve ne hızla değdiğini ve filenin onu nasıl yavaşlattığını (saf), `newview/goal-net-mesh.js` esnemeyi ve yayılan dalgayı, `sim/scene-goal-nets.js` ikisinin bağını tutar; sayılar `data/goal-net-view.json`'da. Çizilen top aynı hesaptan gelir (`sim/ball-sample.js`), o yüzden hep filenin içindedir.

Koşusunu ters çevirenin kolları: `newview/arm-turnover.js` geri geri koşudan düz koşuya geçerken kolları bir karede değil, kısa sürede değiştirir.

Testler: `goal-story`, `goal-celebration-choice`, `goal-celebration-stage`, `goal-show-timeline`, `goal-show-player`, `goal-replay-shots`, `goal-replay-cross`, `goal-replay-picture`, `goal-net-view`, `match-sim-goal-celebrations`, `arms-turn-over`, `preview-goal-scenes`. Yardımcılar: `tests/support/goal-show.cjs` (bütün gösteriyi ekransız oynatır), `fake-page.cjs`, `goal-frame.cjs`. Ölçü: `npm run sim:goal-report -- <goller klasörü>` iki modun gollerini oynatıp gösteriyi kare kare yargılar (`tools/goal-report/`).

Kariyer 3D maçının başında `match-intro-player.js` tünelden çıkışı, ilk 11'leri ve santra planını oynatır. Derbi ve final çekimlerinde stadyuma gelen taraftarlar ayrı bir sahnede, maçtaki oyuncu iskeleti ve yürüyüş klibiyle canlandırılır; kaptanlar sahada tokalaşır. Sunum geçici kamera, model ve arayüz değişikliklerinden oluşur; simülasyon açılış süresini maç saatine eklemez. Aynı maçta açılış ikinci kez oynatılmaz. Atla tuşu doğrudan mevcut maç akışına döner.

İmza töreninin kısa sesleri `transfer-signing-audio.js` tarafından kullanıcı dokunuşuyla çalınır. Karedeki değişiklikler sesleri yeniden başlatmaz.

Kariyer 3D mobil savunmada İkinci Adam ayrı bir tuştur (`data-pad="helper"`, klavyede W): basış kumandaya bir kez `togglesHelp` olarak gider,
`aria-pressed` tuşu yanık tutar. Depar ve Baskı ile müdahale düzeni değişmez.

### Futbol Story açılış animasyonu

`src/index.html` simgeyi doğrudan içerir; `src/ui/brand-opening.css` sola vuruşu ve menüye geçişi yönetir.
Açılış yalnızca belge ilk açıldığında oynar, uygulamanın yüklenmesini bekletmez ve girdi yakalamaz.
Hareketi azaltma tercihi etkinse gösterilmez. Topun simge sınırından çıkabilmesi için SVG belge içinde kalır.
Uygulama kimliği, kayıtlar ve PWA simgeleri bu sunum katmanından bağımsızdır.

### Kariyer arayüzü renkleri

Marka ve kariyer renkleri `src/ui/color.css` içinde kullanım amacına göre tanımlanır. Açılış, giriş ve kariyer stilleri bu renkleri paylaşır.
`career-theme` yalnızca kayıtlı kariyerin maç dışı ekranlarında açıktır; 2D/3D maç, maç içi düğmeler ve takım renkleri kendi paletini korur.

Sabit arayüz ve çizim renklerinin kaynağı `src/ui/color.css` dosyasıdır. CSS bileşenleri değişkenleri doğrudan kullanır. SVG şablonları, Canvas, Three.js ve PWA üst verisi için `npm run colors:sync` komutu aynı dosyadaki `/* paint */` işaretli değerlerden JavaScript tablosunu üretir. Geliştirme sunucusu ve derleme tabloyu başlangıçta yeniler; açık geliştirme sunucusunda palet değiştiğinde komutu yeniden çalıştır. Üretilen tablo elle düzenlenmez.
Kulüp ve forma renkleri, model malzemeleri, fotoğraflar ve bağımsız görsel dosyalar kendi veri kaynaklarında kalır; bu, palet değişikliklerinin takım kimliğini veya maç içi dokuları istemeden değiştirmesini önler.

### Cam arayüz

- `src/ui/glass-interface.css` ortak cam yüzeyleri, açılış hareketini ve azaltılmış hareket/saydamlık seçeneklerini tanımlar. Renkler `src/ui/color.css` içindedir: kariyer mor, maç arayüzü yeşil kalır.
- `src/ui/glass-navigation.js` kariyer alt menüsünde, maç ve devre arası sekmelerinde, hız ve 2D/3D gruplarında aynı kapsülü ve dokunma hareketini yönetir. Maç sekmelerinde yalnızca seçilen panel hafifçe belirir; kumandalara ve maç durumuna dokunulmaz. Sekme sadece bırakınca değişir; iptal hareketi seçimi değiştirmez. Aynı sekmeye tekrar dokunma ve klavye davranışları mevcut navigasyon üzerinden işler.
- `src/ui/game-dialog.js` bildirim, onay ve güvenli geri dönüşü yönetir. Maçın duraklatma ve taktik ekranları aynı görünümü kullanır, saha ve oyuncu kumandaları cam filtresinin dışındadır.

- `src/ui/career-layout.css`: ortak aralık ve kontrol yüksekliği değişkenleri; yatay kariyer ekranında takvim, çalışma alanı ve karar panelinin ayrı yerleşimi. Kariyer alt ekranlarında dikey ve yatay ölçüler ortak kullanılır; aktif maçın yerleşimini değiştirmez.
- Yatay ana sayfada `career-overview` maç ve kulüp bilgilerini; `career-communication` kararları, takım tepkisini ve gelen kutusunu içerir. Sağ sütun ayrı kaydırılabilir. Dikeyde karar paneli yine alt menünün üzerindedir.
- Kariyer ölçüleri `career-layout.css` içinde ortak değişkenler olarak tutulur: kart iç boşluğu, kart ve grup aralıkları, en az 44 px kontrol boyu. Yatay ana sayfada 48 px alt navigasyon ve kompakt üst takvim iki bağımsız kaydırma alanına yer açar. Maç sayacı kariyer gününe dayanır; kararları atlamaz.
- Kompakt kariyer sistemi ana sayfayla sınırlı değildir: lig/hafta sonuçları, kadro/eylemler, taktik ve planlar, diziliş/yedekler, oyuncu profilleri, transfer süzgeçleri, akademi, ayarlar, gelen kutusu ve sezon sonu aynı ölçüleri kullanır. Yatayda ilgili kartlar yan yana, dar ekranda tek sütun ilerler; sabit navigasyon, dokunma alanları ve mevcut eylemler korunur. `career-screen-density.mjs` gerçek kariyer navigasyonu ve altyapıdan üretilen gelen kutusu mesajlarını doğrular.
- Cam kapsülünün sürükleme hareketi: konum animasyonu parmak basılıyken devre dışıdır, basışta ölçülen sekme geometrisi kullanılır. Kapsül genişliği ve ikon vurgusu ara konumlarda sürekli değişir; yalnız optik yüzey büyüyüp küçülür. Yeniden çizilen menü bırakılan sekmeye doğrudan yerleşir. `glass-interface.mjs` hızlı yön değişimlerini, bir karede parmak-kapsül farkını (en fazla 3 CSS px), bırakma ve iptal davranışını ölçer.
- Kariyer üst çubuğu tek `.hisarhead` yüzeyinde takım/sezon/hafta, beş günlük takvim ve gelen kutusu/ayarlar gruplarını taşır. Geniş görünümde takvim ortalanır, dar yatayda gün etiketleri iki satıra döner; dikeyde takvim aynı başlığın ikinci satırındadır. `career-landscape.mjs` güvenli alanlarda çakışmayı, merkez konumu ve 44 px dokunma alanlarını doğrular.

- `src/ui/responsive-breakpoints.json`: mobile-first ekran eşikleri; [responsive tasarım sistemi](responsive-design-system.md).
- `src/ui/button-sizes.css`: standart buton yüksekliği, metin boyutu ve iç boşlukları tek ölçeğe bağlar. Yeni standart butonda `data-size="sm|md|lg|xl"` kullanılır; kariyerde varsayılan SM, ana ilerleme ve navigasyon MD. Ölçü ve özel kontrol envanteri: [buton tasarım sistemi](button-design-system.md).
- `src/ui/player-portrait.js`, `player-portrait.css`: oyuncu portresi. Yüz, oyuncunun tarifi ve yaşıyla `<face-picture>` öğesidir (`face-picture.js`, `face-pictures.js`, `portrait-store.js`); altındaki forma ortak ve kulübün renklerini maskelerle alır. Kadro, akademi, transfer, profil, diziliş ve oyuncu değişikliği ekranları kullanır. Resimleri oyun kendi futbolcusundan çeker ve cihazda saklar (ayrıntı: `docs/footballer-model.md`). `src/ui/lineup-pitch.css` diziliş sahasının ve yedeklerin stilidir; Saha & Diziliş ekranının geri kalanı `src/ui/formation-screen.css`'te, yatay düzeni `career-layout.css`'tedir.

Tekrarlanan fauller: `core/sim/persistent-fouls.js` mevcut motor olay
geçmişinden oyuncunun son kartından sonraki faul sayısını değerlendirir;
`core/sim/refereeing.js` mevcut kart uygulamasını, `core/match/career-events.js`
uyarı ve kart anlatımını kullanır. Yeni kayıt alanı yoktur.

Bireysel talimat kararları: `core/sim/career-individual-decisions.js` güncel
kariyerde sürme tercih puanını ve uygun birincil baskıcı sıralamasını
değerlendirir. `owner-options.js` ve `off-ball-roles.js` ortak karar
girişleridir; fizik ve manuel komutlar aynı kalır.

Takım emrinin otonom pas tercihi `core/sim/team-orders.js` içinde
hesaplanır ve `career-outlet-preference.js` üzerinden mevcut mentalite
ve orta tercihi ile birleştirilir. Kariyerin kayıtlı emir listesi
kullanılır; yeni checkpoint alanı eklenmez.
