# M4 Piano Memory 3.0 — prototipo iOS
Rama separada ios-3.0. Conserva la interfaz web 2.3 dentro de WKWebView y añade una envoltura SwiftUI con Core MIDI y recordatorios locales. No es una reescritura completa ni una app distribuida.

## Compilar en un Mac
1. Instalar Xcode y XcodeGen (brew install xcodegen).
2. Clonar el repositorio y seleccionar ios-3.0.
3. Ejecutar `sh ios/prepare.sh`.
4. Abrir ios/PianoMemory.xcodeproj.
5. Elegir un simulador o dispositivo. Para dispositivo real, elegir el equipo de firma en Signing & Capabilities y un identificador propio si es necesario.
6. Ejecutar y comprobar biblioteca, importación JSON, aprendizaje y conexión MIDI con hardware físico.

La biblioteca de Safari no se comparte automáticamente: exportar JSON desde la web e importar en la app. La interfaz está incluida localmente; las dependencias CDN de PDF y MusicXML todavía necesitan Internet. WKWebView con file URL puede tener limitaciones de IndexedDB, importación/exportación y módulos remotos: comprobar en dispositivo. No se ha validado compilación ni ejecución. La conexión MIDI requiere pruebas de hardware y la evaluación rítmica es experimental. El recordatorio diario es fijo, no se calcula a partir de vencimientos. iCloud/CloudKit, PencilKit, copias nativas y distribución TestFlight quedan pendientes. No añadir credenciales ni partituras personales al repositorio.
