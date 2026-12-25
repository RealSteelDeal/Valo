import UserNotifications

// Entschlüsselt eine Mitteilung des Servers, bevor iOS sie zeigt (Notification Service Extension). Apple hat nur den
// neutralen Ersatztext gesehen; gelingt das Entschlüsseln nicht, bleibt dieser stehen. Das Ziel landet in `url`, die
// App öffnet es beim Antippen (apnsPush.js).
final class NotificationService: UNNotificationServiceExtension {
    private var handler: ((UNNotificationContent) -> Void)?
    private var content: UNMutableNotificationContent?

    override func didReceive(_ request: UNNotificationRequest, withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void) {
        handler = contentHandler
        guard let content = request.content.mutableCopy() as? UNMutableNotificationContent else {
            contentHandler(request.content)
            return
        }
        self.content = content
        if let enc = content.userInfo["enc"] as? String, let key = PushKey.read(), let message = PushCrypto.open(enc, key: key) {
            content.title = message.title
            content.body = message.body
            var info = content.userInfo
            info["url"] = message.url
            info["enc"] = nil
            content.userInfo = info
        }
        contentHandler(content)
    }

    override func serviceExtensionTimeWillExpire() {
        if let handler, let content { handler(content) }
    }
}
