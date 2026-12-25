import Foundation
import WidgetKit
import Capacitor

// Legt den Stand für das Widget „Valo heute“ im gemeinsamen Bereich ab (App Group) und lässt das Widget neu
// zeichnen. Was darin steht, rechnet die Web-Seite (widgetData.js): Routinenname, Uhrzeit, Art, Stand zum Soll.
@objc(WidgetPlugin)
public class WidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetPlugin"
    public let jsName = "Widget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    @objc func set(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), WidgetPayload.decode(json) != nil else {
            call.reject("Stand für das Widget ist nicht lesbar")
            return
        }
        guard let defaults = AppGroup.defaults else {
            call.reject("Gemeinsamer Bereich für das Widget fehlt")
            return
        }
        defaults.set(json, forKey: AppGroup.todayKey)
        WidgetCenter.shared.reloadTimelines(ofKind: AppGroup.todayWidgetKind)
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        AppGroup.defaults?.removeObject(forKey: AppGroup.todayKey)
        WidgetCenter.shared.reloadTimelines(ofKind: AppGroup.todayWidgetKind)
        call.resolve()
    }
}
