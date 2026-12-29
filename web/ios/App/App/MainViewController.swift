import UIKit
import WebKit
import Capacitor

// Registriert die App-eigenen Plugins (ohne npm-Paket) an der Capacitor-Bridge.
class MainViewController: CAPBridgeViewController {
    private lazy var intro = IntroCover(host: self)

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(HeartRatePlugin())
        bridge?.registerPluginInstance(HealthPlugin())
        bridge?.registerPluginInstance(SystemPlugin())
        bridge?.registerPluginInstance(AppearancePlugin())
        bridge?.registerPluginInstance(PasskeyPlugin())
        bridge?.registerPluginInstance(PlacePlugin())
        bridge?.registerPluginInstance(WidgetPlugin())
        bridge?.registerPluginInstance(LiveActivityPlugin())
        webView?.configuration.userContentController.add(intro, name: IntroCover.channel)
    }

    // Gemerkte Darstellung schon vor dem Laden der Web-App (kein Aufblitzen des falschen Hintergrunds)
    override open func viewDidLoad() {
        super.viewDidLoad()
        AppearanceStore.apply(AppearanceStore.load(), to: self)
        intro.show()
    }
}

/// Startanimation „Glut“ (web/src/lib/intro.js): iOS nimmt sein Startbild weg, sobald das Fenster steht, die WebView
/// hat dann noch nichts gezeichnet. Bis die Seite „shown“ meldet, liegt deshalb dieselbe Startansicht über ihr. Die
/// Statusleiste ist bis „done“ hell (`UIStatusBarStyle` in der Info.plist), danach folgt sie der Darstellung.
final class IntroCover: NSObject, WKScriptMessageHandler {
    /// Wie INTRO_BRIDGE in intro.js
    static let channel = "valoIntro"
    /// Meldet sich die Seite nicht, gibt die App den Blick trotzdem frei.
    private static let timeout: TimeInterval = 6

    private weak var host: CAPBridgeViewController?
    private var cover: UIView?

    init(host: CAPBridgeViewController) {
        self.host = host
    }

    func show() {
        guard let view = host?.view,
              let image = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController()?.view else { return }
        image.translatesAutoresizingMaskIntoConstraints = false
        image.clipsToBounds = true
        view.addSubview(image)
        NSLayoutConstraint.activate([
            image.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            image.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            image.topAnchor.constraint(equalTo: view.topAnchor),
            image.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        cover = image
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.timeout) { [weak self] in
            self?.uncover()
            self?.releaseStatusBar()
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.body as? String {
        case "shown": uncover()
        case "done": releaseStatusBar()
        default: break
        }
    }

    private func uncover() {
        cover?.removeFromSuperview()
        cover = nil
    }

    private func releaseStatusBar() {
        guard let host, host.statusBarStyle != .default else { return }
        host.setStatusBarStyle(.default)
    }
}
