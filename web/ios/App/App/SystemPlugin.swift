import Foundation
import UIKit
import Capacitor

// Kleine Systemfunktionen ohne eigenes npm-Paket. openSettings öffnet die Seite dieser App in den
// iOS-Einstellungen (z. B. wenn Bluetooth für die App nicht erlaubt ist).
@objc(SystemPlugin)
public class SystemPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SystemPlugin"
    public let jsName = "System"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
    ]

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
