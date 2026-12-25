import Foundation
import CryptoKit

// Mitteilungen des Servers kommen über Apples Push-Dienst verschlüsselt an (backend/push/apns.go): `enc` trägt
// Titel, Text, Ziel und Kennung, AES-256-GCM mit dem Schlüssel dieses Geräts, Nonce, Daten und Prüfsumme
// hintereinander, Base64. Reine Logik, geprüft in ios/checks/main.swift.
enum PushCrypto {
    struct Content: Decodable, Equatable {
        let title: String
        let body: String
        let url: String
        let tag: String
    }

    static let keyLength = 32

    static func open(_ enc: String, key: Data) -> Content? {
        guard key.count == keyLength,
              let sealed = Data(base64Encoded: enc),
              let box = try? AES.GCM.SealedBox(combined: sealed),
              let plain = try? AES.GCM.open(box, using: SymmetricKey(data: key)) else { return nil }
        return try? JSONDecoder().decode(Content.self, from: plain)
    }
}
