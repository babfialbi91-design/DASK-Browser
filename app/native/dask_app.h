// DASK Browser - shared CEF application implementation.
// Used by both the browser-process executable and the subprocess executable.
#pragma once

#include <string>

#include "include/cef_app.h"

namespace dask {

// Process-specific command-line adjustments. Keeping this explicit documents
// which switches the browser passes to child processes in Phase 2.
void OnBeforeCommandLineProcessing(const CefString& process_type,
                                   CefRefPtr<CefCommandLine> command_line);

// Phase 7.5: DoH provider chosen in Settings; set by the browser process
// before CefInitialize. Applied via Chromium network-service switches.
void SetDoHResolver(const std::string& resolver);

// Phase 8: dark native UI (context menus, dialogs) unless the light theme
// is chosen. Set by the browser process before CefInitialize; applied via
// OnBeforeCommandLineProcessing (the documented place to modify switches).
void SetForceDarkUI(bool enabled);

// Phase 11.5: GPU self-heal. Set by the browser process before
// CefInitialize when the previous launch logged repeated GPU-process
// crashes; forces the SwiftShader/ANGLE path (software rendering with a
// working WebGL) instead of a driver that breakpoints the GPU process.
void SetForceSwiftShaderAngle(bool enabled);

// Creates the shared CefApp instance used by every process type. When
// |ui_dir| is provided, the "dask://" scheme handler factory serving the
// React bundle is registered after context initialization (browser process
// only); pass an empty string for child processes.
CefRefPtr<CefApp> CreateDaskApp(const std::wstring& ui_dir = L"");

}  // namespace dask
