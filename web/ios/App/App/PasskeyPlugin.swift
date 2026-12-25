import Foundation
import AuthenticationServices
import Capacitor

// Passkeys in der iPhone-App: WebAuthn gibt es unter capacitor://localhost nicht, deshalb läuft die Zeremonie über
// AuthenticationServices. iOS erlaubt sie nur, wenn die Domain die App nennt (Associated Domains `webcredentials:`
// in App.entitlements und /.well-known/apple-app-site-association am Server). Die Seite reicht die Optionen des
// Servers durch (base64url) und bekommt die Antwort in der Form zurück, die auch der Browser liefert.
@objc(PasskeyPlugin)
public class PasskeyPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public let identifier = "PasskeyPlugin"
    public let jsName = "Passkey"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "create", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise)
    ]

    // Nur auf dem Hauptthread gelesen und geschrieben; der Controller bleibt bis zur Antwort am Leben.
    private var pending: CAPPluginCall?
    private var controller: ASAuthorizationController?

    @objc func create(_ call: CAPPluginCall) {
        guard let rpId = call.getString("rpId"),
              let challenge = call.getString("challenge").flatMap(PasskeyFormat.decode),
              let userId = call.getString("userId").flatMap(PasskeyFormat.decode),
              let userName = call.getString("userName") else {
            call.reject("Angaben für den Passkey fehlen", "failed")
            return
        }
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: rpId)
        let request = provider.createCredentialRegistrationRequest(challenge: challenge, name: userName, userID: userId)
        if #available(iOS 17.4, *) {
            request.excludedCredentials = ids(call, "exclude").map { ASAuthorizationPlatformPublicKeyCredentialDescriptor(credentialID: $0) }
        }
        perform(request, for: call)
    }

    @objc func get(_ call: CAPPluginCall) {
        guard let rpId = call.getString("rpId"),
              let challenge = call.getString("challenge").flatMap(PasskeyFormat.decode) else {
            call.reject("Angaben für den Passkey fehlen", "failed")
            return
        }
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: rpId)
        let request = provider.createCredentialAssertionRequest(challenge: challenge)
        request.allowedCredentials = ids(call, "allow").map { ASAuthorizationPlatformPublicKeyCredentialDescriptor(credentialID: $0) }
        perform(request, for: call)
    }

    private func ids(_ call: CAPPluginCall, _ key: String) -> [Data] {
        (call.getArray(key, String.self) ?? []).compactMap(PasskeyFormat.decode)
    }

    private func perform(_ request: ASAuthorizationRequest, for call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.pending != nil {
                call.reject("Es läuft schon eine Anmeldung mit Passkey", "failed")
                return
            }
            self.pending = call
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            self.controller = controller
            controller.performRequests()
        }
    }

    private func take() -> CAPPluginCall? {
        let call = pending
        pending = nil
        controller = nil
        return call
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = take() else { return }
        if let reg = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialRegistration {
            guard let attestation = reg.rawAttestationObject else {
                call.reject("Der Passkey kam ohne Schlüssel zurück", "failed")
                return
            }
            call.resolve(["credential": PasskeyFormat.registration(id: reg.credentialID, clientData: reg.rawClientDataJSON, attestation: attestation)])
        } else if let assertion = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion {
            call.resolve(["credential": PasskeyFormat.assertion(
                id: assertion.credentialID,
                clientData: assertion.rawClientDataJSON,
                authenticatorData: assertion.rawAuthenticatorData,
                signature: assertion.signature,
                userHandle: assertion.userID
            )])
        } else {
            call.reject("Unerwartete Antwort des Geräts", "failed")
        }
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = take() else { return }
        let ns = error as NSError
        // Der englische Systemtext geht nur als Diagnose mit; die Seite zeigt eigene deutsche Texte je Code.
        // Der Hinweis auf die fehlende Zuordnung der Domain steht je nach iOS in Beschreibung, Grund oder userInfo.
        let detail = [ns.localizedDescription, ns.localizedFailureReason ?? "", String(describing: ns.userInfo)].joined(separator: " ")
        call.reject(ns.localizedDescription, PasskeyFormat.errorCode(code: ns.code, message: detail))
    }
}
