import Foundation

// Reine Helfer für Passkeys (ohne UIKit, ohne Capacitor; geprüft in ios/checks/main.swift): base64url wie im Browser
// und die Antwort in der Form von PublicKeyCredential.toJSON, damit der Server nicht zwischen App und Browser unterscheidet.
enum PasskeyFormat {
    static func encode(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    static func decode(_ text: String) -> Data? {
        var s = text.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        let rest = s.count % 4
        if rest == 1 { return nil }
        if rest > 0 { s += String(repeating: "=", count: 4 - rest) }
        return Data(base64Encoded: s)
    }

    static func registration(id: Data, clientData: Data, attestation: Data) -> [String: Any] {
        credential(id: id, response: [
            "clientDataJSON": encode(clientData),
            "attestationObject": encode(attestation),
            "transports": ["internal", "hybrid"]
        ])
    }

    static func assertion(id: Data, clientData: Data, authenticatorData: Data, signature: Data, userHandle: Data?) -> [String: Any] {
        var response: [String: Any] = [
            "clientDataJSON": encode(clientData),
            "authenticatorData": encode(authenticatorData),
            "signature": encode(signature)
        ]
        if let userHandle, !userHandle.isEmpty { response["userHandle"] = encode(userHandle) }
        return credential(id: id, response: response)
    }

    private static func credential(id: Data, response: [String: Any]) -> [String: Any] {
        let key = encode(id)
        return ["id": key, "rawId": key, "type": "public-key", "response": response, "clientExtensionResults": [String: Any]()]
    }

    // Fehlercode für die Web-Seite (passkey.js `nativeError`). 1001 = abgebrochen, 1006 = Passkey gibt es schon
    // (ASAuthorizationError, als Zahlen, damit die Datei ohne AuthenticationServices prüfbar bleibt).
    static func errorCode(code: Int, message: String) -> String {
        if code == 1001 { return "cancelled" }
        if code == 1006 { return "exists" }
        if message.range(of: "not associated with domain", options: .caseInsensitive) != nil { return "domain" }
        return "failed"
    }
}
