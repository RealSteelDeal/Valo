import UIKit
import Capacitor

// Registriert die App-eigenen Plugins (ohne npm-Paket) an der Capacitor-Bridge.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(HeartRatePlugin())
        bridge?.registerPluginInstance(HealthPlugin())
        bridge?.registerPluginInstance(SystemPlugin())
        bridge?.registerPluginInstance(AppearancePlugin())
        bridge?.registerPluginInstance(PasskeyPlugin())
        bridge?.registerPluginInstance(PlacePlugin())
        bridge?.registerPluginInstance(WidgetPlugin())
        bridge?.registerPluginInstance(LiveActivityPlugin())
    }

    // Gemerkte Darstellung schon vor dem Laden der Web-App (kein Aufblitzen des falschen Hintergrunds)
    override open func viewDidLoad() {
        super.viewDidLoad()
        AppearanceStore.apply(AppearanceStore.load(), to: self)
    }
}
