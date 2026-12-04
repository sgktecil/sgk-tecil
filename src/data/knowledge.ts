export interface KnowledgeItem {
  id: string;
  category: '2026-24' | '6183' | '5510' | 'genelge';
  title: string;
  summary: string;
  content: string;
  tags: string[];
}

export const KNOWLEDGE_BASE: KnowledgeItem[] = [
  // =========================================================================
  // GENELGE 2026/24 — %18 TECİL FAİZ ORANIYLA UYGULANACAK TECİL İŞLEMLERİ
  // =========================================================================
  {
    id: '2026-24-kunye-yururluk',
    category: '2026-24',
    title: '📌 2026/24 Sayılı Genelge Künyesi, %18 Faiz ve Yetki Devri (03.12.2026)',
    summary:
      '03/12/2026 – 31/01/2027 (tatil nedeniyle 01/02/2027) tarihleri arasında uygulanacak %18 tecil faizi, Merkez Teşkilatına göndermeme ve il/SGM komisyonu esasları.',
    content: `
T.C. SOSYAL GÜVENLİK KURUMU BAŞKANLIĞI — Sigorta Primleri Genel Müdürlüğü
• Genelge No / Tarih : 2026/24 — 03.12.2026
• Sayı               : E-71266071-206.16.01-155673602
• Konu               : %18 Tecil Faiz Oranıyla Uygulanacak Tecil İşlemleri
• İmza / Bilgi       : Yunus ELİTAŞ (Kurum Başkanı) / Cemal BOZTEPE (SG Uzman Yrd.)

1. YASAL DAYANAK VE FAİZ İNDİRİMİ:
• Hazine ve Maliye Bakanlığı'nın 03/12/2026 tarihli ve 33449 sayılı Resmî Gazete'de yayımlanan Tahsilat Genel Tebliği (Seri: B Sıra No: 21) ile yıllık tecil faizi oranı %29'dan %18'e düşürülmüştür.
• Genelge kapsamında yapılacak tecil işlemlerinde yıllık %18 oranında tecil faizi uygulanır.

2. UYGULAMA DÖNEMİ VE YETKİ DEVRİ (MERKEZE GÖNDERİLMEZ!):
• SGK Yönetim Kurulu'nun 03/12/2026 tarihli ve 2026/603 sayılı Kararı ile:
  31/01/2027 (hafta sonu tatili nedeniyle 01/02/2027 dâhil) tarihine kadar yapılacak tecil işlemlerinde BORÇ TUTARINA BAKILMAKSIZIN tüm tecil talepleri sosyal güvenlik il müdürlükleri / sosyal güvenlik merkezleri bünyesinde oluşturulan tecil komisyonlarınca değerlendirilip sonuçlandırılacaktır.
• Bu kapsamda yapılacak tecil talepleri değerlendirilmek üzere Merkez Teşkilatına GÖNDERİLMEYECEKTİR.
• Hüküm bulunmayan hallerde 2024/12 sayılı Genelgenin 17'nci bölümü uygulanır.
    `.trim(),
    tags: ['2026/24', '%18 tecil faizi', '03.12.2026', '01.02.2027', '2026/603', 'merkeze gönderilmez'],
  },
  {
    id: '2026-24-kapsam-borc-donemi',
    category: '2026-24',
    title: '1. Kapsama Giren Borç Türü, Dönemleri ve Hariç Olan Borçlar',
    summary:
      '4/1-a işveren ve 4/1-b sigortalıların 2026/Kasım (dâhil) öncesi prim borçları ile 01/02/2027 tarihine kadar kesinleşmiş İPC borçları kapsamdadır.',
    content: `
BİRİNCİ BÖLÜM — MADDE 1: KAPSAMA GİREN BORÇ TÜRÜ VE DÖNEMİ

1. KAPSAMA GİREN BORÇLULAR VE ALACAKLAR:
• 5510 sayılı Kanunun 4/1-(a) bendi kapsamında sigortalı çalıştıran işverenler ile 4/1-(b) bendi kapsamında sigortalı olanların:
  - 2026 yılı Kasım ayı (2026/11 dâhil) ve öncesine ilişkin sigorta primi ve işsizlik sigortası primi borçları,
  - 31/01/2027 (tatil nedeniyle 01/02/2027) tarihine kadar tebliğ edilmiş ve kesinleşmiş idari para cezası (İPC) borçları,
  - Bunlara ilişkin gecikme cezası ve gecikme zamları 6183 m.48 kapsamında %18 ile tecil edilebilir.

2. KAPSAM DIŞI BORÇLAR (2026 ARALIK VE SONRASI):
• Ödeme vadesi 31/01/2027 tarihinden sonra olan borçlar (2026 yılı Aralık ayı ve sonraki dönemlere ilişkin borçlar) bu mevcut tecil planına DÂHİL EDİLMEZ.
• Bu borçlar için yürürlükte bulunan tecil faizi oranı esas alınarak ayrıca tecil talebinde bulunulabilir.
• Özel kanunlar uyarınca yapılandırması devam eden borçlar bu Genelge kapsamında tecil edilmez.

3. PLAN BAŞLADIKTAN SONRA VADESİ GEÇMİŞ BORÇ EKLEME:
• Bu Genelge kapsamında tecil yapıldıktan sonra 01/02/2027 itibarıyla vadesi geçmiş borçlar; borçlunun talepte bulunması ve ödeme planında ödenmemiş taksit bulunmaması şartıyla mevcut tecil planına dâhil edilebilir (ayrıca %18 üzerinden yeni bir tecil işlemi yapılmaz).
    `.trim(),
    tags: ['2026/11 kasım', 'kapsam', '4/1-a', '4/1-b', 'idari para cezası', '2026 aralık hariç', 'yapılandırma'],
  },
  {
    id: '2026-24-basvuru-sekli-belgeler',
    category: '2026-24',
    title: '2. Başvuru Süresi, Şekli, Belge Sınırı (48 Ay!) ve Posta Kuralları',
    summary:
      'Son başvuru 01/02/2027. 48 ay ve altında Çok Zor Durum Raporu / Mali Durum Bildirim Formu istenmez; yalnızca 48 ayı aşan (49-72 ay) taleplerde Ek-1/a veya Ek-1/b zorunludur.',
    content: `
BİRİNCİ BÖLÜM — MADDE 2: BAŞVURU SÜRESİ VE ŞEKLİ

1. BAŞVURU SÜRESİ VE FORM:
• Son başvuru tarihi: 31/01/2027 (hafta sonu tatili nedeniyle 01/02/2027 dâhil).
• Borçlarına ilişkin icra takip işlemlerinin yürütüldüğü ünitelere 2024/12 Genelge eki Tecil Talep Formu (Ek-1) ile başvurulur.
• ⚠️ ÖNEMLİ DEĞİŞİKLİK (48 AY EŞİĞİ):
  - 48 ay ve altındaki taleplerde çok zor duruma ilişkin bilgi ve belge (Ek-1/a, Ek-1/b) sunulmadan azami 48 eşit taksit verilebilir!
  - Yalnızca 48 AY ÜZERİNDE (49 - 72 ay) taksit talebinde bulunanların Çok Zor Durum Raporu (Ek-1/a, >900.000 TL için SMMM/YMM) veya Mali Durum Bildirim Formunu (Ek-1/b, ≤900.000 TL için) doldurmaları gerekir.
• ⚠️ ARKA SAYFA UYARISI: Bu Genelge kapsamında yapılacak tecil işlemlerinde Ek-1/a ve Ek-1/b eklerinin arka sayfalarında yer alan eski likidite oranı ve tecil süresine ilişkin bilgiler DİKKATE ALINMAYACAKTIR.

2. EKSİK BELGE, ÇOKLU DOSYA VE 4/1-b SERVİSİ:
• Eksik bilgi/belge varsa tamamlanması istenir; verilen sürede giderilmezse talep reddedilir.
• Hem 4/1-b sigortalılığı hem işveren sıfatı varsa borçlar ayrı ayrı değerlendirilir.
• 4/1-b tecil işlemleri sigortalı tescil ve hizmet servislerince yürütülür (48 ay üzeri tespiti Mali Durum Bildirim Formu üzerinden yapılır; tereddütte 2024/12 Böl. 17 uygulanır).
• Birden fazla ünitede borç varsa; 4/1-a için işyerlerinin icra takip ünitelerine, 4/1-b için sigortalı dosyasının işlem gördüğü ünitelere ayrı ayrı yazılı başvuru yapılır.

3. POSTA İLE BAŞVURU TARİHİ:
• Taahhütlü, iadeli taahhütlü, APS veya PTT Kargo ➔ Formun postaya verildiği tarih.
• Adi posta veya diğer yollar ➔ Kurum evrak kayıtlarına intikal ettiği tarih.
    `.trim(),
    tags: ['01.02.2027', 'ek-1', 'ek-1/a', 'ek-1/b', '900.000', '48 ay', 'arka sayfa', 'posta', '4/1-b'],
  },
  {
    id: '2026-24-sure-likidite-kademeli',
    category: '2026-24',
    title: '3 & 4. Tecil Faiz Oranı (%18), Taksit Sayısı (48/72 Ay) ve Kademeli Yasağı',
    summary:
      'Yıllık %18 faiz; likidite >0,50 veya belgesiz başvurularda azami 48 eşit taksit, ≤0,50 likiditede azami 72 eşit taksit. 48 ayı aşan taleplerde kademeli tecil uygulanmaz.',
    content: `
BİRİNCİ BÖLÜM — MADDE 3 & MADDE 4: FAİZ ORANI, LİKİDİTE VE SÜRE

1. TECİL FAİZ ORANI (MD. 3):
• Yıllık %18 oranında basit tecil faizi uygulanır.

2. LİKİDİTE ORANINA GÖRE TAKSİT SAYISI (MD. 4):
• Çok zor durum belgesi sunulmaması hâlinde ➔ Azami 48 eşit taksit!
• Likidite oranının 0,50'nin üzerinde (> 0,50) olması hâlinde ➔ Azami 48 eşit taksit!
• Likidite oranının 0,50 ve altında (≤ 0,50) olması hâlinde ➔ Azami 72 eşit taksit!
  (Not: 2024/12 ve 2026/15 Genelgesindeki >1,00 ret ve 0,51-1,00 arası 36 ay sınırı yerine, 2026/24 döneminde raporsuz ve 0,50 üstü likiditede azami 48 eşit taksit uygulanır.)

3. KADEMELİ TECİL KURALI:
• Borçluların 48 ayı aşan (49 - 72 ay) tecil taleplerinde KADEMELİ TECİL İŞLEMİ UYGULANMAYACAKTIR.
    `.trim(),
    tags: ['%18', 'likidite', '0,50', '48 ay', '72 ay', 'kademeli tecil', 'eşit taksit'],
  },
  {
    id: '2026-24-pesinat-ve-yetki-limitleri',
    category: '2026-24',
    title: '5 & 6. Peşinat Son Ödeme Tarihi (01.02.2027) ve Güncel SGM / İl Yetki Tutarları',
    summary:
      'İlk taksit en geç 01/02/2027 tarihine kadar ödenmezse %18 faiz uygulanmaz. SGM Müdür yetkileri il grubuna göre 18M / 15M / 13M TL; aşan tüm borçlarda İl Müdürü yetkilidir.',
    content: `
BİRİNCİ BÖLÜM — MADDE 5 & MADDE 6: PEŞİNAT TARİHİ VE YETKİ TUTARLARI

1. İLK TAKSİTİN (PEŞİNATIN) ÖDENECEĞİ TARİH (MD. 5):
• Belirlenen ilk taksit (peşinat) tutarı en geç 31/01/2027 (tatil nedeniyle 01/02/2027) tarihine kadar DEFATEN ödenmelidir.
• Tecil işlemi, belirlenen ilk taksit tutarının tamamının ödendiği tarihte başlar.
• ⚠️ İlk taksit belirtilen süre içinde ödenmezse, borçlu bu Genelge kapsamındaki %18 tecil faizinden YARARLANDIRILMAYACAKTIR.

2. BORÇ TÜRÜ BAZINDA TECİLDE YETKİ TUTARLARI (MD. 6):
• Sosyal Güvenlik Merkezi (SGM) Müdürlerinin Yetkisi:
  - İstanbul, Ankara ve İzmir illerinde ➔ 18.000.000 TL'ye kadar (dâhil)
  - Diğer büyükşehirlerde (Ordu, Bursa, Antalya, Kocaeli vb.) ➔ 15.000.000 TL'ye kadar (dâhil)
  - Büyükşehir statüsünde olmayan illerde ➔ 13.000.000 TL'ye kadar (dâhil)
• Sosyal Güvenlik İl Müdürlerinin Yetkisi:
  - Yukarıdaki SGM tutarlarını aşan alacakların tamamında İl Müdürleri yetkilidir.
• Merkez Teşkilatı:
  - Borç tutarına bakılmaksızın talepler İl Müdürlüğü / SGM'lerce sonuçlandırılır; Merkez Teşkilatına GÖNDERİLMEZ.
• ⚠️ 01/01/2027 GÜNCELLEME NOTU:
  - 01/01/2027 tarihinden itibaren güncellenecek tecil yetki tutarları esas alınarak işlemlere devam edilecektir (bu tarihten önce alınıp henüz sonuçlanmamış talepler dâhil).
    `.trim(),
    tags: ['peşinat', '01.02.2027', '18.000.000', '15.000.000', '13.000.000', 'yetki tutarları', 'sgm müdürü', 'il müdürü', '01.01.2027'],
  },
  {
    id: '2026-24-icra-haciz-satis-teblig',
    category: '2026-24',
    title: '7. İcra, Haciz, Araç Yakalama, Satış İptali, Belediye Payları ve Ödeme Planı Tebliği',
    summary:
      'İlk taksitle araç yakalama şerhi kalkar; satış ilanındakilerde ilk taksit+masraf ödenirse satış iptal olur ancak hacizler baki kalır. Ödeme planı tebliğ beklenmeden bankadan ödenebilir.',
    content: `
BİRİNCİ BÖLÜM — MADDE 7: DİĞER HUSUSLAR

1. İCRA TAKİBİ, HACİZ, YAKALAMA VE SATIŞ İŞLEMLERİ:
• İlk taksitin ödenmesiyle birlikte tecil devam ettiği sürece icra takip, haciz ve satış işlemleri durdurulur.
• İlk taksitin ödenmiş olması şartıyla araçlar üzerindeki YAKALAMA ŞERHLERİ kaldırılır.
• Menkul ve gayrimenkul mallar satış ilanına çıkmışsa; satış tarihinden önce ilk taksit tutarı + satışa ilişkin tüm masrafların ödenmesi şartıyla satış işlemi iptal edilir.
• ⚠️ HACİZLER BAKİ KALIR: 6183 m.48/5 uyarınca mahcuz mallar değerleri tutarınca teminat yerine geçtiğinden, araç yakalaması kaldırılsa veya satış iptal edilse dahi mevcut hacizler doğrudan kaldırılmaz (baki tutulur). Haciz kaldırma taleplerinde 2024/12 Genelgesi 17. bölüm esasları uygulanır.

2. BELEDİYELER VE İL ÖZEL İDARELERİ (5779 SAYILI KANUN):
• İlk taksitin ödenmesi şartıyla; il özel idareleri, belediyeler, bağlı kamu tüzel kişileri ve sermayesinin yarısından fazlasına sahip oldukları belediye şirketlerinin tecilli borçları nedeniyle 5779 s.K. kapsamındaki genel bütçe vergi gelirleri paylarından kesinti YAPILMAZ.

3. ÖNCEKİ TAHSİL EDİLEN FAİZLER:
• Daha önce yürürlükteki tecil faizi oranı üzerinden tahsil edilmiş olan tecil faizleri iade veya mahsup edilmez.

4. ÖDEME PLANI TEBLİĞİ VE BANKADAN HEMEN ÖDEME:
• Ödeme planları dosya ünitesinden elden veya 213 VUK hükümlerine göre tebliğ edilebilir.
• Borçlunun talebi hâlinde; 4/1-a için icra takip/haciz servisi bulunan HERHANGİ BİR Kurum ünitesinden, 4/1-b için HERHANGİ BİR sigortalı tescil ve hizmet servisinden imza karşılığı elden teslim edilebilir.
• Ödeme planı oluşturulduğu anda banka sistemlerine yansır; tebliğ beklenmeden bankadan ödeme yapılabileceği başvuru sırasında borçluya bildirilir.
    `.trim(),
    tags: ['haciz', 'yakalama şerhi', 'satış iptali', '5779', 'belediye', 'ödeme planı', 'tebliğ', 'banka'],
  },
  {
    id: '2026-24-ikinci-bolum-onceki-teciller',
    category: '2026-24',
    title: 'İkinci Bölüm: 03/12/2026 Öncesi Başlatılan Teciller (+12 Taksit & Otomatik %18)',
    summary:
      '03/12/2026 öncesi başlamış veya karara bağlanmamış tecillerde yeniden çok zor durum tespiti aranmadan kalan taksitlere +12 taksit eklenebilir; faiz 03/12/2026 itibarıyla başvurusuz otomatik %18 olur.',
    content: `
İKİNCİ BÖLÜM — 03/12/2026 TARİHİNDEN ÖNCE BAŞLATILAN TECİL İŞLEMLERİ

• Yürürlük Tarihi: 03/12/2026.
• Kapsam: Yayım tarihinden önce ilk taksit tutarının defaten ödenmesiyle tecil işlemi başlamış ancak yetkili makamlarca henüz karara bağlanmamış talepler ile devam eden tüm tecil işlemleri.

1. TECİL SÜRESİNİN UZATILMASI (+12 TAKSİT HAKKI):
• Borçlunun 31/01/2027 (tatil nedeniyle 01/02/2027) tarihine kadar talepte bulunması hâlinde:
  - Daha önce çok zor durum tespiti yapılmış olan tecil işlemlerinde YENİDEN çok zor durum tespiti yapılmasına gerek yoktur.
  - Likidite oranı 0,50'nin üzerinde olanlar ile çok zor durum raporu sunulmaksızın 36 aya kadar taksitle tecil edilenlerin mevcut ödeme planında kalan taksit sayısına EN FAZLA 12 TAKSİT ilave edilebilir (36 ➔ 48 ay).
• Bu uzatma talepleri borç tutarına ve tecil yetki tutarlarına bakılmaksızın mevcut tecil işlemini yürüten ünite tarafından sonuçlandırılır.

2. TECİL FAİZ ORANININ UYGULANMASI (BAŞVURU ŞARTSIZ OTOMATİK %18):
• Tecil taleplerinin yapıldığı tarihten 03/12/2026 tarihine kadar geçen süre için ilgili dönemlerde yürürlükte bulunan tecil faizi oranları uygulanır.
• 03/12/2026 tarihi (bu tarih dâhil) ve sonrası için yıllık %18 oranında tecil faizi hesaplanır.
• ⚠️ Bu faiz indirimi uygulaması için borçluların ayrıca başvuruda bulunmaları şartı ARANMAYACAKTIR!
    `.trim(),
    tags: ['ikinci bölüm', 'devam eden tecil', '+12 taksit', 'süre uzatımı', 'otomatik %18', '03.12.2026 öncesi'],
  },
  {
    id: '2026-24-ikinci-bolum-ornekler',
    category: '2026-24',
    title: '1️⃣ ÖRNEK SETİ: Belge Ayrımı — Beyan (Ek-1/b) mi, Rapor (Ek-1/a) mı?',
    summary:
      'Dosyada borçlunun beyanı (Ek-1/b) mı yoksa SMMM/YMM raporu (Ek-1/a) mı isteneceğini 3 adımda ayırt etme ve borç türü bazında 900.000 TL Altın İpucu.',
    content: `
📌 BEYAN (Ek-1/b) NEDİR?
SGK uygulamasında "beyan", borçlunun kendi imzasıyla kasa, banka, alacak ve kısa vadeli borçlarını bildirdiği Ek-1/b (Mali Durum Bildirim Formu) demektir (SMMM/YMM imzalı Ek-1/a Çok Zor Durum Raporunun yerine geçer).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔹 ADIM 1 — Önce Vadeye Bakın (48 Ay Eşiği):
• Talep 48 ay ve altı ise (1–48 ay) 2026/24 Genelgesi gereği ne beyan (Ek-1/b) ne de rapor (Ek-1/a) istenir; tutara bakılmaksızın sadece Ek-1 Tecil Talep Formu (+ ilk taksit makbuzu) yeterlidir.
• Örnek: Borçlu 1.000.000 TL (veya 5.000.000 TL) borcu doğrudan 48 taksitte ödemek isterse Ek-1/a ya da Ek-1/b istenmez.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔹 ADIM 2 — 48 Ayı Aşan (49–72 Ay) Taleplerde 4/1-b (Bağ-Kur):
• 4/1-b dosyalarında borç tutarına bakılmaksızın her zaman borçlunun kendi beyanı (Ek-1/b) alınır, SMMM/YMM raporu aranmaz.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔹 ADIM 3 — 48 Ayı Aşan (49–72 Ay) Taleplerde 4/1-a (İşveren):
Dökümdeki gecikme cezası ve zammı dâhil toplam borç üzerinden "borç türü bazında" (Prim+GZ ayrı, İPC+GZ ayrı, İşsizlik+GZ ayrı) kontrol edilir:
• 900.000 TL ve altındaysa (≤ 900.000 TL) ➔ Beyan (Ek-1/b) verilir.
• 900.000 TL'nin üzerindeyse (> 900.000 TL) ➔ Beyan (Ek-1/b) olmaz, SMMM/YMM Raporu (Ek-1/a) istenir.
• Örnek (Tek Tür 1.000.000 TL Prim+GZ): Borç türü tek başına 900.000 TL'yi aştığı için beyan kabul edilmez, Ek-1/a raporu şarttır.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💡 ALTIN İPUCU (Borç Türü Bazında 1.100.000 TL Örneği):
İşverenin toplam borcu 1.100.000 TL görünse bile bunun 800.000 TL'si Prim (GZ dâhil), 300.000 TL'si İPC (GZ dâhil) ise; her iki borç türü ayrı ayrı 900.000 TL'yi aşmadığı için yine beyan (Ek-1/b) yeterlidir. Tek bir borç türü (örneğin sadece Prim+GZ) 900.000 TL'yi geçiyorsa o zaman 49–72 ay için rapor (Ek-1/a) gerekir.
    `.trim(),
    tags: ['örnekler', 'beyan', 'ek-1/b', 'ek-1/a', '900.000', '48 ay', 'borç türü', 'altın ipucu'],
  },
  {
    id: '2026-24-ornekler-arti12-yetki',
    category: '2026-24',
    title: '2️⃣ ÖRNEK SETİ: Devam Eden Tecillerde +12 Taksit Uzatma ve Yetki İstisnası',
    summary:
      '03/12/2026 öncesi 36 aya kadar yapılan tecillerde yeniden rapor istenmeden kalan taksitlere +12 ay eklenmesi ve yetki sınırı aşımında dosya gönderilmeden işlem yapılması.',
    content: `
🔹 ÖRNEK A — Eski 36 Taksitli Plan (36 ➔ 48 Ay Uzatma):
• Durum: Firma 01.06.2026'da 3.600.000 TL borç için başvurdu; likidite >0,50 olduğu (veya rapor sunmadığı) için eski kurala göre en fazla 36 taksit yapıldı. 03.12.2026'da 6 taksiti ödenmiş, 30 taksiti kalmış olsun.
• Sonuç: Firma dilekçe vermese bile 03.12.2026 sonrası faiz otomatik %18'e düşer. 01.02.2027'ye kadar uzatma isterse yeniden rapor/likidite hesabı istenmeden kalan 30 taksidine +12 taksit eklenir (kalan borç 42 eşit taksite yayılır; toplam 36 ➔ 48 ay).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔹 ÖRNEK B — Yüksek Borç ve Yetki İstisnası (25.000.000 TL):
• Durum: İstanbul'daki bir şirketin 25.000.000 TL borcu 01.10.2026'da raporsuz 36 taksite bağlanmış, 2 taksidi ödenmiş olsun. Normalde 25M TL, SGM Müdürünün 18M TL sınırını aşar (İl Müdürü yetkisindedir).
• Sonuç: 2026/24 İkinci Bölüm gereğince +12 taksit uzatma talebi "borç ve yetki tutarlarına bakılmaksızın mevcut ünite tarafından" sonuçlandırılır; dosya İl Müdürlüğüne gitmeden mevcut ünitede 34 + 12 = 46 kalan taksite çıkarılır.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔹 ÖRNEK C — İlk Taksidi Ödenmiş Ama Henüz Karara Bağlanmamış Başvuru:
• Durum: Borçlu 25.11.2026'da başvurup ilk taksidini ödedi ancak 03.12.2026'da dosyası henüz yetkili makamca karara bağlanmamıştı.
• Sonuç: İlk taksit 03.12.2026 öncesi yattığı için İkinci Bölüm kapsamındadır; 03.12.2026 sonrası faizi otomatik %18 uygulanır ve 01.02.2027'ye kadar talep verirse kalan taksitlerine +12 ay eklenir.
    `.trim(),
    tags: ['örnekler', '+12 taksit', 'devam eden tecil', 'yetki istisnası', '36 -> 48 ay', '03.12.2026 öncesi'],
  },
  {
    id: '2026-24-ornekler-istisnalar',
    category: '2026-24',
    title: '3️⃣ ÖRNEK SETİ: +12 Taksit Hakkından Yararlanamayan 2 İstisna Durumu',
    summary:
      'Önceden ≤0,50 likidite ile 49–72 ay alanlar ile taksit ihlali nedeniyle tecili bozulmuş dosyaların 2026/24 kapsamındaki durumu.',
    content: `
⚠️ 1) Zaten ≤0,50 Likidite ile 49–72 Ay Alanlar:
Önceden raporuyla 60 veya 72 ay tecil almış olanlar 72 + 12 = 84 yapamaz. Ancak bunların da kalan borçlarının faiz oranı 03.12.2026 itibarıyla başvurusuz otomatik %18'e düşer. (+12 hakkı yalnızca likiditesi >0,50 olanlar ile raporsuz 36 aya kadar tecil edilenler içindir.)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚠️ 2) İlk Taksidi Yatmamış veya İhlalle Bozulmuş Teciller:
İlk taksidini hiç ödememiş veya taksit ihlali nedeniyle tecili bozulmuş olan dosyalar "mevcut devam eden tecil" sayılmadığından +12 ay süre uzatımı alamaz; ancak şartları uygunsa 01.02.2027 tarihine kadar 2026/24 kapsamında yeni tecil başvurusu (48 veya 72 ay) yapabilir.
    `.trim(),
    tags: ['örnekler', 'istisna', 'bozulmuş tecil', '72 ay', '+12 taksit'],
  },

  // =========================================================================
  // GENEL MEVZUAT: 2024/12 & 2026/15 GENELGELERİ, 6183 VE 5510
  // =========================================================================
  {
    id: 'kademeli-tecil-36ay',
    category: 'genelge',
    title: '⚠️ Kademeli Tecil Uygulaması: Genel Usulde 36 Ay (2026/24 Döneminde 48 Ay) Sınırı',
    summary: 'Standart 2024/12 ve 2026/15 Genelgelerinde 36 ayı aşan, 03.12.2026–01.02.2027 arasındaki 2026/24 Genelgesi döneminde ise 48 ayı aşan taleplerde kademeli tecil uygulanamaz.',
    content: `
6183 Sayılı Kanun 48. Maddesi ve SGK Genelgeleri Uyarınca Kademeli Tecil Esasları:

1. Kademeli Taksitlendirme Şartı:
Borçlunun mali durumunun taksitleri eşit miktarlarda ödemeye elverişli olmaması ve talep etmesi halinde kademeli tecil uygulanabilir.

2. Azami Süre Sınırı:
- ⚠️ Standart Usul (2024/12 & 2026/15): 36 ayı aşan (37 ila 72 ay) tecillerde KADEMELİ TECİL YAPILMAZ!
- 🆕 2026/24 Genelge Dönemi (03.12.2026 – 01.02.2027): 48 ayı aşan (49 ila 72 ay) tecillerde kademeli tecil uygulanmaz.

3. Kademeli Taksit Kuralları:
- Kademeli ödeme planında her kademe en az 6 ay, en çok 12 ay sürebilir.
- İlk kademe taksit tutarı, kalan borcun eşit taksit tutarının %50'sinden az olamaz.
- Son kademe taksit tutarları, önceki kademelerden düşük belirlenemez.
    `,
    tags: ['kademeli tecil', '36 ay sınırı', '48 ay sınırı', 'genelge', 'eşit taksit', 'ödeme planı'],
  },
  {
    id: '6183-48-genel-esaslar',
    category: '6183',
    title: '6183 Sayılı Kanun 48. Madde Tecil ve Taksitlendirme Esasları',
    summary: 'Kamu alacaklarının tecil şartları, başvuru, peşinat, güncel %18 tecil faizi oranı ve teminat yükümlülükleri.',
    content: `
6183 Sayılı Amme Alacaklarının Tahsil Usulü Hakkında Kanunun 48. Maddesi:

1. Çok Zor Durum Şartı:
Amme borçlusunun borcunu defaten ödemesi halinde "çok zor duruma" düşecek olması gerekir.

2. Peşinat Yükümlülüğü:
SGK'nın 2026/7 sayılı Genelgesi ile %10 zorunlu peşinat şartı kaldırılmıştır; talep edilen taksit sayısına göre hesaplanan eşit ilk taksit tutarı (1/vade) peşinat olarak defaten tahsil edilir (borçlu dilerse daha yüksek peşinat ödeyebilir).

3. Tecil Faizi:
Tahsilat Genel Tebliği (Seri: B Sıra No: 21) ve 2026/24 Genelgesi ile 03/12/2026 tarihinden itibaren yıllık %18 (önceki dönemler: %29 / %39 / %48) basit gün faizi uygulanır.

4. Teminat Yükümlülüğü:
- 10.000.000 TL ve altındaki borçlarda teminat aranmaz.
- 10.000.000 TL üzerindeki borçlarda aşan kısmın yarısı (%50'si) tutarında teminat gösterilmesi zorunludur.
    `,
    tags: ['6183/48', 'tecil faizi', '%18', 'teminat', 'peşinat', 'amme alacağı'],
  },
  {
    id: 'cok-zor-durum-likidite',
    category: 'genelge',
    title: 'Çok Zor Durum Tespiti ve Likidite Oranı Formülleri (2024/12, 2026/15 & 2026/24)',
    summary: 'Bilanço ve işletme hesabı esasına göre likidite oranı hesaplama ve genelge dönemine göre azami taksit süreleri.',
    content: `
Likidite Oranı ve Taksit Süresi İlişkisi:

1. Formüller:
- Bilanço Esasına Göre: (Dönen Varlıklar - Stoklar) / Kısa Vadeli Yabancı Kaynaklar
- İşletme Hesabı Esasına Göre: (Kasa + Banka + Kısa Vadeli Alacaklar) / Kısa Vadeli Borçlar

2. Likidite Rasyosu Değerlendirmesi:
• 2026/24 Genelgesi Dönemi (03.12.2026 – 01.02.2027):
  - Belge sunulmadan veya Likidite > 0,50 ise: AZAMİ 48 EŞİT TAKSİT!
  - Likidite ≤ 0,50 ise: AZAMİ 72 EŞİT TAKSİT!
  - Yalnızca 48 ayı aşan taleplerde Ek-1/a veya Ek-1/b istenir (arka sayfadaki eski likidite/süre notları dikkate alınmaz).

• Standart 2024/12 & 2026/15 Usulü:
  - 1,01 ve üzeri: Borçlu çok zor durumda kabul edilmez; tecil talebi REDDEDİLİR.
  - 0,51 - 1,00 aralığı: Çok zor durum kabul edilir; AZAMİ 36 AY tecil verilebilir.
  - 0,50 ve altı: Çok zor durum kabul edilir; AZAMİ 72 AY tecil verilebilir.

3. Raporlama Yetkisi (900.000 TL Sınırı):
- 900.000 TL üzeri borçlarda SMMM veya YMM tarafından düzenlenen Çok Zor Durum Raporu (Ek-1/a) aranır.
- 900.000 TL ve altı borçlarda borçlunun Mali Durum Bildirim Formu (Ek-1/b) esas alınır.
    `,
    tags: ['likidite oranı', 'çok zor durum', 'bilanço', 'işletme hesabı', 'azami taksit', '48 ay', '72 ay'],
  },
  {
    id: '5510-sayili-kanun-tecil',
    category: '5510',
    title: '5510 Sayılı Kanun Kapsamında Prim Erteleme ve Taksitlendirme',
    summary: 'Sosyal Güvenlik Kanunu kapsamında afet, olağanüstü hal ve mücbir sebep hallerinde prim erteleme esasları.',
    content: `
5510 Sayılı Sosyal Sigortalar ve Genel Sağlık Sigortası Kanunu Esasları:

1. Doğal Afet ve Mücbir Sebep Ertelemesi:
Yangın, su baskını, deprem gibi afetlerde Kurum Yönetim Kurulu kararıyla prim borçları 1 yıla kadar ertelenebilir ve faizsiz/gecikme zammı indirimiyle taksitlendirilebilir.

2. Sigortalılık Hakları:
Tecil ve taksitlendirmesi devam eden ve aksatılmayan işverenler ve sigortalılar 'Borcu Yoktur' belgesi alabilir ve sağlık yardımlarından kesintisiz faydalanır.
    `,
    tags: ['5510', 'mücbir sebep', 'afet', 'prim erteleme', 'sağlık aktivasyonu'],
  },
];
