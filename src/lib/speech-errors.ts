/** Friendly message for a Web Speech API error code, or null if it needs no message. */
export function speechErrorMessage(code: string | undefined): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow the microphone for app.nautiq.cloud in your browser's site settings, then try again.";
    case "audio-capture":
      return "No microphone was found. Check your device's microphone and try again.";
    case "network":
      return "Voice input needs an internet connection. Check your connection and try again.";
    case "no-speech":
      return "Didn't catch that — tap the mic and try speaking again.";
    case "aborted":
      return null;
    default:
      return "Voice input stopped unexpectedly. Please try again.";
  }
}
