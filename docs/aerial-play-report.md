# Hava topu raporu (0.49.1 → 0.50.0)

Oyuncular artık topun geleceği yere koşup sıçrıyor, iki rakip birlikte çıkıyor, Oyuncu modunda kafayı ve röveşatayı elinle sen başlatıyorsun. Maçtaki 10 hedefin 7'si, Oyuncu modundaki 3 hedefin 2'si tuttu. Kamera bölümü bu sürümde yok, ayrı ele alınacak.

Ham sonuçlar: [0.49.1](measurements/aerial-0.49.1.json) (120 maç), [0.50.0](measurements/aerial-0.50.0.json) (1.200 maç). Araç: `npm run sim:aerial-report`; Oyuncu modu için `-- --player`.

## Hedefler

Ayarda hiç kullanılmayan 1.200 maç, maç başına iki takım:

| | 0.49.1 | 0.50.0 | Hedef | |
|---|---|---|---|---|
| Kafa vuruşu | 0,86 | 4,01 | 4-7 | tuttu, tam alt sınırda |
| Kafa şutu | 0,06 | 0,99 | 0,8-1,5 | tuttu |
| Kafa golü | 0,03 | 0,15 | 0,15-0,35 | tuttu, tam alt sınırda |
| Vole ve yarım vole | 0,08 | 0,41 | 0,2-0,5 | tuttu |
| Röveşata | 120 maçta 0 | 92 maçta bir | 20-40 maçta bir | **tutmadı** |
| Kornerde uylukla ilk dokunuş | %37 | %0,1 | en çok %10 | tuttu |
| Kimse dokunmadan düşen orta | %26 | %9,9 | en çok %15 | tuttu |
| Kalecinin aldığı orta ve korner | %0,7 | %6,9 | %8-15 | **tutmadı** |
| Ceza sahasında savunmanın kazandığı | %47 | %59,1 | %60-70 | **tutmadı**, 0,9 puanla |
| Bütün goller | 2,08 | 2,23 | 1,9-2,6 | tuttu |
| Oyuncu modu, zamanında tek dokunuş → kafa ya da vole | %0 | %84,9 | en az %85 | **tutmadı**, 0,1 puanla |

0.49.1 sütunu 120 maçtan, gol satırı kayıtlı 1.200 maçtan. İlk satırdaki "%0" senin 28 ortalık ölçümün.

Oyuncu modunun öteki iki hedefi de tuttu. Uygun duruşta ve teknik oyuncuyla çift dokunuş röveşatada %97,5, yan makas volede %100, uçarak kafada %94,4 başlıyor (hedef %80). Tek dokunuş hiç akrobatik vuruş başlatmadı.

### Tutmayanlar

- **Röveşata.** Uygun top gelen her 10 oyuncudan yaklaşık 7'sinin tekniği yetmiyor. Kalanların yarısında ya rakip çok yakın ya da topa önce başkası kafa vuruyor. Koşulları genişlettim (yükseklik 1,3-2,25 m, 1,6 m adım, rakip 0,9 m'ye kadar); teknik şartını sen istediğin için gevşetmedim. Oyuncu modunda çift dokunuşla kendin deneyebilirsin.
- **Kaleci.** Kornerde %8,2 ile hedefte, oyun içi ortada %6,1. Kaleci yalnız ilk yetişenlerden biri olacağı topa çıkıyor; daha çok çıkması için bu payı düşürmek gerekirdi, onu zorlamadım.
- **Savunmanın kazanması.** 120 maçta %68 görünüyordu, 1.200 maçta %59,1 çıktı: küçük ölçüm yanıltmış. Sonradan ayar yapmadım, çünkü bu maçlar yalnız bir kez ölçmek içindi.
- **Tek dokunuşun kalan %15'inin** çoğu kaybedilen hava mücadelesi: rakip daha uzun ya da daha iyi yerde. Düdük ve kalecinin aldığı toplar sayılmadı.

## Senin gördüğün nedenler

Hepsi doğru çıktı: kafa yalnız ortada açıktı, saha oyuncusu zıplamıyordu, kafayla şut için kaleye dönük olmak gerekiyordu, röveşata koşulları çok dardı. Beşinci bir neden daha vardı: kaleci çıkarken sınırı değişiyor ve yarı yoldan dönüyordu; düzeltildi.

## Oyuncu modu

| Top havada gelirken | Ne olur |
|---|---|
| Şut, tek | Yüksekliğe göre kafa ya da vole; joystick köşeyi seçer |
| Şut, çift (en çok 0,35 sn arayla) | Röveşata, yan makas vole ya da uçarak kafa; uygun değilse en iyi normal vuruş |
| Şut'u kaydırma | Yukarı kaleciyi aşar, sağa sert, aşağı yere çakar |
| Pas / Ara Pası | Gösterdiğin arkadaşa indirir / koşanın önüne aktarır |
| Müdahale (savunmada) | Joystick yönüne uzaklaştırır |
| Hiçbir şey | Hücumda indirir, savunmada uzaklaştırır; şut çekmez |
| Kornerde joystick | Ön direk, orta, arka direk ya da kısa korner |

- En iyi an topa 0,35 sn kala. Çift dokunuşu biraz daha önce, topa 0,9-0,45 sn kala yap.
- Top gelirken joystick'i bırak: adamın topun altına kendi gider. Köşeyi basarken göster; daha önce itersen "başka yere gidiyorum" demek olur.
- Zamanında basılan kafa ve volelerin %27'si gol oldu (62 vuruş); bilgisayarın kafa şutlarında bu %15.

## Eklediğim fikirler

Her biri tek başına açılıp kapatılarak ölçüldü.

| Fikir | Sonuç | Karar |
|---|---|---|
| Her takımdan bir adam ceza sahasının dışında bekler | Kornerden gol %4,1 → %8,7 | kaldı |
| Kornerde perdeleme | Fark yok | çıkarıldı |
| Ortayı kafası en iyi adama açmak | Fark yok | çıkarıldı |

## Animasyon

Yerinde kafa, koşarak tek ayakla sıçrama, yana sıyırma, savunma uzaklaştırması ve kaybedenin sıçraması ayrı ayrı görünüyor. Uçarak kafa ve yan makas vole inandırıcı durdu, ikisi de kaldı. Yeni hareket kaydı kullanılmadı; pozlar bu oyun için yazıldı, dışarıdan kaynak yok.

## Bilmen gerekenler

- Orta sayısı %20 arttı (3,4 → 4,0), bloklanan şut %37 azaldı: kafa şutu ayakla şut kadar bloklanmıyor. Pas, müdahale, faul ve şut sayısı değişmedi.
- Kayıt biçimi 26 oldu. Eski kayıtlar açılır; bilgisayarın kararları değiştiği için aynı tohum 0.49.1'dekinden başka bir maç verir.
- Göğsünden düşen topla dönen oyuncunun baldırı çok seyrek topa sürtünüyor: yaklaşık 15.000 resimde bir resim.
