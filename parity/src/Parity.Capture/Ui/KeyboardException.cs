namespace Parity.Capture.Ui;

/// <summary>A key was held down where one was to be pressed; the message starts with <c>keyboard</c>.</summary>
internal sealed class KeyboardException(string message)
    : InvalidOperationException($"keyboard: {message}");
