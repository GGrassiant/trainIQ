import UIKit

@objc public final class NativeHaptics: NSObject {
  @MainActor private var attachedGenerator: UINotificationFeedbackGenerator?

  @objc public func notifySuccess() {
    DispatchQueue.main.async {
      let application = UIApplication.shared
      guard application.applicationState == .active,
            let scene = application.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene,
            let sceneDelegate = scene.delegate as? SceneDelegate,
            let view = sceneDelegate.window?.rootViewController?.viewIfLoaded,
            view.window != nil else { return }

      let generator: UINotificationFeedbackGenerator
      if #available(iOS 17.5, *) {
        if let attached = self.attachedGenerator, attached.view === view {
          generator = attached
        } else {
          if let previous = self.attachedGenerator {
            previous.view?.removeInteraction(previous)
          }
          generator = UINotificationFeedbackGenerator(view: view)
          self.attachedGenerator = generator
        }
      } else {
        generator = UINotificationFeedbackGenerator()
      }
      generator.notificationOccurred(.success)
    }
  }
}
