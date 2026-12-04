import Foundation
import UIKit
import Capacitor

// Darstellung (Redesign R3): Den Modus der Web-App (Automatisch | Hell | Dunkel) auf die native Oberfläche übertragen.
// overrideUserInterfaceStyle am Fenster färbt Statusleiste, Tastatur und Datums-Räder passend und lässt
// prefers-color-scheme im WKWebView folgen; der Hintergrund der WebView bekommt die Theme-Farbe (kein heller Rand
// beim Überscrollen im Dunkelmodus). Die Wahl liegt zusätzlich in UserDefaults, damit sie beim nächsten Start schon
// gilt, bevor die Web-App geladen ist (SceneDelegate, MainViewController.viewDidLoad).
@objc(AppearancePlugin)
public class AppearancePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppearancePlugin"
    public let jsName = "Appearance"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)
    ]

    @objc func set(_ call: CAPPluginCall) {
        let mode = call.getString("mode") ?? "auto"
        guard AppearanceStore.modes.contains(mode) else {
            call.reject("Unbekannter Modus")
            return
        }
        let fallback = AppearanceChoice.standard
        let choice = AppearanceChoice(
            mode: mode,
            light: AppearanceStore.validHex(call.getString("light")) ?? fallback.light,
            dark: AppearanceStore.validHex(call.getString("dark")) ?? fallback.dark
        )
        AppearanceStore.save(choice)
        DispatchQueue.main.async { [weak self] in
            if let vc = self?.bridge?.viewController {
                AppearanceStore.apply(choice, to: vc)
            }
            call.resolve()
        }
    }
}

struct AppearanceChoice {
    let mode: String
    let light: String
    let dark: String

    // Studio (Standard-Theme): Hex von --background hell/dunkel, wie THEME_COLORS in appearanceBoot.js
    static let standard = AppearanceChoice(mode: "auto", light: "#fcfcfc", dark: "#141413")
}

enum AppearanceStore {
    static let modes = ["auto", "light", "dark"]
    private static let key = "tl-appearance"

    static func load() -> AppearanceChoice {
        let d = UserDefaults.standard.dictionary(forKey: key) as? [String: String] ?? [:]
        let base = AppearanceChoice.standard
        let mode = d["mode"].flatMap { modes.contains($0) ? $0 : nil } ?? base.mode
        return AppearanceChoice(
            mode: mode,
            light: validHex(d["light"]) ?? base.light,
            dark: validHex(d["dark"]) ?? base.dark
        )
    }

    static func save(_ c: AppearanceChoice) {
        UserDefaults.standard.set(["mode": c.mode, "light": c.light, "dark": c.dark], forKey: key)
    }

    static func style(for mode: String) -> UIUserInterfaceStyle {
        switch mode {
        case "light": return .light
        case "dark": return .dark
        default: return .unspecified
        }
    }

    /// „#rrggbb“ oder nil
    static func validHex(_ s: String?) -> String? {
        guard let s = s, s.count == 7, s.hasPrefix("#"), s.dropFirst().allSatisfy({ $0.isHexDigit }) else { return nil }
        return s.lowercased()
    }

    static func color(_ hex: String) -> UIColor {
        let v = UInt32(hex.dropFirst(), radix: 16) ?? 0
        return UIColor(
            red: CGFloat((v >> 16) & 0xff) / 255,
            green: CGFloat((v >> 8) & 0xff) / 255,
            blue: CGFloat(v & 0xff) / 255,
            alpha: 1
        )
    }

    /// Hintergrund, der dem aufgelösten Modus folgt (bei „Automatisch“ auch einem Systemwechsel).
    static func background(_ c: AppearanceChoice) -> UIColor {
        let light = color(c.light), dark = color(c.dark)
        return UIColor { traits in traits.userInterfaceStyle == .dark ? dark : light }
    }

    /// Nur auf dem Main-Thread aufrufen.
    static func apply(_ c: AppearanceChoice, to vc: UIViewController) {
        let ui = style(for: c.mode)
        vc.overrideUserInterfaceStyle = ui
        vc.viewIfLoaded?.window?.overrideUserInterfaceStyle = ui
        let bg = background(c)
        vc.viewIfLoaded?.backgroundColor = bg
        if let web = (vc as? CAPBridgeViewController)?.webView {
            web.backgroundColor = bg
            web.scrollView.backgroundColor = bg
        }
        vc.setNeedsStatusBarAppearanceUpdate()
    }
}
