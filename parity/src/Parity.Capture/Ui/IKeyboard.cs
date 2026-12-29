namespace Parity.Capture.Ui;

/// <summary>The keys <c>pressKey</c> presses, on the keyboard that has them.</summary>
internal interface IKeyboard
{
    /// <summary>Whether a Shift, Ctrl, Alt or Windows key, or one of the keys <c>pressKey</c> presses, is held down.</summary>
    bool AnyHeld();

    /// <summary>
    /// Presses and releases one key, named as <see cref="Parity.Cases.PressKeyAction.Names"/> names it, both as one input.
    /// </summary>
    void Press(string key);
}
