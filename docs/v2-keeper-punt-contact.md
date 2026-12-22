# V2 kariyer: kalecinin elden vole teması

0.32.0'da elden vole, top hâlâ 1,10 m'deyken 23 m/sn yatay ve 10 m/sn yukarı hızla başlıyordu. V1 sunumu bırakma, düşme ve ayak temasını ayrı gösteriyordu. V2 şimdi doğal kariyerde bu aşamaları maç motorunda sıraya koyuyor: alıcı seçilir, kaleci hazırlanır, top yatay hız almadan düşer ve 0,32 m yükseklikte vuruş gerçekleşir. Geçerli alıcı değişmeden saklanır, pas ve dağıtım olayı yalnızca vuruşta yazılır. Bu kısa hareket sırasında top kalecinin dağıtımına ayrılmış kalır. Normal elden atış, kale vuruşu ve V1 davranışı bu değişikliğin dışında.

Kaleci önce gerçek top çıkış eksenine, adım başına doğal dönme sınırıyla hizalanır. Yan ya da ters bakıyorsa topu dönerken bırakmaz. Yön, topun sağ ayağın yanında düşürüldüğü konumdan seçili pas hedefine hesaplanır.

3D, aynı motor karesinde elin bırakmasını ve ayak temasını gösterir. Vuruştan sonra denge ayağı basılı kalır; 0,60 saniyelik toparlanmada vuran ayak yavaşça iner ve gövde ancak sonra yeni konumuna döner. Tehlikeli yeni bir şut bu beklemeyi kesebilir. Animasyon topun yolunu veya oyuncunun kök konumunu değiştirmez. Aktif hazırlık şema 15 kontrol noktasından devam eder; eski kayıtta bu alan yoksa hazırlık yoktur.

İki yön, iki takım, otomatik ve elle kullanım, aktif kayıt ortasından devam ve gerçek oyuncu rig'inde ayak teması doğrulandı. Yön hizalaması eklenmeden önce aynı 34 fikstür ve iki tohumla 68 eşleştirilmiş yedi dakikalık kariyer maçında gol 102→97, şut 638→601, faul 454→458, müdahale 1699→1696 oldu. Adayda 48 doğal vole bırakma olayı kaydedildi. Bu örneklem denge farkının sıfır olduğunu göstermez. Fiziksel Safari testi ayrı kabul adımıdır.
