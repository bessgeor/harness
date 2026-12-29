namespace Parity.Capture.Ui;

/// <summary>What a key press reads of the app's windows, and how it gives a control the keyboard focus.</summary>
internal interface IKeyWindows
{
    /// <summary>Brings a window to the foreground; throws <see cref="WindowActivationException"/>.</summary>
    void Activate(IntPtr window);

    /// <summary>Throws <see cref="WindowActivationException"/> when the window is not the foreground window.</summary>
    void EnsureForeground(IntPtr window);

    /// <summary>The control's window; a missing control fails with <see cref="ActionFailureKind.NotFound"/>.</summary>
    KeyTarget Find(Func<IntPtr> window, string control);

    /// <summary>Gives the control the keyboard focus; the app can show a dialog then, during which this does not return.</summary>
    void Focus(IntPtr control);

    /// <summary>Whether the control itself has the keyboard focus.</summary>
    bool HasFocus(IntPtr control);

    /// <summary>A tree view's number of nodes and its selected node.</summary>
    TreeReading ReadTree(IntPtr tree);

    /// <summary>The state image of a tree view's node, which is its check box in a tree with those.</summary>
    int StateImage(IntPtr tree, IntPtr node);

    /// <summary>
    /// What is selected in each list box, list view and tree view shown in the window, by the control's own window: a row's
    /// index or a node's handle.
    /// </summary>
    IReadOnlyDictionary<IntPtr, long> Selections(IntPtr window);
}

internal enum KeyTargetKind
{
    Tree,
    EditBox,
    Other,
}

/// <summary>The window of the control a key is for, and what kind of control it is.</summary>
internal sealed record KeyTarget(IntPtr Control, KeyTargetKind Kind);

/// <summary>A tree view's number of nodes and its selected node's handle, zero when none is selected.</summary>
internal sealed record TreeReading(int Nodes, IntPtr Selected);
