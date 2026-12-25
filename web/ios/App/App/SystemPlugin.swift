import Foundation
import UIKit
import Capacitor

// Kleine Systemfunktionen ohne eigenes npm-Paket. openSettings öffnet die Seite dieser App in den
// iOS-Einstellungen (z. B. wenn Bluetooth für die App nicht erlaubt ist). pushKey liefert den Schlüssel dieses Geräts,
// mit dem der Server seine Mitteilungen verschlüsselt (Shared/PushKey.swift), als Base64; dropPushKey verwirft ihn
// (Mitteilungen aus, Abmelden).
@objc(SystemPlugin)
public class SystemPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SystemPlugin"
    public let jsName = "System"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pushKey", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dropPushKey", returnType: CAPPluginReturnPromise)
    ]

    @objc func pushKey(_ call: CAPPluginCall) {
        guard let key = PushKey.readOrCreate() else {
            call.reject("Schlüssel für Mitteilungen ließ sich nicht anlegen")
            return
        }
        call.resolve(["key": key.base64EncodedString()])
    }

    @objc func dropPushKey(_ call: CAPPluginCall) {
        PushKey.delete()
        call.resolve()
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openSettingsURLString) else {
                call.reject("Einstellungen nicht verfügbar")
                return
            }
            UIApplication.shared.open(url, options: [:]) { ok in
                if ok { call.resolve() } else { call.reject("Einstellungen ließen sich nicht öffnen") }
            }
        }
    }
}
