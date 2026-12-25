import Foundation
import Security

// Schlüssel dieses Geräts für die Mitteilungen des Servers: Die App erzeugt ihn einmal und gibt ihn dem Server
// (SystemPlugin.pushKey), die Erweiterung ValoNotify liest ihn zum Entschlüsseln. Er liegt im Schlüsselbund unter der
// App Group (so erreichen ihn beide), nur auf diesem Gerät und nicht in Sicherungen; lesbar ab dem ersten Entsperren,
// weil Mitteilungen auch bei gesperrtem iPhone ankommen.
enum PushKey {
    private static let service = "at.schuetters.trainingslog.push"
    private static let account = "key"

    private static var query: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecAttrAccessGroup as String: AppGroup.id
        ]
    }

    static func read() -> Data? {
        var q = query
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess,
              let data = out as? Data, data.count == PushCrypto.keyLength else { return nil }
        return data
    }

    /// Schlüssel verwerfen (Mitteilungen aus, Abmelden): Ein Abo, das am Server liegen bleibt, zeigt dann nur den Ersatztext.
    static func delete() {
        SecItemDelete(query as CFDictionary)
    }

    /// Vorhandenen Schlüssel liefern oder einen neuen anlegen; nil, wenn der Schlüsselbund ihn nicht annimmt.
    static func readOrCreate() -> Data? {
        if let key = read() { return key }
        var bytes = [UInt8](repeating: 0, count: PushCrypto.keyLength)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else { return nil }
        let key = Data(bytes)
        SecItemDelete(query as CFDictionary)
        var q = query
        q[kSecValueData as String] = key
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess ? key : nil
    }
}
