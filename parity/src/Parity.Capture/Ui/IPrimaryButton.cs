namespace Parity.Capture.Ui;

/// <summary>The primary mouse button, pressed where the pointer is.</summary>
internal interface IPrimaryButton
{
    /// <summary>The system's double-click time: two presses closer than this are one double click.</summary>
    TimeSpan DoubleClickTime { get; }

    /// <summary>Whether any mouse button is held down.</summary>
    bool AnyHeld();

    /// <summary>
    /// Presses and releases the primary button <paramref name="times"/> times, all as one input, so that no move of the
    /// mouse comes between and no drag starts; fails with a <see cref="PointerException"/>.
    /// </summary>
    void Press(int times);
}
