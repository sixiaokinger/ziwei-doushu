package com.selfuse.ziwei

import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    val content = findViewById<View>(android.R.id.content)
    val paddingLeft = content.paddingLeft
    val paddingTop = content.paddingTop
    val paddingRight = content.paddingRight
    val paddingBottom = content.paddingBottom
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, windowInsets ->
      // Keep the entire WebView, including fixed headers and dialogs, inside the safe area.
      val types = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      val insets = windowInsets.getInsets(types)
      view.setPadding(
        paddingLeft + insets.left,
        paddingTop + insets.top,
        paddingRight + insets.right,
        paddingBottom + insets.bottom,
      )

      // These insets are already applied natively. Preserve IME updates for the WebView.
      WindowInsetsCompat.Builder(windowInsets)
        .setInsets(types, Insets.NONE)
        .build()
    }
    ViewCompat.requestApplyInsets(content)
  }
}
