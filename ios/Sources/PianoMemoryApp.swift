import SwiftUI
import WebKit
import CoreMIDI
import UserNotifications

@main
struct PianoMemoryApp: App {
    @StateObject private var bridge = NativeBridge()
    var body: some Scene {
        WindowGroup {
            VStack(spacing: 0) {
                HStack {
                    Image(systemName: "pianokeys")
                    Text("M4 Piano Memory").font(.headline)
                    Spacer()
                    Button { bridge.refreshMIDI() } label: {
                        Label("MIDI", systemImage: "cable.connector")
                    }
                    Button { bridge.showSettings = true } label: {
                        Image(systemName: "gearshape")
                    }.accessibilityLabel("Configuración")
                }.padding(12)
                WebSurface(bridge: bridge)
            }
            .sheet(isPresented: $bridge.showSettings) {
                NavigationStack {
                    Form {
                        Section("Piano digital") {
                            Text(bridge.midiStatus)
                            Button("Actualizar conexiones MIDI") { bridge.refreshMIDI() }
                        }
                        Section("Repasos") {
                            Button("Recordatorio diario a las 19:00") {
                                bridge.scheduleReminder()
                            }
                            Button("Desactivar recordatorio") {
                                UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["m4.daily"])
                                bridge.notificationStatus = "Desactivado"
                            }
                            Text(bridge.notificationStatus).font(.footnote)
                        }
                        Section("Biblioteca") {
                            Text("Importa una copia JSON desde la aplicación web. La biblioteca nativa es independiente de Safari.")
                            Text("iCloud automático y exportación nativa siguen pendientes.")
                        }
                    }
                    .navigationTitle("Configuración")
                    .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Listo") { bridge.showSettings = false } } }
                }
            }
        }
    }
}

struct WebSurface: UIViewRepresentable {
    @ObservedObject var bridge: NativeBridge
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.userContentController.addUserScript(WKUserScript(source: NativeBridge.script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = false
        bridge.web = web
        if let folder = Bundle.main.resourceURL?.appendingPathComponent("Web"), FileManager.default.fileExists(atPath: folder.appendingPathComponent("index.html").path) {
            web.loadFileURL(folder.appendingPathComponent("index.html"), allowingReadAccessTo: folder)
        } else {
            web.loadHTMLString("<h2>Falta el recurso web. Ejecuta prepare.sh antes de compilar.</h2>", baseURL: nil)
        }
        bridge.refreshMIDI()
        return web
    }
    func updateUIView(_ view: WKWebView, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator() }
    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if let url = navigationAction.request.url, ["https","http"].contains(url.scheme ?? ""), navigationAction.navigationType == .linkActivated {
                UIApplication.shared.open(url)
                decisionHandler(.cancel)
            } else { decisionHandler(.allow) }
        }
    }
}

final class NativeBridge: ObservableObject {
    weak var web: WKWebView?
    @Published var midiStatus = "Sin conexión"
    @Published var notificationStatus = ""
    @Published var showSettings = false
    private var client = MIDIClientRef()
    private var port = MIDIPortRef()
    private var sources = [MIDIEndpointRef]()
    private var parser = MIDIByteParser()

    func refreshMIDI() {
        if client == 0 {
            let status = MIDIClientCreateWithBlock("M4 Piano Memory" as CFString, &client) { [weak self] _ in
                DispatchQueue.main.async { self?.refreshMIDI() }
            }
            if status != noErr { midiStatus = "Error Core MIDI: \(status)"; return }
        }
        if port == 0 {
            let status = MIDIInputPortCreateWithBlock(client, "Entrada M4" as CFString, &port) { [weak self] packets, _ in
                // Copy bytes while the packet list pointer is valid.
                var packet = packets.pointee.packet
                var bytes = [UInt8]()
                // Use the packet-list memory for traversal, not a copy of its first packet.
                let firstOffset = MemoryLayout<MIDIPacketList>.offset(of: \.packet) ?? 4
                var pointer = UnsafeRawPointer(packets).advanced(by: firstOffset).assumingMemoryBound(to: MIDIPacket.self)
                for _ in 0..<packets.pointee.numPackets {
                    packet = pointer.pointee
                    withUnsafeBytes(of: packet.data) { raw in
                        bytes.append(contentsOf: raw.prefix(min(Int(packet.length), raw.count)))
                    }
                    pointer = UnsafePointer(MIDIPacketNext(pointer))
                }
                DispatchQueue.main.async {
                    guard let self else { return }
                    for note in self.parser.consume(bytes) {
                        self.web?.evaluateJavaScript("window.m4NativeNote && window.m4NativeNote(\(note.0),\(note.1));")
                    }
                }
            }
            if status != noErr { midiStatus = "Error puerto MIDI: \(status)"; return }
        }
        for s in sources { MIDIPortDisconnectSource(port, s) }
        sources = []
        for i in 0..<MIDIGetNumberOfSources() {
            let source = MIDIGetSource(i)
            if source != 0 && MIDIPortConnectSource(port, source, nil) == noErr { sources.append(source) }
        }
        midiStatus = sources.isEmpty ? "No hay fuentes MIDI conectadas" : "\(sources.count) fuente(s) MIDI conectada(s)"
        web?.evaluateJavaScript("window.m4NativeSources && window.m4NativeSources(\(sources.count));")
    }

    func scheduleReminder() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { [weak self] allowed, _ in
            guard allowed else {
                DispatchQueue.main.async { self?.notificationStatus = "Permiso no concedido" }
                return
            }
            let content = UNMutableNotificationContent()
            content.title = "Piano Memory"
            content.body = "Revisa tus ejercicios de memoria musical de hoy."
            content.sound = .default
            var components = DateComponents()
            components.hour = 19
            let request = UNNotificationRequest(identifier: "m4.daily", content: content, trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: true))
            UNUserNotificationCenter.current().add(request) { error in
                DispatchQueue.main.async { self?.notificationStatus = error == nil ? "Recordatorio diario activado" : "No se pudo programar" }
            }
        }
    }

    deinit {
        if port != 0 { MIDIPortDispose(port) }
        if client != 0 { MIDIClientDispose(client) }
    }

    // A minimal Web MIDI-compatible bridge for the existing capture engine.
    static let script = """
    (() => {
      const input = {onmidimessage: null};
      const access = {inputs: new Map(), onstatechange: null};
      window.m4NativeSources = n => {
        access.inputs.clear();
        if(n > 0) access.inputs.set('native', input);
        if(access.onstatechange) access.onstatechange({});
      };
      window.m4NativeNote = (pitch, velocity) => {
        if(input.onmidimessage) input.onmidimessage({data: [144,pitch,velocity]});
      };
      Object.defineProperty(navigator,'requestMIDIAccess',{
        configurable:true,value:async()=>access
      });
    })();
    """
}

// Handles MIDI 1.0 running status; ignores real-time bytes and system-exclusive data.
struct MIDIByteParser {
    private var status: UInt8 = 0
    private var data: [UInt8] = []
    private var sysex = false
    mutating func consume(_ bytes: [UInt8]) -> [(UInt8, UInt8)] {
        var notes: [(UInt8, UInt8)] = []
        for b in bytes {
            if b >= 0xF8 { continue }
            if b == 0xF0 { sysex = true; status = 0; data.removeAll(); continue }
            if b == 0xF7 { sysex = false; status = 0; data.removeAll(); continue }
            if sysex { continue }
            if b >= 0x80 { status = b < 0xF0 ? b : 0; data.removeAll(); continue }
            guard status != 0 else { continue }
            data.append(b)
            let kind = status & 0xF0
            let count = (kind == 0xC0 || kind == 0xD0) ? 1 : 2
            if data.count == count {
                if kind == 0x90 && data[1] > 0 { notes.append((data[0],data[1])) }
                data.removeAll()
            }
        }
        return notes
    }
}
