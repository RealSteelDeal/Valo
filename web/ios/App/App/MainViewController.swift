import UIKit
import Capacitor

// Registriert die App-eigenen Plugins (ohne npm-Paket) an der Capacitor-Bridge.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(HeartRatePlugin())
        bridge?.registerPluginInstance(HealthPlugin())
        bridge?.registerPluginInstance(SystemPlugin())
    }
}
