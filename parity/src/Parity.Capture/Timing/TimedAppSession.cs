using System.Globalization;
using Parity.Capture.Ui;
using Parity.Cases;
using Parity.Contracts.CaptureTiming;

namespace Parity.Capture.Timing;

/// <summary>Decorates a session: each call is measured by <see cref="TimedUiDriver"/> and passed to the real session.</summary>
internal sealed class TimedAppSession(IAppSession inner, TimedUiDriver driver) : IAppSession
{
    public void Activate() => driver.Measure(Operation.Activate, null, inner.Activate);

    public void SelectTab(string tabName) => driver.Measure(Operation.SelectTab, tabName, () => inner.SelectTab(tabName));

    public void WaitForLabel(string label) => driver.Measure(Operation.WaitForLabel, label, () => inner.WaitForLabel(label));

    public void Wait(int milliseconds) =>
        driver.Measure(Operation.Wait, milliseconds.ToString(CultureInfo.InvariantCulture), () => inner.Wait(milliseconds));

    public void SetValue(string control, string value) =>
        driver.Measure(Operation.SetValue, control, () => inner.SetValue(control, value));

    public void Click(string control) => driver.Measure(Operation.Click, control, () => inner.Click(control));

    public void SelectItem(string control, string item) =>
        driver.Measure(Operation.SelectItem, $"{control}={item}", () => inner.SelectItem(control, item));

    public void ContextMenu(string control, string item) =>
        driver.Measure(Operation.ContextMenu, $"{control}={item}", () => inner.ContextMenu(control, item));

    public void ContextMenu(string control) => driver.Measure(Operation.ContextMenu, control, () => inner.ContextMenu(control));

    public void OpenMenu(string control, string path) =>
        driver.Measure(Operation.OpenMenu, $"{control}={path}", () => inner.OpenMenu(control, path));

    public void InvokeMenu(string control, string path) =>
        driver.Measure(Operation.InvokeMenu, $"{control}={path}", () => inner.InvokeMenu(control, path));

    public void AnswerMessageBox(MessageBoxButtonRole button) =>
        driver.Measure(Operation.AnswerMessageBox, button.ToString(), () => inner.AnswerMessageBox(button));

    public void SaveReload() => driver.Measure(Operation.SaveReload, null, inner.SaveReload);

    public void Hover(string control) => driver.Measure(Operation.Hover, control, () => inner.Hover(control));

    public void PointerClick(string control, string? item) => driver.Measure(
        Operation.PointerClick, item is null ? control : $"{control}={item}", () => inner.PointerClick(control, item));

    public void DoubleClick(string control, string item) =>
        driver.Measure(Operation.DoubleClick, $"{control}={item}", () => inner.DoubleClick(control, item));

    public void PressKey(string control, string key) =>
        driver.Measure(Operation.PressKey, $"{control}={key}", () => inner.PressKey(control, key));

    public void CloseDialog() => driver.Measure(Operation.CloseDialog, null, inner.CloseDialog);

    public Bitmap Capture() => driver.Measure(Operation.Capture, null, inner.Capture);

    public IReadOnlyList<Parity.Contracts.UiTree.UiNode> DescribeTree() => driver.Measure(Operation.UiTree, null, inner.DescribeTree);

    public void LeaveControl() => driver.Measure(Operation.Capture, "focus only", inner.LeaveControl);

    public void Abort() => inner.Abort();

    public void Dispose() => driver.Measure(Operation.Close, null, inner.Dispose);
}
