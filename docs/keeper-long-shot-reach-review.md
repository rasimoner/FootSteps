# Uzak açık oyun şutlarında kaleci erişim bütçesi

0.35.1 ana dalı (`7d3e506`) üzerinden bağımsız düzeltme.
Şutun gücü/nişanı, kaleci reaksiyon gecikmesi, kaleci koşusu,
duran toplar, rövaşata/vole/kafa vuruşları, akrep kurtarışı ve
yakın kurtarışlar değişmez. Yeni kural yalnız güncel kariyer
motorunda, 18 m ve üzeri açık oyun yerden drive/placed şutları
içindir.

## Sorun ve çözüm

Kalecinin şut boyunca yaptığı yanal hareket, aynı aktif reaksiyon
süresinde elde edilen tam plonjon uzanmasına ekleniyordu.
25 m merkez şutlarında ölçülen ortalama gövde hareketi 1,46 m
ve ek yatay erişim 3,90 m; başlangıçtan toplam 5,36 m erişim.
Bu, aynı süreyi iki kez kullanıyordu.

Gövde erişimi korunur. Aktif reaksiyon süresi × kalecinin mevcut
beceriye bağlı plonjon hızı, yanal hareket ve kalan uzanmanın ortak
bütçesidir. Gövdenin yaptığı yanal yer değişimi bu bütçeden düşer,
kalan uzanma mevcut maksimum plonjon sınırına oturtulur.
Hareket öncesi azami erişim, şut fiziği, dikey erişim ve reaksiyon
gecikmesi değiştirilmez. Gerçek temas, laboratuvar gösterimi ve
kurtarışın son-an zamanlaması aynı hesabı kullanır.

İlk aday, hareketi doğrudan azami plonjon mesafesinden düşüyordu;
uzun uçuşta kalecinin ek adım almasına da ceza verdiği için aşırı
gol artışı oluşturdu. O yaklaşım kullanılmadı. Aktif süreye bağlı
bütçe daha ölçülü ve fiziksel anlamlıdır.

## Kontrollü ölçüm

Güncel kariyer kuralıyla iki hücum yönü × 7 mesafe
(8, 12, 18, 22, 25, 28, 32 m) × 3 yanal kaleci konumu
(0, 2, 3,3 m) × 40 tohum = 1.680 eşleştirilmiş şut.
Gönderilen şut ve doğal fizik kullanılır; sonuç atanmaz.

| Örnek | Şut | Önce gol / kurtarış | Sonra gol / kurtarış |
| --- | ---: | ---: | ---: |
| 8–12 m | 480 | 400 / 80 | 400 / 80 |
| 18–32 m | 1.200 | 333 / 752 | 344 / 741 |
| Uzak, merkezde kaleci | 400 | 0 / 358 | 0 / 358 |
| Uzak, 2 m yanal | 400 | 57 / 306 | 68 / 295 |
| Uzak, 3,3 m yanal | 400 | 276 / 88 | 276 / 88 |

Yakın 480 şutun her ölçülen alanı eşittir. 11 yeni golün hepsi
orta yanal konumdaki kalecide oluştu. Merkezde hazır duran kaleci
uzak şutlarda hâlâ çok etkili; bu aday tek başına o dengeyi
çözmez. Şut yerleşimi, kalecinin uçuşu okuyup konumlanması ve
görüş perdesi ayrı araştırılmalıdır. Kontrollü uç durumlar maç
içindeki doğal görülme oranlarını temsil etmez.

## Eşleştirilmiş gerçek maç ölçümü

98 laboratuvar (tohum 1–98) ve 34 kariyer (fikstür 0–33,
tohum 301 + fikstür × 43), 7 dakika. Karşılaştırma 0.35.1
oynanışıyla birebir aynı kalan #88 istatistik adayının baz ölçümü
ile yapıldı; farklı xG raporlama değeri karşılaştırmaya alınmadı.

| Örnek | Gol | Şut | İsabet | Pas / tamamlanan | Faul | Penaltı | Ofsayt |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lab önce | 150 | 792 | 429 | 6247 / 5050 | 761 | 73 | 112 |
| Lab sonra | 151 | 777 | 422 | 6251 / 5048 | 764 | 75 | 112 |
| Kariyer önce | 55 | 321 | 190 | 2260 / 1842 | 231 | 37 | 36 |
| Kariyer sonra | 54 | 314 | 189 | 2258 / 1845 | 239 | 38 | 37 |

Toplam gol 205 ile aynı. Penaltı ve faulde küçük artış gözlemlendi;
savunma kararını düzelten ayrı #86 ile birleştirme sırasında tekrar
doğrulanmalıdır. Altı hedef senaryo ve dört gerçek fizik senaryosu
(iki yön, açık kale tarafı ve yakın set kaleci) başarılıdır.

#86, #87 ve #88 ile geçici yerel birleşim de doğrulandı: 34 hedefli
test başarılı. 49 lab ve 34 kariyer maçı, aynı tohum/kadrolarla
önceki #86 adayına karşı ayrıca ölçüldü. Yalnız #86'da / bütün
adaylarda lab 68/68 gol ve 30/32 penaltı; kariyerde 42/42 gol
ve 22/22 penaltı. Orijinal 0.35.1 karşılıkları lab 72 gol/35
penaltı, kariyer 55 gol/37 penaltıydı. Birleştirilmiş kariyerde
savunmanın penaltı azaltma etkisi korunuyor. Bu sadece yerel
entegrasyon denemesidir; hiçbir PR birleşmedi veya yayınlanmadı.

Genel test: 1.369 işlevsel başarı, iki mevcut atlama ve sıfır
işlevsel hata. Genel koşu başladıktan sonra eklenen dört fizik
senaryosu ayrıca geçti; toplam 10 hedefli kaleci bütçesi testi.
Önceki 52 odaklı test, lint ve derleme de başarılı.

Beş yerel süre kontrolünden iki adet 2 saniye sınırı aday ve
değişikliksiz 0.35.1 ana dalı için yeniden aşıldı. İzole ölçümde
şut/kaleci medyanı ana dal 2.838,8 ms, aday 2.913,4 ms; kariyer
yükü üç koşuda ana dal 3.258,0 / 2.479,6 / 2.963,3 ms,
aday 4.248,1 / 2.682,5 / 2.904,5 ms. Eşikler ve CI
değiştirilmedi; GitHub doğrulaması gerekir. Yerel gerçek
WebGL/iPhone testi yapılmadı; fizik teması, 3D tekrar sahnesi
ve animasyon regresyon testleri çalıştırıldı.
