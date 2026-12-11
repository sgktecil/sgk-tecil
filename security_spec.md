# Security Specification — SGK Tecil Ziyaretçi Takibi

## 1. Data Invariants
- Ziyaret ve hesaplama kayıtları (`visit_events`, `daily_visitors`, `calculation_events`) yalnızca oluşturulabilir (`create`); hiç kimse tarafından sonradan değiştirilemez (`update: false`) veya silinemez (`delete: false`).
- Okuma / listeleme / sayma (`get`, `list`) işlemleri yalnızca doğrulanmış yönetici hesabına (`benbilmem812@gmail.com` + `email_verified == true`) açıktır; normal ziyaretçiler veya anonim kullanıcılar başkalarının kayıtlarını okuyamaz.
- Tüm zaman damgaları (`createdAt`) mutlaka sunucu zamanı (`request.time`) ile eşleşmelidir; istemcinin sahte tarih göndermesi engellenir.
- Tüm belge kimlikleri (`eventId`, `dailyId`, `calcId`, `msgId`) `^[a-zA-Z0-9_-]+$` desenine ve 8–128 karakter sınırına uyar; uzun string / Denial-of-Wallet yükleri engellenir.
- Ziyaretçi mesajları (`visitor_messages`) yalnızca `status == 'unread'` olarak oluşturulabilir (`create`); normal ziyaretçiler veya yetkisiz kullanıcılar mesajları okuyamaz (`get: false`, `list: false`), güncelleyemez veya silemez. Yalnızca doğrulanmış yönetici (`benbilmem812@gmail.com` + `email_verified == true`) mesajları okuyabilir, yalnızca `status` alanını güncelleyebilir veya mesajı silebilir.

## 2. Adversarial Test Cases ("Dirty Dozen" Guard Checks)
1. Unauthenticated `get` / `list` on `/visit_events` -> `PERMISSION_DENIED`
2. Unauthenticated `get` / `list` on `/daily_visitors` -> `PERMISSION_DENIED`
3. Non-admin signed-in user `list` on `/visit_events` -> `PERMISSION_DENIED`
4. Admin email with `email_verified == false` `get` -> `PERMISSION_DENIED`
5. Shadow extra field (`{ ..., isAdmin: true }`) on `create` -> `PERMISSION_DENIED` (`hasOnly`)
6. Missing required `visitorId` on `create` -> `PERMISSION_DENIED` (`hasAll`)
7. Client-forged past `createdAt` timestamp -> `PERMISSION_DENIED` (`== request.time`)
8. Oversized `host` (>120 chars) or junk `eventId` (>128 chars) -> `PERMISSION_DENIED`
9. Invalid `dateKey` (`"invalid-date"`) -> `PERMISSION_DENIED`
10. Invalid `calcType` (`"hack"`) on `calculation_events` -> `PERMISSION_DENIED`
11. `update` attempt on any existing `visit_events` document -> `PERMISSION_DENIED`
12. `delete` attempt on any existing document as non-admin -> `PERMISSION_DENIED`
13. Unauthenticated `get` / `list` on `/visitor_messages` -> `PERMISSION_DENIED`
14. Non-admin signed-in user `list` on `/visitor_messages` -> `PERMISSION_DENIED`
15. Visitor `create` on `/visitor_messages` with `status: "read"` or oversized `message` (>2000 chars) -> `PERMISSION_DENIED`
16. Admin `update` on `/visitor_messages` altering immutable `message` or `createdAt` -> `PERMISSION_DENIED`
