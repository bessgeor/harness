using System.Drawing;
using System.Windows.Forms;
using Parity.Capture.Interop;
using Parity.Capture.Ui;

namespace Parity.Hosted.Tests;

/// <summary>
/// The pointer actions as the capture runner performs them, with real mouse input on real trees, lists and pictures. These
/// tests show windows, move the pointer and press its button, so they need the desktop to themselves.
/// </summary>
public sealed class PointerInputTests
{
    private static readonly WindowGeometry Geometry = new();

    [Theory]
    [InlineData("treRows")]
    [InlineData("lstRows")]
    [InlineData("lvwRows")]
    public void A_double_click_brings_the_row_into_view_and_raises_one_double_click_on_it(string control)
    {
        using AwareThread aware = new();
        Seen seen = new();
        using FormHost host = new(form => Build(form, seen));
        PointerParker pointer = new();
        Point spot = Ready(host, pointer);

        // Its handler opens a modal dialog and returns only once that closes.
        Actions(pointer).DoubleClick(host.Context, control, "Row 40", spot);

        host.WaitForDialog();
        Thread.Sleep(500);
        Assert.Equal([$"{control} Row 40"], host.Read(_ => seen.DoubleClicks.ToList()));
        Assert.Equal(spot, PointerAt());
    }

    [Fact]
    public void A_press_on_a_node_raises_one_MouseDown_selects_it_and_starts_no_drag()
    {
        using AwareThread aware = new();
        Seen seen = new();
        using FormHost host = new(form => Build(form, seen));
        PointerParker pointer = new();
        Point spot = Ready(host, pointer);

        Actions(pointer).PointerClick(host.Context, "treRows", "Row 40", spot);

        Thread.Sleep(500);
        Assert.Equal([1], host.Read(_ => seen.Downs.ToList()));
        Assert.Empty(host.Read(_ => seen.DoubleClicks.ToList()));
        Assert.Equal(0, host.Read(_ => seen.Drags));
        Assert.Equal("Row 40", host.Read<TreeView, string?>("treRows", tree => tree.SelectedNode?.Text));
        Assert.Equal(spot, PointerAt());
    }

    [Fact]
    public void Two_presses_on_one_node_never_merge_into_a_double_click()
    {
        using AwareThread aware = new();
        Seen seen = new();
        using FormHost host = new(form => Build(form, seen));
        PointerParker pointer = new();
        Point spot = Ready(host, pointer);
        PointerActions actions = Actions(pointer);

        actions.PointerClick(host.Context, "treRows", "Row 3", spot);
        host.Read<TreeView, TreeNode?>("treRows", tree => tree.SelectedNode = tree.Nodes[0]);
        actions.PointerClick(host.Context, "treRows", "Row 3", spot);

        Thread.Sleep(500);
        Assert.Equal([1, 1], host.Read(_ => seen.Downs.ToList()));
        Assert.Empty(host.Read(_ => seen.DoubleClicks.ToList()));
    }

    [Fact]
    public void A_double_click_that_closes_its_own_dialog_raises_one_double_click()
    {
        using AwareThread aware = new();
        Seen seen = new();
        using FormHost host = new(form => Build(form, seen));
        PointerParker pointer = new();
        Point spot = Ready(host, pointer);
        host.Post(form =>
        {
            using Form dialog = Dialog("Pick");
            ListBox list = new() { Name = "lstPick", Dock = DockStyle.Fill };
            list.Items.AddRange(["First", "Second"]);
            list.DoubleClick += (_, _) =>
            {
                seen.DoubleClicks.Add($"lstPick {list.SelectedItem}");
                dialog.DialogResult = DialogResult.OK;
            };
            dialog.Controls.Add(list);
            dialog.ShowDialog(form);
        });
        host.WaitForDialog();
        Geometry.WaitForStableBounds(host.CurrentWindow, TimeSpan.FromMilliseconds(500));

        Actions(pointer).DoubleClick(host.Context, "lstPick", "Second", spot);

        host.WaitUntilActive(host.Handle);
        Thread.Sleep(500);
        Assert.Equal(["lstPick Second"], host.Read(_ => seen.DoubleClicks.ToList()));
    }

    [Fact]
    public void A_press_on_a_picture_succeeds_when_it_opens_a_dialog_and_fails_when_it_does_nothing()
    {
        using AwareThread aware = new();
        Seen seen = new();
        using FormHost host = new(form => Build(form, seen));
        PointerParker pointer = new();
        Point spot = Ready(host, pointer);
        PointerActions actions = Actions(pointer);

        actions.PointerClick(host.Context, "imgNotes", null, spot);

        Assert.NotEqual(host.Handle, host.WaitForDialog());
        host.Read(_ =>
        {
            seen.Opened!.Close();
            return true;
        });
        host.WaitUntilActive(host.Handle);
        ActionFailedException error = Assert.Throws<ActionFailedException>(() => actions.PointerClick(host.Context, "imgPlain", null, spot));
        Assert.Equal(ActionFailureKind.NoChange, error.Kind);
        Assert.Equal(spot, PointerAt());
    }

    [Theory]
    [InlineData("lblSource")]
    [InlineData("btnSource")]
    [InlineData("pnlSource")]
    public void A_press_without_item_on_what_is_no_picture_is_refused_with_nothing_pressed(string control)
    {
        using AwareThread aware = new();
        Seen seen = new();
        using FormHost host = new(form => Build(form, seen));
        PointerParker pointer = new();
        Point spot = Ready(host, pointer);

        ActionFailedException error = Assert.Throws<ActionFailedException>(() => Actions(pointer).PointerClick(host.Context, control, null, spot));

        Assert.Equal(ActionFailureKind.WrongType, error.Kind);
        Thread.Sleep(500);
        Assert.Equal(0, host.Read(_ => seen.Others));
        Assert.Equal(spot, PointerAt());
    }

    private static PointerActions Actions(PointerParker pointer) => new(
        new Win32PressWindows(new ControlFinder(), Geometry, new WindowActivator(), new Win32HoverWindows(new ControlFinder(), Geometry)),
        pointer,
        new PrimaryButton(),
        new UiaControlAccess(new ControlFinder(), new KeyboardInput()),
        TimeProvider.System);

    /// <summary>Brings the form to the front and the pointer to its title bar, as the runner does.</summary>
    private static Point Ready(FormHost host, PointerParker pointer)
    {
        host.Activate();
        return pointer.Park(Geometry.WaitForStableBounds(() => host.Handle, TimeSpan.FromMilliseconds(500)));
    }

    private static Point PointerAt()
    {
        Assert.True(NativeMethods.GetCursorPos(out NativeMethods.PointStruct point));
        return new Point(point.X, point.Y);
    }

    private static Form Dialog(string title) => new()
    {
        Text = title,
        ClientSize = new Size(240, 120),
        StartPosition = FormStartPosition.CenterParent,
        ShowInTaskbar = false,
        TopMost = true,
    };

    /// <summary>
    /// A tree, a list box and a list view of fifty rows each, most of them out of view, whose double click opens a modal
    /// dialog, a picture that opens one when clicked, a picture that does nothing, and a label, a button and a filled panel.
    /// </summary>
    private static void Build(Form form, Seen seen)
    {
        // The mouse must reach the form, so no other program's window that stays on top may lie over it.
        form.TopMost = true;
        string[] rows = [.. Enumerable.Range(1, 50).Select(row => $"Row {row}")];
        void Open()
        {
            using Form dialog = Dialog("Opened");
            seen.Opened = dialog;
            dialog.ShowDialog(form);
        }

        void DoubleClicked(string control, string? row)
        {
            seen.DoubleClicks.Add($"{control} {row}");
            Open();
        }

        TreeView tree = new() { Name = "treRows", Location = new Point(20, 20), Size = new Size(180, 100), HideSelection = false };
        // Closed, so that the nodes under it have to be opened as well as scrolled to.
        TreeNode parent = tree.Nodes.Add("Rows");
        foreach (string row in rows)
        {
            parent.Nodes.Add(row);
        }

        tree.MouseDown += (_, e) => seen.Downs.Add(e.Clicks);
        tree.ItemDrag += (_, _) => seen.Drags++;
        tree.DoubleClick += (_, _) => DoubleClicked("treRows", tree.SelectedNode?.Text);

        ListBox list = new() { Name = "lstRows", Location = new Point(220, 20), Size = new Size(180, 100) };
        list.Items.AddRange([.. rows]);
        list.DoubleClick += (_, _) => DoubleClicked("lstRows", list.SelectedItem?.ToString());

        ListView view = new() { Name = "lvwRows", Location = new Point(420, 20), Size = new Size(200, 100), View = View.Details };
        // Much wider than the texts, where the mouse right of a text finds no row.
        view.Columns.Add("Name", 170);
        view.Items.AddRange([.. rows.Select(row => new ListViewItem(row))]);
        view.DoubleClick += (_, _) => DoubleClicked("lvwRows", view.SelectedItems.Count == 0 ? null : view.SelectedItems[0].Text);

        PictureBox notes = new() { Name = "imgNotes", Location = new Point(20, 160), Size = new Size(40, 40), BackColor = Color.DarkBlue };
        notes.Click += (_, _) => Open();
        PictureBox plain = new() { Name = "imgPlain", Location = new Point(80, 160), Size = new Size(40, 40), BackColor = Color.DarkRed };

        Label label = new() { Name = "lblSource", Text = "p. 1", Location = new Point(140, 160), Size = new Size(60, 30) };
        Button button = new() { Name = "btnSource", Text = "Go", Location = new Point(220, 160), Size = new Size(60, 30) };
        Panel panel = new() { Name = "pnlSource", Location = new Point(300, 160), Size = new Size(60, 40) };
        panel.Controls.Add(new Label { Text = "p. 2" });
        foreach (Control other in new Control[] { label, button, panel })
        {
            other.MouseDown += (_, _) => seen.Others++;
        }

        form.Controls.AddRange(tree, list, view, notes, plain, label, button, panel);
    }

    /// <summary>What the controls raised; written and read on the form's thread.</summary>
    private sealed class Seen
    {
        public List<string> DoubleClicks { get; } = [];

        /// <summary>The click count of each MouseDown of the tree.</summary>
        public List<int> Downs { get; } = [];

        public int Drags { get; set; }

        /// <summary>The MouseDowns of what is no picture, tree or list.</summary>
        public int Others { get; set; }

        public Form? Opened { get; set; }
    }

    /// <summary>While it lasts, the test's thread is DPI aware, as the capture runner that presses is.</summary>
    private sealed class AwareThread : IDisposable
    {
        private readonly IntPtr _before = NativeMethods.SetThreadDpiAwarenessContext(new IntPtr(-3));

        public void Dispose() => NativeMethods.SetThreadDpiAwarenessContext(_before);
    }
}
