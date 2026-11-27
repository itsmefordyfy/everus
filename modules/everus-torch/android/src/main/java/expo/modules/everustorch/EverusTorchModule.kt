package expo.modules.everustorch

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The phone's torch for the heart lamp, switched with `CameraManager.setTorchMode`: no camera is opened, so there is no
 * camera permission and nothing is ever recorded. The torch is put out when the module goes away.
 */
class EverusTorchModule : Module() {
  private var torchId: String? = null

  override fun definition() = ModuleDefinition {
    Name("EverusTorch")

    AsyncFunction("setTorchAsync") { on: Boolean -> setTorch(on) }

    OnDestroy { setTorch(false) }
  }

  private fun manager(): CameraManager? =
    appContext.reactContext?.getSystemService(Context.CAMERA_SERVICE) as? CameraManager

  private fun setTorch(on: Boolean): Boolean {
    val cameras = manager() ?: return false
    return try {
      val id = torchId ?: cameras.cameraIdList.firstOrNull { candidate ->
        val characteristics = cameras.getCameraCharacteristics(candidate)
        characteristics.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true &&
          characteristics.get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
      }?.also { torchId = it } ?: return false
      cameras.setTorchMode(id, on)
      true
    } catch (error: Exception) {
      false
    }
  }
}
