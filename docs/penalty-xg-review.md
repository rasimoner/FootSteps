# Penaltı gol beklentisi — raporlama düzeltmesi

0.35.1 ana dalı (`7d3e506`) ile karşılaştırma. Bu aday, savunma
kararları değişikliğinden bağımsızdır.

## Kapsam

Kariyer penaltısı açık oyun şut değerlendirmesi ile raporlanıyordu.
Vuruştan önceki tarafsız gol beklentisi artık 0,75. Bu değer, şutun
sonucunu garanti etmez; kaleci, vuruş kalitesi ve manuel nişan,
mevcut fizik ve kararlar aynen devam eder. Olayın eski değerlendirmesi
`evaluationXg` alanında korunarak oyuncu puanı hesabına aktarılır.
Penaltı işaretleme AI ve manuel vuruş için ortaktır; takım toplamına
yalnızca bir kez eklenir. Önceki kayıtlar ve referans senaryoları
yeniden hesaplanmaz. Kayıt uyumluluğu için bkz. save-format.md.

## Eşleştirilmiş maçlar

7 dakika; laboratuvar tohumları 1–98, gerçek kariyer fikstürleri
0, 1, 4, 5, 8, 9, 12, 13, 16, 17, 20, 21, 24, 25, 28, 29, 32, 33;
kariyer tohumu 301 + fikstür × 43. Goller gerçek şut kimliği ile
eşleştirilmiştir, sonuçtan tahmin edilmemiştir.

| Örneklem | Penaltı | Penaltı golü | Eski penaltı xG | Yeni penaltı xG |
| --- | ---: | ---: | ---: | ---: |
| 98 laboratuvar | 73 | 59 | 13,16 | 54,75 |
| 18 kariyer | 20 | 13 | 3,63 | 15,00 |
| Toplam 116 | 93 | 72 | 16,78 | 69,75 |

Toplam gerçekleşen oran %77,4; 0,75 tarafsız raporlama değeri
önceki %74,5 gözleme yakın ve yeni örnekte de makul.
18 kariyer maçının tek başına örneklemi küçük olduğu için %65
oranı kesin bir parametre olarak kullanılmadı.

116 eşleşmenin tamamında, yalnız raporlama xG'si ve isteğe bağlı
değerlendirme alanı normalleştirildiğinde motor durumu ve oyuncu puanları
SHA-256 ile birebir aynı. Penaltı dışındaki 859 şut, 108 gol ve
64,87 xG değişmedi. Bu son ayrım açık oyun xG kalibrasyonunun
ayrı araştırılmasını gerektirir; bu adayda o hesap değişmedi.

## Doğrulama

İki takım, iki yön, manuel/otomatik penaltı; kayıt açma,
oyuncu puanı, istatistik aktarımı, yinelenen işaretleme, frikik
ve normal şutları kapsayan 12 yeni test dahil 50 hedefli test geçti.
Lint ve derleme başarılı.

Genel paket: 1.375 başarılı işlevsel test, iki mevcut atlama,
sıfır işlevsel hata (Node 22.24.0). Beş performans kontrolünden üçü
geçti; iki adet 2 saniye süre sınırı adayda ve yeniden ölçülen
değişikliksiz 0.35.1 ana dalında aşıldı. Şut/kaleci medyanları
ana dal 2.307,8 ms, aday 2.414,1 ms; kariyer yükü üç koşuda
ana dal 2.468,8 / 2.524,2 / 1.634,3 ms, aday 3.265,1 / 2.872,1 /
2.138,7 ms. Önceki aynı ana dal ölçümü daha yavaştı; yerel süre
değişkenliği nedeniyle GitHub doğrulaması gereklidir. Test eşikleri
ve CI değiştirilmedi.
